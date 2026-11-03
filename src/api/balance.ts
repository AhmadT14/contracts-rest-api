import type { FastifyPluginCallback } from "fastify";
import { deposit } from "../services/balanceService.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import {
  balanceRequest,
  depositResponse,
  errorResponses,
  idParams
} from "../config/schemas.js";

const balanceRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/balances/deposit/:id",
    {
      schema: {
        body: balanceRequest,
        params: idParams,
        response: {
          200: depositResponse,
          ...errorResponses(400, 401, 403, 404, 409)
        }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const newBalance = await deposit(
        request.user,
        request.params.id,
        request.body
      );
      reply
        .code(200)
        .send({ userId: request.user.sub, newBalance: newBalance });
    }
  );
  done();
};
export default balanceRoutes;
