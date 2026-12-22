import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createTask, fetchGoalOptions, type GoalOption } from '../lib/calendar';
import { useTheme } from '../theme/ThemeProvider';

type Props = {
  visible: boolean;
  date: string; // 'YYYY-MM-DD'
  dateLabel: string; // e.g. "Tuesday, December 22"
  onClose: () => void;
  onSaved: () => void;
};

// Bottom sheet for adding a task by hand: title, optional goal ("None" = Personal), Save.
export function AddTaskSheet({ visible, date, dateLabel, onClose, onSaved }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [goals, setGoals] = useState<GoalOption[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset the form and load goals each time the sheet opens (Modal's onShow).
  function onShow() {
    setTitle('');
    setGoalId(null);
    setError(null);
    fetchGoalOptions()
      .then(setGoals)
      .catch(() => setGoals([]));
  }

  async function save() {
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await createTask(title.trim(), date, goalId);
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Could not save');
    } finally {
      setSaving(false);
    }
  }

  const options: { id: string | null; title: string }[] = [{ id: null, title: 'None' }, ...goals];

  return (
    <Modal visible={visible} transparent animationType="slide" onShow={onShow} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Tap the dimmed area to close */}
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: 16 + insets.bottom }]}>
          <View style={[styles.handle, { backgroundColor: colors.soft }]} />
          <Text style={[styles.heading, { color: colors.ink }]}>New task</Text>
          <Text style={{ color: colors.muted }}>{dateLabel}</Text>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="What do you want to do?"
            placeholderTextColor={colors.muted}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={save}
            style={[styles.input, { borderColor: colors.soft, color: colors.ink, backgroundColor: colors.bg }]}
          />

          <Text style={[styles.label, { color: colors.ink }]}>Goal (optional)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {options.map((o) => {
              const active = o.id === goalId;
              return (
                <Pressable
                  key={o.id ?? 'none'}
                  onPress={() => setGoalId(o.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.chip,
                    { borderColor: colors.accent, backgroundColor: active ? colors.accent : colors.card },
                  ]}
                >
                  <Text style={[styles.chipText, { color: active ? colors.card : colors.accent }]}>{o.title}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {error && <Text style={{ color: colors.accent }}>{error}</Text>}

          <Pressable
            onPress={save}
            disabled={!title.trim() || saving}
            accessibilityRole="button"
            style={[styles.save, { backgroundColor: colors.accent, opacity: !title.trim() || saving ? 0.5 : 1 }]}
          >
            {saving ? (
              <ActivityIndicator color={colors.card} />
            ) : (
              <Text style={[styles.saveText, { color: colors.card }]}>Save</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 10 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: 4 },
  heading: { fontSize: 20, fontWeight: '700' },
  input: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginTop: 4 },
  label: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  chips: { gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  chipText: { fontSize: 14, fontWeight: '600' },
  save: { borderRadius: 999, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  saveText: { fontSize: 16, fontWeight: '600' },
});
