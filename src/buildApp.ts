import Fastify, {
  FastifySchema,
  FastifySchemaCompiler,
  FastifySerializerCompiler
} from "fastify";
import fastifyJwt from "@fastify/jwt";
import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUi from "@fastify/swagger-ui";
import { Pool } from "pg";
import { env } from "./config/configSchema.js";
import { healthResponse } from "./config/schemas.js";
import authRoutes from "./api/auth.js";
import contractsRoutes from "./api/contracts.js";
import jobsRoutes from "./api/jobs.js";
import balanceRoutes from "./api/balance.js";
import { errorHandler, notFoundHandler } from "./errors/errorHandler.js";
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  ZodTypeProvider
} from "fastify-type-provider-zod";
import adminRoutes from "./api/admin.js";

type BuildAppOptions = {
  logger?: boolean;
  databaseUrl?: string;
};

export const loggerOptions = {
  redact: { paths: ["err.parameters"], censor: "[Redacted]" }
};

export async function buildApp(options: BuildAppOptions = {}) {
  const fastify = Fastify({
    logger: (options.logger ?? true) ? loggerOptions : false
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

  await fastify.register(fastifySwagger, {
    openapi: {
      info: { title: "Contracts REST API", version: "1.0.0" },
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
        }
      },
      security: [{ bearerAuth: [] }]
    },
    transform: jsonSchemaTransform
  });
  await fastify.register(fastifySwaggerUi, { routePrefix: "/docs" });

  const database = new Pool({
    connectionString: options.databaseUrl ?? env.DATABASE_URL,
    connectionTimeoutMillis: 2000
  });

  database.on("error", (error) => {
    fastify.log.error(error, "Unexpected database pool error");
  });

  fastify.addHook("onClose", async () => {
    await database.end();
  });

  fastify.get(
    "/health",
    {
      schema: {
        security: [],
        response: { 200: healthResponse, 503: healthResponse }
      }
    },
    async function (request, reply) {
      try {
        await database.query("SELECT 1");
        reply.code(200).send({ status: "ok" });
      } catch (error) {
        fastify.log.error(error, "Database health check failed");
        reply.code(503).send({ status: "unavailable" });
      }
    }
  );

  fastify.setErrorHandler(errorHandler);
  fastify.setNotFoundHandler(notFoundHandler);
  await fastify.register(authRoutes);
  await fastify.register(contractsRoutes, { prefix: "/contracts" });
  await fastify.register(jobsRoutes);
  await fastify.register(balanceRoutes);
  await fastify.register(adminRoutes);

  return fastify;
}
