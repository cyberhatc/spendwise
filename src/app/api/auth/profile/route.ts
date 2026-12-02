import { NextResponse } from "next/server";
import { getCurrentUser, publicUser } from "@/lib/local/auth";
import { readDb, writeDb } from "@/lib/local/db";

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const db = readDb();
  const idx = db.users.findIndex((u) => u.id === user.id);
  if (idx < 0) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const current = db.users[idx];
  const next = {
    ...current,
    full_name: typeof body.full_name === "string" ? body.full_name : current.full_name,
    currency: typeof body.currency === "string" ? body.currency : current.currency,
    theme: body.theme === "dark" || body.theme === "light" ? body.theme : current.theme,
  };
  db.users[idx] = next;
  writeDb(db);
  return NextResponse.json({ data: { user: publicUser(next) } });
}
