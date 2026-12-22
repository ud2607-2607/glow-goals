import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useSession } from '../lib/auth';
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
function RootStack() {
  const { colors } = useTheme();
  const session = useSession();

  // Wait until we have a session (saved or freshly anonymous) before showing the tabs,
  // so every screen can assume a user id exists.
  if (!session) return null;

  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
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
      </Stack>
    </>
  );
}
