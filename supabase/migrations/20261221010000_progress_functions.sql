-- Glow: Progress tab aggregations.
-- All functions are SECURITY INVOKER (the default): they run as the calling user,
-- so Row Level Security still applies. The explicit user_id = auth.uid() filters
-- are belt-and-braces and help the planner use the (user_id, ...) indexes.
-- p_tz is the phone's IANA timezone (e.g. 'Europe/London') so "a day" means the user's local day.

-- 1. Summary for a period: completed, scheduled, completion rate, best streak.
create or replace function public.progress_summary(p_start date, p_end date, p_tz text)
returns table (completed bigint, scheduled bigint, completion_rate numeric, best_streak int)
language sql stable
set search_path = ''
as $$
  with
  -- Tasks scheduled in the period (skipped ones don't count against you).
  sched as (
    select t.completed_at
    from public.tasks t
    where t.user_id = auth.uid()
      and t.scheduled_date between p_start and p_end
      and not t.skipped
  ),
  -- Distinct local days in the period with at least one completion.
  done_days as (
    select distinct (t.completed_at at time zone p_tz)::date as d
    from public.tasks t
    where t.user_id = auth.uid()
      and t.completed_at is not null
      and (t.completed_at at time zone p_tz)::date between p_start and p_end
  ),
  -- Gaps-and-islands: consecutive days share the same (day - row_number).
  islands as (
    select d - (row_number() over (order by d))::int as grp
    from done_days
  )
  select
    (select count(*) from public.tasks t
      where t.user_id = auth.uid()
        and t.completed_at is not null
        and (t.completed_at at time zone p_tz)::date between p_start and p_end),
    (select count(*) from sched),
    (select case when count(*) = 0 then 0
                 else round(count(completed_at)::numeric / count(*), 4) end
       from sched),
    coalesce((select max(n)::int from (select count(*) as n from islands group by grp) s), 0);
$$;

-- 2. Completions per bucket (day or month), with empty buckets filled in as 0.
create or replace function public.progress_buckets(p_start date, p_end date, p_tz text, p_grain text)
returns table (bucket date, completed bigint)
language sql stable
set search_path = ''
as $$
  with buckets as (
    select gs::date as bucket
    from generate_series(
      date_trunc(p_grain, p_start::timestamp),
      date_trunc(p_grain, p_end::timestamp),
      ('1 ' || p_grain)::interval
    ) gs
  ),
  done as (
    select date_trunc(p_grain, (t.completed_at at time zone p_tz))::date as bucket, count(*) as n
    from public.tasks t
    where t.user_id = auth.uid()
      and t.completed_at is not null
      and (t.completed_at at time zone p_tz)::date between p_start and p_end
    group by 1
  )
  select b.bucket, coalesce(d.n, 0)
  from buckets b
  left join done d using (bucket)
  order by b.bucket;
$$;

-- 3. Per goal: tasks scheduled in the period and how many of those are done.
create or replace function public.progress_by_goal(p_start date, p_end date)
returns table (goal_id uuid, title text, completed bigint, scheduled bigint)
language sql stable
set search_path = ''
as $$
  select g.id, g.title, count(t.completed_at), count(t.id)
  from public.goals g
  join public.tasks t
    on t.goal_id = g.id
   and t.scheduled_date between p_start and p_end
   and not t.skipped
  where g.user_id = auth.uid()
  group by g.id, g.title
  order by count(t.id) desc, g.title;
$$;

-- Only signed-in users (including anonymous ones) may call these.
revoke execute on function public.progress_summary(date, date, text) from public, anon;
revoke execute on function public.progress_buckets(date, date, text, text) from public, anon;
revoke execute on function public.progress_by_goal(date, date) from public, anon;
grant execute on function public.progress_summary(date, date, text) to authenticated;
grant execute on function public.progress_buckets(date, date, text, text) to authenticated;
grant execute on function public.progress_by_goal(date, date) to authenticated;
