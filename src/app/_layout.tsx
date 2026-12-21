import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import LoginScreen from '../components/LoginScreen';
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

  // undefined = still reading the saved session; show the plain background for that instant.
  if (session === undefined) return null;
  // Signed out → login screen instead of the tabs.
  if (session === null) return <LoginScreen />;

  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
