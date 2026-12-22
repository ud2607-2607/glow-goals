import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COACH_TONES, type CoachTone } from '../lib/profile';
import { useTheme } from '../theme/ThemeProvider';
import { THEME_NAMES, themes, type ThemeName } from '../theme/themes';

const label = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// 6 tappable swatches. Each shows its theme's bg + accent; the selected one gets a check.
export function ThemePicker({ value, onChange }: { value: ThemeName; onChange: (t: ThemeName) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.swatches}>
      {THEME_NAMES.map((t) => {
        const c = themes[t];
        const selected = t === value;
        return (
          <Pressable
            key={t}
            onPress={() => onChange(t)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${label(t)} theme`}
            style={styles.swatchWrap}
          >
            <View
              style={[
                styles.swatch,
                { backgroundColor: c.bg, borderColor: selected ? colors.ink : c.soft, borderWidth: selected ? 3 : 1.5 },
              ]}
            >
              <View style={[styles.swatchDot, { backgroundColor: c.accent }]}>
                {selected && <Ionicons name="checkmark" size={18} color={c.card} />}
              </View>
            </View>
            <Text style={[styles.swatchLabel, { color: selected ? colors.ink : colors.muted }]}>{label(t)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Coach style cards: label + one-line example of how Star talks.
export function TonePicker({ value, onChange }: { value: CoachTone; onChange: (t: CoachTone) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tones}>
      {COACH_TONES.map((t) => {
        const selected = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[
              styles.tone,
              { backgroundColor: colors.card, borderColor: selected ? colors.accent : colors.soft, borderWidth: selected ? 2 : 1 },
            ]}
          >
            <View style={styles.toneHeader}>
              <Text style={[styles.toneLabel, { color: colors.ink }]}>{t.label}</Text>
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={selected ? colors.accent : colors.muted}
              />
            </View>
            <Text style={[styles.toneExample, { color: colors.muted }]}>“{t.example}”</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  swatchWrap: { width: '31%', alignItems: 'center', gap: 6 },
  swatch: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  swatchDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  swatchLabel: { fontSize: 13, fontWeight: '600' },
  tones: { gap: 10 },
  tone: { borderRadius: 16, padding: 14, gap: 6 },
  toneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toneLabel: { fontSize: 16, fontWeight: '700' },
  toneExample: { fontSize: 14, fontStyle: 'italic' },
});
