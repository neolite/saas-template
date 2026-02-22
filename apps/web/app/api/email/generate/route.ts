import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { db, jobs, jobTasks } from "@saas-app/db";
import { emailQueue } from "@saas-app/queue";
import { JOB_STATUS, JOB_TASK_STATUS, JOB_TYPE } from "@saas-app/shared";
import {
  EMAIL_TEMPLATE_DEFINITIONS,
  validateEmailTemplateData,
  type EmailTemplateId,
} from "@saas-app/email/src/templates/registry";
import { eq } from "drizzle-orm";
import { z } from "zod";

const TEMPLATE_IDS = Object.keys(EMAIL_TEMPLATE_DEFINITIONS) as EmailTemplateId[];

const generateSchema = z.object({
  to: z.string().email(),
  templateId: z.string().refine(
    (value): value is EmailTemplateId => TEMPLATE_IDS.includes(value as EmailTemplateId),
    "Unknown template"
  ),
  data: z.record(z.unknown()).optional().default({}),
});

export async function POST(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }

  const parsed = generateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { to, data } = parsed.data;
  const templateId = parsed.data.templateId as EmailTemplateId;

  const templateValidation = validateEmailTemplateData(templateId, data);
  if (!templateValidation.ok) {
    return NextResponse.json({ error: templateValidation.error }, { status: 400 });
  }

  const created = await db.transaction(async (tx) => {
    const [createdJob] = await tx
      .insert(jobs)
      .values({
        jobType: JOB_TYPE.EMAIL_SEND,
        status: JOB_STATUS.PENDING,
        userId: user.id,
      })
      .returning({ id: jobs.id });

    if (!createdJob) {
      throw new Error("Failed to create email job");
    }

    const [createdTask] = await tx
      .insert(jobTasks)
      .values({
        jobId: createdJob.id,
        status: JOB_TASK_STATUS.PENDING,
        input: { to, template: templateId, data },
      })
      .returning({ id: jobTasks.id });

    if (!createdTask) {
      throw new Error("Failed to create email job task");
    }

    return { createdJob, createdTask };
  }).catch(() => null);

  if (!created) {
    return NextResponse.json({ error: "Failed to create email job" }, { status: 500 });
  }

  const { createdJob, createdTask } = created;

  let queuedJobId: string | null = null;
  try {
    const queued = await emailQueue.add(
      "send",
      {
        jobId: createdJob.id,
        jobTaskId: createdTask.id,
        to,
        template: templateId,
        data,
      },
      {
        removeOnComplete: 100,
        removeOnFail: 300,
      }
    );
    queuedJobId = queued.id ? String(queued.id) : null;
  } catch {
    const now = new Date();
    await db
      .update(jobTasks)
      .set({ status: JOB_TASK_STATUS.FAILED, output: { error: "Queue publish failed" }, updatedAt: now })
      .where(eq(jobTasks.id, createdTask.id));
    await db
      .update(jobs)
      .set({ status: JOB_STATUS.FAILED, finishedAt: now, updatedAt: now })
      .where(eq(jobs.id, createdJob.id));

    return NextResponse.json({ error: "Failed to queue email job" }, { status: 500 });
  }

  return NextResponse.json(
    {
      ok: true,
      jobId: createdJob.id,
      jobTaskId: createdTask.id,
      queueJobId: queuedJobId,
      to,
      templateId,
    },
    { status: 202 }
  );
}
