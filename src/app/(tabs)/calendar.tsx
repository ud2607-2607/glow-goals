import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { TaskRow } from '../../components/TaskRow';
import { fetchMonthTasks, type CalendarTask } from '../../lib/calendar';
import { localDateString, setTaskCompleted } from '../../lib/tasks';
import { useTheme } from '../../theme/ThemeProvider';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Cells for a month grid: leading nulls for days before the 1st, then 1..N, padded to full weeks.
function monthCells(year: number, month: number): (number | null)[] {
  const firstWeekday = new Date(year, month, 1).getDay(); // 0 = Sunday
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array(firstWeekday).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

const dateKey = (year: number, month: number, day: number) => localDateString(new Date(year, month, day));

// Calendar tab: month grid with task dots; tap a day to see and check off its tasks.
export default function CalendarScreen() {
  const { colors } = useTheme();
  const now = new Date();
  const todayKey = localDateString(now);

  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selected, setSelected] = useState(todayKey);
  const [tasks, setTasks] = useState<CalendarTask[] | null>(null);

  const load = useCallback(async () => {
    try {
      setTasks(await fetchMonthTasks(year, month));
    } catch (e) {
      console.warn('Loading calendar failed:', e);
      setTasks((prev) => prev ?? []);
    }
  }, [year, month]);

  // Reload when the tab opens and whenever the month changes.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Group tasks by day once per load: { '2026-12-21': [...] }.
  const byDay = useMemo(() => {
    const map: Record<string, CalendarTask[]> = {};
    for (const t of tasks ?? []) (map[t.scheduledDate] ??= []).push(t);
    return map;
  }, [tasks]);

  function changeMonth(delta: number) {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setTasks(null);
    // Select today if it's in the new month, otherwise the 1st.
    const isCurrent = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    setSelected(isCurrent ? todayKey : localDateString(d));
  }

  // Optimistic toggle, same as Today: flip now, save, roll back on failure.
  async function toggleTask(id: string) {
    const task = tasks?.find((t) => t.id === id);
    if (!task) return;
    const previous = task.completedAt;
    const patch = (completedAt: string | null) =>
      setTasks((prev) => prev && prev.map((t) => (t.id === id ? { ...t, completedAt } : t)));

    patch(previous ? null : new Date().toISOString());
    try {
      patch(await setTaskCompleted(id, !previous));
    } catch (e) {
      patch(previous);
      Alert.alert("Couldn't save", e instanceof Error ? e.message : 'Please try again.');
    }
  }

  const cells = monthCells(year, month);
  const selectedTasks = byDay[selected] ?? [];
  const selectedDate = new Date(`${selected}T12:00:00`);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        {/* Month header with arrows */}
        <View style={styles.monthHeader}>
          <Pressable onPress={() => changeMonth(-1)} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={12}>
            <Ionicons name="chevron-back" size={22} color={colors.accent} />
          </Pressable>
          <Text style={[styles.monthTitle, { color: colors.ink }]}>
            {MONTH_NAMES[month]} {year}
          </Text>
          <Pressable onPress={() => changeMonth(1)} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={12}>
            <Ionicons name="chevron-forward" size={22} color={colors.accent} />
          </Pressable>
        </View>

        {/* Weekday labels */}
        <View style={styles.row}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={[styles.weekday, { color: colors.muted }]}>
              {w}
            </Text>
          ))}
        </View>

        {/* Day grid */}
        <View style={styles.grid}>
          {cells.map((day, i) => {
            if (day === null) return <View key={`empty-${i}`} style={styles.cell} />;
            const key = dateKey(year, month, day);
            const dayTasks = byDay[key] ?? [];
            const allDone = dayTasks.length > 0 && dayTasks.every((t) => t.completedAt);
            const isToday = key === todayKey;
            const isSelected = key === selected;
            return (
              <Pressable
                key={key}
                onPress={() => setSelected(key)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${MONTH_NAMES[month]} ${day}, ${dayTasks.length} tasks${allDone ? ', all done' : ''}`}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.dayCircle,
                    isToday && { backgroundColor: colors.accent },
                    !isToday && isSelected && { backgroundColor: colors.soft },
                  ]}
                >
                  <Text style={[styles.dayText, { color: isToday ? colors.card : colors.ink }, isToday && styles.bold]}>
                    {day}
                  </Text>
                </View>
                {/* Dot: outlined if the day has tasks, filled accent when all are done */}
                <View
                  style={[
                    styles.dot,
                    dayTasks.length === 0
                      ? { borderColor: 'transparent' }
                      : allDone
                        ? { backgroundColor: colors.accent, borderColor: colors.accent }
                        : { borderColor: colors.accent },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Selected day's tasks */}
      <Text style={[styles.sectionTitle, { color: colors.ink }]}>
        {selected === todayKey
          ? 'Today'
          : selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
      </Text>
      {tasks === null ? (
        <ActivityIndicator color={colors.accent} />
      ) : selectedTasks.length === 0 ? (
        <View style={[styles.card, styles.empty, { backgroundColor: colors.card }]}>
          <Text style={{ color: colors.muted }}>No tasks this day.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {selectedTasks.map((t) => (
            <TaskRow key={t.id} task={t} onToggle={toggleTask} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  card: { borderRadius: 18, padding: 14 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 4 },
  monthTitle: { fontSize: 18, fontWeight: '700' },
  row: { flexDirection: 'row' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, gap: 3 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 15 },
  bold: { fontWeight: '700' },
  dot: { width: 6, height: 6, borderRadius: 3, borderWidth: 1.5 },
  sectionTitle: { fontSize: 18, fontWeight: '700', marginTop: 4 },
  list: { gap: 10 },
  empty: { alignItems: 'center' },
});
