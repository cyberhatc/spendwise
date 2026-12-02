"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export interface LocalAuthUser {
  id: string;
  email: string;
  created_at: string;
  user_metadata: {
    full_name?: string;
    role?: "user" | "admin";
    currency?: string;
    theme?: "light" | "dark";
  };
}

interface AuthContextValue {
  user: LocalAuthUser | null;
  session: { user: LocalAuthUser } | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  resetPassword: (email: string, password: string) => Promise<{ error?: string }>;
  updateProfile: (patch: { full_name?: string; currency?: string; theme?: "light" | "dark" }) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(u: any): LocalAuthUser {
  return {
    id: u.id,
    email: u.email,
    created_at: u.created_at,
    user_metadata: {
      full_name: u.full_name,
      role: u.role,
      currency: u.currency,
      theme: u.theme,
    },
  };
}

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const json = await res.json().catch(() => ({}));
  return { res, json };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<LocalAuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { res, json } = await api("/api/auth/me", { method: "GET" });
        if (!mounted) return;
        if (res.ok && json?.data?.user) setUser(toAuthUser(json.data.user));
        else setUser(null);
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { res, json } = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    if (!res.ok) return { error: json?.error ?? "Login failed" };
    setUser(toAuthUser(json.data.user));
    return {};
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const { res, json } = await api("/api/auth/signup", { method: "POST", body: JSON.stringify({ email, password, full_name: fullName }) });
    if (!res.ok) return { error: json?.error ?? "Signup failed" };
    setUser(toAuthUser(json.data.user));
    return { needsConfirmation: false };
  }, []);

  const signOut = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    // Local offline app: no email link; we validate account exists and let reset-password page handle it.
    const { res, json } = await api("/api/auth/password", { method: "POST", body: JSON.stringify({ email, password: "", checkOnly: true }) });
    // Our password endpoint expects password; for local UX we just return ok and let user reset on next screen.
    if (res.status === 404) return { error: json?.error ?? "No account found" };
    return {};
  }, []);

  const resetPassword = useCallback(async (email: string, password: string) => {
    const { res, json } = await api("/api/auth/password", { method: "POST", body: JSON.stringify({ email, password }) });
    if (!res.ok) return { error: json?.error ?? "Could not reset password" };
    return {};
  }, []);

  const updateProfile = useCallback(async (patch: { full_name?: string; currency?: string; theme?: "light" | "dark" }) => {
    const { res, json } = await api("/api/auth/profile", { method: "PUT", body: JSON.stringify(patch) });
    if (!res.ok) return { error: json?.error ?? "Could not update profile" };
    setUser(toAuthUser(json.data.user));
    return {};
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session: user ? { user } : null,
      loading,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      resetPassword,
      updateProfile,
    }),
    [user, loading, signIn, signUp, signOut, requestPasswordReset, resetPassword, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
