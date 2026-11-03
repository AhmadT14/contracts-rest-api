import { env } from "./config/configSchema.js";
import { AppDataSource } from "./db/config.js";
import { buildApp } from "./buildApp.js";

try {
  await AppDataSource.initialize();
} catch (error) {
  console.error(
    `Database unavailable: ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
}

const fastify = await buildApp();

async function shutdown(signal: NodeJS.Signals) {
  fastify.log.info({ signal }, "shutting down");
  try {
    await fastify.close();
    await AppDataSource.destroy();
    process.exit(0);
  } catch (error) {
    fastify.log.error(error, "shutdown failed");
    process.exit(1);
  }
}

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, (received) => void shutdown(received));
}

fastify.listen({ host: "0.0.0.0", port: env.PORT }, function (err) {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
});
