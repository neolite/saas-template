import { Worker, type Job } from "bullmq";
import {
  db,
  jobTasks,
  jobs as jobsTable,
  leads,
  promptTemplates,
  aiProviders,
  emailDrafts,
} from "@saas-app/db";
import { eq } from "drizzle-orm";
import {
  redisConnection,
  contentGenerationQueue,
  emailQueue,
  type ContentGenerationJobData,
} from "@saas-app/queue";
import { JOB_STATUS, JOB_TASK_STATUS, JOB_TYPE, DRAFT_STATUS } from "@saas-app/shared";
import {
  generateEmailContent,
  interpolateTemplate,
  assembleSystemPrompt,
  decryptApiKey,
  AiRateLimitError,
} from "@saas-app/ai";
import { BaseProcessor } from "./BaseProcessor";
import { publishJobStatus } from "./redis";

class ContentGenerationProcessor extends BaseProcessor<ContentGenerationJobData> {
  async process(): Promise<void> {
    const ready = await this.prepare();
    if (!ready) return;

    try {
      // 1. Load lead
      const [lead] = await db
        .select()
        .from(leads)
        .where(eq(leads.id, this.options.leadId))
        .limit(1);

      if (!lead) {
        console.error(`[ContentGen] Lead ${this.options.leadId} not found`);
        await this.fail();
        return;
      }

      // 2. Load prompt template
      const [template] = await db
        .select()
        .from(promptTemplates)
        .where(eq(promptTemplates.id, this.options.promptTemplateId))
        .limit(1);

      if (!template) {
        console.error(`[ContentGen] Template ${this.options.promptTemplateId} not found`);
        await this.fail();
        return;
      }

      // 3. Load AI provider and decrypt key
      const [provider] = await db
        .select()
        .from(aiProviders)
        .where(eq(aiProviders.id, this.options.aiProviderId))
        .limit(1);

      if (!provider) {
        console.error(`[ContentGen] Provider ${this.options.aiProviderId} not found`);
        await this.fail();
        return;
      }

      const apiKey = decryptApiKey(provider.apiKey);

      // 4. Build variables from lead data
      const enrichment = (lead.enrichmentData ?? {}) as Record<string, string>;
      const variables: Record<string, string> = {
        firstName: lead.firstName ?? "",
        lastName: lead.lastName ?? "",
        email: lead.email,
        company: lead.company ?? "",
        title: lead.title ?? "",
        ...enrichment,
      };

      // 5. Assemble prompts
      const systemPrompt = assembleSystemPrompt(template.systemPrompt);
      const userPrompt = interpolateTemplate(template.userPrompt, variables);

      // 6. Generate via AI
      const result = await generateEmailContent({
        baseUrl: provider.baseUrl,
        apiKey,
        model: this.options.model,
        systemPrompt,
        userPrompt,
        temperature: this.options.temperature,
        maxTokens: this.options.maxTokens,
      });

      // 7. Insert email draft
      const draftStatus = this.options.autoSend ? DRAFT_STATUS.APPROVED : DRAFT_STATUS.PENDING;

      const [draft] = await db
        .insert(emailDrafts)
        .values({
          campaignId: this.options.campaignId,
          leadId: this.options.leadId,
          subject: result.subject,
          body: result.body,
          status: draftStatus,
          generationMeta: {
            model: this.options.model,
            promptTokens: result.usage.promptTokens,
            completionTokens: result.usage.completionTokens,
            latencyMs: result.latencyMs,
          },
          jobTaskId: this.options.jobTaskId,
          userId: this.options.userId,
        })
        .returning({ id: emailDrafts.id });

      // 8. If autoSend, enqueue email
      if (this.options.autoSend && draft) {
        await emailQueue.add("send", {
          to: lead.email,
          template: "ai-generated",
          data: {},
          subject: result.subject,
          htmlBody: result.body,
          draftId: draft.id,
        });
      }

      // 9. Record output on job task
      await db
        .update(jobTasks)
        .set({
          output: {
            draftId: draft?.id,
            subject: result.subject,
            model: this.options.model,
            latencyMs: result.latencyMs,
          },
          updatedAt: new Date(),
        })
        .where(eq(jobTasks.id, this.jobTask.id));

      // 10. SSE publish
      publishJobStatus(this.options.userId, {
        jobId: this.options.jobId,
        status: JOB_STATUS.RUNNING,
        jobType: JOB_TYPE.CONTENT_GENERATION,
      });

      await this.complete();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));

      // Rate limit: use provider's retry-after if available
      if (err instanceof AiRateLimitError && err.retryAfterMs) {
        console.log(`[ContentGen] Rate limited, retrying after ${err.retryAfterMs}ms`);
      }

      await this.handleError(
        { message: error.message },
        this.options.retryAttempt ?? 0
      );
    }
  }
}

export function createContentGenerationWorker() {
  const worker = new Worker<ContentGenerationJobData>(
    "content_generation",
    async (job: Job<ContentGenerationJobData>) => {
      const { jobTaskId } = job.data;

      const [task] = await db
        .select({ id: jobTasks.id, jobId: jobTasks.jobId, status: jobTasks.status })
        .from(jobTasks)
        .where(eq(jobTasks.id, jobTaskId))
        .limit(1);

      if (!task) {
        console.error(`[ContentGen] JobTask ${jobTaskId} not found`);
        return;
      }

      const processor = new ContentGenerationProcessor(
        task,
        job.data,
        contentGenerationQueue
      );
      await processor.process();
    },
    { connection: redisConnection, concurrency: 3 }
  );

  worker.on("failed", (job, err) => {
    console.error(`[ContentGen] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
