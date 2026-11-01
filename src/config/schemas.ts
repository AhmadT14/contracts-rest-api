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
  contractorId: z.uuid(),
  terms: z.string()
});

export const contractsResponse = z.object({
  id: z.uuid(),
  terms: z.string(),
  status: z.enum(["new", "inProgress", "terminated"]),
  clientId: z.uuid(),
  contractorId: z.uuid(),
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

// A positive amount with at most 2 decimals. Checked on the cent value because
// floats can't hold most decimals exactly (10.01 * 100 = 1000.9999999999999).
const money = z.coerce
  .number()
  .positive()
  .refine(
    (amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6,
    "Must have at most 2 decimal places"
  );

export const jobsCreationRequest = z.object({
  description: z.string(),
  // job.price is NUMERIC(8,2)
  price: money.refine((price) => price <= 999_999.99, "Price is too large")
});

export const paymentResponse = z.object({
  paymentId: z.uuid(),
  jobId: z.uuid(),
  amountPaid: z.coerce.number(),
  payerBalance: z.coerce.number()
});

export const balanceRequest = z.object({
  amount: money
});

export const params = z.object({
  id: z.uuid()
});

export const user = z.object({
  sub: z.uuid(),
  type: z.enum(["client", "contractor"])
});

const day = z.iso.date().transform((value) => new Date(value));

export const adminQuery = z
  .object({
    start: day,
    end: day,
    limit: z.coerce.number().int().positive().max(100).default(2)
  })
  .refine((query) => query.start <= query.end, {
    message: "start must not be after end",
    path: ["start"]
  });

export const bestClientsResponse = z.array(
  z.object({
    id: z.uuid(),
    fullName: z.string(),
    totalPaid: z.coerce.number()
  })
);

export const jobResponse = z.object({
  id: z.uuid(),
  description: z.string(),
  price: z.coerce.number(),
  paid: z.boolean(),
  paymentDate: z.coerce.date().nullable(),
  contractId: z.uuid(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int()
  });

export const contractsPage = pageOf(contractsResponse);
export const jobsPage = pageOf(jobResponse);

export const depositResponse = z.object({
  userId: z.uuid(),
  newBalance: z.coerce.number()
});

export const bestProfessionResponse = z.object({
  profession: z.string().nullable(),
  earned: z.coerce.number()
});

export const healthResponse = z.object({
  status: z.enum(["ok", "unavailable"])
});

export const errorResponse = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown()
  })
});

export const errorResponses = <const C extends readonly number[]>(
  ...codes: C
) =>
  Object.fromEntries(
    [...codes, 500].map((code) => [code, errorResponse])
  ) as Record<C[number] | 500, typeof errorResponse>;

export const activeStatus = "inProgress" satisfies ContractStatus;

export const allowedTransitions: Record<
  ContractStatus,
  readonly ContractStatus[]
> = {
  new: ["inProgress", "terminated"],
  inProgress: ["terminated"],
  terminated: []
};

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
  totalPaid: number;
};

export type paramsSchema = ZodInfer<typeof params>;

export type userSchema = ZodInfer<typeof user>;

export type adminQuerySchema = ZodInfer<typeof adminQuery>;

export type bestClientsResponseSchema = ZodInfer<typeof bestClientsResponse>;
