import type {
  jobsCreationRequestSchema,
  querySchema,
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
} from "../middlewares/errors.js";

export async function createJob(
  body: jobsCreationRequestSchema,
  params: querySchema,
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

  if (contract.status === "terminated") {
    throw new UnprocessableEntityError("Contract is terminated");
  }

  return await createJobRepository(body, contractId);
}

export async function getJobs(user: userSchema) {
  const contracts = await findUserContracts(user.sub);
  const ids = contracts.map((contract) => contract.id);
  if (ids.length === 0) {
    return [];
  }
  return await findJobs(ids);
}

export async function getUnpaidJobs(user: userSchema) {
  let contracts = await findUserContracts(user.sub);
  contracts = contracts.filter((contract) => contract.status !== "terminated");
  const ids = contracts.map((contract) => contract.id);
  if (ids.length === 0) {
    return [];
  }
  return await findUnpaidJobs(ids);
}

export async function payJob(user: userSchema, params: querySchema) {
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

  return payJobRepository(job);
}
