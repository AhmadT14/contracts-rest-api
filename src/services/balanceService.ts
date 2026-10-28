import type { balanceRequestSchema, userSchema } from "../config/schemas.js";
import { findProfileById } from "../db/repositories/authRepository.js";
import { depositMoney } from "../db/repositories/balanceRepository.js";
import {
  ConflictError,
  NotFoundError,
  UserForbiddenError
} from "../middlewares/errors.js";
import { findUserContracts } from "../db/repositories/contractsRepository.js";
import { findUnpaidJobs } from "../db/repositories/jobsRepository.js";
import type { Job } from "../db/entities/Job.js";
export async function deposit(body: balanceRequestSchema, user: userSchema) {
  if (user.type !== "client") {
    throw new UserForbiddenError("Only clients can deposit money");
  }
  const profile = await findProfileById(user.sub);
  if (!profile) {
    throw new NotFoundError("Profile not found");
  }
  const contracts = await findUserContracts(user.sub);
  const activeContratcs = contracts.filter(
    (contract) => contract.status !== "terminated"
  );
  const ids = activeContratcs.map((contract) => contract.id);
  const jobs: Job[] = await findUnpaidJobs(ids);

  if (body.amount > totalUnpaidJobs(jobs) * 0.25) {
    throw new ConflictError("Deposit limit Exceeded");
  }
  return await depositMoney(profile, body);
}

function totalUnpaidJobs(jobs: Job[]): number {
  return jobs.reduce((total, job) => total + job.price, 0);
}
