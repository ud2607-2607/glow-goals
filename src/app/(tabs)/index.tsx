import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StarMascot, glowLevel } from '../../components/StarMascot';
import { TaskRow } from '../../components/TaskRow';
import {
  fetchStreak,
  fetchTodayTasks,
  setTaskCompleted,
  type TodayTask,
} from '../../lib/tasks';
import { useProfile } from '../../lib/profile';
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

// Today tab: greeting + streak, Star mascot, and today's tasks from Supabase.
export default function TodayScreen() {
  const { colors } = useTheme();
  const [tasks, setTasks] = useState<TodayTask[] | null>(null); // null = first load
  const { profile } = useProfile();
  const name = profile.name;
  const [streak, setStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, s] = await Promise.all([fetchTodayTasks(), fetchStreak()]);
      setTasks(t);
      setStreak(s);
    } catch (e) {
      console.warn('Loading Today failed:', e);
      setTasks((prev) => prev ?? []);
    }
  }, []);

  // Reload whenever the tab comes into focus (e.g. after adding sample tasks on Progress).
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const list = tasks ?? [];
  const doneCount = list.filter((t) => t.completedAt !== null).length;
  const level = glowLevel(doneCount, list.length);

  // Optimistic toggle: flip the checkbox in local state immediately, save in the
  // background, and put it back if the save fails.
  const toggleTask = async (id: string) => {
    const task = list.find((t) => t.id === id);
    if (!task) return;
    const wasDone = task.completedAt !== null;
    const previous = task.completedAt;
    const patch = (completedAt: string | null) =>
      setTasks((prev) => prev && prev.map((t) => (t.id === id ? { ...t, completedAt } : t)));

    patch(wasDone ? null : new Date().toISOString()); // 1. update the UI now
    try {
      const saved = await setTaskCompleted(id, !wasDone); // 2. save to Supabase
      patch(saved); // 3. use the server's timestamp
      fetchStreak().then(setStreak).catch(() => {});
    } catch (e) {
      patch(previous); // 4. roll back on failure
      Alert.alert("Couldn't save", e instanceof Error ? e.message : 'Please try again.');
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      >
        {/* Greeting + streak */}
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: colors.ink }]}>
            {greetingFor(new Date())}
            {name ? `, ${name}` : ''}
          </Text>
          <View style={[styles.streak, { backgroundColor: colors.card }]}>
            <Ionicons name="flame" size={16} color={colors.accent} />
            <Text style={[styles.streakText, { color: colors.ink }]}>{streak}-day streak</Text>
          </View>
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={10}
          >
            <Ionicons name="settings-outline" size={24} color={colors.muted} />
          </Pressable>
        </View>

        {/* Star card */}
        <View style={[styles.starCard, { backgroundColor: colors.card }]}>
          <StarMascot level={level} />
          <Text style={[styles.starMessage, { color: colors.ink }]}>{STAR_MESSAGES[level]}</Text>
          <Text style={[styles.count, { color: colors.muted }]}>
            {doneCount} of {list.length} done
          </Text>
        </View>

        {/* Tasks */}
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>Today&apos;s tasks</Text>
        {tasks === null ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : list.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.card }]}>
            <Ionicons name="sparkles" size={28} color={colors.accent} />
            <Text style={[styles.emptyTitle, { color: colors.ink }]}>Nothing planned for today</Text>
            <Text style={[styles.emptyBody, { color: colors.muted }]}>
              Chat with Star on the Coach tab to turn a goal into a plan.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {list.map((task) => (
              <TaskRow key={task.id} task={task} onToggle={toggleTask} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  greeting: { fontSize: 26, fontWeight: '700', flex: 1 },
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
  loading: { marginTop: 24 },
  empty: { alignItems: 'center', padding: 24, borderRadius: 18, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyBody: { fontSize: 14, textAlign: 'center' },
});
