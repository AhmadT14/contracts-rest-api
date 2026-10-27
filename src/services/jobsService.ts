import { FastifyRequest, FastifyReply } from "fastify";
import { UUID } from "node:crypto";
import { ZodError } from "zod";
import { jobsCreationRequest } from "../config/schemas.js";
import type { jobsCreationRequestSchema } from "../config/schemas.js";
import { createjob } from "../db/repositories/jobsRepository.js";
import { findContractById } from "../db/repositories/contractsRepository.js";

export async function createJob(
  request: FastifyRequest<{ Params: { id: UUID } }>,
  reply: FastifyReply
) {
  let body: jobsCreationRequestSchema;
  const user = request.user;
  const contractId = request.params.id;
  try {
    body = jobsCreationRequest.parse(request.body);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      throw error;
    }

    reply.code(400).send({ message: "Invalid request body" });
    return;
  }

  if (user.type !== "client") {
    reply.code(403).send({ message: "Caller is not the contract client" });
  }

  const contract = await findContractById(contractId, user.sub);
  if (!contract) {
    reply.code(404).send({
      message: "Contract not found"
    });
    return;
  }

  if (contract.status === "terminated") {
    reply.code(422).send({ message: "Contract is terminated" });
    return;
  }

  const job = await createjob(body, contractId);

  reply.code(201).send({ job });
}
