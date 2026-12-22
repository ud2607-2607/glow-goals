import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AddTaskSheet } from '../../components/AddTaskSheet';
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
  const [adding, setAdding] = useState(false);

  const [reloadKey, setReloadKey] = useState(0); // bump to refetch (e.g. after adding a task)

  // Load the visible month when the tab opens, the month changes, or reloadKey bumps.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false; // ignore a slow response for a month we've already left
      fetchMonthTasks(year, month)
        .then((t) => !cancelled && setTasks(t))
        .catch((e) => {
          console.warn('Loading calendar failed:', e);
          if (!cancelled) setTasks((prev) => prev ?? []);
        });
      return () => {
        cancelled = true;
      };
      // reloadKey is intentional: bumping it re-runs this fetch.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [year, month, reloadKey]),
  );

  // Group tasks by day once per load: { '2026-12-21': [...] }.
  const byDay = useMemo(() => {
    const map: Record<string, CalendarTask[]> = {};
    for (const t of tasks ?? []) (map[t.scheduledDate] ??= []).push(t);
    return map;
  }, [tasks]);

  const onCurrentMonth = year === now.getFullYear() && month === now.getMonth();

  // Jump back to the current month and select today.
  function goToToday() {
    if (!onCurrentMonth) {
      setYear(now.getFullYear());
      setMonth(now.getMonth());
      setTasks(null);
    }
    setSelected(todayKey);
  }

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
  const selectedLabel =
    selected === todayKey
      ? 'Today'
      : selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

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
          <View style={styles.headerRight}>
            <Pressable
              onPress={goToToday}
              accessibilityRole="button"
              accessibilityLabel="Jump to today"
              style={[styles.todayButton, { borderColor: colors.accent }]}
            >
              <Text style={[styles.todayText, { color: colors.accent }]}>Today</Text>
            </Pressable>
            <Pressable onPress={() => changeMonth(1)} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={12}>
              <Ionicons name="chevron-forward" size={22} color={colors.accent} />
            </Pressable>
          </View>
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
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>{selectedLabel}</Text>
        <Pressable
          onPress={() => setAdding(true)}
          accessibilityRole="button"
          accessibilityLabel={`Add task for ${selectedLabel}`}
          style={[styles.addButton, { backgroundColor: colors.accent }]}
        >
          <Ionicons name="add" size={16} color={colors.card} />
          <Text style={[styles.addText, { color: colors.card }]}>Add task</Text>
        </Pressable>
      </View>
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

      <AddTaskSheet
        visible={adding}
        date={selected}
        dateLabel={selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
        onClose={() => setAdding(false)}
        onSaved={() => setReloadKey((k) => k + 1)}
      />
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
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  todayButton: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  todayText: { fontSize: 13, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', flexShrink: 1 },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  addText: { fontSize: 14, fontWeight: '600' },
  list: { gap: 10 },
  empty: { alignItems: 'center' },
});
