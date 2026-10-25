import "reflect-metadata";
import Fastify from "fastify";
import { Pool } from "pg";
import { env } from "./config/configSchema.js";

const fastify = Fastify({
  logger: true
});

const database = new Pool({
  connectionString: env.DB_URL,
  connectionTimeoutMillis: 2000
});

database.on("error", (error) => {
  fastify.log.error(error, "Unexpected database pool error");
});

fastify.get("/health", async function (_request, reply) {
  try {
    await database.query("SELECT 1");
    reply.code(200).send({ status: "ok" });
  } catch (error) {
    fastify.log.error(error, "Database health check failed");
    reply.code(503).send({ status: "unavailable" });
  }
});

fastify.listen({ host: "0.0.0.0", port: env.SERVER_PORT }, function (err) {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
});
