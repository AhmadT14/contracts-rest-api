import type { FastifyPluginCallback } from "fastify";
import { signUp, logIn, profile } from "../services/authService.js";
import { authenticate } from "../middlewares/auth.js";

const authRoutes: FastifyPluginCallback = (fastify, _options, done) => {
  fastify.post("/signup", (request, reply) => signUp(request, reply));
  fastify.post("/login", (request, reply) => logIn(request, reply));
  fastify.get(
    "/profile",
    {
      preHandler: (request, reply) => authenticate(request, reply)
    },
    (request, reply) => profile(request, reply)
  );

  done();
};

export default authRoutes;
