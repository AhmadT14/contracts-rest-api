import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Contract } from "../entities/Contract.js";
import type { jobsCreationRequestSchema } from "../../config/schemas.js";
import { In } from "typeorm";

const getJobRepository = () => AppDataSource.getRepository(Job);

export async function createJob(
  body: jobsCreationRequestSchema,
  contractId: string
) {
  const newjob = new Job();
  newjob.description = body.description;
  newjob.price = body.price;
  newjob.contract = Object.assign(new Contract(), {
    id: contractId
  });

  return await getJobRepository().save(newjob);
}

export async function findJobs(ids: string[]) {
  const jobs = await getJobRepository().find({
    where: { contractId: In(ids) }
  });
  return jobs;
}

export async function findUnpaidJobs(ids: string[]) {
  const jobs = await getJobRepository().find({
    where: { contractId: In(ids), paid: false }
  });
  return jobs;
}
