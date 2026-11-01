import {
  findBestClients,
  findBestProfession,
  isAdmin
} from "../db/repositories/adminRepository.js";
import {
  adminQuerySchema,
  bestClientsResponseSchema,
  userSchema
} from "../config/schemas.js";
import { UserForbiddenError } from "../errors/appErrors.js";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export async function adminBestProfession(
  user: userSchema,
  query: adminQuerySchema
) {
  await assertAdmin(user);
  return await findBestProfession(query.start, dayAfter(query.end));
}

export async function adminBestClients(
  user: userSchema,
  query: adminQuerySchema
) {
  await assertAdmin(user);

  const response: bestClientsResponseSchema = await findBestClients(
    query.start,
    dayAfter(query.end),
    query.limit
  );
  return response;
}

async function assertAdmin(user: userSchema) {
  if (!(await isAdmin(user.sub))) {
    throw new UserForbiddenError("Not Allowed");
  }
}

function dayAfter(date: Date) {
  return new Date(date.getTime() + ONE_DAY_MS);
}
