import { AppDataSource } from "../config.js";
import { Profile } from "../entities/Profile.js";
import type { balanceRequestSchema } from "../../config/schemas.js";

const getProfileRepository = () => AppDataSource.getRepository(Profile);

export async function depositMoney(
  profile: Profile,
  body: balanceRequestSchema
) {
  const newBalance = profile.balance + body.amount;
  await getProfileRepository().update(
    { id: profile.id },
    { balance: profile.balance + body.amount }
  );
  return newBalance;
}
