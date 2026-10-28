import type { FastifyPluginCallback } from "fastify";
import {
  createJob,
  getJobs,
  getUnpaidJobs,
  payJob
} from "../services/jobsService.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import {
  jobsCreationRequest,
  paymentResponse,
  query
} from "../config/schemas.js";

const jobsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/contracts/:id/jobs",
    {
      schema: {
        body: jobsCreationRequest,
        params: query
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await createJob(
        request.body,
        request.params,
        request.user
      );
      reply.code(201).send({ response });
    }
  );
  typedFastify.get(
    "/jobs",
    { onRequest: [authenticate] },
    async (request, reply) => {
      const response = await getJobs(request.user);
      reply.code(200).send({ jobs: response });
    }
  );
  typedFastify.get(
    "/jobs/unpaid",
    { onRequest: [authenticate] },
    async (request, reply) => {
      const response = await getUnpaidJobs(request.user);
      reply.code(200).send({ jobs: response });
    }
  );
  typedFastify.post(
    "/jobs/:id/pay",
    {
      schema: { params: query, response: paymentResponse },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await payJob(request.user, request.params);
      reply.code(200).send(response);
    }
  );
  done();
};
export default jobsRoutes;
