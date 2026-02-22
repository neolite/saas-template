import { Queue } from "bullmq";
import type { ItemProcessingJobData, EmailJobData, ContentGenerationJobData } from "./types";

export const redisConnection = {
  host: process.env.REDIS_HOST ?? "localhost",
  port: parseInt(process.env.REDIS_PORT ?? "6379"),
  password: process.env.REDIS_PASSWORD || undefined,
};

export const itemProcessingQueue = new Queue<ItemProcessingJobData>(
  "item_processing",
  { connection: redisConnection }
);

export const emailQueue = new Queue<EmailJobData>(
  "email",
  { connection: redisConnection }
);

export const contentGenerationQueue = new Queue<ContentGenerationJobData>(
  "content_generation",
  { connection: redisConnection }
);
