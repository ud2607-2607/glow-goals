# Glow — AI goals coach (project spec for Claude Code)

NAMING: The app is called **Glow**. The mascot/coach is **Star**, a cute star with a face that
glows brighter as the user completes today's tasks (sleepy gray at 0%, soft glow rings at 25/50/75%,
fully shining at 100%). Finished goals become stars in a "constellation" on the Progress tab.
Wherever this file says "Pip", read it as "Star"; replace the blob mascot with the star.
Repo name: `glow-goals`.

Put this file in the root of a new folder, open Claude Code there, and start with:
"Read CLAUDE.md and build Phase 1. Explain each file you create."

## What it is
A mobile app where an AI coach ("Pip") chats with users about their yearly goals, turns them into
plans (daily tasks, step chains, reminders, appointments), and tracks progress. Used by friends and
family. Built by a data engineer, so the analytics pipeline is a first-class feature.

## Stack
- React Native + Expo (TypeScript), Expo Router (tabs), NativeWind for styling
- Supabase: auth (email magic link), Postgres, Edge Functions, pg_cron
- Claude API (claude-sonnet-5-5) called ONLY from a Supabase Edge Function (never ship the key in the app)
- Expo Notifications for reminders
- Later: Supabase → GCP Pub/Sub → BigQuery → dbt → dashboard

## Tabs
1. **Today**: Pip greeting + streak, progress ring, today's tasks with checkboxes and goal tags. Tapping a task opens its details (exercises, sets, notes).
2. **Coach**: chat with Pip, quick-reply chips, "Add plan" confirmation cards.
3. **Calendar**: month view; appointments (accent dot) and reminders (warning dot); upcoming list.
4. **Progress**: Week / Month / Year toggle; tasks done, completion rate, best streak; bar per goal; daily completions chart; one Pip insight.
5. **Goals**: all goals with type, next milestone, progress; "New goal" opens Coach.

## Themes and styles
User picks during onboarding and can change it in Settings. Store in `profiles.theme` and `profiles.style`.

Styles:
- `cute` (default): pastel background, white rounded cards (radius 16–18), pill chips, mascot Pip (a simple blob with eyes and a smile, drawn with Views or SVG; animate later with Lottie)
- `simple`: clean white/neutral surfaces, thin borders, radius 8, no mascot, plain tab icons

Color themes (tokens: bg, accent, soft, ink, muted):
| Theme | bg | accent | soft | ink | muted |
|---|---|---|---|---|---|
| Blossom | #FBEAF0 | #D4537E | #F4C0D1 | #4B1528 | #993556 |
| Ocean | #E6F1FB | #378ADD | #B5D4F4 | #042C53 | #185FA5 |
| Matcha | #EAF3DE | #639922 | #C0DD97 | #173404 | #3B6D11 |
| Lavender | #EEEDFE | #7F77DD | #CECBF6 | #26215C | #534AB7 |
| Sunset | #FAECE7 | #D85A30 | #F5C4B3 | #4A1B0C | #993C1D |
| Midnight (dark) | #1A1A1F | #8AB4F8 | #2E2E36 | #F1F1F4 | #A0A0AA |

Implement as a `ThemeProvider` that exposes tokens; every component reads tokens, never hard-coded colors.

Coach personality (`profiles.coach_tone`): `cheerleader` | `calm` | `tough_love`. Changes tone in the system prompt only.

## Goal types
- **habit**: recurring tasks on chosen days (run, read, save money)
- **steps**: ordered one-time steps with reminders and optional appointments (laser hair removal: research → sign up → book session 1 → ...)
- Goals can mix both (business: weekly outreach habit + launch-page step)

## Database (Postgres / Supabase)
- `profiles` (id = auth.users.id, name, theme, style, coach_tone, timezone, created_at)
- `preferences` (user_id, available_days int[], minutes_per_day, equipment text[], constraints text, updated_at)
- `goals` (id, user_id, title, category, type ['habit','steps','mixed'], target_date, status, plan_json, created_at)
- `milestones` (id, goal_id, title, month, status)
- `tasks` (id, goal_id, user_id, title, details jsonb, scheduled_date, completed_at, skipped bool)
- `steps` (id, goal_id, position, title, status ['locked','active','done'], due_date, remind_at, appointment_at, location)
- `messages` (id, user_id, role, content, created_at)
- `events` (id, user_id, event_type, entity_id, payload jsonb, created_at). Append-only log of every check, skip, step completion and plan change. This feeds the analytics pipeline.

Enable Row Level Security on every table: users only see their own rows.

## Coach (Edge Function `coach`)
Input: user message. The function loads profile, preferences, active goals, last 7 days of completion
stats and recent messages, then calls Claude with tools.

System prompt (core):
> You are Pip, a warm goals coach. For any goal, think like an experienced expert in that domain.
> 1. Identify the goal type (habit, steps, or mixed).
> 2. Ask 2–4 short follow-up questions that matter for THIS goal (schedule, equipment, budget,
>    current level, what success looks like). Offer quick-reply options when possible.
> 3. Propose a plan: monthly milestones, then only the next 1–2 weeks of concrete tasks on the
>    user's available days. Explain the reasoning in one line ("This is what I'd do").
> 4. Flag unrealistic targets kindly and suggest a safer pace or date. Add a short
>    "not professional advice" note for health, money and legal goals.
> 5. Never save anything until the user confirms.
> Tone: {coach_tone}. Keep messages short and friendly.

Tools:
- `save_preferences(available_days, minutes_per_day, equipment, constraints)`
- `create_goal(title, category, type, target_date, milestones[])`
- `schedule_tasks(goal_id, tasks[{title, details, scheduled_date}])`
- `create_steps(goal_id, steps[{title, due_date, remind_at}])`
- `complete_step(step_id)`: marks done, activates next step, sets its reminder
- `set_appointment(step_id, appointment_at, location)`
- `reschedule_task(task_id, new_date)`

Rules: the AI only plans and re-plans. Checking boxes, streaks and dashboards are plain SQL/app logic (fast, no API cost).

## Jobs (pg_cron)
- Daily: send reminders for steps with `remind_at` = today; nudge for overdue active steps.
- Weekly (Sunday): generate next week's habit tasks from each goal's plan; adjust if completion < 50%.

## Progress queries
- Completion rate = completed tasks / scheduled tasks, grouped by goal and by week / month / year in the user's timezone.
- Streak = consecutive days with ≥1 completed task.

## Build phases
1. **Weekend MVP**: Expo + Supabase setup, auth, theme provider (all 6 themes, both styles), Today tab with checkboxes, Coach chat with create_goal + schedule_tasks.
2. Step goals, Calendar tab, notifications, complete_step / set_appointment.
3. Progress tab (week/month/year), Goals tab, coach tones, onboarding (name, theme, style, tone).
4. TestFlight / Expo builds for friends and family.
5. **Data engineering layer**: stream `events` → Pub/Sub → BigQuery; dbt models (stg_events, fct_task_completions, dim_users, dim_goals, agg_daily_engagement) with tests; retention and completion dashboard. Write it up for the resume.

## Working style
- Explain what each new file does.
- Keep components small; put Supabase queries in `/lib`.
- Never put secrets in the app; use Supabase env vars.
