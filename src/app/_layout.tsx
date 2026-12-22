import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Onboarding } from '../components/Onboarding';
import { useSession } from '../lib/auth';
import { fetchProfile, ProfileContext, updateProfile, type Profile, type ProfileChanges } from '../lib/profile';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';

// Root layout: the outermost navigator for the whole app.
// ThemeProvider wraps everything, so every screen below can call useTheme().
export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootStack />
    </ThemeProvider>
  );
}

// Split into its own component because useTheme() only works *inside* the provider.
// Order on launch: session (anonymous sign-in) → profile (applies saved theme) →
// onboarding if there's no name yet → tabs.
function RootStack() {
  const { colors, themeName, setThemeName } = useTheme();
  const session = useSession();
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined); // undefined = loading
  const [loadError, setLoadError] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchProfile()
      .then((p) => {
        if (cancelled) return;
        if (p) setThemeName(p.theme); // ThemeProvider picks up profiles.theme on startup
        setProfile(p);
      })
      .catch((e) => {
        console.warn('Loading profile failed:', e);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, setThemeName, loadError]);

  const saveProfile = useCallback(
    async (changes: ProfileChanges) => {
      if (!profile) return;
      await updateProfile(profile.id, changes);
      setProfile({ ...profile, ...changes, name: changes.name?.trim() ?? profile.name });
    },
    [profile],
  );
  const profileValue = useMemo(() => (profile ? { profile, saveProfile } : null), [profile, saveProfile]);

  // Wait for a session (saved or freshly anonymous) before anything else.
  if (!session) return null;

  if (loadError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={{ color: colors.ink }}>Couldn&apos;t load your profile.</Text>
        <Pressable onPress={() => setLoadError(false)} accessibilityRole="button">
          <Text style={[styles.retry, { color: colors.accent }]}>Try again</Text>
        </Pressable>
      </View>
    );
  }
  if (profile === undefined || !profileValue) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <ProfileContext.Provider value={profileValue}>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      {!profileValue.profile.name ? (
        <Onboarding
          onFinish={({ name, coachTone }) => saveProfile({ name, coachTone, theme: themeName })}
        />
      ) : (
        <Stack screenOptions={{ contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="goal/[id]"
            options={{
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.accent,
              headerTitleStyle: { color: colors.ink },
              headerShadowVisible: false,
              headerBackTitle: 'Goals',
            }}
          />
          <Stack.Screen
            name="settings"
            options={{
              title: 'Settings',
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.accent,
              headerTitleStyle: { color: colors.ink },
              headerShadowVisible: false,
              headerBackTitle: 'Today',
            }}
          />
        </Stack>
      )}
    </ProfileContext.Provider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  retry: { fontSize: 16, fontWeight: '600' },
});
