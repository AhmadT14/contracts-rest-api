import { randomUUID } from "node:crypto";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { z } from "zod";
import { AppDataSource } from "../../src/db/config.js";
import { buildApp } from "../../src/buildApp.js";
import { Profile } from "../../src/db/entities/Profile.js";
import { Contract } from "../../src/db/entities/Contract.js";
import { Job } from "../../src/db/entities/Job.js";
import { Payments } from "../../src/db/entities/Payments.js";

export type App = FastifyInstance;

export async function createTestApp(): Promise<App> {
  const app = await buildApp({ logger: false });
  await app.ready();
  return app;
}

type ProfileOverrides = Partial<
  Pick<
    Profile,
    "userName" | "firstName" | "lastName" | "profession" | "balance" | "isAdmin"
  >
>;

export async function createProfile(
  type: Profile["type"],
  overrides: ProfileOverrides = {}
): Promise<Profile> {
  return AppDataSource.getRepository(Profile).save({
    userName: `${type}-${randomUUID().slice(0, 8)}`,
    passwordHash: "not-a-real-hash",
    firstName: "Test",
    lastName: type,
    profession: type === "contractor" ? "Programmer" : null,
    type,
    balance: 0,
    isAdmin: false,
    ...overrides
  });
}

export const createClient = (overrides: ProfileOverrides = {}) =>
  createProfile("client", overrides);

export const createContractor = (overrides: ProfileOverrides = {}) =>
  createProfile("contractor", overrides);

export async function createContract(
  client: Profile,
  contractor: Profile,
  status: Contract["status"] = "in_progress"
): Promise<Contract> {
  return AppDataSource.getRepository(Contract).save({
    terms: "Some terms",
    status,
    clientId: client.id,
    contractorId: contractor.id
  });
}

export async function createJob(
  contract: Contract,
  price: number,
  paid: { paymentDate: Date } | null = null
): Promise<Job> {
  return AppDataSource.getRepository(Job).save({
    description: "Some work",
    price,
    contractId: contract.id,
    paid: paid !== null,
    paymentDate: paid?.paymentDate ?? null
  });
}

export async function createPaidJob(
  contract: Contract,
  price: number,
  paidAt: Date
): Promise<Job> {
  const job = await createJob(contract, price, { paymentDate: paidAt });
  await AppDataSource.createQueryBuilder()
    .insert()
    .into(Payments)
    .values({
      jobId: job.id,
      payerId: contract.clientId,
      receiverId: contract.contractorId,
      payment: price,
      status: "completed",
      createdAt: paidAt
    })
    .execute();
  return job;
}

export async function getBalance(profile: Profile): Promise<number> {
  const fresh = await AppDataSource.getRepository(Profile).findOneByOrFail({
    id: profile.id
  });
  return Number(String(fresh.balance));
}

export async function getJob(job: Job): Promise<Job> {
  return AppDataSource.getRepository(Job).findOneByOrFail({ id: job.id });
}

export async function getContract(contract: Contract): Promise<Contract> {
  return AppDataSource.getRepository(Contract).findOneByOrFail({
    id: contract.id
  });
}

export async function totalBalance(): Promise<string> {
  const rows: { total: string }[] = await AppDataSource.query(
    `SELECT COALESCE(SUM("balance"), 0)::text AS total FROM "profile"`
  );
  return rows[0]?.total ?? "0";
}

export function tokenFor(app: App, profile: Profile): string {
  return app.jwt.sign({ sub: profile.id, type: profile.type });
}

export function authHeader(app: App, profile: Profile) {
  return { authorization: `Bearer ${tokenFor(app, profile)}` };
}

export const errorResponse = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown()
  })
});

export const bestProfessionResponse = z.object({
  profession: z.string().nullable(),
  earned: z.number()
});

export function parseBody<T extends z.ZodType>(
  res: LightMyRequestResponse,
  schema: T
): z.infer<T> {
  return schema.parse(res.json());
}

export const errorOf = (res: LightMyRequestResponse) =>
  parseBody(res, errorResponse).error;
