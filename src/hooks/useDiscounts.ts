"use client";

import { useCallback, useEffect, useState } from "react";
import type { StudentDiscount } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export function useDiscounts() {
  const [discounts, setDiscounts] = useState<StudentDiscount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) { setDiscounts([]); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      setDiscounts(db.student_discounts.filter((d) => d.user_id === dbUser.id) as StudentDiscount[]);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load discounts"); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { if (authLoading) return; void load(); }, [authLoading, load]);

  const create = useCallback(async (input: Omit<StudentDiscount, "id" | "user_id" | "created_at">) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const row = { id: uid(), user_id: dbUser.id, ...input, created_at: nowIso() } as StudentDiscount;
    db.student_discounts.push(row);
    writeDeviceDb(db);
    setDiscounts((prev) => [...prev, row]);
    return row;
  }, []);

  const remove = useCallback(async (id: string) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    db.student_discounts = db.student_discounts.filter((d) => !(d.id === id && d.user_id === dbUser.id));
    writeDeviceDb(db);
    setDiscounts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  return { discounts, loading, error, reload: load, create, remove };
}
