import { contractsResponse, statusFlow } from "../config/schemas.js";
import type {
  contractsRequestSchema,
  contractsResponseSchema,
  paramsSchema,
  statusQuerySchema,
  statusSchema,
  userSchema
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
} from "../errors/appErrors.js";

export async function contractsCreation(
  body: contractsRequestSchema,
  user: userSchema
): Promise<contractsResponseSchema> {
  if (user.type !== "client") {
    throw new UserNotAuthenticatedError("User Not Authenticated");
  }

  const contractor = await findProfileById(body.contractorId);

  if (!contractor) {
    throw new NotFoundError("Contractor Not Found");
  }

  if (contractor.type !== "contractor") {
    throw new UnprocessableEntityError("Selected Profile Is Not a Contractor");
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
): Promise<contractsResponseSchema> {
  const contractId = params.id;

  const contract = await findContractById(contractId, user.sub);

  if (!contract) {
    throw new NotFoundError("Contract Not Found");
  }

  return contract;
}

export async function getContracts(query: statusQuerySchema, user: userSchema) {
  const { status, page, pageSize } = query;
  const { contracts, total } = await findContractsByStatus(
    status,
    user.sub,
    page,
    pageSize
  );

  return {
    contracts: contracts.map((contract) => contractsResponse.parse(contract)),
    page,
    pageSize,
    total
  };
}

export async function updateContractStatus(
  params: paramsSchema,
  body: statusSchema,
  user: userSchema
) {
  const contractId = params.id;
  const contract = await findContractById(contractId, user.sub);
  if (!contract) {
    throw new NotFoundError("Contract Not Found");
  }
  const status = contract.status;

  if (
    statusFlow.indexOf(status) >= statusFlow.indexOf(body.status) ||
    statusFlow.indexOf(body.status) - statusFlow.indexOf(status) > 1
  ) {
    throw new ConflictError("Status Transition Not Allowed");
  }

  const update = await updateStatus(user.sub, contractId, status, body.status);
  if (update.affected !== 1) {
    throw new ConflictError("Contract Status Changed Before");
  }

  return body.status;
}
