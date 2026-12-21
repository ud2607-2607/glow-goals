-- Glow: initial schema. Every table has Row Level Security: users only see their own rows.

-- ── profiles: one row per user (id = auth.users.id) ──────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text,
  theme       text not null default 'blossom'
              check (theme in ('blossom','ocean','matcha','lavender','sunset','midnight')),
  style       text not null default 'cute' check (style in ('cute','simple')),
  coach_tone  text not null default 'cheerleader' check (coach_tone in ('cheerleader','calm','tough_love')),
  timezone    text not null default 'UTC',
  created_at  timestamptz not null default now()
);

-- Auto-create a profile when someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── preferences: scheduling constraints the coach plans around ───────────────
create table public.preferences (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  available_days  int[] not null default '{}',   -- 0 = Sunday … 6 = Saturday
  minutes_per_day int,
  equipment       text[] not null default '{}',
  constraints     text,
  updated_at      timestamptz not null default now()
);

-- ── goals ────────────────────────────────────────────────────────────────────
create table public.goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  category    text,
  type        text not null check (type in ('habit','steps','mixed')),
  target_date date,
  status      text not null default 'active' check (status in ('active','paused','done','archived')),
  plan_json   jsonb,
  created_at  timestamptz not null default now()
);
create index on public.goals (user_id, status);

-- ── milestones: monthly checkpoints inside a goal ────────────────────────────
create table public.milestones (
  id       uuid primary key default gen_random_uuid(),
  goal_id  uuid not null references public.goals (id) on delete cascade,
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title    text not null,
  month    date not null,               -- first day of the month
  status   text not null default 'pending' check (status in ('pending','done'))
);
create index on public.milestones (goal_id);

-- ── tasks: dated to-dos shown on Today (mostly from habit goals) ─────────────
create table public.tasks (
  id              uuid primary key default gen_random_uuid(),
  goal_id         uuid not null references public.goals (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title           text not null,
  details         jsonb,                -- exercises, sets, notes …
  scheduled_date  date not null,
  completed_at    timestamptz,
  skipped         boolean not null default false
);
create index on public.tasks (user_id, scheduled_date);
create index on public.tasks (goal_id);

-- ── steps: ordered one-time steps for step goals ─────────────────────────────
create table public.steps (
  id              uuid primary key default gen_random_uuid(),
  goal_id         uuid not null references public.goals (id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position        int not null,
  title           text not null,
  status          text not null default 'locked' check (status in ('locked','active','done')),
  due_date        date,
  remind_at       timestamptz,
  appointment_at  timestamptz,
  location        text,
  unique (goal_id, position)
);
create index on public.steps (user_id, status);

-- ── messages: coach chat history ─────────────────────────────────────────────
create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role        text not null check (role in ('user','assistant')),
  content     text not null,
  created_at  timestamptz not null default now()
);
create index on public.messages (user_id, created_at desc);

-- ── events: append-only log for the analytics pipeline ───────────────────────
create table public.events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_type  text not null,            -- task_checked, task_skipped, step_done, plan_changed …
  entity_id   uuid,
  payload     jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index on public.events (user_id, created_at);

-- ── Row Level Security ───────────────────────────────────────────────────────
alter table public.profiles    enable row level security;
alter table public.preferences enable row level security;
alter table public.goals       enable row level security;
alter table public.milestones  enable row level security;
alter table public.tasks       enable row level security;
alter table public.steps       enable row level security;
alter table public.messages    enable row level security;
alter table public.events      enable row level security;

-- profiles: read/update your own row (rows are created by the trigger).
create policy "own profile: select" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile: update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Tables keyed by user_id: full CRUD on your own rows only.
create policy "own rows" on public.preferences for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.goals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own rows" on public.messages for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Child tables: must be yours AND point at a goal that is yours.
create policy "own rows" on public.milestones for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
              and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid())));
create policy "own rows" on public.tasks for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
              and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid())));
create policy "own rows" on public.steps for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
              and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid())));

-- events: append-only. Insert and read your own; no update/delete policy = not allowed.
create policy "own events: select" on public.events for select to authenticated using ((select auth.uid()) = user_id);
create policy "own events: insert" on public.events for insert to authenticated with check ((select auth.uid()) = user_id);
