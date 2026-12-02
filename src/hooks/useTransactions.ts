"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Transaction, TransactionType } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { getCurrentDeviceUser, nowIso, readDeviceDb, uid, writeDeviceDb } from "@/lib/client/store";

export interface TransactionFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  type?: TransactionType | "all";
  month?: string;
}

export interface TransactionResult {
  transactions: Transaction[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

const EMPTY: TransactionResult = { transactions: [], total: 0, page: 1, pageSize: 10, totalPages: 1 };
const TRANSACTIONS_CHANGED_EVENT = "spendwise:transactions-changed";

function notifyTransactionsChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(TRANSACTIONS_CHANGED_EVENT));
}

export function useTransactions(filters: TransactionFilters = {}) {
  const [result, setResult] = useState<TransactionResult>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, loading: authLoading } = useAuth();

  const load = useCallback(async () => {
    if (!user) {
      setResult(EMPTY);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const dbUser = getCurrentDeviceUser();
      if (!dbUser) throw new Error("Not authenticated");
      const db = readDeviceDb();
      let rows = db.transactions.filter((t) => t.user_id === dbUser.id);
      const type = filters.type && filters.type !== "all" ? filters.type : "";
      const category = filters.category && filters.category !== "all" ? filters.category : "";
      const month = filters.month && filters.month !== "all" ? filters.month : "";
      const search = (filters.search ?? "").trim().toLowerCase();
      if (type === "income" || type === "expense") rows = rows.filter((t) => t.type === type);
      if (category) rows = rows.filter((t) => t.category === category);
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) rows = rows.filter((t) => String(t.date).startsWith(month));
      if (search) rows = rows.filter((t) => `${t.description} ${t.category}`.toLowerCase().includes(search));
      rows.sort((a, b) => {
        const d = String(b.date).localeCompare(String(a.date));
        if (d !== 0) return d;
        return String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
      });
      const page = Math.max(1, filters.page ?? 1);
      const pageSize = Math.min(500, Math.max(1, filters.pageSize ?? 10));
      const total = rows.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const start = (page - 1) * pageSize;
      setResult({ transactions: rows.slice(start, start + pageSize) as Transaction[], total, page, pageSize, totalPages });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load transactions");
    } finally {
      setLoading(false);
    }
  }, [user, filters.page, filters.pageSize, filters.search, filters.category, filters.type, filters.month]);

  useEffect(() => {
    if (authLoading) return;
    void load();
  }, [authLoading, load]);

  useEffect(() => {
    const onChange = () => void load();
    window.addEventListener(TRANSACTIONS_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(TRANSACTIONS_CHANGED_EVENT, onChange);
  }, [load]);

  const add = useCallback(async (input: Omit<Transaction, "id" | "user_id" | "created_at">) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const row: Transaction = { id: uid(), user_id: dbUser.id, ...input, created_at: nowIso() };
    db.transactions.push(row);
    writeDeviceDb(db);
    notifyTransactionsChanged();
    return row;
  }, []);

  const update = useCallback(async (id: string, patch: Partial<Transaction>) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    const idx = db.transactions.findIndex((t) => t.id === id && t.user_id === dbUser.id);
    if (idx < 0) throw new Error("Transaction not found");
    db.transactions[idx] = { ...db.transactions[idx], ...patch, updated_at: nowIso() };
    writeDeviceDb(db);
    notifyTransactionsChanged();
  }, []);

  const remove = useCallback(async (id: string) => {
    const dbUser = getCurrentDeviceUser();
    if (!dbUser) throw new Error("Not authenticated");
    const db = readDeviceDb();
    db.transactions = db.transactions.filter((t) => !(t.id === id && t.user_id === dbUser.id));
    writeDeviceDb(db);
    notifyTransactionsChanged();
  }, []);

  return { ...result, loading, error, reload: load, add, update, remove };
}
