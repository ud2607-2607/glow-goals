// Fake data for building screens before Supabase is connected.
// Later this gets replaced by real queries in /lib.

export type SampleTask = {
  id: string;
  title: string;
  goal: string; // the goal this task belongs to, shown as a tag
  done: boolean;
};

export const sampleProfile = {
  name: 'Uditi',
  streakDays: 5,
};

export const sampleTasks: SampleTask[] = [
  { id: '1', title: 'Run 3 km', goal: 'Half marathon', done: false },
  { id: '2', title: 'Read 20 pages', goal: 'Read 24 books', done: false },
  { id: '3', title: 'Book laser consultation', goal: 'Laser hair removal', done: false },
  { id: '4', title: 'Email 3 potential clients', goal: 'Launch business', done: false },
];
