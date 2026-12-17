import { Tabs } from 'expo-router';

// Tab layout: every file in this (tabs) folder becomes a tab.
// The order of <Tabs.Screen> entries sets the order in the bottom bar.
// `name` must match the file name (index.tsx -> "index").
export default function TabLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="coach" options={{ title: 'Coach' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
    </Tabs>
  );
}
