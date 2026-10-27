import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Contract } from "../entities/Contract.js";
import {} from "../../config/schemas.js";
import type { jobsCreationRequestSchema } from "../../config/schemas.js";

const getJobRepository = () => AppDataSource.getRepository(Job);

export async function createjob(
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
