import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, items, subscriptions, plans } from "@saas-app/db";
import { eq, and, count } from "drizzle-orm";
import { SUBSCRIPTION_STATUS } from "@saas-app/shared";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional().default(""),
  metadata: z.record(z.unknown()).optional().default({}),
});

export async function GET() {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const userItems = await db
    .select()
    .from(items)
    .where(eq(items.userId, user.id))
    .orderBy(items.createdAt);

  return NextResponse.json(userItems);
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

  // Check item limit
  const [sub] = await db
    .select({ itemLimit: plans.itemLimit })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(
      and(
        eq(subscriptions.userId, user.id),
        eq(subscriptions.status, SUBSCRIPTION_STATUS.ACTIVE)
      )
    )
    .limit(1);

  const limit = sub?.itemLimit ?? 5;
  if (limit > 0) {
    const [{ value: itemCount }] = await db
      .select({ value: count() })
      .from(items)
      .where(eq(items.userId, user.id));

    if (itemCount >= limit) {
      return NextResponse.json(
        { error: `Item limit reached (${limit}). Upgrade your plan.` },
        { status: 403 }
      );
    }
  }

  const result = await db.insert(items).values({
    ...parsed.data,
    userId: user.id,
  });
  const id = Number((result[0] as unknown as { insertId: string }).insertId);

  const [created] = await db.select().from(items).where(eq(items.id, id)).limit(1);

  return NextResponse.json(created, { status: 201 });
}

export async function PUT(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const id = parseInt(request.nextUrl.searchParams.get("id") ?? "");
  if (isNaN(id)) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const [existing] = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.id, id), eq(items.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db
    .update(items)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(items.id, id));

  const [updated] = await db.select().from(items).where(eq(items.id, id)).limit(1);
  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const id = parseInt(request.nextUrl.searchParams.get("id") ?? "");
  if (isNaN(id)) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const [existing] = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.id, id), eq(items.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.delete(items).where(eq(items.id, id));
  return NextResponse.json({ ok: true });
}
