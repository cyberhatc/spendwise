import { NextResponse } from "next/server";
import { ensureLocalAdmin, getCurrentUser } from "@/lib/local/auth";
import { newId, nowIso, readDb, writeDb } from "@/lib/local/db";

export async function GET() {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ data: db.budgets.filter((b) => b.user_id === user.id) });
}

export async function POST(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { id, userId, ...rest } = body ?? {};
  const category = String(rest.category ?? "");
  const monthly_limit = Number(rest.monthly_limit);
  if (!category || !Number.isFinite(monthly_limit)) {
    return NextResponse.json({ error: "category and monthly_limit are required" }, { status: 400 });
  }
  const db = readDb();
  if (id) {
    const idx = db.budgets.findIndex((b) => b.id === id && b.user_id === user.id);
    if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
    db.budgets[idx] = { ...db.budgets[idx], category, monthly_limit, updated_at: nowIso() };
    writeDb(db);
    return NextResponse.json({ data: db.budgets[idx] });
  }
  const row = { id: newId(), user_id: user.id, category, monthly_limit, created_at: nowIso() };
  db.budgets.push(row);
  writeDb(db);
  return NextResponse.json({ data: row }, { status: 201 });
}

export async function DELETE(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const db = readDb();
  db.budgets = db.budgets.filter((b) => !(b.id === id && b.user_id === user.id));
  writeDb(db);
  return NextResponse.json({ ok: true });
}
