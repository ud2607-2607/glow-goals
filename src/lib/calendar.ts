import { supabase } from './supabase';
import { goalTitleOf, localDateString, logEvent, type TodayTask } from './tasks';

// A task plus the day it's scheduled on ('YYYY-MM-DD').
export type CalendarTask = TodayTask & { scheduledDate: string };

// First and last day of a month as 'YYYY-MM-DD'. month is 0-based (0 = January).
export function monthRange(year: number, month: number) {
  return {
    start: localDateString(new Date(year, month, 1)),
    end: localDateString(new Date(year, month + 1, 0)),
  };
}

// Every (non-skipped) task in the visible month, in one query, with its goal title
// (LEFT join, so tasks without a goal are included and tagged 'Personal').
// RLS limits rows to the signed-in user.
export async function fetchMonthTasks(year: number, month: number): Promise<CalendarTask[]> {
  const { start, end } = monthRange(year, month);
  const { data, error } = await supabase
    .from('tasks')
    .select('id, title, completed_at, scheduled_date, goals(title)')
    .gte('scheduled_date', start)
    .lte('scheduled_date', end)
    .eq('skipped', false)
    .order('scheduled_date')
    .order('title');
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    completedAt: row.completed_at,
    scheduledDate: row.scheduled_date,
    goalTitle: goalTitleOf(row.goals),
  }));
}

export type GoalOption = { id: string; title: string };

// The user's active goals, for the "Add task" goal picker.
export async function fetchGoalOptions(): Promise<GoalOption[]> {
  const { data, error } = await supabase.from('goals').select('id, title').eq('status', 'active').order('title');
  if (error) throw error;
  return data;
}

// Add a task by hand (goalId null = Personal) and log a task_created event.
export async function createTask(title: string, scheduledDate: string, goalId: string | null) {
  const { data, error } = await supabase
    .from('tasks')
    .insert({ title, scheduled_date: scheduledDate, goal_id: goalId })
    .select('id')
    .single();
  if (error) throw error;
  logEvent('task_created', data.id, { source: 'manual', goal_id: goalId, scheduled_date: scheduledDate }).catch((e) =>
    console.warn('Event log failed:', e),
  );
  return data.id as string;
}
