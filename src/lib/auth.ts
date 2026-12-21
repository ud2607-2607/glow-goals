import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';

import { supabase } from './supabase';

// Send a magic link. The link opens the app (glow://...) and we finish sign-in there.
export async function sendMagicLink(email: string) {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: Linking.createURL('/') },
  });
  if (error) throw error;
}

// Turn the URL the magic link opened into a session.
// PKCE links carry ?code=..., older implicit links carry #access_token=...
export async function completeSignInFromUrl(url: string) {
  const { queryParams } = Linking.parse(url);
  const code = queryParams?.code;
  if (typeof code === 'string') {
    await supabase.auth.exchangeCodeForSession(code);
    return;
  }
  const hash = url.split('#')[1];
  if (hash) {
    const params = new URLSearchParams(hash);
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    if (access_token && refresh_token) await supabase.auth.setSession({ access_token, refresh_token });
  }
}

export const signOut = () => supabase.auth.signOut();

// Current session (undefined = still loading, null = signed out). Also listens for magic-link URLs.
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const url = Linking.useLinkingURL();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (url) completeSignInFromUrl(url).catch(() => {});
  }, [url]);

  return session;
}
