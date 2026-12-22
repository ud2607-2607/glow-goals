// Supabase Edge Function "coach" (runs on Deno, not in the app).
// 1. Checks the caller's Supabase auth token.
// 2. Loads their last 20 chat messages (RLS applies, because we query AS the user).
// 3. Runs a tool loop with Claude: Star can create goals and schedule tasks (after the
//    user confirms), and the tools write to the database as the user.
// 4. Returns Star's final text as { reply, changed }.
// The ANTHROPIC_API_KEY secret lives only here, never in the app.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = 'claude-sonnet-5-6';

const SYSTEM_PROMPT = `You are Star, the warm, encouraging goals coach inside the Glow app.
For any goal, think like an experienced expert in that domain.

How to coach:
1. Work out whether the goal is a habit (recurring tasks), steps (one-time steps), or mixed.
2. Ask 2–4 short follow-up questions that matter for THIS goal (schedule, current level,
   equipment, budget, what success looks like), one or two at a time.
3. Propose a plan: monthly milestones, then only the next 1–2 weeks of concrete tasks on the
   days the user is free. Give the reasoning in one line ("This is what I'd do").
4. Kindly flag unrealistic targets and suggest a safer pace or date. For health, money or
   legal goals, add a brief note that you're not a professional.
5. Never save anything until the user clearly confirms the plan (e.g. "yes", "add it",
   "looks good"). Once they confirm, call create_goal, then schedule_tasks with the goal_id
   it returns. Then tell them it's on their Today tab.

Only say a plan is saved after the tools succeed. If a tool returns an error, say so briefly.
Keep replies short and friendly: plain text, no markdown headings. A short plan may use a few
lines like "Mon: Run 2 km".`;

// Tool definitions. strict: true makes Claude's inputs match the schema exactly.
const TOOLS: Anthropic.Tool[] = [
  {
    name: 'create_goal',
    description:
      'Save a new goal for the user with its monthly milestones. Only call after the user has confirmed the plan. Returns the new goal_id.',
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'category', 'type', 'target_date', 'milestones'],
      properties: {
        title: { type: 'string', description: 'Short goal title, e.g. "Run a half marathon"' },
        category: { type: 'string', description: 'e.g. fitness, learning, money, career, health, personal' },
        type: { type: 'string', enum: ['habit', 'steps', 'mixed'] },
        target_date: { type: ['string', 'null'], description: 'YYYY-MM-DD, or null if none' },
        milestones: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['title', 'month'],
            properties: {
              title: { type: 'string' },
              month: { type: 'string', description: 'First day of the month, YYYY-MM-01' },
            },
          },
        },
      },
    },
  },
  {
    name: 'schedule_tasks',
    description:
      "Add dated tasks to one of the user's goals (the next 1-2 weeks only). Only call after the user has confirmed the plan.",
    strict: true,
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['goal_id', 'tasks'],
      properties: {
        goal_id: { type: 'string', description: 'The goal_id returned by create_goal' },
        tasks: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['title', 'notes', 'scheduled_date'],
            properties: {
              title: { type: 'string', description: 'Short task, e.g. "Run 3 km easy"' },
              notes: { type: ['string', 'null'], description: 'Optional details (sets, pace, tips)' },
              scheduled_date: { type: 'string', description: 'YYYY-MM-DD' },
            },
          },
        },
      },
    },
  },
];

// How Star talks for each profiles.coach_tone. Only the tone changes, never the plans.
const TONES: Record<string, string> = {
  cheerleader: 'Cheerleader: upbeat, excited and celebratory. Lots of encouragement, the occasional emoji.',
  calm: 'Calm: gentle, steady and reassuring. Unhurried, no exclamation-mark overload, focus on small steps.',
  tough_love:
    'Tough love: direct, no-nonsense and motivating. Name excuses and skipped tasks plainly, set clear expectations, but stay kind and never insult.',
};

const MAX_TOOL_ROUNDS = 5;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Read a secret/env var and strip stray whitespace or line breaks (easy to paste by accident).
// A trailing newline makes fetch reject the header with "contains a line break".
const env = (name: string) => (Deno.env.get(name) ?? '').trim();

const anthropic = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') });

type Db = ReturnType<typeof createClient>;

