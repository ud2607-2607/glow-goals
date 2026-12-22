import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState } from 'react';

import { supabase } from './supabase';

// NOTE: magic-link helpers below are currently unused. We'll reuse this flow (and add
// Apple/Google) to upgrade anonymous accounts into permanent ones later.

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

// Current session (undefined = still loading). If there's no saved session we sign in
// anonymously, so every user gets a real auth.users id (and RLS works) with no login screen.
// The session is persisted in AsyncStorage, so the same anonymous user comes back next launch.
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const signingIn = useRef(false); // guard against double sign-in (e.g. React strict mode)

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        setSession(data.session);
      } else if (!signingIn.current) {
        signingIn.current = true;
        const { data: anon, error } = await supabase.auth.signInAnonymously();
        if (error) console.warn('Anonymous sign-in failed:', error.message);
        setSession(anon.session ?? null);
      }
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}
