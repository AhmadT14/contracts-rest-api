import type { FastifyReply, FastifyRequest } from "fastify";

export const authenticate = async (
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> => {
  const authorization = request.headers.authorization;

  if (!authorization) {
    reply.code(401).send({
      message: "Authorization token is required"
    });
    return;
  }

  const [scheme] = authorization.split(" ");

  if (scheme !== "Bearer") {
    reply.code(401).send({
      message: "Invalid authorization header"
    });
    return;
  }

  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({
      message: "Invalid or expired token"
    });
  }
};
