import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db, users } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { UserRole } from "@saas-app/db";

export async function GET() {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Forbidden", { status: 403 });
  }

  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      emailVerifiedAt: users.emailVerifiedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.createdAt);

  return NextResponse.json(allUsers);
}

const updateSchema = z.object({
  userId: z.number(),
  role: z.enum(["user", "admin"]),
});

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Forbidden", { status: 403 });
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  await db
    .update(users)
    .set({ role: parsed.data.role as UserRole, updatedAt: new Date() })
    .where(eq(users.id, parsed.data.userId));

  return NextResponse.json({ ok: true });
}
