import { Worker, type Job } from "bullmq";
import { redisConnection, type EmailJobData } from "@saas-app/queue";
import { db, jobs as jobsTable, jobTasks, emailDrafts } from "@saas-app/db";
import {
  resend,
  EMAIL_FROM,
  WelcomeEmail,
  VerifyEmail,
  ResetPasswordEmail,
  SubscriptionConfirmationEmail,
} from "@saas-app/email";
import { and, eq, or } from "drizzle-orm";
import { JOB_STATUS, JOB_TASK_STATUS, JOB_TYPE, DRAFT_STATUS } from "@saas-app/shared";
import React from "react";
import { publishJobStatus } from "./redis";

const TEMPLATE_MAP = {
  welcome: (data: Record<string, unknown>) =>
    React.createElement(WelcomeEmail, { email: data.email as string }),
  "verify-email": (data: Record<string, unknown>) =>
    React.createElement(VerifyEmail, { verifyUrl: data.verifyUrl as string }),
  "reset-password": (data: Record<string, unknown>) =>
    React.createElement(ResetPasswordEmail, { resetUrl: data.resetUrl as string }),
  "subscription-confirmation": (data: Record<string, unknown>) =>
    React.createElement(SubscriptionConfirmationEmail, {
      planName: data.planName as string,
      email: data.email as string,
    }),
} as const;

const SUBJECT_MAP: Record<EmailJobData["template"], string> = {
  welcome: "Welcome to SaaS App",
  "verify-email": "Verify your email address",
  "reset-password": "Reset your password",
  "subscription-confirmation": "Subscription confirmed",
  "ai-generated": "", // handled separately before reaching SUBJECT_MAP
};

interface TrackedContext {
  jobId: number;
  jobTaskId: number;
  userId: number;
}

interface SendResult {
  data?: {
    id?: string;
  } | null;
  error?: {
    message?: string;
  } | null;
}

async function beginTrackedJob(data: EmailJobData): Promise<TrackedContext | null> {
  if (!data.jobId || !data.jobTaskId) return null;

  const [dbJob] = await db
    .select({ id: jobsTable.id, userId: jobsTable.userId })
    .from(jobsTable)
    .where(eq(jobsTable.id, data.jobId))
    .limit(1);

  if (!dbJob) {
    console.warn(`[EmailWorker] DB job ${data.jobId} not found`);
    return null;
  }

  const now = new Date();

  await db
    .update(jobsTable)
    .set({
      status: JOB_STATUS.RUNNING,
      startedAt: now,
      updatedAt: now,
    })
    .where(eq(jobsTable.id, dbJob.id));

  await db
    .update(jobTasks)
    .set({
      status: JOB_TASK_STATUS.IN_PROGRESS,
      updatedAt: now,
    })
    .where(and(eq(jobTasks.id, data.jobTaskId), eq(jobTasks.jobId, dbJob.id)));

  publishJobStatus(dbJob.userId, {
    jobId: dbJob.id,
    status: JOB_STATUS.RUNNING,
    jobType: JOB_TYPE.EMAIL_SEND,
    startedAt: now.toISOString(),
  });

  return { jobId: dbJob.id, jobTaskId: data.jobTaskId, userId: dbJob.userId };
}

async function completeTrackedJob(
  context: TrackedContext,
  payload: { to: string; template: EmailJobData["template"]; providerId: string | null }
) {
  const now = new Date();

  await db
    .update(jobTasks)
    .set({
      status: JOB_TASK_STATUS.COMPLETED,
      output: {
        to: payload.to,
        template: payload.template,
        providerId: payload.providerId,
      },
      updatedAt: now,
    })
    .where(
      and(
        eq(jobTasks.id, context.jobTaskId),
        eq(jobTasks.jobId, context.jobId)
      )
    );

  const [pendingTask] = await db
    .select({ id: jobTasks.id })
    .from(jobTasks)
    .where(
      and(
        eq(jobTasks.jobId, context.jobId),
        or(
          eq(jobTasks.status, JOB_TASK_STATUS.PENDING),
          eq(jobTasks.status, JOB_TASK_STATUS.IN_PROGRESS)
        )
      )
    )
    .limit(1);

  if (!pendingTask) {
    await db
      .update(jobsTable)
      .set({
        status: JOB_STATUS.COMPLETED,
        finishedAt: now,
        updatedAt: now,
      })
      .where(eq(jobsTable.id, context.jobId));

    publishJobStatus(context.userId, {
      jobId: context.jobId,
      status: JOB_STATUS.COMPLETED,
      jobType: JOB_TYPE.EMAIL_SEND,
      finishedAt: now.toISOString(),
    });
  }
}

