import type { Profile } from "../db/entities/Profile.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
      type: Profile["type"] | "admin";
    };
    user: {
      sub: string;
      type: Profile["type"] | "admin";
    };
  }
}
