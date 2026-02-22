import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, emailDrafts, leads } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { z } from "zod";

const updateSchema = z.object({
  subject: z.string().max(500).optional(),
  body: z.string().optional(),
});

export async function GET(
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

  const [draft] = await db
    .select({
      id: emailDrafts.id,
      campaignId: emailDrafts.campaignId,
      leadId: emailDrafts.leadId,
      subject: emailDrafts.subject,
      body: emailDrafts.body,
      status: emailDrafts.status,
      generationMeta: emailDrafts.generationMeta,
      reviewedAt: emailDrafts.reviewedAt,
      sentAt: emailDrafts.sentAt,
      resendMessageId: emailDrafts.resendMessageId,
      jobTaskId: emailDrafts.jobTaskId,
      createdAt: emailDrafts.createdAt,
      updatedAt: emailDrafts.updatedAt,
      // Join lead data
      leadFirstName: leads.firstName,
      leadLastName: leads.lastName,
      leadEmail: leads.email,
      leadCompany: leads.company,
      leadTitle: leads.title,
    })
    .from(emailDrafts)
    .innerJoin(leads, eq(emailDrafts.leadId, leads.id))
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (!draft) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(draft);
}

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
    .select({ id: emailDrafts.id, status: emailDrafts.status })
    .from(emailDrafts)
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (existing.status !== "pending") {
    return NextResponse.json(
      { error: "Only pending drafts can be edited" },
      { status: 400 }
    );
  }

  await db
    .update(emailDrafts)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(emailDrafts.id, id));

  const [updated] = await db
    .select()
    .from(emailDrafts)
    .where(eq(emailDrafts.id, id))
    .limit(1);

  return NextResponse.json(updated);
}
