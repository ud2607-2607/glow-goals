import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TodayTask } from '../lib/tasks';
import { useTheme } from '../theme/ThemeProvider';

type Props = {
  task: TodayTask;
  onToggle: (id: string) => void;
};

// One task card: checkbox, title, and a pill showing which goal it belongs to.
// Tapping anywhere on the card toggles it.
export function TaskRow({ task, onToggle }: Props) {
  const { colors } = useTheme();
  const done = task.completedAt !== null;

  return (
    <Pressable
      onPress={() => onToggle(task.id)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${task.title}, goal: ${task.goalTitle}`}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View
        style={[
          styles.checkbox,
          done
            ? { backgroundColor: colors.accent, borderColor: colors.accent }
            : { borderColor: colors.muted },
        ]}
      >
        {done && <Ionicons name="checkmark" size={18} color={colors.card} />}
      </View>

      <View style={styles.textCol}>
        <Text
          style={[
            styles.title,
            { color: done ? colors.muted : colors.ink },
            done && styles.titleDone,
          ]}
        >
          {task.title}
        </Text>
        <View style={[styles.tag, { backgroundColor: colors.soft }]}>
          <Text style={[styles.tagText, { color: colors.ink }]}>{task.goalTitle}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: { flex: 1, gap: 6, alignItems: 'flex-start' },
  title: { fontSize: 16, fontWeight: '600' },
  titleDone: { textDecorationLine: 'line-through' },
  tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  tagText: { fontSize: 12, fontWeight: '500' },
});