// Run one tool call against the database AS the user (RLS applies). Returns text for Claude.
async function runTool(db: Db, name: string, input: Record<string, unknown>): Promise<{ text: string; isError: boolean }> {
  try {
    if (name === 'create_goal') {
      const i = input as {
        title: string; category: string; type: string; target_date: string | null;
        milestones: { title: string; month: string }[];
      };
      if (i.target_date && !DATE_RE.test(i.target_date)) throw new Error('target_date must be YYYY-MM-DD');
      const { data: goal, error } = await db
        .from('goals')
        .insert({ title: i.title, category: i.category, type: i.type, target_date: i.target_date, plan_json: i })
        .select('id')
        .single();
      if (error) throw error;
      const milestones = (i.milestones ?? []).filter((m) => DATE_RE.test(m.month));
      if (milestones.length) {
        const { error: mErr } = await db
          .from('milestones')
          .insert(milestones.map((m) => ({ goal_id: goal.id, title: m.title, month: m.month })));
        if (mErr) throw mErr;
      }
      await db.from('events').insert({ event_type: 'goal_created', entity_id: goal.id, payload: { title: i.title } });
      return { text: JSON.stringify({ goal_id: goal.id, milestones_saved: milestones.length }), isError: false };
    }

    if (name === 'schedule_tasks') {
      const i = input as { goal_id: string; tasks: { title: string; notes: string | null; scheduled_date: string }[] };
      const bad = i.tasks.find((t) => !DATE_RE.test(t.scheduled_date));
      if (bad) throw new Error(`scheduled_date must be YYYY-MM-DD (got "${bad.scheduled_date}")`);
      const { error } = await db.from('tasks').insert(
        i.tasks.map((t) => ({
          goal_id: i.goal_id,
          title: t.title,
          details: t.notes ? { notes: t.notes } : null,
          scheduled_date: t.scheduled_date,
        })),
      );
      if (error) throw error; // RLS rejects goal_ids that aren't this user's
      await db.from('events').insert({
        event_type: 'tasks_scheduled',
        entity_id: i.goal_id,
        payload: { count: i.tasks.length },
      });
      return { text: JSON.stringify({ tasks_saved: i.tasks.length }), isError: false };
    }

    return { text: `Unknown tool: ${name}`, isError: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : (e as { message?: string })?.message ?? String(e);
    console.error(`Tool ${name} failed:`, msg);
    return { text: `Error: ${msg}`, isError: true };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // 1. Require a signed-in user (anonymous users count). We verify the token here
  //    instead of relying on the gateway, so the newer publishable/JWT keys both work.
  const authHeader = (req.headers.get('Authorization') ?? '').trim();
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return json({ error: 'Missing auth token' }, 401);

  const supabase = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'Not signed in' }, 401);

  // 2. Last 20 messages, oldest first. The app saves the user's new message before calling us.
  const { data: rows, error: dbError } = await supabase
    .from('messages')
    .select('role, content')
    .order('created_at', { ascending: false })
    .limit(20);
  if (dbError) return json({ error: 'Could not load messages' }, 500);

  const history: Anthropic.MessageParam[] = (rows ?? [])
    .reverse()
    .map((r) => ({ role: r.role as 'user' | 'assistant', content: r.content as string }));
  while (history.length && history[0].role !== 'user') history.shift(); // must start with a user turn
  if (history.length === 0) return json({ error: 'No user message to reply to' }, 400);

  // The app sends the user's local date and timezone so Star schedules on the right days.
  const body = await req.json().catch(() => ({}));
  const today = typeof body.today === 'string' && DATE_RE.test(body.today) ? body.today : new Date().toISOString().slice(0, 10);
  const timeZone = typeof body.timeZone === 'string' ? body.timeZone.slice(0, 64) : 'UTC';
  const weekday = new Date(`${today}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });

  // The user's name and chosen coach tone, from their profile (RLS: own row only).
  const { data: profile } = await supabase.from('profiles').select('name, coach_tone').maybeSingle();
  const userName = (profile?.name as string | null)?.trim().slice(0, 40) || null;
  const tone = TONES[(profile?.coach_tone as string) ?? ''] ?? TONES.cheerleader;

  const system = [
    SYSTEM_PROMPT,
    `Tone: ${tone}`,
    userName ? `The user's name is ${userName}. Use it now and then, naturally.` : '',
    `Today is ${weekday}, ${today} (user's timezone: ${timeZone}).`,
  ]
    .filter(Boolean)
    .join('\n\n');

  // 3. Tool loop: call Claude; if it asks for tools, run them and send results back; repeat.
  try {
    const messages = [...history];
    let changed = false;
    let response: Anthropic.Message | null = null;

    for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
      response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 8000,
        output_config: { effort: 'medium' }, // planning needs a bit more thought than chit-chat
        system,
        tools: TOOLS,
        tool_choice: { type: 'auto' },
        messages,
      });

      if (response.stop_reason !== 'tool_use') break;

      // Keep Claude's whole turn (thinking + text + tool calls) exactly as returned.
      messages.push({ role: 'assistant', content: response.content });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;
        const result = await runTool(supabase, block.name, block.input as Record<string, unknown>);
        if (!result.isError) changed = true;
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: result.text, is_error: result.isError });
      }
      // All results go back in ONE user message.
      messages.push({ role: 'user', content: toolResults });
    }

    if (!response || response.stop_reason === 'refusal') {
      return json({ reply: "I can't help with that one, but I'd love to help with another goal!", changed });
    }
    const reply = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    return json({
      reply: reply || (changed ? "Done! Your plan is on the Today tab." : "Sorry, I lost my train of thought. Could you say that again?"),
      changed,
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Star is busy, try again in a moment' }, 429);
    if (e instanceof Anthropic.APIError) {
      console.error('Claude API error', e.status, e.message);
      return json({ error: 'Star could not reply' }, 502);
    }
    console.error('Unexpected error', e);
    return json({ error: 'Star could not reply' }, 500);
  }
});
