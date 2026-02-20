import { NextResponse } from "next/server";
import { lucia } from "@saas-app/db/lucia";
import { getSession } from "@/lib/auth";

export async function POST() {
  const { session } = await getSession();
  if (session) await lucia.invalidateSession(session.id);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(lucia.createBlankSessionCookie());
  return res;
}
