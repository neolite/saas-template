import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, emailDrafts, campaigns, jobs, jobTasks } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { contentGenerationQueue } from "@saas-app/queue";
import { DRAFT_STATUS, JOB_TYPE, JOB_STATUS, JOB_TASK_STATUS } from "@saas-app/shared";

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

  if (draft.status !== DRAFT_STATUS.PENDING && draft.status !== DRAFT_STATUS.REJECTED) {
    return NextResponse.json(
      { error: "Only pending or rejected drafts can be regenerated" },
      { status: 400 }
    );
  }

  // Fetch campaign settings
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, draft.campaignId))
    .limit(1);

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  // Reject old draft + create new generation job in transaction
  const result = await db.transaction(async (tx) => {
    // Mark old draft as rejected
    await tx
      .update(emailDrafts)
      .set({
        status: DRAFT_STATUS.REJECTED,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(emailDrafts.id, id));

    // Create new job + task
    const [job] = await tx
      .insert(jobs)
      .values({
        jobType: JOB_TYPE.CONTENT_GENERATION,
        status: JOB_STATUS.PENDING,
        userId: user.id,
      })
      .returning();

    const [task] = await tx
      .insert(jobTasks)
      .values({
        jobId: job.id,
        status: JOB_TASK_STATUS.PENDING,
        input: { leadId: draft.leadId, campaignId: draft.campaignId },
      })
      .returning();

    return { job, task };
  });

  // Enqueue for generation
  await contentGenerationQueue.add(`regen-${result.job.id}-${result.task.id}`, {
    jobId: result.job.id,
    jobTaskId: result.task.id,
    userId: user.id,
    leadId: draft.leadId,
    promptTemplateId: campaign.promptTemplateId,
    aiProviderId: campaign.aiProviderId,
    model: campaign.model,
    temperature: parseFloat(campaign.temperature),
    maxTokens: campaign.maxTokens,
    campaignId: campaign.id,
    autoSend: campaign.autoSend,
  });

  return NextResponse.json(
    {
      ok: true,
      jobId: result.job.id,
      previousDraftRejected: true,
    },
    { status: 201 }
  );
}
