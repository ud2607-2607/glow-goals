import { router, type Href } from 'expo-router';

// Switch to the Coach tab with the chat input pre-filled.
export function openCoachForNewGoal() {
  router.navigate({ pathname: '/coach', params: { prefill: 'I have a new goal: ' } } as Href);
}
