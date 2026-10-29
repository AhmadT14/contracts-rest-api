import {
  findBestClients,
  findBestProfession
} from "../db/repositories/adminRepository.js";
import { adminQuerySchema, userSchema } from "../config/schemas.js";
import { UserForbiddenError } from "../errors/appErrors.js";

export async function adminBestProfession(
  user: userSchema,
  query: adminQuerySchema
) {
  const { start, end } = query;
  if (user.type !== "admin") {
    throw new UserForbiddenError("Not Allowed");
  }
  return await findBestProfession(new Date(start), new Date(end));
}

export async function adminBestClients(
  user: userSchema,
  query: adminQuerySchema
) {
  const { start, end, limit } = query;
  if (user.type !== "admin") {
    throw new UserForbiddenError("Not Allowed");
  }
  return await findBestClients(start, end, limit);
}
