import { z } from "zod";
import type { infer as ZodInfer } from "zod";

export const signUpRequest = z.object({
  userName: z.string().min(3).max(30),
  password: z.string().min(8),
  firstName: z.string(),
  lastName: z.string(),
  type: z.enum(["client", "contractor"]),
  profession: z.string().nullable().optional()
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

export const profileResponse = signUpResponse.extend({
  updatedAt: z.coerce.date()
});

export const logInRequest = z.object({
  userName: z.string().min(3).max(30),
  password: z.string()
});

export const logInReply = z.object({
  token: z.string(),
  expiresIn: z.number().int()
});

export const contractsRequest = z.object({
  contractorId: z.string(),
  terms: z.string()
});

export const contractsResponse = z.object({
  id: z.string(),
  terms: z.string(),
  status: z.enum(["new", "inProgress", "terminated"]),
  clientId: z.string(),
  contractorId: z.string(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const statusQuery = z.object({
  status: z.enum(["new", "inProgress", "terminated"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

export const status = z.object({
  status: z.enum(["new", "inProgress", "terminated"])
});

export const jobsCreationRequest = z.object({
  description: z.string(),
  price: z.coerce.number()
});

export const paymentResponse = z.object({
  paymentId: z.string(),
  jobId: z.string(),
  amountPaid: z.coerce.number(),
  payerBalance: z.coerce.number()
});

export const balanceRequest = z.object({
  amount: z.coerce.number()
});

export const params = z.object({
  id: z.uuid()
});

export const user = z.object({
  sub: z.string(),
  type: z.enum(["client", "contractor", "admin"])
});

export const adminQuery = z.object({
  start: z.coerce.date(),
  end: z.coerce.date(),
  limit: z.coerce.number().positive().optional().default(2)
});

export const statusFlow = ["new", "inProgress", "terminated"] as const;

export type signUpResponseSchema = z.infer<typeof signUpResponse>;

export type signUpRequestSchema = ZodInfer<typeof signUpRequest>;

export type logInRequestSchema = ZodInfer<typeof logInRequest>;

export type logInReplySchema = ZodInfer<typeof logInReply>;

export type ProfileResponseSchema = ZodInfer<typeof profileResponse>;

export type contractsRequestSchema = ZodInfer<typeof contractsRequest>;

export type contractsResponseSchema = ZodInfer<typeof contractsResponse>;

export type statusQuerySchema = ZodInfer<typeof statusQuery>;
export type pageQuerySchema = ZodInfer<typeof pageQuery>;

export type ContractStatus = contractsResponseSchema["status"];

export type statusSchema = ZodInfer<typeof status>;

export type jobsCreationRequestSchema = ZodInfer<typeof jobsCreationRequest>;

export type paymentResponseSchema = ZodInfer<typeof paymentResponse>;

export type balanceRequestSchema = ZodInfer<typeof balanceRequest>;

export type BestProfessionRow = {
  profession: string | null;
  earned: string | number;
};

export type BestClientRow = {
  id: string;
  fullName: string;
  totalPaid: string | number;
};

export type paramsSchema = ZodInfer<typeof params>;

export type userSchema = ZodInfer<typeof user>;

export type adminQuerySchema = ZodInfer<typeof adminQuery>;
