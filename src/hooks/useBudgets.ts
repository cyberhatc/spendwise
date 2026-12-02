"use client";

import { useCallback, useEffect, useState } from "react";
import type { Budget } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export function useBudgets() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) {
      setBudgets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      setBudgets(db.budgets.filter((b) => b.user_id === dbUser.id) as Budget[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load budgets");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load]);

  const save = useCallback(
    async (input: { id?: string; category: string; monthly_limit: number }) => {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      if (input.id) {
        const idx = db.budgets.findIndex((b) => b.id === input.id && b.user_id === dbUser.id);
        if (idx >= 0) db.budgets[idx] = { ...db.budgets[idx], category: input.category, monthly_limit: input.monthly_limit, updated_at: nowIso() };
      } else {
        db.budgets.push({ id: uid(), user_id: dbUser.id, category: input.category, monthly_limit: input.monthly_limit, created_at: nowIso() });
      }
      writeDeviceDb(db);
      await load();
    },
    [load]
  );

  return { budgets, loading, error, reload: load, save };
}
