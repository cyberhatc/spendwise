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

const DB_PATH = path.join(process.cwd(), "data", "spendwise.json");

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

function ensureDbFile() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(emptyDb(), null, 2), "utf8");
  }
}

export function readDb(): DbShape {
  ensureDbFile();
  try {
    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<DbShape>;
    return { ...emptyDb(), ...parsed };
  } catch {
    const db = emptyDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    return db;
  }
}

export function writeDb(db: DbShape) {
  ensureDbFile();
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, DB_PATH);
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
