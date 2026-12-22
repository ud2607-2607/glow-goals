import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarChart } from '../../components/BarChart';
import { fetchProgress, type Period } from '../../lib/progress';
import { useTheme } from '../../theme/ThemeProvider';

type ProgressData = Awaited<ReturnType<typeof fetchProgress>>;

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

// Bar labels: weekday letters, every 5th day of the month, or month letters.
function chartLabels(period: Period, buckets: { bucket: string }[]) {
  return buckets.map((b, i) => {
    if (period === 'week') return WEEKDAYS[i] ?? '';
    if (period === 'year') return MONTHS[Number(b.bucket.slice(5, 7)) - 1];
    const day = Number(b.bucket.slice(8, 10));
    return day === 1 || day % 5 === 0 ? String(day) : '';
  });
}

// Progress tab: period toggle, summary cards, completions chart, per-goal bars, insight.
export default function ProgressScreen() {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  const [data, setData] = useState<ProgressData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await fetchProgress(period));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [period]);

  // Reload on focus and whenever the period changes.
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

  const card = [styles.card, { backgroundColor: colors.card }];

  return (
    <SafeAreaView edges={[]} style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      >
        {/* Week / Month / Year toggle */}
        <View style={[styles.toggle, { backgroundColor: colors.card }]}>
          {PERIODS.map((p) => {
            const active = p.key === period;
            return (
              <Pressable
                key={p.key}
                onPress={() => setPeriod(p.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.toggleItem, active && { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.toggleText, { color: active ? colors.card : colors.muted }]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {error ? (
          <View style={card}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Couldn&apos;t load progress</Text>
            <Text style={{ color: colors.muted }}>{error}</Text>
          </View>
        ) : !data ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          <>
            {/* Summary cards */}
            <View style={styles.statsRow}>
              <Stat icon="checkmark-circle" value={String(data.summary.completed)} label="Tasks done" />
              <Stat icon="pie-chart" value={`${Math.round(data.summary.completionRate * 100)}%`} label="Completion" />
              <Stat icon="flame" value={String(data.summary.bestStreak)} label="Best streak" />
            </View>

            {/* Completions chart */}
            <View style={card}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>
                {period === 'year' ? 'Completions per month' : 'Completions per day'}
              </Text>
              <BarChart values={data.buckets.map((b) => b.completed)} labels={chartLabels(period, data.buckets)} />
            </View>

            {/* By goal */}
            <View style={card}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>By goal</Text>
              {data.goals.length === 0 ? (
                <Text style={{ color: colors.muted }}>No tasks scheduled in this period yet.</Text>
              ) : (
                data.goals.map((g) => {
                  const pct = g.scheduled ? g.completed / g.scheduled : 0;
                  return (
                    <View key={g.goalId ?? 'personal'} style={styles.goalRow}>
                      <View style={styles.goalHeader}>
                        <Text style={[styles.goalTitle, { color: colors.ink }]} numberOfLines={1}>
                          {g.title}
                        </Text>
                        <Text style={{ color: colors.muted, fontSize: 13 }}>
                          {g.completed}/{g.scheduled}
                        </Text>
                      </View>
                      <View style={[styles.track, { backgroundColor: colors.soft }]}>
                        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: colors.accent }]} />
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}

        {/* Insight placeholder */}
        <View style={[card, styles.insight]}>
          <Ionicons name="sparkles" size={22} color={colors.accent} />
          <Text style={[styles.insightText, { color: colors.ink }]}>Star will share tips here soon</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// One summary card: icon, big number, label.
function Stat({ icon, value, label }: { icon: keyof typeof Ionicons.glyphMap; value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.card }]}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <Text style={[styles.statValue, { color: colors.ink }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, gap: 16 },
  toggle: { flexDirection: 'row', borderRadius: 999, padding: 4 },
  toggleItem: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: 'center' },
  toggleText: { fontSize: 14, fontWeight: '600' },
  loading: { marginTop: 24 },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderRadius: 16, padding: 14, gap: 4 },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { fontSize: 12 },
  card: { borderRadius: 18, padding: 16, gap: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  goalRow: { gap: 6 },
  goalHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  goalTitle: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  track: { height: 10, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 999 },
  insight: { flexDirection: 'row', alignItems: 'center' },
  insightText: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
});
