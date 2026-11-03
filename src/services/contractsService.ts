import { ERROR_CODES } from "../config/domain/constants.js";
import {
  activeStatus,
  allowedTransitions
} from "../config/domain/contractStatus.js";
import { contractResponse } from "../config/schemas.js";
import type {
  ContractRequest,
  ContractResponse,
  ListContractsQuery,
  ContractStatusBody,
  JwtUser
} from "../config/schemas.js";

import {
  createContract as createContractRepository,
  findContractById,
  findContractsByStatus,
  updateStatus
} from "../db/repositories/contractsRepository.js";

import { findProfileById } from "../db/repositories/profileRepository.js";
import {
  UserForbiddenError,
  NotFoundError,
  ConflictError
} from "../errors/appErrors.js";

export async function createContract(
  user: JwtUser,
  body: ContractRequest
): Promise<ContractResponse> {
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

  const contract: ContractResponse = await createContractRepository({
    clientId: user.sub,
    ...body
  });

  return contract;
}

export async function getContract(
  user: JwtUser,
  contractId: string
): Promise<ContractResponse> {
  const contract = await findContractById(contractId, user.sub);

  if (!contract) {
    throw new NotFoundError("Contract Not Found");
  }

  return contract;
}

export async function listContracts(user: JwtUser, query: ListContractsQuery) {
  const { status = activeStatus, page, pageSize } = query;
  const { contracts, total } = await findContractsByStatus(
    status,
    user.sub,
    page,
    pageSize
  );

  return {
    items: contracts.map((contract) => contractResponse.parse(contract)),
    page,
    pageSize,
    total
  };
}

export async function changeContractStatus(
  user: JwtUser,
  contractId: string,
  body: ContractStatusBody
) {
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
