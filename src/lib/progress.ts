import { supabase } from './supabase';
import { localDateString } from './tasks';

export type Period = 'week' | 'month' | 'year';

export type Summary = { completed: number; scheduled: number; completionRate: number; bestStreak: number };
export type Bucket = { bucket: string; completed: number }; // bucket = 'YYYY-MM-DD' (start of day/month)
export type GoalProgress = { goalId: string | null; title: string; completed: number; scheduled: number }; // goalId null = Personal

// The phone's IANA timezone, so the database groups by the user's local day.
const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

// Current calendar period: week = Monday–Sunday, month, or year (local dates).
export function periodRange(period: Period, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let end: Date;
  if (period === 'week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // back to Monday
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  } else if (period === 'month') {
    start.setDate(1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
  } else {
    start.setMonth(0, 1);
    end = new Date(start.getFullYear(), 11, 31);
  }
  return { start: localDateString(start), end: localDateString(end) };
}

// Everything the Progress tab needs for one period, in three parallel RPC calls.
// The SQL lives in supabase/migrations/20261221010000_progress_functions.sql.
export async function fetchProgress(period: Period) {
  const { start, end } = periodRange(period);
  const tz = timeZone();
  const grain = period === 'year' ? 'month' : 'day';

  const [summary, buckets, goals] = await Promise.all([
    supabase.rpc('progress_summary', { p_start: start, p_end: end, p_tz: tz }).single(),
    supabase.rpc('progress_buckets', { p_start: start, p_end: end, p_tz: tz, p_grain: grain }),
    supabase.rpc('progress_by_goal', { p_start: start, p_end: end }),
  ]);
  if (summary.error) throw summary.error;
  if (buckets.error) throw buckets.error;
  if (goals.error) throw goals.error;

  // bigint/numeric come back as numbers or strings depending on size, so coerce.
  const s = summary.data as Record<string, unknown>;
  return {
    summary: {
      completed: Number(s.completed),
      scheduled: Number(s.scheduled),
      completionRate: Number(s.completion_rate),
      bestStreak: Number(s.best_streak),
    } as Summary,
    buckets: (buckets.data as Record<string, unknown>[]).map((b) => ({
      bucket: String(b.bucket),
      completed: Number(b.completed),
    })) as Bucket[],
    goals: (goals.data as Record<string, unknown>[]).map((g) => ({
      goalId: g.goal_id == null ? null : String(g.goal_id),
      title: String(g.title),
      completed: Number(g.completed),
      scheduled: Number(g.scheduled),
    })) as GoalProgress[],
  };
}
