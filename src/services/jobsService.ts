import type {
  jobsCreationRequestSchema,
  pageQuerySchema,
  paramsSchema,
  userSchema
} from "../config/schemas.js";
import {
  createJob as createJobRepository,
  findJobs,
  findUnpaidJobs,
  findJobForClient,
  payJob as payJobRepository
} from "../db/repositories/jobsRepository.js";
import {
  findContractById,
  findUserContracts
} from "../db/repositories/contractsRepository.js";
import {
  ConflictError,
  NotFoundError,
  UnprocessableEntityError,
  UserForbiddenError
} from "../errors/appErrors.js";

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

  if (!["new", "inProgress"].includes(contract.status)) {
    throw new UnprocessableEntityError("Contract is not open for new jobs");
  }

  return await createJobRepository(body, contractId, user);
}

export async function getJobs(user: userSchema, query: pageQuerySchema) {
  const { page, pageSize } = query;

  const contracts = await findUserContracts(user.sub);
  const ids = contracts.map((contract) => contract.id);
  if (ids.length === 0) {
    return [];
  }
  return await findJobs(ids, page, pageSize);
}

export async function getUnpaidJobs(user: userSchema, query: pageQuerySchema) {
  const { page, pageSize } = query;
  let contracts = await findUserContracts(user.sub);
  contracts = contracts.filter((contract) => contract.status !== "terminated");
  const ids = contracts.map((contract) => contract.id);
  if (ids.length === 0) {
    return [];
  }
  return await findUnpaidJobs(ids, page, pageSize);
}

export async function payJob(user: userSchema, params: paramsSchema) {
  const jobId = params.id;

  if (user.type !== "client") {
    throw new UserForbiddenError("Caller is not the contract's client");
  }
  const job = await findJobForClient(jobId, user.sub);

  if (!job) {
    throw new NotFoundError("Job not found");
  }
  if (job.paid) {
    throw new ConflictError("Job already paid");
  }
  if (job.price > job.contract.client.balance) {
    throw new ConflictError("Insufficient funds");
  }

  return payJobRepository(job.id, user.sub);
}
