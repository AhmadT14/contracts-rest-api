import Fastify, {
  FastifySchema,
  FastifySchemaCompiler,
  FastifySerializerCompiler
} from "fastify";
import fastifyJwt from "@fastify/jwt";
import { Pool } from "pg";
import { env } from "./config/configSchema.js";
import authRoutes from "./api/auth.js";
import contractsRoutes from "./api/contracts.js";
import jobsRoutes from "./api/jobs.js";
import balanceRoutes from "./api/balance.js";
import { errorHandler, notFoundHandler } from "./errors/errorHandler.js";
import {
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider
} from "fastify-type-provider-zod";
import adminRoutes from "./api/admin.js";

type BuildAppOptions = {
  logger?: boolean;
  databaseUrl?: string;
};

export async function buildApp(options: BuildAppOptions = {}) {
  const fastify = Fastify({
    logger: options.logger ?? true
  }).withTypeProvider<ZodTypeProvider>();

  fastify.setValidatorCompiler(
    validatorCompiler as FastifySchemaCompiler<FastifySchema>
  );
  fastify.setSerializerCompiler(
    serializerCompiler as FastifySerializerCompiler<FastifySchema>
  );

  await fastify.register(fastifyJwt, {
    secret: env.JWT_SECRET
  });

  const database = new Pool({
    connectionString: options.databaseUrl ?? env.DB_URL,
    connectionTimeoutMillis: 2000
  });

  database.on("error", (error) => {
    fastify.log.error(error, "Unexpected database pool error");
  });

  fastify.addHook("onClose", async () => {
    await database.end();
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

  fastify.setErrorHandler(errorHandler);
  fastify.setNotFoundHandler(notFoundHandler);
  await fastify.register(authRoutes);
  await fastify.register(contractsRoutes, { prefix: "/contracts" });
  await fastify.register(jobsRoutes);
  await fastify.register(balanceRoutes);
  await fastify.register(adminRoutes);

  return fastify;
}
