"use client";

export type Role = "user" | "admin";

export interface DeviceUser {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: Role;
  currency: string;
  theme: "light" | "dark";
  spending_limit_amount?: number;
  spending_limit_period?: "daily" | "weekly" | "monthly";
  created_at: string;
}

export interface DeviceSession {
  token: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}

export interface DeviceDb {
  users: DeviceUser[];
  sessions: DeviceSession[];
  transactions: any[];
  budgets: any[];
  savings_goals: any[];
  recurring_transactions: any[];
  expense_splits: any[];
  no_spend_challenges: any[];
  student_discounts: any[];
}

const DB_KEY = "spendwise_device_db_v1";
const SESSION_KEY = "spendwise_device_session_v1";

function emptyDb(): DeviceDb {
  return {
    users: [],
    sessions: [],
    transactions: [],
    budgets: [],
    savings_goals: [],
    recurring_transactions: [],
    expense_splits: [],
    no_spend_challenges: [],
    student_discounts: [],
  };
}

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function readDeviceDb(): DeviceDb {
  if (!canUseStorage()) return emptyDb();
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw) as Partial<DeviceDb>;
    return { ...emptyDb(), ...parsed };
  } catch {
    return emptyDb();
  }
}

export function writeDeviceDb(db: DeviceDb) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "id_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function nowIso() {
  return new Date().toISOString();
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

// Lightweight browser-only hash (not for server security; device-local auth).
export async function hashPassword(password: string) {
  const enc = new TextEncoder().encode(password);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyPassword(password: string, hash: string) {
  return (await hashPassword(password)) === hash;
}

export function getSessionToken() {
  if (!canUseStorage()) return null;
  return window.localStorage.getItem(SESSION_KEY);
}

export function setSessionToken(token: string) {
  if (!canUseStorage()) return;
  window.localStorage.setItem(SESSION_KEY, token);
}

export function clearSessionToken() {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(SESSION_KEY);
}

export function ensureDeviceAdmin(db: DeviceDb) {
  if (db.users.length > 0) return db;
  db.users.push({
    id: uid(),
    email: "admin@spendwise.local",
    full_name: "SpendWise Admin",
    password_hash: "", // set async on first ensure
    role: "admin",
    currency: "INR",
    theme: "light",
    created_at: nowIso(),
  });
  return db;
}

export async function ensureDeviceAdminReady() {
  const db = readDeviceDb();
  if (db.users.length === 0) {
    db.users.push({
      id: uid(),
      email: "admin@spendwise.local",
      full_name: "SpendWise Admin",
      password_hash: await hashPassword("SpendWise@123"),
      role: "admin",
      currency: "INR",
      theme: "light",
      created_at: nowIso(),
    });
    writeDeviceDb(db);
    return db;
  }
  // Ensure existing admin has password hash (migration from earlier versions)
  const admin = db.users.find((u) => u.email.toLowerCase() === "admin@spendwise.local");
  if (admin && !admin.password_hash) {
    admin.password_hash = await hashPassword("SpendWise@123");
    writeDeviceDb(db);
  }
  return db;
}

export function getCurrentDeviceUser(): DeviceUser | null {
  const token = getSessionToken();
  if (!token) return null;
  const db = readDeviceDb();
  const session = db.sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    writeDeviceDb(db);
    clearSessionToken();
    return null;
  }
  return db.users.find((u) => u.id === session.user_id) ?? null;
}

export function publicDeviceUser(u: DeviceUser) {
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    role: u.role,
    currency: u.currency,
    theme: u.theme,
    spending_limit_amount: u.spending_limit_amount ?? 0,
    spending_limit_period: u.spending_limit_period ?? "weekly",
    created_at: u.created_at,
  };
}
