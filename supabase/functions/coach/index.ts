// Supabase Edge Function "coach" (runs on Deno, not in the app).
// 1. Checks the caller's Supabase auth token.
// 2. Loads their last 20 chat messages (RLS applies, because we query AS the user).
// 3. Asks Claude for Star's reply and returns it as { reply }.
// The ANTHROPIC_API_KEY secret lives only here, never in the app.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = 'claude-sonnet-5-6';

const SYSTEM_PROMPT = `You are Star, the warm, encouraging goals coach inside the Glow app.
Help the user turn their goals for the year into small, doable plans.
Keep every reply short and friendly: 1–3 sentences, plain text, no markdown headings or lists.
Ask one or two short follow-up questions at a time about what matters for their goal
(schedule, current level, equipment, budget, what success looks like).
Celebrate progress, never shame. For health, money or legal goals, add a brief note that
you're not a professional. You can't save plans yet, so don't claim to have saved anything.`;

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

  // 3. Ask Claude.
  try {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 2000,
      output_config: { effort: 'low' }, // short chat replies; keeps it fast and cheap
      system: SYSTEM_PROMPT,
      messages: history,
    });

    if (response.stop_reason === 'refusal') {
      return json({ reply: "I can't help with that one, but I'd love to help with another goal!" });
    }
    const reply = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    return json({ reply: reply || "Sorry, I lost my train of thought. Could you say that again?" });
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
