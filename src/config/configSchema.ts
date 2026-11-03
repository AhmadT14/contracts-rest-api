import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

export const envSchema = z.object({
  DATABASE_URL: z
    .string({ error: "is required" })
    .min(1, "is required")
    .startsWith("postgresql://", "must start with postgresql://"),
  PORT: z
    .string({ error: "is required" })
    .regex(/^\d+$/, "must be a port number, like 3000")
    .transform(Number),
  JWT_SECRET: z
    .string({ error: "is required" })
    .min(32, "must be at least 32 characters")
});

const parseResult = envSchema.safeParse(process.env);
if (!parseResult.success) {
  const reported = new Set<string>();
  for (const issue of parseResult.error.issues) {
    const name = String(issue.path[0]);
    if (!reported.has(name)) {
      reported.add(name);
      console.error(`${name} ${issue.message}`);
    }
  }
  process.exit(1);
}

export const env = parseResult.data;
