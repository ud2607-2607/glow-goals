import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ThemePicker, TonePicker } from '../components/Pickers';
import { useProfile, type CoachTone } from '../lib/profile';
import { useTheme } from '../theme/ThemeProvider';
import type { ThemeName } from '../theme/themes';

// Settings: edit name, theme and coach style. Theme and tone save as soon as they're tapped;
// the name saves with its button (or the keyboard's Done).
export default function SettingsScreen() {
  const { colors, themeName, setThemeName } = useTheme();
  const { profile, saveProfile } = useProfile();
  const [name, setName] = useState(profile.name ?? '');
  const [savingName, setSavingName] = useState(false);

  const nameChanged = name.trim() !== (profile.name ?? '') && name.trim().length > 0;

  async function save(changes: Parameters<typeof saveProfile>[0], undo?: () => void) {
    try {
      await saveProfile(changes);
    } catch (e) {
      undo?.();
      Alert.alert("Couldn't save", e instanceof Error ? e.message : 'Please try again.');
    }
  }

  async function saveName() {
    if (!nameChanged) return;
    setSavingName(true);
    await save({ name: name.trim() });
    setSavingName(false);
  }

  function pickTheme(t: ThemeName) {
    const previous = themeName;
    setThemeName(t); // live preview
    save({ theme: t }, () => setThemeName(previous));
  }

  function pickTone(t: CoachTone) {
    save({ coachTone: t });
  }

  const card = [styles.card, { backgroundColor: colors.card }];

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* Header options live here (not in the root layout), so the layout never lists a route it can't find. */}
      <Stack.Screen
        options={{
          title: 'Settings',
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.accent,
          headerTitleStyle: { color: colors.ink },
          headerShadowVisible: false,
          headerBackTitle: 'Today',
        }}
      />
      <Text style={[styles.section, { color: colors.ink }]}>Your name</Text>
      <View style={[card, styles.nameRow]}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={saveName}
          maxLength={40}
          style={[styles.input, { color: colors.ink }]}
        />
        <Pressable
          onPress={saveName}
          disabled={!nameChanged || savingName}
          accessibilityRole="button"
          style={[styles.smallButton, { backgroundColor: colors.accent, opacity: nameChanged ? 1 : 0.4 }]}
        >
          {savingName ? <ActivityIndicator color={colors.card} /> : <Text style={[styles.smallButtonText, { color: colors.card }]}>Save</Text>}
        </Pressable>
      </View>

      <Text style={[styles.section, { color: colors.ink }]}>Theme</Text>
      <View style={card}>
        <ThemePicker value={themeName} onChange={pickTheme} />
      </View>

      <Text style={[styles.section, { color: colors.ink }]}>Coach style</Text>
      <TonePicker value={profile.coachTone} onChange={pickTone} />

      <Text style={[styles.section, { color: colors.ink }]}>Account</Text>
      <View style={[card, styles.row]}>
        <Ionicons name="shield-checkmark-outline" size={22} color={colors.accent} />
        <View style={styles.flex}>
          <Text style={[styles.rowTitle, { color: colors.ink }]}>Save my account</Text>
          <Text style={[styles.rowSub, { color: colors.muted }]}>Keep your goals if you change phones</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: colors.soft }]}>
          <Text style={[styles.badgeText, { color: colors.ink }]}>Coming soon</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 10, paddingBottom: 40 },
  flex: { flex: 1 },
  section: { fontSize: 15, fontWeight: '700', marginTop: 10 },
  card: { borderRadius: 18, padding: 14 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, fontSize: 17, paddingVertical: 6 },
  smallButton: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8, minWidth: 64, alignItems: 'center' },
  smallButtonText: { fontSize: 14, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: '600' },
});
