import { NextResponse } from "next/server";
import { ensureLocalAdmin, getCurrentUser, publicUser } from "@/lib/local/auth";

export async function GET() {
  ensureLocalAdmin();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ data: { user: null } });
  return NextResponse.json({ data: { user: publicUser(user) } });
}
