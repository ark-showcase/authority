import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";

const server = app.listen(env.PORT, () => {
  console.log(`Authority listening on ${env.PORT}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully`);
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
    process.exit(0);
  });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    void shutdown(signal);
  });
}
