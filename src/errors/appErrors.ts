import { ERROR_CODES, type ErrorCode } from "../config/domain/constants.js";

export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: ErrorCode
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, code: ErrorCode = ERROR_CODES.BAD_REQUEST) {
    super(message, 400, code);
  }
}

export class UserNotAuthenticatedError extends AppError {
  constructor(message: string, code: ErrorCode = ERROR_CODES.UNAUTHORIZED) {
    super(message, 401, code);
  }
}

export class UserForbiddenError extends AppError {
  constructor(message: string, code: ErrorCode = ERROR_CODES.FORBIDDEN) {
    super(message, 403, code);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, code: ErrorCode = ERROR_CODES.NOT_FOUND) {
    super(message, 404, code);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code: ErrorCode) {
    super(message, 409, code);
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(
    message: string,
    code: ErrorCode = ERROR_CODES.UNPROCESSABLE_ENTITY
  ) {
    super(message, 422, code);
  }
}
