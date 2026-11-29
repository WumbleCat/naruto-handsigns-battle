import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchProfile, isUsernameAvailable, updateUsername } from '../../lib/api/profiles';
import { DEV_TOOLS_ENABLED } from '../../lib/env';
import { supabase, type AppSupabaseClient } from '../../lib/supabase';
import {
  AuthContext,
  AuthError,
  PASSWORD_MIN_LENGTH,
  PASSWORD_RESET_PATH,
  validateUsername,
  type AuthState,
  type AuthStatus,
  type AuthUser,
  type SignUpResult,
} from './authContext';
import { mapSupabaseAuthError } from './mapSupabaseAuthError';

const NOT_CONFIGURED_MESSAGE =
  'Accounts are not configured on this build. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.';

function requireClient(): AppSupabaseClient {
  if (!supabase) throw new AuthError('not-configured', NOT_CONFIGURED_MESSAGE);
  return supabase;
}

// Dev builds without Supabase can play with a throwaway local user. Nothing is persisted
// beyond this browser; matches are not saved.
const DEV_USER_KEY = 'jutsu-duel.dev-user';
const DEV_USER: AuthUser = { id: 'dev-user', email: null, username: 'dev_player' };
const DEV_SIGN_IN_AVAILABLE = DEV_TOOLS_ENABLED && !supabase;

function readDevUser(): AuthUser | null {
  if (!DEV_SIGN_IN_AVAILABLE) return null;
  try {
    return localStorage.getItem(DEV_USER_KEY) === '1' ? DEV_USER : null;
  } catch {
    return null;
  }
}

function writeDevUser(signedIn: boolean): void {
  try {
    if (signedIn) localStorage.setItem(DEV_USER_KEY, '1');
    else localStorage.removeItem(DEV_USER_KEY);
  } catch {
    // ignore
  }
}

function toAuthUser(session: Session, username: string | null): AuthUser {
  const metadataUsername: unknown = session.user.user_metadata['username'];
  return {
    id: session.user.id,
    email: session.user.email ?? null,
    username: username ?? (typeof metadataUsername === 'string' ? metadataUsername : null),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readDevUser());
  const [status, setStatus] = useState<AuthStatus>(() =>
    supabase ? 'loading' : readDevUser() ? 'signed-in' : 'signed-out',
  );

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;

    const applySession = async (session: Session | null) => {
      if (!session) {
        if (active) {
          setUser(null);
          setStatus('signed-out');
        }
        return;
      }
      const profile = await fetchProfile(client, session.user.id).catch(() => null);
      if (!active) return;
      setUser(toAuthUser(session, profile?.username ?? null));
      setStatus('signed-in');
    };

    void client.auth.getSession().then(({ data }) => applySession(data.session));
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      // Supabase asks that the callback itself never awaits client calls; defer instead.
      window.setTimeout(() => void applySession(session), 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = requireClient();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw mapSupabaseAuthError(error);
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, username: string): Promise<SignUpResult> => {
      const client = requireClient();
      const name = username.toLowerCase();
      const invalid = validateUsername(name);
      if (invalid) throw new AuthError('username-invalid', invalid);
      if (!(await isUsernameAvailable(client, name))) {
        throw new AuthError('username-taken', 'That username is taken.');
      }
      const { data, error } = await client.auth.signUp({
        email,
        password,
        options: { data: { username: name } },
      });
      if (error) throw mapSupabaseAuthError(error);
      // With email confirmation on, Supabase returns a user with no identities for an address
      // that already exists, rather than an error, to prevent enumeration.
      if (data.user && data.user.identities && data.user.identities.length === 0) {
        throw new AuthError('email-taken', 'An account with this email already exists.');
      }
      return data.session ? { kind: 'signed-in' } : { kind: 'confirm-email', email };
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (!supabase) {
      writeDevUser(false);
      setUser(null);
      setStatus('signed-out');
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw mapSupabaseAuthError(error);
    setUser(null);
    setStatus('signed-out');
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const client = requireClient();
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${PASSWORD_RESET_PATH}`,
    });
    if (error) throw mapSupabaseAuthError(error);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const client = requireClient();
    if (password.length < PASSWORD_MIN_LENGTH) {
      throw new AuthError('weak-password', 'Password is too short.');
    }
    const { error } = await client.auth.updateUser({ password });
    if (error) throw mapSupabaseAuthError(error);
  }, []);

  const devSignIn = useCallback(() => {
    if (!DEV_SIGN_IN_AVAILABLE) return;
    writeDevUser(true);
    setUser(DEV_USER);
    setStatus('signed-in');
  }, []);

  const checkUsername = useCallback((username: string) => {
    const client = requireClient();
    return isUsernameAvailable(client, username);
  }, []);

  const changeUsername = useCallback(
    async (username: string) => {
      const client = requireClient();
      if (!user) throw new AuthError('unknown', 'Not signed in.');
      const name = username.toLowerCase();
      const invalid = validateUsername(name);
      if (invalid) throw new AuthError('username-invalid', invalid);
      await updateUsername(client, user.id, name);
      setUser({ ...user, username: name });
    },
    [user],
  );

  const state = useMemo<AuthState>(
    () => ({
      status,
      user,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
      isUsernameAvailable: checkUsername,
      updateUsername: changeUsername,
      ...(DEV_SIGN_IN_AVAILABLE ? { devSignIn } : {}),
    }),
    [
      status,
      user,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
      checkUsername,
      changeUsername,
      devSignIn,
    ],
  );

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
