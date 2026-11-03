import { ERROR_CODES, type ErrorCode } from "../config/domain/constants.js";

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: ErrorCode
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, ERROR_CODES.BAD_REQUEST);
  }
}

export class UserNotAuthenticatedError extends AppError {
  constructor(message: string) {
    super(message, ERROR_CODES.UNAUTHORIZED);
  }
}

export class UserForbiddenError extends AppError {
  constructor(message: string) {
    super(message, ERROR_CODES.FORBIDDEN);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, ERROR_CODES.NOT_FOUND);
  }
}

export class ConflictError extends AppError {}
