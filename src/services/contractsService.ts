import { FastifyRequest, FastifyReply } from "fastify";
import { ZodError } from "zod";
import {
  contractsQuery,
  contractsRequest,
  contractsResponse,
  statusFlow,
  updateContractStatusRequest
} from "../config/schemas.js";
import type {
  contractsRequestSchema,
  contractsResponseSchema,
  contractsQuerySchema,
  updateContractStatusRequestySchema
} from "../config/schemas.js";

import {
  createContract,
  findContractById,
  findContractsByStatus,
  updateStatus
} from "../db/repositories/contractsRepository.js";

import { findProfileById } from "../db/repositories/authRepository.js";
import { UUID } from "node:crypto";

export async function contractsCreation(
  request: FastifyRequest,
  reply: FastifyReply
) {
  let body: contractsRequestSchema;
  try {
    body = contractsRequest.parse(request.body);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      throw error;
    }

    reply.code(400).send({
      message: "Invalid request body"
    });
    return;
  }

  const user = request.user;

  if (user.type !== "client") {
    reply.code(403).send({
      message: "Unauthorized"
    });
  }

  const contractor = await findProfileById(body.contractorId);

  if (!contractor) {
    reply.code(404).send({
      message: "Contractor not found"
    });
    return;
  }

  if (contractor.type !== "contractor") {
    reply.code(422).send({
      message: "Selected profile is not a contractor"
    });
    return;
  }

  const contract: contractsResponseSchema = await createContract({
    clientId: user.sub,
    ...body
  });

  const response = contractsResponse.parse(contract);

  reply.code(201).send(response);
  return;
}

export async function getContractById(
  request: FastifyRequest<{ Params: { id: UUID } }>,
  reply: FastifyReply
) {
  const user = request.user;
  const contractId = request.params.id;

  const contract = await findContractById(contractId, user.sub);

  if (!contract) {
    reply.code(404).send({
      message: "Contract not found"
    });
    return;
  }

  const response = contractsResponse.parse(contract);

  reply.code(200).send(response);
  return;
}

export async function getContracts(
  request: FastifyRequest<{ Querystring: contractsQuerySchema }>,
  reply: FastifyReply
) {
  const user = request.user;
  const parsedQuery = contractsQuery.safeParse(request.query);
  if (!parsedQuery.success) {
    reply.code(400).send({
      message: "Invalid status"
    });
    return;
  }

  const { status } = parsedQuery.data;
  const contracts = await findContractsByStatus(status, user.sub);

  const response = contracts.map((contract) =>
    contractsResponse.parse(contract)
  );

  reply.code(200).send({ contracts: response });
  return;
}

export async function updateContractStatus(
  request: FastifyRequest<{ Params: { id: UUID } }>,
  reply: FastifyReply
) {
  let body: updateContractStatusRequestySchema;
  try {
    body = updateContractStatusRequest.parse(request.body);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      throw error;
    }
    reply.code(400).send({
      message: "Invalid request body"
    });
    return;
  }

  const user = request.user;
  const contractId = request.params.id;
  const contract = await findContractById(contractId, user.sub);
  if (!contract) {
    reply.code(404).send({
      message: "Contract not found"
    });
    return;
  }
  const status = contract.status;

  if (
    statusFlow.indexOf(status) >= statusFlow.indexOf(body.status) ||
    statusFlow.indexOf(body.status) - statusFlow.indexOf(status) > 1
  ) {
    reply.code(409).send({
      message: "Status transition not allowed"
    });
    return;
  }

  const update = await updateStatus(
    user.sub,
    contractId,
    status,
    body.status
  );
  if (update.affected !== 1) {
    reply.code(409).send({
      message: "Contract status changed; retry the request"
    });
    return;
  }
  reply.code(200).send({
    status: body.status
  });
  return;
}
