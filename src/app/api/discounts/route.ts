import { NextResponse } from "next/server";
import { ensureLocalAdmin, getCurrentUser } from "@/lib/local/auth";
import { newId, nowIso, readDb, writeDb } from "@/lib/local/db";

export async function GET() {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const db = readDb();
  return NextResponse.json({ data: db.student_discounts.filter((d) => d.user_id === user.id) });
}

export async function POST(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const { id, userId, user_id, created_at, ...rest } = body ?? {};
  const row = { id: newId(), user_id: user.id, ...rest, created_at: nowIso() };
  const db = readDb();
  db.student_discounts.push(row);
  writeDb(db);
  return NextResponse.json({ data: db.student_discounts.filter((d) => d.user_id === user.id) });
}

export async function DELETE(req: Request) {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const db = readDb();
  db.student_discounts = db.student_discounts.filter((d) => !(d.id === id && d.user_id === user.id));
  writeDb(db);
  return NextResponse.json({ ok: true });
}
