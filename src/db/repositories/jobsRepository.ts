import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Contract } from "../entities/Contract.js";
import { Profile } from "../entities/Profile.js";
import { Payments } from "../entities/Payments.js";
import type {
  jobsCreationRequestSchema,
  paymentResponseSchema,
  userSchema
} from "../../config/schemas.js";
import { In } from "typeorm";
import { activeStatus } from "../../config/schemas.js";
import {
  ConflictError,
  NotFoundError,
  UnprocessableEntityError
} from "../../errors/appErrors.js";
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
      { id: contractId, status: In(["new", "inProgress"]), clientId: user.sub },
      { status: "inProgress" }
    );
    if (result.affected === 0) {
      throw new UnprocessableEntityError("Contract is not open for new jobs");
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

export async function payJob(
  jobId: string,
  userId: string
): Promise<paymentResponseSchema> {
  return await AppDataSource.transaction(async (manager) => {
    const job = await manager.findOne(Job, {
      where: { id: jobId, contract: { clientId: userId } },
      relations: { contract: true },
      lock: { mode: "pessimistic_write", tables: ["job"] }
    });

    if (!job) throw new NotFoundError("Job not found");
    if (job.paid)
      throw new ConflictError("Job already paid", "JOB_ALREADY_PAID");
    if (job.contract.status !== activeStatus)
      throw new ConflictError(
        `Contract is ${job.contract.status}, not ${activeStatus}`,
        "CONTRACT_NOT_ACTIVE"
      );

    const { clientId, contractorId } = job.contract;

    const profiles = await manager.find(Profile, {
      where: { id: In([clientId, contractorId]) },
      order: { id: "ASC" },
      lock: { mode: "pessimistic_write" }
    });
    const payer = profiles.find((p) => p.id === clientId);
    const receiver = profiles.find((p) => p.id === contractorId);
    if (!payer || !receiver)
      throw new NotFoundError("Payment profile not found");

    const debit = await manager
      .createQueryBuilder()
      .update(Profile)
      .set({ balance: () => `"balance" - :price` })
      .where(`id = :id AND "balance" >= :price`, {
        id: payer.id,
        price: job.price
      })
      .execute();
    if (!debit.affected)
      throw new ConflictError("Insufficient funds", "INSUFFICIENT_FUNDS");

    await manager.increment(Profile, { id: receiver.id }, "balance", job.price);

    await manager.update(
      Job,
      { id: job.id },
      { paid: true, paymentDate: new Date() }
    );

    const payment = await manager.save(Payments, {
      jobId: job.id,
      payerId: payer.id,
      receiverId: receiver.id,
      payment: job.price,
      status: "completed"
    });

    const updatedPayer = await manager.findOneByOrFail(Profile, {
      id: payer.id
    });
    const response = {
      paymentId: payment.id,
      jobId: payment.jobId,
      amountPaid: payment.payment,
      payerBalance: updatedPayer.balance
    };
    return response;
  });
}
