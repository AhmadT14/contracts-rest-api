import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

export const envSchema = z.object({
  DB_URL: z.preprocess(
    (value) => value ?? "",
    z
      .string()
      .min(1, "DB_URL is required")
      .pipe(z.string().startsWith("postgresql"))
  ),
  SERVER_PORT: z.coerce.number().int().positive(),
  JWT_SECRET: z.string().min(1, "JWT_SECRET is required")
});

const parseResult = envSchema.safeParse(process.env);
if (!parseResult.success) {
  throw new Error(
    `Invalid environment variables: ${JSON.stringify(z.treeifyError(parseResult.error))}`
  );
}

export const env = parseResult.data;
