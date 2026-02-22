import { db, jobs as jobsTable, jobTasks } from "@saas-app/db";
import { eq } from "drizzle-orm";
import { JOB_STATUS, JOB_TASK_STATUS } from "@saas-app/shared";
import type { Queue } from "bullmq";

export interface BaseJobData {
  jobId: number;
  jobTaskId: number;
  userId: number;
  retryAttempt?: number;
}

export abstract class BaseProcessor<T extends BaseJobData = BaseJobData> {
  constructor(
    protected readonly jobTask: {
      id: number;
      jobId: number;
      status: string;
    },
    protected readonly options: T,
    protected readonly retryQueue: Queue
  ) {}

  async prepare(): Promise<boolean> {
    const [dbJob] = await db
      .select({ status: jobsTable.status })
      .from(jobsTable)
      .where(eq(jobsTable.id, this.options.jobId))
      .limit(1);

    if (dbJob?.status === JOB_STATUS.CANCELLED) {
      await db
        .update(jobTasks)
        .set({ status: JOB_TASK_STATUS.CANCELLED })
        .where(eq(jobTasks.id, this.jobTask.id));
      return false;
    }

    if (this.jobTask.status === JOB_TASK_STATUS.CANCELLED) return false;

    await db
      .update(jobTasks)
      .set({ status: JOB_TASK_STATUS.IN_PROGRESS, updatedAt: new Date() })
      .where(eq(jobTasks.id, this.jobTask.id));
    return true;
  }

  async complete(): Promise<void> {
    await db
      .update(jobTasks)
      .set({ status: JOB_TASK_STATUS.COMPLETED, updatedAt: new Date() })
      .where(eq(jobTasks.id, this.jobTask.id));
  }

  async fail(): Promise<void> {
    await db
      .update(jobTasks)
      .set({ status: JOB_TASK_STATUS.FAILED, updatedAt: new Date() })
      .where(eq(jobTasks.id, this.jobTask.id));
  }

  async handleError(
    error: { message: string; code?: string },
    retryAttempt = 0
  ): Promise<"retried" | "failed"> {
    const maxRetries = 5;
    if (retryAttempt >= maxRetries) {
      await this.fail();
      return "failed";
    }

    const delay = Math.min(5000 * Math.pow(2, retryAttempt), 60000);
    console.log(
      `[Worker] Retry ${retryAttempt + 1} in ${delay / 1000}s: ${error.message}`
    );

    await db
      .update(jobTasks)
      .set({ status: JOB_TASK_STATUS.PENDING })
      .where(eq(jobTasks.id, this.jobTask.id));

    await this.retryQueue.add(
      "process",
      { ...this.options, retryAttempt: retryAttempt + 1 },
      { delay }
    );
    return "retried";
  }

  abstract process(): Promise<void>;
}
