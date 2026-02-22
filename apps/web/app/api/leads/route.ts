import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, leads } from "@saas-app/db";
import { eq, count, desc } from "drizzle-orm";
import { z } from "zod";

const createSchema = z.object({
  firstName: z.string().max(255).optional(),
  lastName: z.string().max(255).optional(),
  email: z.string().email().max(255),
  company: z.string().max(255).optional(),
  title: z.string().max(255).optional(),
  source: z.enum(["manual", "apollo", "csv"]).optional().default("manual"),
  tags: z.array(z.string()).optional().default([]),
  score: z.number().int().optional(),
  enrichmentData: z.record(z.unknown()).optional().default({}),
});

export async function GET(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const page = Math.max(1, parseInt(request.nextUrl.searchParams.get("page") ?? "1"));
  const limit = Math.min(100, Math.max(1, parseInt(request.nextUrl.searchParams.get("limit") ?? "50")));
  const offset = (page - 1) * limit;

  const [userLeads, [{ value: total }]] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(eq(leads.userId, user.id))
      .orderBy(desc(leads.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ value: count() })
      .from(leads)
      .where(eq(leads.userId, user.id)),
  ]);

  return NextResponse.json({
    data: userLeads,
    pagination: { page, limit, total },
  });
}

export async function POST(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(leads)
    .values({ ...parsed.data, userId: user.id })
    .returning();

  return NextResponse.json(created, { status: 201 });
}
