import { NextResponse } from "next/server";
import { getCurrentUser, hashPassword, normalizeEmail } from "@/lib/local/auth";
import { readDb, writeDb } from "@/lib/local/db";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");
  const checkOnly = Boolean(body.checkOnly);

  const db = readDb();

  if (checkOnly) {
    if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });
    const exists = db.users.some((u) => u.email.toLowerCase() === email);
    if (!exists) return NextResponse.json({ error: "No account found for that email" }, { status: 404 });
    return NextResponse.json({ ok: true });
  }

  if (!password || password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }

  // If logged in, allow direct password change. If not, allow local reset by email (offline device).
  const current = await getCurrentUser();
  if (current) {
    const idx = db.users.findIndex((u) => u.id === current.id);
    if (idx >= 0) db.users[idx].password_hash = hashPassword(password);
    writeDb(db);
    return NextResponse.json({ ok: true });
  }

  if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });
  const idx = db.users.findIndex((u) => u.email.toLowerCase() === email);
  if (idx < 0) return NextResponse.json({ error: "No account found for that email" }, { status: 404 });
  db.users[idx].password_hash = hashPassword(password);
  writeDb(db);
  return NextResponse.json({ ok: true });
}
