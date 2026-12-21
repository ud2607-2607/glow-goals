import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { sendMagicLink } from '../lib/auth';
import { useTheme } from '../theme/ThemeProvider';
import { StarMascot } from './StarMascot';

// Shown instead of the tabs when nobody is signed in. Email in → magic link out.
export default function LoginScreen() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [error, setError] = useState('');

  const valid = /^\S+@\S+\.\S+$/.test(email.trim());

  async function onSend() {
    setStatus('sending');
    try {
      await sendMagicLink(email.trim());
      setStatus('sent');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setStatus('error');
    }
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        <StarMascot level={status === 'sent' ? 4 : 1} size={96} />
        <Text style={[styles.title, { color: colors.ink }]}>Welcome to Glow</Text>
        {status === 'sent' ? (
          <Text style={[styles.body, { color: colors.muted }]}>
            Check {email.trim()} for a sign-in link, then open it on this phone ✨
          </Text>
        ) : (
          <>
            <Text style={[styles.body, { color: colors.muted }]}>Sign in with your email. No password needed.</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              style={[styles.input, { borderColor: colors.soft, color: colors.ink }]}
            />
            <Pressable
              onPress={onSend}
              disabled={!valid || status === 'sending'}
              style={[styles.button, { backgroundColor: colors.accent, opacity: valid ? 1 : 0.5 }]}
            >
              {status === 'sending' ? (
                <ActivityIndicator color={colors.card} />
              ) : (
                <Text style={[styles.buttonText, { color: colors.card }]}>Send magic link</Text>
              )}
            </Pressable>
            {status === 'error' && <Text style={[styles.body, { color: colors.accent }]}>{error}</Text>}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24 },
  card: { borderRadius: 18, padding: 24, alignItems: 'center', gap: 14 },
  title: { fontSize: 24, fontWeight: '700' },
  body: { fontSize: 15, textAlign: 'center' },
  input: { alignSelf: 'stretch', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  button: { alignSelf: 'stretch', borderRadius: 999, paddingVertical: 14, alignItems: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
