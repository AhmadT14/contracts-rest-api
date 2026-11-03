import { z } from "zod";
import { databaseEnvSchema } from "./databaseEnv.js";
import { parseEnv } from "./parseEnv.js";

const envSchema = databaseEnvSchema.extend({
  PORT: z
    .string({ error: "is required" })
    .regex(/^\d+$/, "must be a port number, like 3000")
    .transform(Number),
  JWT_SECRET: z
    .string({ error: "is required" })
    .min(32, "must be at least 32 characters")
});

export const env = parseEnv(envSchema);
