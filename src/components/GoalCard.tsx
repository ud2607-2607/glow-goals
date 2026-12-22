import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { GoalStatus, GoalSummary } from '../lib/goals';
import { useTheme } from '../theme/ThemeProvider';

export const STATUS_LABELS: Record<GoalStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  done: 'Done',
  archived: 'Archived',
};

// "Mar 1, 2027" from 'YYYY-MM-DD' (parsed as a local date, not UTC).
export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, opts);
}

// Thin rounded progress bar in theme colors. value is 0..1.
export function ProgressBar({ value }: { value: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.soft }]}>
      <View style={[styles.fill, { width: `${Math.round(Math.min(1, value) * 100)}%`, backgroundColor: colors.accent }]} />
    </View>
  );
}

// One goal in the Goals list: title, category tag, target date, status, progress.
export function GoalCard({ goal, onPress }: { goal: GoalSummary; onPress: () => void }) {
  const { colors } = useTheme();
  const pct = goal.scheduled ? goal.completed / goal.scheduled : 0;
  const dim = goal.status !== 'active';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${goal.title}, ${STATUS_LABELS[goal.status]}, ${goal.completed} of ${goal.scheduled} tasks done`}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.card, opacity: pressed ? 0.75 : dim ? 0.85 : 1 }]}
    >
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.ink }]} numberOfLines={2}>
          {goal.status === 'done' && <Ionicons name="star" size={15} color={colors.accent} />}
          {goal.status === 'done' ? ' ' : ''}
          {goal.title}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>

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
          <Text style={[styles.meta, { color: colors.muted }]}>
            <Ionicons name="flag-outline" size={12} color={colors.muted} /> {formatDate(goal.targetDate)}
          </Text>
        )}
      </View>

      <ProgressBar value={pct} />
      <Text style={[styles.meta, { color: colors.muted }]}>
        {goal.scheduled === 0 ? 'No tasks yet' : `${goal.completed} of ${goal.scheduled} tasks done`}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, padding: 16, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 16, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  tagText: { fontSize: 12, fontWeight: '600' },
  meta: { fontSize: 12 },
  track: { height: 10, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
});
