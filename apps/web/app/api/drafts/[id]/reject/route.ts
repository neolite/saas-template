import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, emailDrafts } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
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
    .select({ id: emailDrafts.id, status: emailDrafts.status })
    .from(emailDrafts)
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (!draft) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (draft.status !== DRAFT_STATUS.PENDING) {
    return NextResponse.json(
      { error: "Only pending drafts can be rejected" },
      { status: 400 }
    );
  }

  await db
    .update(emailDrafts)
    .set({
      status: DRAFT_STATUS.REJECTED,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(emailDrafts.id, id));

  return NextResponse.json({ ok: true, status: DRAFT_STATUS.REJECTED });
}
