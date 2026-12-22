import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { PlaceholderScreen } from '../../components/PlaceholderScreen';
import { addSampleTasks } from '../../lib/devSeed';
import { useTheme } from '../../theme/ThemeProvider';

// Progress tab (placeholder). Will show stats, charts and the constellation.
// TEMPORARY: a "Switch theme" button for testing all 6 themes. Remove once Settings exists.
export default function ProgressScreen() {
  const { colors, themeName, cycleTheme } = useTheme();
  const [seeding, setSeeding] = useState(false);

  // TEMPORARY (dev only): seed 3 goals + 4 tasks for today.
  async function onSeed() {
    setSeeding(true);
    try {
      await addSampleTasks();
      Alert.alert('Added', '4 sample tasks for today. Check the Today tab.');
    } catch (e) {
      Alert.alert('Could not add tasks', e instanceof Error ? e.message : String(e));
    } finally {
      setSeeding(false);
    }
  }

  return (
    <PlaceholderScreen title="Progress">
      <Pressable
        onPress={cycleTheme}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Text style={[styles.buttonText, { color: colors.card }]}>Switch theme</Text>
      </Pressable>
      <Text style={{ color: colors.muted }}>Current: {themeName}</Text>
      {__DEV__ && (
        <Pressable
          onPress={onSeed}
          disabled={seeding}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.soft, opacity: pressed || seeding ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.ink }]}>
            {seeding ? 'Adding…' : 'Add sample tasks'}
          </Text>
        </Pressable>
      )}
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
