import { NextResponse } from "next/server";
import { createSession, ensureLocalAdmin, hashPassword, normalizeEmail, publicUser, SESSION_COOKIE } from "@/lib/local/auth";
import { newId, nowIso, readDb, writeDb } from "@/lib/local/db";

export async function POST(req: Request) {
  ensureLocalAdmin();
  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");
  const fullName = String(body.full_name ?? "").trim();
  if (!email || !password) return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });

  const db = readDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 400 });
  }

  const user = {
    id: newId(),
    email,
    full_name: fullName || email.split("@")[0],
    password_hash: hashPassword(password),
    role: "user" as const,
    currency: "INR",
    theme: "light" as const,
    created_at: nowIso(),
  };
  db.users.push(user);
  writeDb(db);

  const session = createSession(user.id);
  const res = NextResponse.json({ data: { user: publicUser(user), needsConfirmation: false } }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(session.expires_at),
  });
  return res;
}
