import type { FastifyPluginCallback } from "fastify";
import {
  contractsCreation,
  getContractById,
  getContracts,
  updateContractStatus
} from "../services/contractsService.js";
import {
  contractsQuery,
  contractsRequest,
  contractsResponse,
  updateContractStatusRequest
} from "../config/schemas.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";

const contractsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/contracts",
    {
      schema: { body: contractsRequest, response: contractsResponse },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await contractsCreation(request.body, request.user);
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/contracts/:id",
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        response: contractsResponse
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getContractById(request.user, request.params);
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/contracts",
    {
      schema: { querystring: contractsQuery },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getContracts(request.query, request.user);
      reply.code(200).send({ contracts: response });
    }
  );
  typedFastify.patch(
    "/contracts/:id/status",
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        body: updateContractStatusRequest
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await updateContractStatus(
        request.params,
        request.body,
        request.user
      );
      reply.code(200).send({
        status: response
      });
    }
  );
  done();
};

export default contractsRoutes;
