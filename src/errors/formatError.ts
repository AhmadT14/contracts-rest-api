import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";
import { ZodError } from "zod";
import { AppError } from "./appErrors.js";
import { ERROR_CODES, type ErrorCode } from "../config/domain/constants.js";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  INVALID_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  USERNAME_EXISTS: 409,
  INVALID_CONTRACTOR: 409,
  INVALID_STATUS_CHANGE: 409,
  CONTRACT_TERMINATED: 409,
  JOB_ALREADY_PAID: 409,
  CONTRACT_NOT_ACTIVE: 409,
  INSUFFICIENT_FUNDS: 409,
  DEPOSIT_LIMIT_EXCEEDED: 409,
  INTERNAL_SERVER_ERROR: 500
};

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
      statusCode: STATUS_BY_CODE[error.code],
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
      statusCode: STATUS_BY_CODE.INVALID_REQUEST,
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
    statusCode: STATUS_BY_CODE.INTERNAL_SERVER_ERROR,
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
