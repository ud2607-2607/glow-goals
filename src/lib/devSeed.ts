import { localDateString } from './tasks';
import { supabase } from './supabase';

// DEV ONLY: create 3 goals and 4 tasks dated today for the current user.
// user_id is filled in by the column default (auth.uid()), and RLS checks it.
export async function addSampleTasks() {
  const { data: goals, error } = await supabase
    .from('goals')
    .insert([
      { title: 'Half marathon', category: 'fitness', type: 'habit' },
      { title: 'Read 24 books', category: 'learning', type: 'habit' },
      { title: 'Launch business', category: 'career', type: 'mixed' },
    ])
    .select('id, title');
  if (error) throw error;

  const id = (title: string) => goals.find((g) => g.title === title)!.id;
  const today = localDateString();
  const { error: taskError } = await supabase.from('tasks').insert([
    { goal_id: id('Half marathon'), title: 'Run 3 km', scheduled_date: today, details: { notes: 'Easy pace' } },
    { goal_id: id('Half marathon'), title: 'Stretch 10 min', scheduled_date: today },
    { goal_id: id('Read 24 books'), title: 'Read 20 pages', scheduled_date: today },
    { goal_id: id('Launch business'), title: 'Email 3 potential clients', scheduled_date: today },
  ]);
  if (taskError) throw taskError;
}
