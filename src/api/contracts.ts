import type { FastifyPluginCallback } from "fastify";
import {
  contractsCreation,
  getContractById,
  getContracts,
  updateContractStatus
} from "../services/contractsService.js";
import type { contractsQuerySchema } from "../config/schemas.js";
import { authenticate } from "../middlewares/auth.js";
import { UUID } from "node:crypto";

const contractsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  fastify.post("/contracts", { onRequest: [authenticate] }, (request, reply) =>
    contractsCreation(request, reply)
  );
  fastify.get<{ Params: { id: UUID } }>(
    "/contracts/:id",
    { onRequest: [authenticate] },
    (request, reply) => getContractById(request, reply)
  );
  fastify.get<{ Querystring: contractsQuerySchema }>(
    "/contracts",
    { onRequest: [authenticate] },
    (request, reply) => getContracts(request, reply)
  );
  fastify.patch<{ Params: { id: UUID } }>(
    "/contracts/:id/status",
    { onRequest: [authenticate] },
    (request, reply) => updateContractStatus(request, reply)
  );

  done();
};

export default contractsRoutes;
