import { ERROR_CODES } from "../config/domain/constants.js";
import { balanceRequestSchema, userSchema } from "../config/schemas.js";
import {
  ConflictError,
  NotFoundError,
  UserForbiddenError
} from "../errors/appErrors.js";
import {
  sumUnpaidJobs,
  depositMoney,
  lockClient
} from "../db/repositories/balanceRepository.js";
import { AppDataSource } from "../db/config.js";

const DEPOSIT_LIMIT_PERCENT = 25;

const toCents = (amount: number) => Math.round(amount * 100);

export async function deposit(
  body: balanceRequestSchema,
  user: userSchema,
  targetUserId: string
) {
  if (targetUserId !== user.sub) {
    throw new NotFoundError("User not found");
  }

  if (user.type !== "client") {
    throw new UserForbiddenError("User is not a client");
  }

  return await AppDataSource.transaction(async (manager) => {
    if (!(await lockClient(manager, user.sub))) {
      throw new NotFoundError("User not found");
    }
    const unpaidTotal = await sumUnpaidJobs(manager, user.sub);

    if (
      toCents(body.amount) * 100 >
      toCents(unpaidTotal) * DEPOSIT_LIMIT_PERCENT
    ) {
      throw new ConflictError(
        `Deposit ${String(body.amount)} is more than ${String(DEPOSIT_LIMIT_PERCENT)}% of unpaid jobs (${String(unpaidTotal)})`,
        ERROR_CODES.DEPOSIT_LIMIT_EXCEEDED
      );
    }

    return await depositMoney(manager, user.sub, body.amount);
  });
}
