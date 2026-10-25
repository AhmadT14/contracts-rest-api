import { z } from "zod";
import type { infer as ZodInfer } from "zod";

export const signUpRequest = z.object({
  userName: z.string().toLowerCase().min(3).max(30),
  password: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  type: z.enum(["client", "contractor"]),
  profession: z.string()
});
export const signUpResponse = z.object({
  id: z.uuid(),
  userName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  profession: z.string().nullable(),
  type: z.enum(["client", "contractor"]),
  balance: z.coerce.number(),
  createdAt: z.coerce.date()
});

export const logInRequest = z.object({
  userName: z.string().toLowerCase().min(3).max(30),
  password: z.string()
});

export const logInReply = z.object({
  token: z.string(),
  expiresIn: z.number().int()
});

export type SignUpResponseSchema = z.infer<typeof signUpResponse>;

export type signUpRequestSchema = ZodInfer<typeof signUpRequest>;

export type logInRequestSchema = ZodInfer<typeof logInRequest>;

export type logInReplySchema = ZodInfer<typeof logInReply>;
