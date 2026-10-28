import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { QueryFailedError } from "typeorm";

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends AppError {
  constructor(
    message: string,
    public readonly code: string = "BAD_REQUEST"
  ) {
    super(message, 400);
  }
}

export class UserNotAuthenticatedError extends AppError {
  constructor(
    message: string,
    public readonly code: string = "UNAUTHORIZED"
  ) {
    super(message, 401);
  }
}

export class UserForbiddenError extends AppError {
  constructor(
    message: string,
    public readonly code: string = "FORBIDDEN"
  ) {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(
    message: string,
    public readonly code: string = "NOT_FOUND"
  ) {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(
    message: string,
    public readonly code: string = "CONFLICT"
  ) {
    super(message, 409);
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(
    message: string,
    public readonly code: string = "UNPROCESSABLE_ENTITY"
  ) {
    super(message, 422);
  }
}

export const isUniqueViolation = (error: unknown): boolean => {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }

  const driverError: unknown = error.driverError;

  return (
    typeof driverError === "object" &&
    driverError !== null &&
    "code" in driverError &&
    driverError.code === "23505"
  );
};

export function errorHandler(
  err: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (err instanceof AppError) {
    reply.code(err.statusCode).send({
      error: {
        code: err.code,
        message: err.message,
        details: {}
      }
    });
    return;
  }

  if (err instanceof ZodError) {
    reply.code(400).send({
      error: {
        code: "INVALID_REQUEST",
        message: err.message,
        details: {}
      }
    });
    return;
  }

  request.log.error(err);

  reply.code(500).send({
    error: {
      code: err.code,
      message: err.message,
      details: {}
    }
  });
}
