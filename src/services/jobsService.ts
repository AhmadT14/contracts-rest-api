import { FastifyRequest, FastifyReply } from "fastify";
import { UUID } from "node:crypto";
import { ZodError } from "zod";
import { jobsCreationRequest } from "../config/schemas.js";
import type { jobsCreationRequestSchema } from "../config/schemas.js";
import {
  createJob as createJobRepository,
  findJobs,
  findUnpaidJobs
} from "../db/repositories/jobsRepository.js";
import {
  findContractById,
  findUserContracts
} from "../db/repositories/contractsRepository.js";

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
    return;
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

  const job = await createJobRepository(body, contractId);

  reply.code(201).send({ job });
  return;
}

export async function getJobs(request: FastifyRequest, reply: FastifyReply) {
  const user = request.user;
  const contracts = await findUserContracts(user.sub);
  const ids = contracts.map((contract) => contract.id);
  if (ids.length === 0) {
    reply.code(200).send({ jobs: [] });
    return;
  }
  const jobs = await findJobs(ids);

  reply.code(200).send({ jobs: jobs });
  return;
}

export async function getUnpaidJobs(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const user = request.user;
  let contracts = await findUserContracts(user.sub);
  contracts = contracts.filter((contract) => contract.status !== "terminated");
  const ids = contracts.map((contract) => contract.id);
  if (ids.length === 0) {
    reply.code(200).send({ jobs: [] });
    return;
  }
  const jobs = await findUnpaidJobs(ids);

  reply.code(200).send({ jobs: jobs });
  return;
}
