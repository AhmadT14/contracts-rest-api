import { z } from "zod";

export const databaseEnvSchema = z.object({
  DATABASE_URL: z
    .string({ error: "is required" })
    .min(1, "is required")
    .startsWith("postgresql://", "must start with postgresql://")
});
