import { NextResponse } from "next/server";
import { createSession, ensureLocalAdmin, normalizeEmail, publicUser, SESSION_COOKIE, verifyPassword } from "@/lib/local/auth";
import { readDb } from "@/lib/local/db";

export async function POST(req: Request) {
  ensureLocalAdmin();
  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(String(body.email ?? ""));
  const password = String(body.password ?? "");
  if (!email || !password) return NextResponse.json({ error: "Email and password are required" }, { status: 400 });

  const db = readDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  const session = createSession(user.id);
  const res = NextResponse.json({ data: { user: publicUser(user) } });
  res.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(session.expires_at),
  });
  return res;
}
