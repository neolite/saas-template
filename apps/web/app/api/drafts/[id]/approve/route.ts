import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, emailDrafts, leads } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { emailQueue } from "@saas-app/queue";
import { DRAFT_STATUS } from "@saas-app/shared";

export async function POST(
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
    .select()
    .from(emailDrafts)
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (!draft) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (draft.status !== DRAFT_STATUS.PENDING) {
    return NextResponse.json(
      { error: "Only pending drafts can be approved" },
      { status: 400 }
    );
  }

  // Get lead email for sending
  const [lead] = await db
    .select({ email: leads.email })
    .from(leads)
    .where(eq(leads.id, draft.leadId))
    .limit(1);

  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  await db
    .update(emailDrafts)
    .set({
      status: DRAFT_STATUS.APPROVED,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(emailDrafts.id, id));

  // Enqueue for sending
  await emailQueue.add(`send-draft-${id}`, {
    to: lead.email,
    template: "ai-generated",
    subject: draft.subject ?? "",
    htmlBody: draft.body ?? "",
    draftId: draft.id,
    data: {},
  });

  return NextResponse.json({ ok: true, status: DRAFT_STATUS.APPROVED });
}
