import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatDate, ProgressBar, STATUS_LABELS } from '../../components/GoalCard';
import { TaskRow } from '../../components/TaskRow';
import { deleteGoal, fetchGoalDetail, setGoalStatus, type GoalStatus } from '../../lib/goals';
import { localDateString, setTaskCompleted } from '../../lib/tasks';
import { useTheme } from '../../theme/ThemeProvider';

type Detail = NonNullable<Awaited<ReturnType<typeof fetchGoalDetail>>>;

// Goal detail: progress, milestones by month, next 7 days of tasks, and actions.
export default function GoalDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [detail, setDetail] = useState<Detail | null | undefined>(undefined); // undefined = loading, null = not found
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchGoalDetail(id)
        .then((d) => !cancelled && setDetail(d))
        .catch((e) => {
          console.warn('Loading goal failed:', e);
          if (!cancelled) setDetail(null);
        });
      return () => {
        cancelled = true;
      };
      // reloadKey is intentional: bumping it re-runs this fetch.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, reloadKey]),
  );

  // Optimistic checkbox, same pattern as Today. Also nudges the goal's done-count.
  async function toggleTask(taskId: string) {
    const task = detail?.tasks.find((t) => t.id === taskId);
    if (!task) return;
    const previous = task.completedAt;
    const patch = (completedAt: string | null, delta: number) =>
      setDetail((d) =>
        d && {
          ...d,
          tasks: d.tasks.map((t) => (t.id === taskId ? { ...t, completedAt } : t)),
          goal: { ...d.goal, completed: d.goal.completed + delta },
        },
      );
    patch(previous ? null : new Date().toISOString(), previous ? -1 : 1);
    try {
      await setTaskCompleted(taskId, !previous);
    } catch (e) {
      patch(previous, previous ? 1 : -1); // undo
      Alert.alert("Couldn't save", e instanceof Error ? e.message : 'Please try again.');
    }
  }

  async function changeStatus(status: GoalStatus) {
    if (!detail) return;
    setBusy(true);
    try {
      await setGoalStatus(detail.goal.id, status, detail.goal.status);
      setReloadKey((k) => k + 1);
    } catch (e) {
      Alert.alert("Couldn't update goal", e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete() {
    if (!detail) return;
    Alert.alert(
      'Delete this goal?',
      `"${detail.goal.title}" and all of its tasks and milestones will be deleted. This can't be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deleteGoal(detail.goal.id, detail.goal.title);
              router.back();
            } catch (e) {
              setBusy(false);
              Alert.alert("Couldn't delete", e instanceof Error ? e.message : 'Please try again.');
            }
          },
        },
      ],
    );
  }

  if (detail === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: '' }} />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (detail === null) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Stack.Screen options={{ title: 'Goal' }} />
        <Text style={{ color: colors.muted }}>This goal doesn&apos;t exist anymore.</Text>
      </View>
    );
  }

  const { goal, milestones, tasks } = detail;
  const pct = goal.scheduled ? goal.completed / goal.scheduled : 0;
  const todayKey = localDateString();
  const card = [styles.card, { backgroundColor: colors.card }];

  // Group the week's tasks by day for small date headers.
  const days = [...new Set(tasks.map((t) => t.scheduledDate))];

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: goal.title }} />

      {/* Summary */}
      <View style={card}>
        <Text style={[styles.title, { color: colors.ink }]}>{goal.title}</Text>
        <View style={styles.metaRow}>
          {goal.category && (
            <View style={[styles.tag, { backgroundColor: colors.soft }]}>
              <Text style={[styles.tagText, { color: colors.ink }]}>{goal.category}</Text>
            </View>
          )}
          <View style={[styles.tag, { borderColor: colors.accent, borderWidth: 1 }]}>
            <Text style={[styles.tagText, { color: colors.accent }]}>{STATUS_LABELS[goal.status]}</Text>
          </View>
          {goal.targetDate && (
            <Text style={[styles.meta, { color: colors.muted }]}>Target: {formatDate(goal.targetDate)}</Text>
          )}
        </View>
        <ProgressBar value={pct} />
        <Text style={[styles.meta, { color: colors.muted }]}>
          {goal.completed} of {goal.scheduled} tasks done ({Math.round(pct * 100)}%)
        </Text>
      </View>

      {/* Milestones */}
      <Text style={[styles.section, { color: colors.ink }]}>Milestones</Text>
      <View style={card}>
        {milestones.length === 0 ? (
          <Text style={{ color: colors.muted }}>No milestones yet.</Text>
        ) : (
          milestones.map((m) => (
            <View key={m.id} style={styles.milestone}>
              <Ionicons
                name={m.status === 'done' ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={m.status === 'done' ? colors.accent : colors.muted}
              />
              <View style={styles.flex}>
                <Text style={[styles.meta, { color: colors.muted }]}>{formatDate(m.month, { month: 'long', year: 'numeric' })}</Text>
                <Text style={[styles.milestoneTitle, { color: colors.ink }]}>{m.title}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Next 7 days */}
      <Text style={[styles.section, { color: colors.ink }]}>Next 7 days</Text>
      {tasks.length === 0 ? (
        <View style={card}>
          <Text style={{ color: colors.muted }}>No tasks in the next 7 days.</Text>
        </View>
      ) : (
        days.map((day) => (
          <View key={day} style={styles.dayGroup}>
            <Text style={[styles.dayTitle, { color: colors.muted }]}>
              {day === todayKey ? 'Today' : formatDate(day, { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
            {tasks
              .filter((t) => t.scheduledDate === day)
              .map((t) => (
                <TaskRow key={t.id} task={t} onToggle={toggleTask} />
              ))}
          </View>
        ))
      )}

      {/* Actions */}
      <View style={styles.actions}>
        {goal.status !== 'done' && (
          <ActionButton
            icon={goal.status === 'paused' ? 'play' : 'pause'}
            label={goal.status === 'paused' ? 'Resume' : 'Pause'}
            disabled={busy}
            onPress={() => changeStatus(goal.status === 'paused' ? 'active' : 'paused')}
          />
        )}
        {goal.status === 'done' ? (
          <ActionButton icon="refresh" label="Reopen" disabled={busy} onPress={() => changeStatus('active')} />
        ) : (
          <ActionButton icon="star" label="Mark done" filled disabled={busy} onPress={() => changeStatus('done')} />
        )}
        <ActionButton icon="trash-outline" label="Delete" danger disabled={busy} onPress={confirmDelete} />
      </View>
    </ScrollView>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  disabled,
  filled,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  filled?: boolean;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const fg = filled ? colors.card : danger ? colors.muted : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: filled ? colors.accent : colors.card,
          borderColor: danger ? colors.muted : colors.accent,
          opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={16} color={fg} />
      <Text style={[styles.actionText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  flex: { flex: 1 },
  card: { borderRadius: 18, padding: 16, gap: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  tagText: { fontSize: 12, fontWeight: '600' },
  meta: { fontSize: 13 },
  section: { fontSize: 17, fontWeight: '700', marginTop: 6 },
  milestone: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  milestoneTitle: { fontSize: 15, fontWeight: '600' },
  dayGroup: { gap: 8 },
  dayTitle: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  actionText: { fontSize: 15, fontWeight: '600' },
});
