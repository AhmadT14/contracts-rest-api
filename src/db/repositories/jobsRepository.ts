import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Contract } from "../entities/Contract.js";
import { Profile } from "../entities/Profile.js";
import { Payments } from "../entities/Payments.js";
import type { JobCreationRequest, JwtUser } from "../../config/schemas.js";
import { EntityManager, In, type FindOptionsWhere } from "typeorm";
import { ConflictError } from "../../errors/appErrors.js";
import { ERROR_CODES } from "../../config/domain/constants.js";
import { activeStatus } from "../../config/domain/contractStatus.js";

const getJobRepository = () => AppDataSource.getRepository(Job);

export async function createJob(
  body: JobCreationRequest,
  contractId: string,
  user: JwtUser
) {
  const newJob = new Job();
  newJob.description = body.description;
  newJob.price = body.price;
  newJob.contractId = contractId;

  return AppDataSource.transaction(async (manager) => {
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

export async function findJobs(
  userId: string,
  page: number,
  pageSize: number,
  unpaidOnly = false
) {
  let where: FindOptionsWhere<Job>[];
  if (unpaidOnly) {
    where = [
      { paid: false, contract: { status: activeStatus, clientId: userId } },
      { paid: false, contract: { status: activeStatus, contractorId: userId } }
    ];
  } else {
    where = [
      { contract: { clientId: userId } },
      { contract: { contractorId: userId } }
    ];
  }

  const [jobs, total] = await getJobRepository().findAndCount({
    where,
    order: { createdAt: "DESC", id: "ASC" },
    take: pageSize,
    skip: (page - 1) * pageSize
  });
  return { jobs, total };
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
): Promise<number | null> {
  const result = await manager
    .createQueryBuilder()
    .update(Profile)
    .set({ balance: () => `"balance" - :amount` })
    .where(`id = :id AND "balance" >= :amount`, { id, amount })
    .returning(["balance"])
    .execute();
  if (result.affected !== 1) return null;
  const row = (result.raw as { balance: string }[])[0];
  return Number(row.balance);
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
    amount,
    status: "completed"
  });
}
