import { supabase } from './supabase';

// A task as the Today screen needs it: the task plus its goal's title for the tag.
export type TodayTask = {
  id: string;
  title: string;
  goalTitle: string; // 'Personal' when the task has no goal
  completedAt: string | null;
};

// "YYYY-MM-DD" for the device's local day (not UTC, so late-evening tasks don't jump a day).
export function localDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Tag shown for tasks that don't belong to a goal.
export const PERSONAL_TAG = 'Personal';

// Goal title from an embedded `goals(title)` join; null goal → 'Personal'.
export function goalTitleOf(goals: unknown): string {
  const g = (Array.isArray(goals) ? goals[0] : goals) as { title?: string } | null;
  return g?.title ?? PERSONAL_TAG;
}

// Today's tasks for the signed-in user. RLS already limits rows to this user,
// so no user_id filter is needed. `goals(title)` is a LEFT join over tasks.goal_id,
// so tasks without a goal are included.
export async function fetchTodayTasks(): Promise<TodayTask[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select('id, title, completed_at, goals(title)')
    .eq('scheduled_date', localDateString())
    .eq('skipped', false)
    .order('title');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    completedAt: row.completed_at,
    goalTitle: goalTitleOf(row.goals),
  }));
}

// Set or clear completed_at, then append an event for the analytics pipeline.
// Returns the new completed_at value.
export async function setTaskCompleted(taskId: string, done: boolean): Promise<string | null> {
  const completedAt = done ? new Date().toISOString() : null;
  const { error } = await supabase.from('tasks').update({ completed_at: completedAt }).eq('id', taskId);
  if (error) throw error;

  // The event log should never block the checkbox: report failures but don't throw.
  logEvent(done ? 'task_completed' : 'task_uncompleted', taskId).catch((e) =>
    console.warn('Event log failed:', e),
  );
  return completedAt;
}

export async function logEvent(eventType: string, entityId: string | null, payload: object = {}) {
  const { error } = await supabase.from('events').insert({ event_type: eventType, entity_id: entityId, payload });
  if (error) throw error;
}

// Streak = consecutive local days (ending today, or yesterday if nothing done yet today)
// with at least one completed task. Looks back 120 days, which is plenty for now.
export async function fetchStreak(): Promise<number> {
  const since = new Date();
  since.setDate(since.getDate() - 120);
  const { data, error } = await supabase
    .from('tasks')
    .select('completed_at')
    .not('completed_at', 'is', null)
    .gte('completed_at', since.toISOString());
  if (error) throw error;

  const days = new Set(data.map((r) => localDateString(new Date(r.completed_at as string))));
  const cursor = new Date();
  if (!days.has(localDateString(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(localDateString(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// The user's display name from profiles (null for a fresh anonymous user).
export async function fetchProfileName(): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('name').maybeSingle();
  if (error) throw error;
  return data?.name ?? null;
}
