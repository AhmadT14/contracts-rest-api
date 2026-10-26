import Fastify from "fastify";
import fastifyJwt from "@fastify/jwt";
import { Pool } from "pg";
import { env } from "./config/configSchema.js";
import { AppDataSource } from "./db/config.js";
import authRoutes from "./api/auth.js";
import contractsRoutes from "./api/contracts.js";

const fastify = Fastify({
  logger: true
});

await fastify.register(fastifyJwt, {
  secret: env.JWT_SECRET
});

const database = new Pool({
  connectionString: env.DB_URL,
  connectionTimeoutMillis: 2000
});

await AppDataSource.initialize();

database.on("error", (error) => {
  fastify.log.error(error, "Unexpected database pool error");
});

fastify.get("/health", async function (request, reply) {
  try {
    await database.query("SELECT 1");
    reply.code(200).send({ status: "ok" });
  } catch (error) {
    fastify.log.error(error, "Database health check failed");
    reply.code(503).send({ status: "unavailable" });
  }
});
await fastify.register(authRoutes);
await fastify.register(contractsRoutes);

fastify.listen({ host: "0.0.0.0", port: env.SERVER_PORT }, function (err) {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
});
