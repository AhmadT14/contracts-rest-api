import { ERROR_CODES } from "../config/domain/constants.js";
import { activeStatus } from "../config/domain/contractStatus.js";
import type {
  JobCreationRequest,
  PageQuery,
  PaymentResponse,
  JwtUser
} from "../config/schemas.js";
import {
  createJob as createJobRepository,
  credit,
  debitIfSufficient,
  findJobs,
  insertPayment,
  lockJobForClient,
  lockProfiles,
  markPaid
} from "../db/repositories/jobsRepository.js";
import { findContractById } from "../db/repositories/contractsRepository.js";
import {
  ConflictError,
  NotFoundError,
  UserForbiddenError
} from "../errors/appErrors.js";
import { AppDataSource } from "../db/config.js";

export async function createJob(
  user: JwtUser,
  contractId: string,
  body: JobCreationRequest
) {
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

export async function getJobs(user: JwtUser, query: PageQuery) {
  return jobsPage(user, query, false);
}

export async function getUnpaidJobs(user: JwtUser, query: PageQuery) {
  return jobsPage(user, query, true);
}

async function jobsPage(
  user: JwtUser,
  { page, pageSize }: PageQuery,
  unpaidOnly: boolean
) {
  const { jobs, total } = await findJobs(user.sub, page, pageSize, unpaidOnly);
  return { items: jobs, page, pageSize, total };
}

export async function payJob(
  user: JwtUser,
  jobId: string
): Promise<PaymentResponse> {
  if (user.type !== "client") {
    throw new NotFoundError("Job not found");
  }
  return AppDataSource.transaction(async (manager) => {
    const job = await lockJobForClient(manager, jobId, user.sub);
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

    const payerBalance = await debitIfSufficient(manager, clientId, job.price);
    if (payerBalance === null)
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
    const response: PaymentResponse = {
      paymentId: payment.id,
      jobId: payment.jobId,
      amountPaid: payment.amount,
      payerBalance
    };
    return response;
  });
}
