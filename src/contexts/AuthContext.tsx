/* eslint-disable react-refresh/only-export-components -- provider/context modules intentionally export their paired hooks. */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import supabase from '../lib/supabase';
import { api } from '../lib/api';
import type { Profile } from '../lib/types';

type AuthUser = { id: string; email?: string };

type AuthContextValue = {
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  needsProfile: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: AuthUser | null; profile: Profile | null }>('/auth');
      if (!mounted.current) return;
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      if (!mounted.current) return;
      setProfile(null);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted.current) return;
      const nextUser = session?.user
        ? { id: session.user.id, email: session.user.email }
        : null;
      setUser(nextUser);
      if (nextUser) {
        // Do not call Supabase APIs inside onAuthStateChange; defer until its lock is released.
        window.setTimeout(() => {
          if (mounted.current) void refresh();
        }, 0);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted.current = false;
      data.subscription.unsubscribe();
    };
  }, [refresh]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, needsProfile: !!user && !profile?.username, refresh, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
