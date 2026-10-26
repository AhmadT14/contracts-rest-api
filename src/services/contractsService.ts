import { FastifyRequest, FastifyReply } from "fastify";
import { ZodError } from "zod";
import { contractsRequest, contractsResponse } from "../config/schemas.js";
import type {
  contractsRequestSchema,
  contractsResponseSchema
} from "../config/schemas.js";

import { createContract } from "../db/repositories/contractsRepository.js";

import { findProfileById } from "../db/repositories/authRepository.js";

export async function contracts(request: FastifyRequest, reply: FastifyReply) {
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
