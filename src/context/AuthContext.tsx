"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  resetPassword: (token: string, password: string) => Promise<{ error?: string }>;
  updateProfile: (patch: { full_name?: string; currency?: string; theme?: "light" | "dark" }) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let client: ReturnType<typeof createClient> | null = null;
    let unsubscribe: (() => void) | null = null;

    const init = async () => {
      const c = createClient();
      client = c;
      const { data } = await c.auth.getSession();
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
      const { data: sub } = c.auth.onAuthStateChange((_event, s) => {
        if (!mounted) return;
        setSession(s);
        setUser(s?.user ?? null);
        setLoading(false);
      });
      unsubscribe = () => sub.subscription.unsubscribe();
    };
    void init();

    return () => {
      mounted = false;
      unsubscribe?.();
      void client;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    return { error: error?.message ?? undefined };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${appUrl}/auth/callback?next=/dashboard`,
      },
    });
    return {
      error: error?.message ?? undefined,
      needsConfirmation: !error && !data.session,
    };
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await createClient().auth.signOut();
    if (error) throw new Error(error.message);
    setSession(null);
    setUser(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
    });
    return { error: error?.message ?? undefined };
  }, []);

  const resetPassword = useCallback(async (_token: string, password: string) => {
    const { error } = await createClient().auth.updateUser({ password });
    return { error: error?.message ?? undefined };
  }, []);

  const updateProfile = useCallback(
    async (patch: { full_name?: string; currency?: string; theme?: "light" | "dark" }) => {
      const client = createClient();
      const { data: authData, error } = await client.auth.updateUser({
        data: {
          full_name: patch.full_name,
          currency: patch.currency,
          theme: patch.theme,
        },
      });
      if (error) return { error: error.message };

      const currentUser = authData.user ?? (await client.auth.getUser()).data.user;
      if (currentUser) {
        const profilePatch: Record<string, string> = {};
        if (patch.full_name !== undefined) profilePatch.full_name = patch.full_name;
        if (patch.currency !== undefined) profilePatch.currency = patch.currency;
        if (patch.theme !== undefined) profilePatch.theme = patch.theme;
        if (Object.keys(profilePatch).length > 0) {
          const { error: profileError } = await client
            .from("profiles")
            .update(profilePatch)
            .eq("id", currentUser.id);
          if (profileError) return { error: profileError.message };
        }
      }

      return {};
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resetPassword,
      updateProfile,
    }),
    [user, session, loading, signIn, signUp, signOut, requestPasswordReset, resetPassword, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
