import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useTheme } from '../../theme/useTheme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// One tab icon: filled glyph + accent color when its tab is active,
// "-outline" glyph + muted color when it isn't.
function TabIcon({ name, focused, size }: { name: IconName; focused: boolean; size: number }) {
  const theme = useTheme();
  return (
    <Ionicons
      name={focused ? name : (`${name}-outline` as IconName)}
      color={focused ? theme.accent : theme.muted}
      size={size}
    />
  );
}

// Tab layout: every file in this (tabs) folder becomes a tab.
// The order of <Tabs.Screen> entries sets the order in the bottom bar.
// `name` must match the file name (index.tsx -> "index").
export default function TabLayout() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        // Label colors under the icons, using the same tokens as the icons.
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.muted,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ focused, size }) => <TabIcon name="star" focused={focused} size={size} />,
        }}
      />
      <Tabs.Screen
        name="coach"
        options={{
          title: 'Coach',
          tabBarIcon: ({ focused, size }) => (
            <TabIcon name="chatbubble-ellipses" focused={focused} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ focused, size }) => (
            <TabIcon name="calendar" focused={focused} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          title: 'Progress',
          tabBarIcon: ({ focused, size }) => (
            <TabIcon name="stats-chart" focused={focused} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
