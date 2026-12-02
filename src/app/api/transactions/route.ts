import { NextResponse } from "next/server";
import { transactionSchema } from "@/lib/validation";
import { ensureLocalAdmin, getCurrentUser } from "@/lib/local/auth";
import { newId, nowIso, readDb, writeDb } from "@/lib/local/db";
import type { Transaction } from "@/types";

export async function GET(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(500, Math.max(1, parseInt(url.searchParams.get("pageSize") ?? "10", 10) || 10));
  const search = (url.searchParams.get("search") ?? "").trim().toLowerCase();
  const rawCategory = url.searchParams.get("category") ?? "";
  const rawType = url.searchParams.get("type") ?? "";
  const rawMonth = url.searchParams.get("month") ?? "";

  const category = rawCategory === "all" ? "" : rawCategory;
  const type = rawType === "all" ? "" : rawType;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : "";

  const db = readDb();
  let rows = db.transactions.filter((t) => t.user_id === user.id);
  if (type === "income" || type === "expense") rows = rows.filter((t) => t.type === type);
  if (category) rows = rows.filter((t) => t.category === category);
  if (month) rows = rows.filter((t) => String(t.date).startsWith(month));
  if (search) rows = rows.filter((t) => `${t.description} ${t.category}`.toLowerCase().includes(search));
  rows.sort((a, b) => {
    const d = String(b.date).localeCompare(String(a.date));
    if (d !== 0) return d;
    return String(b.created_at ?? "").localeCompare(String(a.created_at ?? ""));
  });

  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  const transactions = rows.slice(start, start + pageSize) as Transaction[];
  return NextResponse.json({ data: { transactions, total, page, pageSize, totalPages } });
}

export async function POST(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = transactionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid transaction" }, { status: 400 });
  const t = parsed.data;
  const row: Transaction = {
    id: newId(),
    user_id: user.id,
    type: t.type,
    amount: t.amount,
    category: t.category,
    description: t.description,
    date: t.date,
    created_at: nowIso(),
  };
  const db = readDb();
  db.transactions.push(row);
  writeDb(db);
  return NextResponse.json({ data: row }, { status: 201 });
}

export async function PUT(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { id, ...rest } = body ?? {};
  const parsed = transactionSchema.safeParse(rest);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid transaction" }, { status: 400 });
  const t = parsed.data;
  const db = readDb();
  const idx = db.transactions.findIndex((x) => x.id === id && x.user_id === user.id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.transactions[idx] = { ...db.transactions[idx], ...t, updated_at: nowIso() };
  writeDb(db);
  return NextResponse.json({ data: db.transactions[idx] });
}

export async function DELETE(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const db = readDb();
  db.transactions = db.transactions.filter((x) => !(x.id === id && x.user_id === user.id));
  writeDb(db);
  return NextResponse.json({ ok: true });
}
