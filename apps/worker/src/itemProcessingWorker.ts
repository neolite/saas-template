import { Worker, type Job } from "bullmq";
import { db, jobTasks, jobs as jobsTable, items } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { redisConnection, itemProcessingQueue, type ItemProcessingJobData } from "@saas-app/queue";
import { JOB_STATUS, JOB_TASK_STATUS } from "@saas-app/shared";
import { BaseProcessor } from "./BaseProcessor";
import { publishJobStatus } from "./redis";

class ItemProcessor extends BaseProcessor<ItemProcessingJobData> {
  async process(): Promise<void> {
    const ready = await this.prepare();
    if (!ready) return;

    try {
      // Skeleton: actual processing logic goes here
      const [item] = await db
        .select()
        .from(items)
        .where(eq(items.id, this.options.itemId))
        .limit(1);

      if (!item) {
        await this.fail();
        return;
      }

      // Simulate processing — replace with real domain logic
      await db
        .update(jobTasks)
        .set({
          output: { processed: true, itemName: item.name },
          updatedAt: new Date(),
        })
        .where(eq(jobTasks.id, this.jobTask.id));

      await this.complete();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      await this.handleError(
        { message: error.message },
        this.options.retryAttempt ?? 0
      );
    }
  }
}

export function createItemProcessingWorker() {
  const worker = new Worker<ItemProcessingJobData>(
    "item_processing",
    async (job: Job<ItemProcessingJobData>) => {
      const { jobTaskId, jobId } = job.data;

      const [task] = await db
        .select({ id: jobTasks.id, jobId: jobTasks.jobId, status: jobTasks.status })
        .from(jobTasks)
        .where(eq(jobTasks.id, jobTaskId))
        .limit(1);

      if (!task) {
        console.error(`[ItemWorker] JobTask ${jobTaskId} not found`);
        return;
      }

      const processor = new ItemProcessor(task, job.data, itemProcessingQueue);
      await processor.process();

      // Check if all tasks for this job are done
      const [remaining] = await db
        .select({ id: jobTasks.id })
        .from(jobTasks)
        .where(eq(jobTasks.jobId, jobId))
        .limit(1);

      // Simple: check pending/in_progress tasks
      const pendingTasks = await db
        .select({ id: jobTasks.id })
        .from(jobTasks)
        .where(eq(jobTasks.jobId, jobId))
        .limit(100);

      const allDone = pendingTasks.every(
        (t) => t.id === task.id // current task (just completed)
      );

      // For a more robust implementation, query by status
      publishJobStatus(job.data.userId, {
        jobId,
        status: JOB_STATUS.RUNNING,
        jobType: "item_processing",
      });
    },
    { connection: redisConnection, concurrency: 5 }
  );

  worker.on("failed", (job, err) => {
    console.error(`[ItemWorker] Job ${job?.id} failed:`, err.message);
  });

  return worker;
}
