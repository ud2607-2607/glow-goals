import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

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
  return (
    <>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
