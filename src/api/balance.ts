import type { FastifyPluginCallback } from "fastify";
import { deposit } from "../services/balanceService.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import {
  balanceRequest,
  depositResponse,
  errorResponses,
  params
} from "../config/schemas.js";

const balanceRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/balances/deposit/:id",
    {
      schema: {
        body: balanceRequest,
        params: params,
        response: {
          200: depositResponse,
          ...errorResponses(400, 401, 403, 404, 409)
        }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await deposit(
        request.body,
        request.user,
        request.params.id
      );
      reply.code(200).send({ userId: request.user.sub, newBalance: response });
    }
  );
  done();
};
export default balanceRoutes;
