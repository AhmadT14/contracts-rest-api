import { Job } from "../entities/Job.js";
import { Profile } from "../entities/Profile.js";
import { activeStatus } from "../../config/domain/contractStatus.js";
import { EntityManager } from "typeorm";

export async function lockClient(manager: EntityManager, clientId: string) {
  return await manager.findOne(Profile, {
    where: { id: clientId },
    lock: { mode: "pessimistic_write" }
  });
}

export async function sumUnpaidJobs(manager: EntityManager, clientId: string) {
  const total = await manager.sum(Job, "price", {
    contract: { clientId: clientId, status: activeStatus },
    paid: false
  });
  return total ?? 0;
}

export async function depositMoney(
  manager: EntityManager,
  clientId: string,
  amount: number
): Promise<number> {
  const result = await manager
    .createQueryBuilder()
    .update(Profile)
    .set({ balance: () => `"balance" + :amount` })
    .where("id = :id", { id: clientId })
    .setParameter("amount", amount)
    .returning(["balance"])
    .execute();
  const row = (result.raw as { balance: string }[])[0];
  return Number(row.balance);
}
