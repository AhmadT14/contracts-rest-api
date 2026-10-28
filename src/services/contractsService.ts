import { contractsResponse, statusFlow } from "../config/schemas.js";
import type {
  contractsRequestSchema,
  contractsResponseSchema,
  contractsQuerySchema,
  updateContractStatusRequestySchema,
  userSchema,
  querySchema
} from "../config/schemas.js";

import {
  createContract,
  findContractById,
  findContractsByStatus,
  updateStatus
} from "../db/repositories/contractsRepository.js";

import { findProfileById } from "../db/repositories/authRepository.js";
import {
  UserNotAuthenticatedError,
  NotFoundError,
  ConflictError,
  UnprocessableEntityError
} from "../middlewares/errors.js";

export async function contractsCreation(
  body: contractsRequestSchema,
  user: userSchema
) {
  if (user.type !== "client") {
    throw new UserNotAuthenticatedError("User Not Authenticated");
  }

  const contractor = await findProfileById(body.contractorId);

  if (!contractor) {
    throw new NotFoundError("Contractor not found");
  }

  if (contractor.type !== "contractor") {
    throw new UnprocessableEntityError("Selected profile is not a contractor");
  }

  const contract: contractsResponseSchema = await createContract({
    clientId: user.sub,
    ...body
  });

  return contract;
}

export async function getContractById(
  user: userSchema,
  params: { id: string }
) {
  const contractId = params.id;

  const contract = await findContractById(contractId, user.sub);

  if (!contract) {
    throw new NotFoundError("Contract not found");
  }

  return contract;
}

export async function getContracts(
  query: contractsQuerySchema,
  user: userSchema
) {
  const { status } = query;
  const contracts = await findContractsByStatus(status, user.sub);

  return contracts.map((contract) => contractsResponse.parse(contract));
}

export async function updateContractStatus(
  params: querySchema,
  body: updateContractStatusRequestySchema,
  user: userSchema
) {
  const contractId = params.id;
  const contract = await findContractById(contractId, user.sub);
  if (!contract) {
    throw new NotFoundError("Contract not found");
  }
  const status = contract.status;

  if (
    statusFlow.indexOf(status) >= statusFlow.indexOf(body.status) ||
    statusFlow.indexOf(body.status) - statusFlow.indexOf(status) > 1
  ) {
    throw new ConflictError("Status transition not allowed");
  }

  const update = await updateStatus(user.sub, contractId, status, body.status);
  if (update.affected !== 1) {
    throw new ConflictError("Contract status changed; retry the request");
  }

  return body.status;
}
