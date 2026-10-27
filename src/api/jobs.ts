import type { FastifyPluginCallback } from "fastify";
import { createJob } from "../services/jobsService.js";
import type {} from "../config/schemas.js";
import { authenticate } from "../middlewares/auth.js";
import { UUID } from "node:crypto";

const jobsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  fastify.post<{ Params: { id: UUID } }>(
    "/contracts/:id/jobs",
    { onRequest: [authenticate] },
    (request, reply) => {
      createJob(request, reply);
    }
  );

  done();
};
export default jobsRoutes;
