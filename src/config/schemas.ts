import { z } from "zod";
import { CONTRACT_STATUSES, PROFILE_TYPES } from "./domain/constants.js";

const signUpFields = z.object({
  userName: z.string().min(3).max(30),
  password: z.string().min(8),
  firstName: z.string(),
  lastName: z.string()
});

export const signUpRequest = z.discriminatedUnion("type", [
  signUpFields.extend({
    type: z.literal("client"),
    profession: z.null().optional()
  }),
  signUpFields.extend({
    type: z.literal("contractor"),
    profession: z.string().trim().min(1)
  })
]);
export const signUpResponse = z.object({
  id: z.uuid(),
  userName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  profession: z.string().nullable(),
  type: z.enum(PROFILE_TYPES),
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

export const logInResponse = z.object({
  token: z.string(),
  expiresIn: z.number().int()
});

export const contractRequest = z.object({
  contractorId: z.uuid(),
  terms: z.string()
});

export const contractResponse = z.object({
  id: z.uuid(),
  terms: z.string(),
  status: z.enum(CONTRACT_STATUSES),
  clientId: z.uuid(),
  contractorId: z.uuid(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

export const listContractsQuery = pageQuery.extend({
  status: z.enum(CONTRACT_STATUSES).optional()
});

export const contractStatusBody = z.object({
  status: z.enum(CONTRACT_STATUSES)
});

const money = z
  .number()
  .positive()
  .refine(
    (amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6,
    "Must have at most 2 decimal places"
  );

export const jobCreationRequest = z.object({
  description: z.string(),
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

export const idParams = z.object({
  id: z.uuid()
});

export const jwtUser = z.object({
  sub: z.uuid(),
  type: z.enum(PROFILE_TYPES)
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

export const contractsPage = pageOf(contractResponse);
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

export type SignUpRequest = z.infer<typeof signUpRequest>;
export type SignUpResponse = z.infer<typeof signUpResponse>;
export type LogInRequest = z.infer<typeof logInRequest>;
export type ProfileResponse = z.infer<typeof profileResponse>;
export type ContractRequest = z.infer<typeof contractRequest>;
export type ContractResponse = z.infer<typeof contractResponse>;
export type PageQuery = z.infer<typeof pageQuery>;
export type ListContractsQuery = z.infer<typeof listContractsQuery>;
export type ContractStatusBody = z.infer<typeof contractStatusBody>;
export type JobCreationRequest = z.infer<typeof jobCreationRequest>;
export type PaymentResponse = z.infer<typeof paymentResponse>;
export type BalanceRequest = z.infer<typeof balanceRequest>;
export type IdParams = z.infer<typeof idParams>;
export type JwtUser = z.infer<typeof jwtUser>;
export type AdminQuery = z.infer<typeof adminQuery>;
export type BestClientsResponse = z.infer<typeof bestClientsResponse>;
