import { NextResponse } from "next/server";
import { splitSchema } from "@/lib/validation";
import { ensureLocalAdmin, getCurrentUser } from "@/lib/local/auth";
import { newId, nowIso, readDb, writeDb } from "@/lib/local/db";

export async function GET() {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ data: db.expense_splits.filter((s) => s.user_id === user.id) });
}

export async function POST(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = splitSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid split" }, { status: 400 });
  const row = { id: newId(), user_id: user.id, ...parsed.data, created_at: nowIso() };
  const db = readDb();
  db.expense_splits.push(row);
  writeDb(db);
  return NextResponse.json({ data: row }, { status: 201 });
}

export async function PUT(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { id, ...rest } = body ?? {};
  const parsed = splitSchema.partial().safeParse(rest);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid split" }, { status: 400 });
  const db = readDb();
  const idx = db.expense_splits.findIndex((s) => s.id === id && s.user_id === user.id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.expense_splits[idx] = { ...db.expense_splits[idx], ...parsed.data, updated_at: nowIso() };
  writeDb(db);
  return NextResponse.json({ data: db.expense_splits[idx] });
}

export async function PATCH(req: Request) {
  return PUT(req);
}

export async function DELETE(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const db = readDb();
  db.expense_splits = db.expense_splits.filter((s) => !(s.id === id && s.user_id === user.id));
  writeDb(db);
  return NextResponse.json({ ok: true });
}
