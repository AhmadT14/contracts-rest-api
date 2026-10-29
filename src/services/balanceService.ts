import { balanceRequestSchema, userSchema } from "../config/schemas.js";
import { ConflictError, UserForbiddenError } from "../errors/appErrors.js";
import {
  sumUnpaidJobs,
  depositMoney
} from "../db/repositories/balanceRepository.js";
const DEPOSIT_LIMIT = 0.25;
export async function deposit(body: balanceRequestSchema, user: userSchema) {
  if (user.type !== "client") {
    throw new UserForbiddenError("User is not a client");
  }

  const unpaidTotal = await sumUnpaidJobs(user.sub);

  if (body.amount > unpaidTotal * DEPOSIT_LIMIT) {
    throw new ConflictError("Deposit limit exceeded");
  }
  const balance = await depositMoney(user.sub, body.amount);
  return balance;
}
