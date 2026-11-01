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
  errorResponses,
  jobResponse,
  jobsCreationRequest,
  jobsPage,
  paymentResponse,
  params,
  pageQuery
} from "../config/schemas.js";

const jobsRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/contracts/:id/jobs",
    {
      schema: {
        body: jobsCreationRequest,
        params: params,
        response: {
          201: jobResponse,
          ...errorResponses(400, 401, 403, 404, 422)
        }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await createJob(
        request.body,
        request.params,
        request.user
      );
      reply.code(201).send(response);
    }
  );
  typedFastify.get(
    "/jobs",
    {
      schema: {
        querystring: pageQuery,
        response: { 200: jobsPage, ...errorResponses(400, 401) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getJobs(request.user, request.query);
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/jobs/unpaid",
    {
      schema: {
        querystring: pageQuery,
        response: { 200: jobsPage, ...errorResponses(400, 401) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getUnpaidJobs(request.user, request.query);
      reply.code(200).send(response);
    }
  );
  typedFastify.post(
    "/jobs/:id/pay",
    {
      schema: {
        params: params,
        response: {
          200: paymentResponse,
          ...errorResponses(400, 401, 404, 409)
        }
      },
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
