import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Contract } from "../entities/Contract.js";
import { Profile } from "../entities/Profile.js";
import { Payments } from "../entities/Payments.js";
import type {
  jobsCreationRequestSchema,
  userSchema
} from "../../config/schemas.js";
import { EntityManager, In } from "typeorm";
import { ConflictError } from "../../errors/appErrors.js";
import { ERROR_CODES } from "../../config/domain/constants.js";
const getJobRepository = () => AppDataSource.getRepository(Job);

export async function createJob(
  body: jobsCreationRequestSchema,
  contractId: string,
  user: userSchema
) {
  const newJob = new Job();
  newJob.description = body.description;
  newJob.price = body.price;
  newJob.contractId = contractId;

  return AppDataSource.transaction(async (manager) => {
    await manager.save(newJob);
    const result = await manager.update(
      Contract,
      {
        id: contractId,
        status: In(["new", "in_progress"]),
        clientId: user.sub
      },
      { status: "in_progress" }
    );
    if (result.affected === 0) {
      throw new ConflictError(
        "Contract is not open for new jobs",
        ERROR_CODES.CONTRACT_TERMINATED
      );
    }
    return await manager.save(newJob);
  });
}

export async function findJobs(ids: string[], page: number, pageSize: number) {
  const [jobs, total] = await getJobRepository().findAndCount({
    where: { contractId: In(ids) },
    take: pageSize,
    skip: (page - 1) * pageSize
  });
  return { jobs: jobs, total: total };
}

export async function findUnpaidJobs(
  ids: string[],
  page: number,
  pageSize: number
) {
  const [jobs, total] = await getJobRepository().findAndCount({
    where: { contractId: In(ids), paid: false },
    take: pageSize,
    skip: (page - 1) * pageSize
  });
  return { jobs: jobs, total: total };
}

export async function findJobForClient(jobId: string, userId: string) {
  const job = await getJobRepository().findOne({
    where: {
      id: jobId,
      contract: {
        clientId: userId
      }
    }
  });
  return job;
}

export async function lockJobForClient(
  manager: EntityManager,
  jobId: string,
  clientId: string
) {
  return await manager.findOne(Job, {
    where: { id: jobId, contract: { clientId: clientId } },
    relations: { contract: true },
    lock: { mode: "pessimistic_write", tables: ["job"] }
  });
}

export async function lockProfiles(
  manager: EntityManager,
  contractorId: string,
  clientId: string
) {
  return await manager.find(Profile, {
    where: { id: In([clientId, contractorId]) },
    order: { id: "ASC" },
    lock: { mode: "pessimistic_write" }
  });
}

export async function debitIfSufficient(
  manager: EntityManager,
  id: string,
  amount: number
) {
  const result = await manager
    .createQueryBuilder()
    .update(Profile)
    .set({ balance: () => `"balance" - :amount` })
    .where(`id = :id AND "balance" >= :amount`, { id, amount })
    .execute();
  return result.affected === 1;
}

export async function credit(
  manager: EntityManager,
  id: string,
  amount: number
) {
  await manager.increment(Profile, { id }, "balance", amount);
}

export async function markPaid(manager: EntityManager, jobId: string) {
  await manager.update(
    Job,
    { id: jobId },
    { paid: true, paymentDate: new Date() }
  );
}

export async function insertPayment(
  manager: EntityManager,
  jobId: string,
  payerId: string,
  receiverId: string,
  amount: number
) {
  return await manager.save(Payments, {
    jobId,
    payerId,
    receiverId,
    payment: amount,
    status: "completed"
  });
}

export async function findProfileBalance(manager: EntityManager, id: string) {
  const profile = await manager.findOneByOrFail(Profile, { id });
  return profile.balance;
}
