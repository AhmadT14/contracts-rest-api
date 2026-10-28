import type { FastifyPluginCallback } from "fastify";
import {
  adminBestClients,
  adminBestProfession
} from "../services/adminService.js";
import { authenticate } from "../middlewares/auth.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";
import { adminQuery } from "../config/schemas.js";

const adminRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.get(
    "/admin/best-profession",
    { schema: { querystring: adminQuery }, onRequest: [authenticate] },
    async (request, reply) => {
      const response = await adminBestProfession(request.user, request.query);
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/admin/best-clients",
    { schema: { querystring: adminQuery }, onRequest: [authenticate] },
    async (request, reply) => {
      const responses = await adminBestClients(request.user, request.query);
      reply.code(200).send({
        data: responses.map((response) => ({
          id: response.id,
          fullName: response.fullName,
          totalPaid: response.totalPaid
        }))
      });
    }
  );
  done();
};
export default adminRoutes;
