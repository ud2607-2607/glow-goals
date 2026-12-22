import { supabase } from './supabase';
import { localDateString, type TodayTask } from './tasks';

// A task plus the day it's scheduled on ('YYYY-MM-DD').
export type CalendarTask = TodayTask & { scheduledDate: string };

// First and last day of a month as 'YYYY-MM-DD'. month is 0-based (0 = January).
export function monthRange(year: number, month: number) {
  return {
    start: localDateString(new Date(year, month, 1)),
    end: localDateString(new Date(year, month + 1, 0)),
  };
}

// Every (non-skipped) task in the visible month, in one query, with its goal title.
// RLS limits rows to the signed-in user.
export async function fetchMonthTasks(year: number, month: number): Promise<CalendarTask[]> {
  const { start, end } = monthRange(year, month);
  const { data, error } = await supabase
    .from('tasks')
    .select('id, title, completed_at, scheduled_date, goals!inner(title)')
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
    goalTitle: (row.goals as unknown as { title: string }).title,
  }));
}
