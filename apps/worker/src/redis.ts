import Redis from "ioredis";

export const publisher = new Redis({
  host: process.env.REDIS_HOST ?? "localhost",
  port: parseInt(process.env.REDIS_PORT ?? "6379"),
  password: process.env.REDIS_PASSWORD || undefined,
  lazyConnect: false,
});

export interface JobStatusPayload {
  jobId: number;
  status: string;
  jobType?: string;
  startedAt?: string;
  finishedAt?: string;
}

/** Publishes job status update — Next.js SSE subscribes and delivers to client */
export function publishJobStatus(userId: number, data: JobStatusPayload): void {
  const channel = `job:status:${userId}`;
  const payload = JSON.stringify({ userId, jobs: [data] });
  publisher.publish(channel, payload).catch((err: Error) => {
    console.error(`[Redis] publish error on ${channel}:`, err.message);
  });
}