async function failTrackedJob(context: TrackedContext, message: string) {
  const now = new Date();

  await db
    .update(jobTasks)
    .set({
      status: JOB_TASK_STATUS.FAILED,
      output: { error: message },
      updatedAt: now,
    })
    .where(
      and(
        eq(jobTasks.id, context.jobTaskId),
        eq(jobTasks.jobId, context.jobId)
      )
    );

  await db
    .update(jobsTable)
    .set({
      status: JOB_STATUS.FAILED,
      finishedAt: now,
      updatedAt: now,
    })
    .where(eq(jobsTable.id, context.jobId));

  publishJobStatus(context.userId, {
    jobId: context.jobId,
    status: JOB_STATUS.FAILED,
    jobType: JOB_TYPE.EMAIL_SEND,
    finishedAt: now.toISOString(),
  });
}

export function createEmailWorker() {
  const worker = new Worker<EmailJobData>(
    "email",
    async (job: Job<EmailJobData>) => {
      const { to, template, data } = job.data;
      const trackedJob = await beginTrackedJob(job.data);

      // AI-generated email path: send raw HTML directly
      if (template === "ai-generated") {
        const { subject, htmlBody, draftId } = job.data;
        if (!subject || !htmlBody) {
          const error = new Error("ai-generated email requires subject and htmlBody");
          if (trackedJob) await failTrackedJob(trackedJob, error.message);
          throw error;
        }

        try {
          const result = (await resend.emails.send({
            from: EMAIL_FROM,
            to,
            subject,
            html: htmlBody,
          })) as SendResult;

          if (result.error) {
            throw new Error(result.error.message ?? "Email send failed");
          }

          // Update draft status to sent
          if (draftId) {
            const now = new Date();
            await db
              .update(emailDrafts)
              .set({
                status: DRAFT_STATUS.SENT,
                sentAt: now,
                resendMessageId: result.data?.id ?? null,
                updatedAt: now,
              })
              .where(eq(emailDrafts.id, draftId));
          }

          if (trackedJob) {
            await completeTrackedJob(trackedJob, {
              to,
              template,
              providerId: result.data?.id ?? null,
            });
          }

          console.log(`[EmailWorker] Sent ai-generated email to ${to}`);
          return;
        } catch (error) {
          // Mark draft as failed
          if (draftId) {
            await db
              .update(emailDrafts)
              .set({ status: DRAFT_STATUS.FAILED, updatedAt: new Date() })
              .where(eq(emailDrafts.id, draftId));
          }
          if (trackedJob) {
            const message =
              error instanceof Error ? error.message : "Unexpected email worker error";
            await failTrackedJob(trackedJob, message);
          }
          throw error;
        }
      }

      // Standard template email path
      const renderTemplate = TEMPLATE_MAP[template];
      if (!renderTemplate) {
        const error = new Error(`Unknown email template: ${template}`);
        if (trackedJob) {
          await failTrackedJob(trackedJob, error.message);
        }
        throw error;
      }

      try {
        const result = (await resend.emails.send({
          from: EMAIL_FROM,
          to,
          subject: SUBJECT_MAP[template],
          react: renderTemplate(data),
        })) as SendResult;

        if (result.error) {
          throw new Error(result.error.message ?? "Email send failed");
        }

        if (trackedJob) {
          await completeTrackedJob(trackedJob, {
            to,
            template,
            providerId: result.data?.id ?? null,
          });
        }

        console.log(`[EmailWorker] Sent ${template} to ${to}`);
      } catch (error) {
        if (trackedJob) {
          const message =
            error instanceof Error ? error.message : "Unexpected email worker error";
          await failTrackedJob(trackedJob, message);
        }
        throw error;
      }
    },
    { connection: redisConnection, concurrency: 3 }
  );

  worker.on("failed", (job, err) => {
    console.error(`[EmailWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
