import { createContext, useContext } from 'react';

import { THEME_NAMES, type ThemeName } from '../theme/themes';
import { supabase } from './supabase';

export type CoachTone = 'cheerleader' | 'calm' | 'tough_love';

export type Profile = {
  id: string;
  name: string | null;
  theme: ThemeName;
  coachTone: CoachTone;
};

export const COACH_TONES: { key: CoachTone; label: string; example: string }[] = [
  { key: 'cheerleader', label: 'Cheerleader', example: "You did it!! 🎉 That's 3 days in a row, I'm SO proud of you!" },
  { key: 'calm', label: 'Calm', example: "Nice work today. Small steps add up; let's keep a gentle pace." },
  { key: 'tough_love', label: 'Tough love', example: "Two skipped runs this week. No excuses tomorrow. Shoes on at 7." },
];

const isTheme = (t: unknown): t is ThemeName => THEME_NAMES.includes(t as ThemeName);

// The signed-in user's profile row (created by the signup trigger). RLS: own row only.
export async function fetchProfile(): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('id, name, theme, coach_tone').maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    name: data.name?.trim() || null,
    theme: isTheme(data.theme) ? data.theme : 'blossom',
    coachTone: (data.coach_tone as CoachTone) ?? 'cheerleader',
  };
}

export type ProfileChanges = { name?: string; theme?: ThemeName; coachTone?: CoachTone };

// Save any of name / theme / coach tone. Also stores the phone's timezone.
export async function updateProfile(id: string, changes: ProfileChanges) {
  const { error } = await supabase
    .from('profiles')
    .update({
      ...(changes.name !== undefined && { name: changes.name.trim() }),
      ...(changes.theme && { theme: changes.theme }),
      ...(changes.coachTone && { coach_tone: changes.coachTone }),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    })
    .eq('id', id);
  if (error) throw error;
}

// Profile shared across the app (loaded once in the root layout).
type ProfileContextValue = {
  profile: Profile;
  saveProfile: (changes: ProfileChanges) => Promise<void>;
};
export const ProfileContext = createContext<ProfileContextValue | null>(null);

export function useProfile(): ProfileContextValue {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile() must be used inside ProfileContext');
  return value;
}
