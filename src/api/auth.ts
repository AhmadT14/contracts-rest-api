import type { FastifyPluginCallback } from "fastify";
import { signUp, logIn, getProfile } from "../services/authService.js";
import { authenticate } from "../middlewares/auth.js";
import {
  errorResponses,
  logInResponse,
  logInRequest,
  profileResponse,
  signUpRequest,
  signUpResponse
} from "../config/schemas.js";
import { ZodTypeProvider } from "fastify-type-provider-zod";

const authRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  const typedFastify = fastify.withTypeProvider<ZodTypeProvider>();

  typedFastify.post(
    "/signup",
    {
      schema: {
        security: [],
        body: signUpRequest,
        response: { 201: signUpResponse, ...errorResponses(400, 409) }
      }
    },
    async (request, reply) => {
      const response = await signUp(request.body);
      reply.code(201).send(response);
    }
  );
  typedFastify.post(
    "/login",
    {
      schema: {
        security: [],
        body: logInRequest,
        response: { 200: logInResponse, ...errorResponses(400, 401) }
      }
    },
    async (request, reply) => {
      const { sub, type } = await logIn(request.body);
      const token = request.server.jwt.sign({ sub, type }, { expiresIn: "1h" });
      const response = logInResponse.parse({
        token,
        expiresIn: 3600
      });
      reply.code(200).send(response);
    }
  );
  typedFastify.get(
    "/profile",
    {
      schema: {
        response: { 200: profileResponse, ...errorResponses(401, 404) }
      },
      onRequest: [authenticate]
    },
    async (request, reply) => {
      const response = await getProfile(request.user);
      reply.code(200).send(response);
    }
  );

  done();
};

export default authRoutes;
