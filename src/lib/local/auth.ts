import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { readDb, writeDb, nowIso, type LocalUser } from "./db";

export const SESSION_COOKIE = "spendwise_session";
const SESSION_DAYS = 30;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const actual = Buffer.from(hash, "hex");
  const derived = scryptSync(password, salt, 64);
  if (actual.length !== derived.length) return false;
  return timingSafeEqual(actual, derived);
}

export function createSession(userId: string) {
  const db = readDb();
  const token = randomUUID() + randomUUID().replace(/-/g, "");
  const created = new Date();
  const expires = new Date(created.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const session = {
    token,
    user_id: userId,
    created_at: created.toISOString(),
    expires_at: expires.toISOString(),
  };
  db.sessions.push(session);
  writeDb(db);
  return session;
}

export function deleteSession(token: string) {
  const db = readDb();
  db.sessions = db.sessions.filter((s) => s.token !== token);
  writeDb(db);
}

export function getUserBySessionToken(token: string | undefined | null): LocalUser | null {
  if (!token) return null;
  const db = readDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    writeDb(db);
    return null;
  }
  return db.users.find((u) => u.id === session.user_id) ?? null;
}

export async function getCurrentUser(): Promise<LocalUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    return getUserBySessionToken(token);
  } catch {
    return null;
  }
}

export function getCurrentUserFromRequest(req: NextRequest): LocalUser | null {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  return getUserBySessionToken(token);
}

export function publicUser(user: LocalUser) {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
    currency: user.currency,
    theme: user.theme,
    created_at: user.created_at,
  };
}

export function ensureLocalAdmin() {
  const db = readDb();
  if (db.users.length > 0) return;
  const id = randomUUID();
  db.users.push({
    id,
    email: "admin@spendwise.local",
    full_name: "SpendWise Admin",
    password_hash: hashPassword("SpendWise@123"),
    role: "admin",
    currency: "INR",
    theme: "light",
    created_at: nowIso(),
  });
  writeDb(db);
}
