import type { FastifyPluginCallback } from "fastify";
import {
  contractsCreation,
  getContractById,
  getContracts,
  updateContractStatus
} from "../services/contractsService.js";
import {
  statusQuery,
  contractsRequest,
  contractsPage,
  contractsResponse,
  errorResponses,
  status
} from "../config/schemas.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";

const contractsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/",
    {
      schema: {
        body: contractsRequest,
        response: {
          201: contractsResponse,
          ...errorResponses(400, 401, 403, 404, 409)
        }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await contractsCreation(request.body, request.user);
      reply.code(201).send(response);
    }
  );
  typedFastify.get(
    "/:id",
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        response: { 200: contractsResponse, ...errorResponses(400, 401, 404) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getContractById(request.user, request.params);
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/",
    {
      schema: {
        querystring: statusQuery,
        response: { 200: contractsPage, ...errorResponses(400, 401) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getContracts(request.query, request.user);
      reply.code(200).send(response);
    }
  );
  typedFastify.patch(
    "/:id/status",
    {
      schema: {
        params: z.object({ id: z.uuid() }),
        body: status,
        response: { 200: status, ...errorResponses(400, 401, 404, 409) }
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
