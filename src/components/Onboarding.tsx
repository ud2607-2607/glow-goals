import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { CoachTone } from '../lib/profile';
import { useTheme } from '../theme/ThemeProvider';
import { StarMascot } from './StarMascot';
import { ThemePicker, TonePicker } from './Pickers';

type Props = {
  onFinish: (values: { name: string; coachTone: CoachTone }) => Promise<void>;
};

// First-launch onboarding (shown while profiles.name is empty): name → theme → coach style.
// The theme previews live because we set it on the ThemeProvider as soon as it's tapped.
export function Onboarding({ onFinish }: Props) {
  const { colors, themeName, setThemeName } = useTheme();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [tone, setTone] = useState<CoachTone>('cheerleader');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canNext = step !== 0 || name.trim().length > 0;

  async function next() {
    if (!canNext) return;
    if (step < 2) return setStep(step + 1);
    setSaving(true);
    setError(null);
    try {
      await onFinish({ name: name.trim(), coachTone: tone });
    } catch (e) {
      setError(e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Could not save');
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Progress dots */}
          <View style={styles.dots}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i <= step ? colors.accent : colors.soft }]} />
            ))}
          </View>

          <View style={styles.star}>
            <StarMascot level={([2, 3, 4] as const)[step]} size={step === 0 ? 150 : 100} />
          </View>

          {step === 0 && (
            <>
              <Text style={[styles.title, { color: colors.ink }]}>Hi, I&apos;m Star! 👋</Text>
              <Text style={[styles.body, { color: colors.muted }]}>
                I&apos;ll help you plan your goals and glow a little brighter every day.
              </Text>
              <Text style={[styles.question, { color: colors.ink }]}>What should I call you?</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                placeholderTextColor={colors.muted}
                autoFocus
                autoCapitalize="words"
                autoComplete="given-name"
                returnKeyType="next"
                onSubmitEditing={next}
                maxLength={40}
                style={[styles.input, { backgroundColor: colors.card, borderColor: colors.soft, color: colors.ink }]}
              />
            </>
          )}

          {step === 1 && (
            <>
              <Text style={[styles.title, { color: colors.ink }]}>Pick your colors, {name.trim()}</Text>
              <Text style={[styles.body, { color: colors.muted }]}>You can change this any time in Settings.</Text>
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                <ThemePicker value={themeName} onChange={setThemeName} />
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <Text style={[styles.title, { color: colors.ink }]}>How should I coach you?</Text>
              <Text style={[styles.body, { color: colors.muted }]}>This only changes how I talk, not your plans.</Text>
              <TonePicker value={tone} onChange={setTone} />
            </>
          )}

          {error && <Text style={[styles.body, { color: colors.accent }]}>{error}</Text>}
        </ScrollView>

        {/* Bottom buttons */}
        <View style={styles.footer}>
          {step > 0 && (
            <Pressable onPress={() => setStep(step - 1)} accessibilityRole="button" style={styles.back} disabled={saving}>
              <Text style={[styles.backText, { color: colors.muted }]}>Back</Text>
            </Pressable>
          )}
          <Pressable
            onPress={next}
            disabled={!canNext || saving}
            accessibilityRole="button"
            style={[styles.next, { backgroundColor: colors.accent, opacity: !canNext || saving ? 0.5 : 1 }]}
          >
            {saving ? (
              <ActivityIndicator color={colors.card} />
            ) : (
              <Text style={[styles.nextText, { color: colors.card }]}>{step === 2 ? "Let's glow up ✨" : 'Next'}</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 24, gap: 12, flexGrow: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  star: { alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center' },
  question: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  input: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  card: { borderRadius: 18, padding: 16, marginTop: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20 },
  back: { paddingHorizontal: 12, paddingVertical: 14 },
  backText: { fontSize: 16, fontWeight: '600' },
  next: { flex: 1, borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  nextText: { fontSize: 17, fontWeight: '700' },
});
