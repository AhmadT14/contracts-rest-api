import type { FastifyRequest } from "fastify";
import { UserNotAuthenticatedError } from "../errors/appErrors.js";

export const authenticate = async (request: FastifyRequest): Promise<void> => {
  const authorization = request.headers.authorization;

  if (!authorization) {
    throw new UserNotAuthenticatedError("Authorization token is required");
  }

  const [scheme] = authorization.split(" ");

  if (scheme !== "Bearer") {
    throw new UserNotAuthenticatedError("Invalid authorization header");
  }

  try {
    await request.jwtVerify();
  } catch {
    throw new UserNotAuthenticatedError("Invalid or expired token");
  }
};
