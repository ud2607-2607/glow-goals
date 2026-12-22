import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { GoalCard, STATUS_LABELS } from '../../components/GoalCard';
import { StarMascot } from '../../components/StarMascot';
import { fetchGoals, type GoalStatus, type GoalSummary } from '../../lib/goals';
import { openCoachForNewGoal } from '../../lib/nav';
import { useTheme } from '../../theme/ThemeProvider';

const GROUPS: GoalStatus[] = ['active', 'paused', 'done'];

// Goals tab: every goal grouped by status, with progress. Tap one for details.
export default function GoalsScreen() {
  const { colors } = useTheme();
  const [goals, setGoals] = useState<GoalSummary[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setGoals(await fetchGoals());
    } catch (e) {
      console.warn('Loading goals failed:', e);
      setGoals((prev) => prev ?? []);
    }
  }, []);

  // Refresh whenever the tab opens (e.g. after Star creates a goal).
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

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <Pressable
        onPress={openCoachForNewGoal}
        accessibilityRole="button"
        style={({ pressed }) => [styles.newButton, { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 }]}
      >
        <Ionicons name="add" size={18} color={colors.card} />
        <Text style={[styles.newText, { color: colors.card }]}>New goal</Text>
      </Pressable>

      {goals === null ? (
        <ActivityIndicator color={colors.accent} style={styles.loading} />
      ) : goals.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: colors.card }]}>
          <StarMascot level={1} size={100} />
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>No goals yet</Text>
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            Tell Star what you want to achieve this year and you&apos;ll make a plan together.
          </Text>
          <Pressable onPress={openCoachForNewGoal} accessibilityRole="button">
            <Text style={[styles.link, { color: colors.accent }]}>Chat with Star →</Text>
          </Pressable>
        </View>
      ) : (
        GROUPS.map((status) => {
          const group = goals.filter((g) => g.status === status);
          if (group.length === 0) return null;
          return (
            <View key={status} style={styles.group}>
              <Text style={[styles.groupTitle, { color: colors.ink }]}>
                {STATUS_LABELS[status]} <Text style={{ color: colors.muted }}>· {group.length}</Text>
              </Text>
              {group.map((g) => (
                <GoalCard key={g.id} goal={g} onPress={() => router.push(`/goal/${g.id}` as Href)} />
              ))}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  newButton: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  newText: { fontSize: 15, fontWeight: '600' },
  loading: { marginTop: 24 },
  empty: { alignItems: 'center', borderRadius: 18, padding: 24, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyBody: { fontSize: 14, textAlign: 'center' },
  link: { fontSize: 15, fontWeight: '600', marginTop: 4 },
  group: { gap: 10 },
  groupTitle: { fontSize: 17, fontWeight: '700' },
});
