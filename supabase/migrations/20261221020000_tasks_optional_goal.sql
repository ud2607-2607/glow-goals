-- Allow tasks without a goal (hand-added "Personal" tasks).

-- 1. goal_id becomes optional. The foreign key stays: a non-null goal_id must still exist.
alter table public.tasks alter column goal_id drop not null;

-- 2. RLS: the old WITH CHECK required EXISTS(a goal of yours with this id), which is never
--    true for NULL, so goal-less inserts would be rejected. Allow NULL; otherwise the goal
--    must still be yours. USING (which rows you can see/update/delete) is unchanged:
--    only rows where user_id = auth.uid().
drop policy "own rows" on public.tasks;
create policy "own rows" on public.tasks for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      goal_id is null
      or exists (select 1 from public.goals g where g.id = goal_id and g.user_id = (select auth.uid()))
    )
  );

-- 3. Progress "By goal": include goal-less tasks as one "Personal" row (goal_id = NULL).
--    Starts from tasks and LEFT JOINs goals, so tasks without a goal aren't dropped.
create or replace function public.progress_by_goal(p_start date, p_end date)
returns table (goal_id uuid, title text, completed bigint, scheduled bigint)
language sql stable
set search_path = ''
as $$
  select t.goal_id, coalesce(g.title, 'Personal'), count(t.completed_at), count(t.id)
  from public.tasks t
  left join public.goals g on g.id = t.goal_id
  where t.user_id = auth.uid()
    and t.scheduled_date between p_start and p_end
    and not t.skipped
  group by t.goal_id, g.title
  order by count(t.id) desc, coalesce(g.title, 'Personal');
$$;
