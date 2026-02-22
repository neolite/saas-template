import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, aiProviders } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { encryptApiKey } from "@saas-app/ai";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  baseUrl: z.string().url().max(500).optional(),
  apiKey: z.string().min(1).optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: idParam } = await params;
  const id = parseInt(idParam);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(and(eq(aiProviders.id, id), eq(aiProviders.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name) updates.name = parsed.data.name;
  if (parsed.data.baseUrl) updates.baseUrl = parsed.data.baseUrl;
  if (parsed.data.apiKey) updates.apiKey = encryptApiKey(parsed.data.apiKey);

  await db.update(aiProviders).set(updates).where(eq(aiProviders.id, id));

  const [updated] = await db
    .select({
      id: aiProviders.id,
      name: aiProviders.name,
      baseUrl: aiProviders.baseUrl,
      createdAt: aiProviders.createdAt,
      updatedAt: aiProviders.updatedAt,
    })
    .from(aiProviders)
    .where(eq(aiProviders.id, id))
    .limit(1);

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const { id: idParam } = await params;
  const id = parseInt(idParam);
  if (isNaN(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const [existing] = await db
    .select({ id: aiProviders.id })
    .from(aiProviders)
    .where(and(eq(aiProviders.id, id), eq(aiProviders.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await db.delete(aiProviders).where(eq(aiProviders.id, id));
  return NextResponse.json({ ok: true });
}
