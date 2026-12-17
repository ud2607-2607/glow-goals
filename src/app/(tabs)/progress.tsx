import { Pressable, StyleSheet, Text } from 'react-native';

import { PlaceholderScreen } from '../../components/PlaceholderScreen';
import { useTheme } from '../../theme/ThemeProvider';

// Progress tab (placeholder). Will show stats, charts and the constellation.
// TEMPORARY: a "Switch theme" button for testing all 6 themes. Remove once Settings exists.
export default function ProgressScreen() {
  const { colors, themeName, cycleTheme } = useTheme();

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
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 999 },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
