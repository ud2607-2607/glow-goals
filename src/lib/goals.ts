import { supabase } from './supabase';
import { goalTitleOf, localDateString, logEvent, type TodayTask } from './tasks';

export type GoalStatus = 'active' | 'paused' | 'done' | 'archived';

export type GoalSummary = {
  id: string;
  title: string;
  category: string | null;
  type: 'habit' | 'steps' | 'mixed';
  targetDate: string | null;
  status: GoalStatus;
  completed: number; // tasks done
  scheduled: number; // tasks scheduled (not skipped)
};

export type Milestone = { id: string; title: string; month: string; status: 'pending' | 'done' };
export type GoalTask = TodayTask & { scheduledDate: string };

type TaskStub = { completed_at: string | null; skipped: boolean };

// All goals with task counts for the progress bar. `tasks(...)` embeds each goal's tasks
// (only two small columns), so this is one request. Archived goals are hidden.
export async function fetchGoals(): Promise<GoalSummary[]> {
  const { data, error } = await supabase
    .from('goals')
    .select('id, title, category, type, target_date, status, created_at, tasks(completed_at, skipped)')
    .neq('status', 'archived')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((g) => {
    const tasks = ((g.tasks ?? []) as TaskStub[]).filter((t) => !t.skipped);
    return {
      id: g.id,
      title: g.title,
      category: g.category,
      type: g.type,
      targetDate: g.target_date,
      status: g.status,
      completed: tasks.filter((t) => t.completed_at).length,
      scheduled: tasks.length,
    };
  });
}

// One goal, its milestones (by month), and its tasks for the next 7 days (today + 6).
export async function fetchGoalDetail(goalId: string) {
  const start = new Date();
  const end = new Date();
  end.setDate(end.getDate() + 6);

  const [goal, milestones, tasks] = await Promise.all([
    supabase
      .from('goals')
      .select('id, title, category, type, target_date, status, tasks(completed_at, skipped)')
      .eq('id', goalId)
      .maybeSingle(),
    supabase.from('milestones').select('id, title, month, status').eq('goal_id', goalId).order('month'),
    supabase
      .from('tasks')
      .select('id, title, completed_at, scheduled_date, goals(title)')
      .eq('goal_id', goalId)
      .eq('skipped', false)
      .gte('scheduled_date', localDateString(start))
      .lte('scheduled_date', localDateString(end))
      .order('scheduled_date')
      .order('title'),
  ]);
  if (goal.error) throw goal.error;
  if (milestones.error) throw milestones.error;
  if (tasks.error) throw tasks.error;
  if (!goal.data) return null; // deleted, or not yours

  const g = goal.data;
  const stubs = ((g.tasks ?? []) as TaskStub[]).filter((t) => !t.skipped);
  return {
    goal: {
      id: g.id,
      title: g.title,
      category: g.category,
      type: g.type,
      targetDate: g.target_date,
      status: g.status,
      completed: stubs.filter((t) => t.completed_at).length,
      scheduled: stubs.length,
    } as GoalSummary,
    milestones: milestones.data as Milestone[],
    tasks: tasks.data.map((t) => ({
      id: t.id,
      title: t.title,
      completedAt: t.completed_at,
      scheduledDate: t.scheduled_date,
      goalTitle: goalTitleOf(t.goals),
    })) as GoalTask[],
  };
}

const STATUS_EVENTS: Record<GoalStatus, string> = {
  active: 'goal_resumed',
  paused: 'goal_paused',
  done: 'goal_completed',
  archived: 'goal_archived',
};

// Change a goal's status and log goal_paused / goal_resumed / goal_completed.
export async function setGoalStatus(goalId: string, status: GoalStatus, from: GoalStatus) {
  const { error } = await supabase.from('goals').update({ status }).eq('id', goalId);
  if (error) throw error;
  logEvent(STATUS_EVENTS[status], goalId, { from, to: status }).catch((e) => console.warn('Event log failed:', e));
}

// Delete a goal. Its milestones, tasks and steps go with it (ON DELETE CASCADE).
// The goal_deleted event is written first; events have no FK, so the log keeps it.
export async function deleteGoal(goalId: string, title: string) {
  await logEvent('goal_deleted', goalId, { title }).catch((e) => console.warn('Event log failed:', e));
  const { error } = await supabase.from('goals').delete().eq('id', goalId);
  if (error) throw error;
}
