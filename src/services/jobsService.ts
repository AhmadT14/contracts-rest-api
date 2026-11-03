import { ERROR_CODES } from "../config/domain/constants.js";
import { activeStatus } from "../config/schemas.js";
import type {
  jobsCreationRequestSchema,
  pageQuerySchema,
  paramsSchema,
  paymentResponseSchema,
  userSchema
} from "../config/schemas.js";
import {
  createJob as createJobRepository,
  credit,
  debitIfSufficient,
  findJobs,
  findProfileBalance,
  findUnpaidJobs,
  insertPayment,
  lockJobForClient,
  lockProfiles,
  markPaid
} from "../db/repositories/jobsRepository.js";
import {
  findContractById,
  findUserContracts
} from "../db/repositories/contractsRepository.js";
import {
  ConflictError,
  NotFoundError,
  UserForbiddenError
} from "../errors/appErrors.js";
import { AppDataSource } from "../db/config.js";

export async function createJob(
  body: jobsCreationRequestSchema,
  params: paramsSchema,
  user: userSchema
) {
  const contractId = params.id;

  if (user.type !== "client") {
    throw new UserForbiddenError("Caller is not the contract client");
  }

  const contract = await findContractById(contractId, user.sub);
  if (!contract) {
    throw new NotFoundError("Contract not found");
  }

  if (!["new", "in_progress"].includes(contract.status)) {
    throw new ConflictError(
      "Contract is not open for new jobs",
      ERROR_CODES.CONTRACT_TERMINATED
    );
  }

  return await createJobRepository(body, contractId, user);
}

export async function getJobs(user: userSchema, query: pageQuerySchema) {
  const contracts = await findUserContracts(user.sub);
  const ids = contracts.map((contract) => contract.id);
  return jobsPage(ids, query, findJobs);
}

export async function getUnpaidJobs(user: userSchema, query: pageQuerySchema) {
  const contracts = await findUserContracts(user.sub);
  const ids = contracts
    .filter((contract) => contract.status === activeStatus)
    .map((contract) => contract.id);
  return jobsPage(ids, query, findUnpaidJobs);
}

async function jobsPage(
  contractIds: string[],
  { page, pageSize }: pageQuerySchema,
  find: typeof findJobs
) {
  if (contractIds.length === 0) {
    return { items: [], page, pageSize, total: 0 };
  }
  const { jobs, total } = await find(contractIds, page, pageSize);
  return { items: jobs, page, pageSize, total };
}

export async function payJob(
  user: userSchema,
  params: paramsSchema
): Promise<paymentResponseSchema> {
  if (user.type !== "client") {
    throw new NotFoundError("Job not found");
  }
  return AppDataSource.transaction(async (manager) => {
    const job = await lockJobForClient(manager, params.id, user.sub);
    if (!job) throw new NotFoundError("Job not found");
    if (job.paid)
      throw new ConflictError("Job already paid", ERROR_CODES.JOB_ALREADY_PAID);
    if (job.contract.status !== activeStatus)
      throw new ConflictError(
        `Contract is ${job.contract.status}, not ${activeStatus}`,
        ERROR_CODES.CONTRACT_NOT_ACTIVE
      );
    const { clientId, contractorId } = job.contract;

    const profiles = await lockProfiles(manager, contractorId, clientId);
    const payer = profiles.find((p) => p.id === clientId);
    const receiver = profiles.find((p) => p.id === contractorId);
    if (!payer || !receiver)
      throw new NotFoundError("Payment profile not found");

    if (!(await debitIfSufficient(manager, clientId, job.price)))
      throw new ConflictError(
        "Insufficient funds",
        ERROR_CODES.INSUFFICIENT_FUNDS
      );

    await credit(manager, contractorId, job.price);

    await markPaid(manager, job.id);

    const payment = await insertPayment(
      manager,
      job.id,
      clientId,
      contractorId,
      job.price
    );
    const response: paymentResponseSchema = {
      paymentId: payment.id,
      jobId: payment.jobId,
      amountPaid: payment.payment,
      payerBalance: await findProfileBalance(manager, clientId)
    };
    return response;
  });
}
