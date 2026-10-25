import type { Profile } from "../db/entities/Profile.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
      type: Profile["type"];
    };
    user: {
      sub: string;
      type: Profile["type"];
    };
  }
}
