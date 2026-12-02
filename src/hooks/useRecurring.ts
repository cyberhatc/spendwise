"use client";

import { useCallback, useEffect, useState } from "react";
import type { RecurringTransaction } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export function useRecurring() {
  const [items, setItems] = useState<RecurringTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) { setItems([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      setItems(db.recurring_transactions.filter((r) => r.user_id === dbUser.id) as RecurringTransaction[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load recurring"); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (authLoading) return; void load(); }, [authLoading, load]);

  const create = useCallback(async (input: Omit<RecurringTransaction, "id" | "user_id" | "created_at">) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const row = { id: uid(), user_id: dbUser.id, ...input, created_at: nowIso() } as RecurringTransaction;
    db.recurring_transactions.push(row);
    writeDeviceDb(db);
    setItems((prev) => [...prev, row]);
    return row;
  }, []);

  const remove = useCallback(async (id: string) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    db.recurring_transactions = db.recurring_transactions.filter((r) => !(r.id === id && r.user_id === dbUser.id));
    writeDeviceDb(db);
    setItems((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return { items, loading, error, reload: load, create, remove };
}
