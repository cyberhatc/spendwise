"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clearSessionToken,
  ensureDeviceAdminReady,
  getCurrentDeviceUser,
  hashPassword,
  normalizeEmail,
  nowIso,
  publicDeviceUser,
  readDeviceDb,
  setSessionToken,
  uid,
  verifyPassword,
  writeDeviceDb,
} from "@/lib/client/store";

export interface LocalAuthUser {
  id: string;
  email: string;
  created_at: string;
  user_metadata: {
    full_name?: string;
    role?: "user" | "admin";
    currency?: string;
    theme?: "light" | "dark";
    spending_limit_amount?: number;
    spending_limit_period?: "daily" | "weekly" | "monthly";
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
  updateProfile: (patch: { full_name?: string; currency?: string; theme?: "light" | "dark"; spending_limit_amount?: number; spending_limit_period?: "daily" | "weekly" | "monthly" }) => Promise<{ error?: string }>;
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
      spending_limit_amount: u.spending_limit_amount ?? 0,
      spending_limit_period: u.spending_limit_period ?? "weekly",
    },
  };
}

function setDeviceAuthCookie() {
  if (typeof document !== "undefined") document.cookie = "spendwise_device_auth=1; path=/; max-age=2592000; samesite=lax";
}
function clearDeviceAuthCookie() {
  if (typeof document !== "undefined") document.cookie = "spendwise_device_auth=; path=/; max-age=0; samesite=lax";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<LocalAuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await ensureDeviceAdminReady();
      const current = getCurrentDeviceUser();
      if (mounted) {
        if (current) { setDeviceAuthCookie(); setUser(toAuthUser(publicDeviceUser(current))); }
        else { clearDeviceAuthCookie(); setUser(null); }
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await ensureDeviceAdminReady();
    const db = readDeviceDb();
    const e = normalizeEmail(email);
    const found = db.users.find((u) => u.email.toLowerCase() === e);
    if (!found || !(await verifyPassword(password, found.password_hash))) {
      return { error: "Invalid email or password" };
    }
    const token = uid() + uid();
    db.sessions.push({
      token,
      user_id: found.id,
      created_at: nowIso(),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    writeDeviceDb(db);
    setSessionToken(token);
    setDeviceAuthCookie();
    setUser(toAuthUser(publicDeviceUser(found)));
    return {};
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    await ensureDeviceAdminReady();
    const db = readDeviceDb();
    const e = normalizeEmail(email);
    if (db.users.some((u) => u.email.toLowerCase() === e)) return { error: "An account with this email already exists" };
    if (password.length < 8) return { error: "Password must be at least 8 characters" };
    const newUser = {
      id: uid(),
      email: e,
      full_name: fullName.trim() || e.split("@")[0],
      password_hash: await hashPassword(password),
      role: "user" as const,
      currency: "INR",
      theme: "light" as const,
      created_at: nowIso(),
    };
    db.users.push(newUser);
    const token = uid() + uid();
    db.sessions.push({
      token,
      user_id: newUser.id,
      created_at: nowIso(),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    writeDeviceDb(db);
    setSessionToken(token);
    setDeviceAuthCookie();
    setUser(toAuthUser(publicDeviceUser(newUser)));
    return { needsConfirmation: false };
  }, []);

  const signOut = useCallback(async () => {
    const db = readDeviceDb();
    const token = typeof window !== "undefined" ? window.localStorage.getItem("spendwise_device_session_v1") : null;
    if (token) db.sessions = db.sessions.filter((s) => s.token !== token);
    writeDeviceDb(db);
    clearSessionToken();
    clearDeviceAuthCookie();
    setUser(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    await ensureDeviceAdminReady();
    const db = readDeviceDb();
    const exists = db.users.some((u) => u.email.toLowerCase() === normalizeEmail(email));
    if (!exists) return { error: "No account found for that email" };
    return {};
  }, []);

  const resetPassword = useCallback(async (email: string, password: string) => {
    await ensureDeviceAdminReady();
    if (password.length < 8) return { error: "Password must be at least 8 characters" };
    const db = readDeviceDb();
    const idx = db.users.findIndex((u) => u.email.toLowerCase() === normalizeEmail(email));
    if (idx < 0) return { error: "No account found for that email" };
    db.users[idx].password_hash = await hashPassword(password);
    writeDeviceDb(db);
    return {};
  }, []);

  const updateProfile = useCallback(async (patch: { full_name?: string; currency?: string; theme?: "light" | "dark"; spending_limit_amount?: number; spending_limit_period?: "daily" | "weekly" | "monthly" }) => {
    const db = readDeviceDb();
    const current = getCurrentDeviceUser();
    if (!current) return { error: "Not logged in" };
    const idx = db.users.findIndex((u) => u.id === current.id);
    if (idx < 0) return { error: "User not found" };
    db.users[idx] = {
      ...db.users[idx],
      full_name: patch.full_name ?? db.users[idx].full_name,
      currency: patch.currency ?? db.users[idx].currency,
      theme: patch.theme ?? db.users[idx].theme,
      spending_limit_amount: patch.spending_limit_amount ?? db.users[idx].spending_limit_amount,
      spending_limit_period: patch.spending_limit_period ?? db.users[idx].spending_limit_period,
    };
    writeDeviceDb(db);
    setUser(toAuthUser(publicDeviceUser(db.users[idx])));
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
