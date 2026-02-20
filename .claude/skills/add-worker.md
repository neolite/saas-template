# Add Background Worker

Creates a new BullMQ worker with the BaseProcessor pattern.

## Usage
```
/add-worker <worker-name>
```

## Steps

1. Add queue in `packages/queue/src/queues.ts`
2. Add types in `packages/queue/src/types.ts`
3. Create processor in `apps/worker/src/<name>Worker.ts`
4. Register in `apps/worker/src/index.ts`

## Queue Template (`packages/queue/src/queues.ts`)

```typescript
export const myQueue = new Queue<MyJobData>("my_queue", { connection: redisConnection });
```

## Worker Template (`apps/worker/src/myWorker.ts`)

```typescript
import { Worker, Job } from "bullmq";
import { BaseProcessor } from "./BaseProcessor";
import { redisConnection } from "./redis";
import { publishJobStatus } from "./redis";

class MyProcessor extends BaseProcessor<MyJobData, MyResult> {
  async prepare(job: Job<MyJobData>) { /* setup */ }
  async process(job: Job<MyJobData>): Promise<MyResult> { /* main logic */ }
  async complete(job: Job<MyJobData>, result: MyResult) {
    await publishJobStatus(job.data.userId, { jobId: job.id!, status: "completed" });
  }
}

const processor = new MyProcessor();

export const myWorker = new Worker("my_queue", (job) => processor.run(job), {
  connection: redisConnection,
  concurrency: 3,
});
```

## Rules
- Extend `BaseProcessor` for consistent error handling and retry logic
- Publish status via `publishJobStatus()` for SSE updates
- Set appropriate concurrency per worker type
- Register worker in `apps/worker/src/index.ts` Fastify startup
