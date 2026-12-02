"use client";

import { useCallback, useEffect, useState } from "react";
import type { ExpenseSplit } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export function useSplits() {
  const [splits, setSplits] = useState<ExpenseSplit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) { setSplits([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      setSplits(db.expense_splits.filter((s) => s.user_id === dbUser.id) as ExpenseSplit[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load splits"); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (authLoading) return; void load(); }, [authLoading, load]);

  const create = useCallback(async (input: Omit<ExpenseSplit, "id" | "user_id" | "created_at">) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const row = { id: uid(), user_id: dbUser.id, ...input, created_at: nowIso() } as ExpenseSplit;
    db.expense_splits.push(row);
    writeDeviceDb(db);
    setSplits((prev) => [row, ...prev]);
    return row;
  }, []);

  const settle = useCallback(async (id: string, status: "settled" | "pending") => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const idx = db.expense_splits.findIndex((s) => s.id === id && s.user_id === dbUser.id);
    if (idx < 0) throw new Error("Split not found");
    db.expense_splits[idx] = { ...db.expense_splits[idx], status, updated_at: nowIso() };
    writeDeviceDb(db);
    setSplits((prev) => prev.map((s) => (s.id === id ? db.expense_splits[idx] : s)));
  }, []);

  const remove = useCallback(async (id: string) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    db.expense_splits = db.expense_splits.filter((s) => !(s.id === id && s.user_id === dbUser.id));
    writeDeviceDb(db);
    setSplits((prev) => prev.filter((s) => s.id !== id));
  }, []);

  return { splits, loading, error, reload: load, create, settle, remove };
}
