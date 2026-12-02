import { NextResponse } from "next/server";
import { savingsGoalSchema } from "@/lib/validation";
import { ensureLocalAdmin, getCurrentUser } from "@/lib/local/auth";
import { newId, nowIso, readDb, writeDb } from "@/lib/local/db";

export async function GET() {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ data: db.savings_goals.filter((g) => g.user_id === user.id) });
}

export async function POST(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const parsed = savingsGoalSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid goal" }, { status: 400 });
  const row = { id: newId(), user_id: user.id, ...parsed.data, created_at: nowIso() };
  const db = readDb();
  db.savings_goals.push(row);
  writeDb(db);
  return NextResponse.json({ data: row }, { status: 201 });
}

export async function PUT(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { id, userId, ...rest } = body ?? {};
  const parsed = savingsGoalSchema.partial().safeParse(rest);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid goal" }, { status: 400 });
  const db = readDb();
  const idx = db.savings_goals.findIndex((g) => g.id === id && g.user_id === user.id);
  if (idx < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  db.savings_goals[idx] = { ...db.savings_goals[idx], ...parsed.data };
  writeDb(db);
  return NextResponse.json({ data: db.savings_goals[idx] });
}

export async function DELETE(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const db = readDb();
  db.savings_goals = db.savings_goals.filter((g) => !(g.id === id && g.user_id === user.id));
  writeDb(db);
  return NextResponse.json({ ok: true });
}
