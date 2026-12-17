import { Stack } from 'expo-router';

// Root layout: the outermost navigator for the whole app.
// For now it holds a single route group, (tabs). Later, screens that sit
// "above" the tabs (login, onboarding, task details) will be added here.
export default function RootLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );
}
