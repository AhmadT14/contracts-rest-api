import {
  findBestClients,
  findBestProfession,
  findAdmin
} from "../db/repositories/adminRepository.js";
import { AdminQuery, BestClientsResponse, JwtUser } from "../config/schemas.js";
import { UserForbiddenError } from "../errors/appErrors.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function adminBestProfession(user: JwtUser, query: AdminQuery) {
  await assertAdmin(user);
  return await findBestProfession(query.start, dayAfter(query.end));
}

export async function adminBestClients(user: JwtUser, query: AdminQuery) {
  await assertAdmin(user);

  const response: BestClientsResponse = await findBestClients(
    query.start,
    dayAfter(query.end),
    query.limit
  );
  return response;
}

async function assertAdmin(user: JwtUser) {
  if (!(await findAdmin(user.sub))) {
    throw new UserForbiddenError("Not Allowed");
  }
}

function dayAfter(date: Date) {
  return new Date(date.getTime() + ONE_DAY_MS);
}
