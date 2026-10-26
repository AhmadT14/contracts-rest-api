import type { FastifyPluginCallback } from "fastify";
import { contracts } from "../services/contractsService.js";
import { authenticate } from "../middlewares/auth.js";

const contractsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  fastify.post("/contracts", { onRequest: [authenticate] }, (request, reply) =>
    contracts(request, reply)
  );

  done();
};

export default contractsRoutes;
