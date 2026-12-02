"use client";

import { useCallback, useEffect, useState } from "react";
import type { NoSpendChallenge } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export function useChallenges() {
  const [challenges, setChallenges] = useState<NoSpendChallenge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) { setChallenges([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      setChallenges(db.no_spend_challenges.filter((c) => c.user_id === dbUser.id) as NoSpendChallenge[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load challenges"); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (authLoading) return; void load(); }, [authLoading, load]);

  const create = useCallback(async (input: { title: string; target_spend: number; start_date: string; end_date: string }) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const row = { id: uid(), user_id: dbUser.id, spent_amount: 0, is_active: true, ...input, created_at: nowIso() } as NoSpendChallenge;
    db.no_spend_challenges.push(row);
    writeDeviceDb(db);
    setChallenges((prev) => [...prev, row]);
    return row;
  }, []);

  const update = useCallback(async (id: string, patch: Partial<NoSpendChallenge>) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const idx = db.no_spend_challenges.findIndex((c) => c.id === id && c.user_id === dbUser.id);
    if (idx < 0) throw new Error("Challenge not found");
    db.no_spend_challenges[idx] = { ...db.no_spend_challenges[idx], ...patch };
    writeDeviceDb(db);
    setChallenges((prev) => prev.map((c) => (c.id === id ? db.no_spend_challenges[idx] : c)));
  }, []);

  const remove = useCallback(async (id: string) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    db.no_spend_challenges = db.no_spend_challenges.filter((c) => !(c.id === id && c.user_id === dbUser.id));
    writeDeviceDb(db);
    setChallenges((prev) => prev.filter((c) => c.id !== id));
  }, []);

  return { challenges, loading, error, reload: load, create, update, remove };
}
