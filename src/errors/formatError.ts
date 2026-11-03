import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";
import { ZodError } from "zod";
import { AppError } from "./appErrors.js";
import { ERROR_CODES } from "../config/domain/constants.js";

export type ErrorBody = {
  error: {
    code: string;
    message: string;
    details: unknown;
  };
};

export type FormattedError = {
  statusCode: number;
  body: ErrorBody;
};

export function formatError(error: unknown): FormattedError {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        error: {
          code: error.code,
          message: error.message,
          details: {}
        }
      }
    };
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    return {
      statusCode: 400,
      body: {
        error: {
          code: ERROR_CODES.INVALID_REQUEST,
          message: "Request validation failed",
          details: error.validation.map((issue) => ({
            path: issue.instancePath,
            message: issue.message
          }))
        }
      }
    };
  }

  if (error instanceof ZodError) {
    return internalError();
  }

  if (isErrorLike(error)) {
    const statusCode = normaliseStatus(error.statusCode);

    return {
      statusCode,
      body: {
        error: {
          code: error.code ?? "ERROR",
          message: statusCode >= 500 ? "Internal Server Error" : error.message,
          details: {}
        }
      }
    };
  }

  return internalError();
}

function internalError(): FormattedError {
  return {
    statusCode: 500,
    body: {
      error: {
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: "Internal Server Error",
        details: {}
      }
    }
  };
}

function normaliseStatus(statusCode: number | undefined): number {
  if (statusCode === undefined || statusCode < 400 || statusCode > 599) {
    return 500;
  }

  return statusCode;
}

type ErrorLike = {
  code?: string;
  statusCode?: number;
  message: string;
};

function isErrorLike(error: unknown): error is ErrorLike {
  if (typeof error !== "object" || error === null || !("message" in error)) {
    return false;
  }

  return typeof error.message === "string";
}
