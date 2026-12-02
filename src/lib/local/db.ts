import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export type Role = "user" | "admin";

export interface LocalUser {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  role: Role;
  currency: string;
  theme: "light" | "dark";
  created_at: string;
}

export interface LocalSession {
  token: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}

export interface DbShape {
  users: LocalUser[];
  sessions: LocalSession[];
  transactions: any[];
  budgets: any[];
  savings_goals: any[];
  recurring_transactions: any[];
  expense_splits: any[];
  no_spend_challenges: any[];
  student_discounts: any[];
}

function emptyDb(): DbShape {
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

function resolveDbPath(): string {
  const configured = process.env.SPENDWISE_DATA_DIR?.trim();
  const candidates = [
    configured ? path.join(configured, "spendwise.json") : null,
    process.env.VERCEL ? path.join("/tmp", "spendwise", "spendwise.json") : null,
    path.join(process.cwd(), "data", "spendwise.json"),
    path.join("/tmp", "spendwise", "spendwise.json"),
  ].filter(Boolean) as string[];

  for (const candidate of candidates) {
    try {
      const dir = path.dirname(candidate);
      fs.mkdirSync(dir, { recursive: true });
      if (!fs.existsSync(candidate)) fs.writeFileSync(candidate, JSON.stringify(emptyDb(), null, 2), "utf8");
      fs.accessSync(dir, fs.constants.W_OK);
      return candidate;
    } catch {
      // try next candidate
    }
  }
  return path.join("/tmp", "spendwise.json");
}

let cachedDbPath: string | null = null;
function dbPath() {
  if (!cachedDbPath) cachedDbPath = resolveDbPath();
  return cachedDbPath;
}

function ensureDbFile() {
  const p = dbPath();
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(p)) {
    fs.writeFileSync(p, JSON.stringify(emptyDb(), null, 2), "utf8");
  }
}

export function readDb(): DbShape {
  try {
    ensureDbFile();
    const raw = fs.readFileSync(dbPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<DbShape>;
    return { ...emptyDb(), ...parsed };
  } catch {
    const db = emptyDb();
    try { writeDb(db); } catch {}
    return db;
  }
}

export function writeDb(db: DbShape) {
  ensureDbFile();
  const p = dbPath();
  const tmp = `${p}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, p);
}

export function nowIso() {
  return new Date().toISOString();
}

export function newId() {
  return randomUUID();
}

export function table<K extends keyof DbShape>(db: DbShape, key: K): DbShape[K] {
  return db[key];
}
