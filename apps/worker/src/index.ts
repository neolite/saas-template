import Fastify from "fastify";
import { createItemProcessingWorker } from "./itemProcessingWorker";
import { createEmailWorker } from "./emailWorker";
import { createContentGenerationWorker } from "./contentGenerationWorker";

async function main() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? "info",
      transport:
        process.env.NODE_ENV === "development"
          ? { target: "pino-pretty" }
          : undefined,
    },
  });

  app.get("/up", async () => ({ status: "ok", uptime: process.uptime() }));

  await app.ready();

  const workers = [
    createItemProcessingWorker(),
    createEmailWorker(),
    createContentGenerationWorker(),
  ];
  app.log.info(`Started ${workers.length} BullMQ workers`);

  await app.listen({
    port: parseInt(process.env.WORKER_PORT ?? "4000"),
    host: "0.0.0.0",
  });
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
