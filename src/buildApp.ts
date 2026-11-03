import Fastify, {
  FastifySchema,
  FastifySchemaCompiler,
  FastifySerializerCompiler
} from "fastify";
import fastifyJwt from "@fastify/jwt";
import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUi from "@fastify/swagger-ui";
import { env } from "./config/configSchema.js";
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
import { AppDataSource } from "./db/config.js";

type BuildAppOptions = {
  logger?: boolean;
};

export const loggerOptions = {
  redact: { paths: ["err.parameters"], censor: "[Redacted]" }
};

export async function buildApp(options: BuildAppOptions = {}) {
  const fastify = Fastify({
    logger: (options.logger ?? true) ? loggerOptions : false,
    requestTimeout: 30000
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

  fastify.get("/health", async (_req, reply) => {
    try {
      await AppDataSource.query("SELECT 1");
      return { status: "ok" };
    } catch {
      return reply.code(503).send({ status: "unavailable" });
    }
  });

  fastify.setErrorHandler(errorHandler);
  fastify.setNotFoundHandler(notFoundHandler);
  await fastify.register(authRoutes);
  await fastify.register(contractsRoutes);
  await fastify.register(jobsRoutes);
  await fastify.register(balanceRoutes);
  await fastify.register(adminRoutes);

  return fastify;
}
