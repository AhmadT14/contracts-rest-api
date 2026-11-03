import { ERROR_CODES } from "../config/domain/constants.js";
import {
  activeStatus,
  allowedTransitions,
  contractsResponse
} from "../config/schemas.js";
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
  UserForbiddenError,
  NotFoundError,
  ConflictError
} from "../errors/appErrors.js";

export async function contractsCreation(
  body: contractsRequestSchema,
  user: userSchema
): Promise<contractsResponseSchema> {
  if (user.type !== "client") {
    throw new UserForbiddenError("Only clients can create contracts");
  }

  const contractor = await findProfileById(body.contractorId);

  if (!contractor) {
    throw new NotFoundError("Contractor Not Found");
  }

  if (contractor.type !== "contractor") {
    throw new ConflictError(
      "Selected Profile Is Not a Contractor",
      ERROR_CODES.INVALID_CONTRACTOR
    );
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
  const { status = activeStatus, page, pageSize } = query;
  const { contracts, total } = await findContractsByStatus(
    status,
    user.sub,
    page,
    pageSize
  );

  return {
    items: contracts.map((contract) => contractsResponse.parse(contract)),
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

  if (!allowedTransitions[status].includes(body.status)) {
    throw invalidStatusChange(
      `Cannot change status from ${status} to ${body.status}`
    );
  }

  const update = await updateStatus(user.sub, contractId, status, body.status);
  if (update.affected !== 1) {
    throw invalidStatusChange("Contract status changed, try again");
  }

  return body.status;
}

function invalidStatusChange(message: string) {
  return new ConflictError(message, ERROR_CODES.INVALID_STATUS_CHANGE);
}
