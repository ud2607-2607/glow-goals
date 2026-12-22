import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useTheme } from '../../theme/ThemeProvider';

type IconName = ComponentProps<typeof Ionicons>['name'];

// One tab icon: filled glyph + accent color when its tab is active,
// "-outline" glyph + muted color when it isn't.
function TabIcon({ name, focused, size }: { name: IconName; focused: boolean; size: number }) {
  const { colors } = useTheme();
  return (
    <Ionicons
      name={focused ? name : (`${name}-outline` as IconName)}
      color={focused ? colors.accent : colors.muted}
      size={size}
    />
  );
}

// Tab layout: every file in this (tabs) folder becomes a tab.
// The order of <Tabs.Screen> entries sets the order in the bottom bar.
// `name` must match the file name (index.tsx -> "index").
export default function TabLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        // Label colors under the icons, using the same tokens as the icons.
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.soft },
        // Top header bar on each tab.
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          headerShown: false, // Today draws its own greeting header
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
        name="goals"
        options={{
          title: 'Goals',
          tabBarIcon: ({ focused, size }) => <TabIcon name="flag" focused={focused} size={size} />,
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
