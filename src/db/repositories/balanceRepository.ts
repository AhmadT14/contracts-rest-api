import { AppDataSource } from "../config.js";
import { Job } from "../entities/Job.js";
import { Profile } from "../entities/Profile.js";
import { activeStatus } from "../../config/schemas.js";

const getJobRepository = () => AppDataSource.getRepository(Job);

export async function sumUnpaidJobs(clientId: string) {
  const total = await getJobRepository().sum("price", {
    contract: { clientId: clientId, status: activeStatus },
    paid: false
  });
  return total ?? 0;
}

export async function depositMoney(
  clientId: string,
  amount: number
): Promise<number> {
  const result = await AppDataSource.createQueryBuilder()
    .update(Profile)
    .set({ balance: () => `"balance" + :amount` })
    .where("id = :id", { id: clientId })
    .setParameter("amount", amount)
    .returning(["balance"])
    .execute();
  const row = (result.raw as { balance: string }[])[0];
  return Number(row.balance);
}
