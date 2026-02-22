import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, emailDrafts } from "@saas-app/db";
import { eq, and, desc } from "drizzle-orm";
import type { DraftStatus } from "@saas-app/db";

export async function GET(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const statusParam = request.nextUrl.searchParams.get("status") as DraftStatus | null;
  const campaignIdParam = request.nextUrl.searchParams.get("campaignId");

  const conditions = [eq(emailDrafts.userId, user.id)];
  if (statusParam) {
    conditions.push(eq(emailDrafts.status, statusParam));
  }
  if (campaignIdParam) {
    const campaignId = parseInt(campaignIdParam);
    if (!isNaN(campaignId)) {
      conditions.push(eq(emailDrafts.campaignId, campaignId));
    }
  }

  const drafts = await db
    .select()
    .from(emailDrafts)
    .where(and(...conditions))
    .orderBy(desc(emailDrafts.createdAt));

  return NextResponse.json(drafts);
}
