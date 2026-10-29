import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { AppError, NotFoundError } from "./appErrors.js";
import { formatError } from "./formatError.js";

export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
): void {
  if (!(error instanceof AppError)) {
    request.log.error(error);
  }

  const { statusCode, body } = formatError(error);
  reply.code(statusCode).send(body);
}

export function notFoundHandler(request: FastifyRequest): void {
  throw new NotFoundError(`Route ${request.method}:${request.url} not found`);
}
