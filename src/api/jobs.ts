import type { FastifyPluginCallback } from "fastify";
import { createJob, getJobs, getUnpaidJobs } from "../services/jobsService.js";
import type {} from "../config/schemas.js";
import { authenticate } from "../middlewares/auth.js";
import { UUID } from "node:crypto";

const jobsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  fastify.post<{ Params: { id: UUID } }>(
    "/contracts/:id/jobs",
    { onRequest: [authenticate] },
    async (request, reply) => {
      await createJob(request, reply);
    }
  );
  fastify.get(
    "/jobs",
    { onRequest: [authenticate] },
    async (request, reply) => {
      await getJobs(request, reply);
    }
  );
  fastify.get(
    "/jobs/unpaid",
    { onRequest: [authenticate] },
    async (request, reply) => {
      await getUnpaidJobs(request, reply);
    }
  );

  done();
};
export default jobsRoutes;
