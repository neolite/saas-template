import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, campaigns, aiProviders, promptTemplates, jobs, jobTasks } from "@saas-app/db";
import { eq, and } from "drizzle-orm";
import { contentGenerationQueue } from "@saas-app/queue";
import { JOB_TYPE, JOB_STATUS, JOB_TASK_STATUS } from "@saas-app/shared";
import { z } from "zod";

const generateSchema = z.object({
  leadIds: z.array(z.number().int().positive()).min(1).max(500),
});

export async function POST(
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
  const campaignId = parseInt(idParam);
  if (isNaN(campaignId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const parsed = generateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  // Verify campaign ownership and fetch settings
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, campaignId), eq(campaigns.userId, user.id)))
    .limit(1);

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  // Create job + tasks in a transaction, then enqueue
  const result = await db.transaction(async (tx) => {
    const [job] = await tx
      .insert(jobs)
      .values({
        jobType: JOB_TYPE.CONTENT_GENERATION,
        status: JOB_STATUS.PENDING,
        userId: user.id,
      })
      .returning();

    const taskValues = parsed.data.leadIds.map((leadId) => ({
      jobId: job.id,
      status: "pending" as const,
      input: { leadId, campaignId } as Record<string, unknown>,
    }));

    const tasks = await tx.insert(jobTasks).values(taskValues).returning();

    return { job, tasks };
  });

  // Enqueue each task to BullMQ
  const bulkJobs = result.tasks.map((task) => ({
    name: `gen-${result.job.id}-${task.id}`,
    data: {
      jobId: result.job.id,
      jobTaskId: task.id,
      userId: user.id,
      leadId: (task.input as Record<string, unknown>).leadId as number,
      promptTemplateId: campaign.promptTemplateId,
      aiProviderId: campaign.aiProviderId,
      model: campaign.model,
      temperature: parseFloat(campaign.temperature),
      maxTokens: campaign.maxTokens,
      campaignId: campaign.id,
      autoSend: campaign.autoSend,
    },
  }));

  await contentGenerationQueue.addBulk(bulkJobs);

  return NextResponse.json(
    {
      jobId: result.job.id,
      tasksCreated: result.tasks.length,
    },
    { status: 201 }
  );
}
