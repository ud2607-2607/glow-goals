import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StarMascot, glowLevel } from '../../components/StarMascot';
import { TaskRow } from '../../components/TaskRow';
import { sampleProfile, sampleTasks } from '../../data/sample';
import { useTheme } from '../../theme/ThemeProvider';

// What Star says at each glow level (0-4).
const STAR_MESSAGES = [
  'Star is sleepy. Check off a task!',
  'Star is waking up',
  'Halfway there. Star is glowing!',
  'Star is shining. Keep going!',
  'All done! Star is fully shining',
];

// Greeting word for the device's local time:
// 5:00-11:59 Morning, 12:00-16:59 Afternoon, otherwise Evening (late night included).
function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  return 'Evening';
}

// Today tab: greeting + streak, Star mascot, and today's tasks.
// Tasks live in local state for now (fake data, nothing is saved).
export default function TodayScreen() {
  const { colors } = useTheme();
  const [tasks, setTasks] = useState(sampleTasks);

  const doneCount = tasks.filter((t) => t.done).length;
  const level = glowLevel(doneCount, tasks.length);

  const toggleTask = (id: string) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Greeting + streak */}
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: colors.ink }]}>
            {greetingFor(new Date())}, {sampleProfile.name}
          </Text>
          <View style={[styles.streak, { backgroundColor: colors.card }]}>
            <Ionicons name="flame" size={16} color={colors.accent} />
            <Text style={[styles.streakText, { color: colors.ink }]}>
              {sampleProfile.streakDays}-day streak
            </Text>
          </View>
        </View>

        {/* Star card */}
        <View style={[styles.starCard, { backgroundColor: colors.card }]}>
          <StarMascot level={level} />
          <Text style={[styles.starMessage, { color: colors.ink }]}>{STAR_MESSAGES[level]}</Text>
          <Text style={[styles.count, { color: colors.muted }]}>
            {doneCount} of {tasks.length} done
          </Text>
        </View>

        {/* Tasks */}
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>Today&apos;s tasks</Text>
        <View style={styles.list}>
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} onToggle={toggleTask} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  greeting: { fontSize: 26, fontWeight: '700', flexShrink: 1 },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  streakText: { fontSize: 13, fontWeight: '600' },
  starCard: { alignItems: 'center', paddingVertical: 20, borderRadius: 18, gap: 4 },
  starMessage: { fontSize: 16, fontWeight: '600', marginTop: 4 },
  count: { fontSize: 13 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 4 },
  list: { gap: 10 },
});
