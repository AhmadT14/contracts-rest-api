import type { FastifyPluginCallback } from "fastify";
import {
  changeContractStatus,
  createContract,
  getContract,
  listContracts
} from "../services/contractsService.js";
import {
  contractRequest,
  contractResponse,
  contractsPage,
  contractStatusBody,
  errorResponses,
  idParams,
  listContractsQuery
} from "../config/schemas.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";

const contractsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/contracts",
    {
      schema: {
        body: contractRequest,
        response: {
          201: contractResponse,
          ...errorResponses(400, 401, 403, 404, 409)
        }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await createContract(request.user, request.body);
      reply.code(201).send(response);
    }
  );
  typedFastify.get(
    "/contracts/:id",
    {
      schema: {
        params: idParams,
        response: { 200: contractResponse, ...errorResponses(400, 401, 404) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getContract(request.user, request.params.id);
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/contracts",
    {
      schema: {
        querystring: listContractsQuery,
        response: { 200: contractsPage, ...errorResponses(400, 401) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await listContracts(request.user, request.query);
      reply.code(200).send(response);
    }
  );
  typedFastify.patch(
    "/contracts/:id/status",
    {
      schema: {
        params: idParams,
        body: contractStatusBody,
        response: {
          200: contractStatusBody,
          ...errorResponses(400, 401, 404, 409)
        }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await changeContractStatus(
        request.user,
        request.params.id,
        request.body
      );
      reply.code(200).send({
        status: response
      });
    }
  );
  done();
};

export default contractsRoutes;
