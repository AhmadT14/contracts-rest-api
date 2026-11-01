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
  findJobs,
  findUnpaidJobs,
  payJob as payJobRepository
} from "../db/repositories/jobsRepository.js";
import {
  findContractById,
  findUserContracts
} from "../db/repositories/contractsRepository.js";
import {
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

  return payJobRepository(params.id, user.sub);
}
