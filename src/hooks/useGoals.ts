"use client";

import { useCallback, useEffect, useState } from "react";
import type { SavingsGoal } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export function useGoals() {
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) { setGoals([]); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      setGoals(db.savings_goals.filter((g) => g.user_id === dbUser.id) as SavingsGoal[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load goals"); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (authLoading) return; void load(); }, [authLoading, load]);

  const create = useCallback(async (input: { name: string; target_amount: number; saved_amount: number; deadline: string }) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const row = { id: uid(), user_id: dbUser.id, ...input, created_at: nowIso() } as SavingsGoal;
    db.savings_goals.push(row);
    writeDeviceDb(db);
    setGoals((prev) => [...prev, row]);
    return row;
  }, []);

  const update = useCallback(async (id: string, patch: Partial<SavingsGoal>) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const idx = db.savings_goals.findIndex((g) => g.id === id && g.user_id === dbUser.id);
    if (idx < 0) throw new Error("Goal not found");
    db.savings_goals[idx] = { ...db.savings_goals[idx], ...patch };
    writeDeviceDb(db);
    setGoals((prev) => prev.map((g) => (g.id === id ? db.savings_goals[idx] : g)));
  }, []);

  const remove = useCallback(async (id: string) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    db.savings_goals = db.savings_goals.filter((g) => !(g.id === id && g.user_id === dbUser.id));
    writeDeviceDb(db);
    setGoals((prev) => prev.filter((g) => g.id !== id));
  }, []);

  return { goals, loading, error, reload: load, create, update, remove };
}
