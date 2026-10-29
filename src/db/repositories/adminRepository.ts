import { AppDataSource } from "../config.js";
import { Payments } from "../entities/Payments.js";
import type { BestClientRow, BestProfessionRow } from "../../config/schemas.js";
import { z } from "zod";

export async function findBestProfession(start: Date, end: Date) {
  const result = await AppDataSource.getRepository(Payments)
    .createQueryBuilder("payment")
    .innerJoin("payment.receiver", "contractor")
    .select("contractor.profession", "profession")
    .addSelect("SUM(payment.payment)", "earned")
    .where("payment.status = :status", {
      status: "completed"
    })
    .andWhere("payment.createdAt >= :start", { start })
    .andWhere("payment.createdAt < :end", { end })
    .andWhere("contractor.type = :type", {
      type: "contractor"
    })
    .groupBy("contractor.profession")
    .orderBy("SUM(payment.payment)", "DESC")
    .addOrderBy("contractor.profession", "ASC")
    .limit(1)
    .getRawOne<BestProfessionRow>();

  if (!result) {
    return {
      profession: null,
      earned: 0
    };
  }

  return {
    profession: result.profession,
    earned: Number(result.earned)
  };
}

export async function findBestClients(start: Date, end: Date, limit: number) {
  const rows: unknown = await AppDataSource.getRepository(Payments)
    .createQueryBuilder("payment")
    .innerJoin("payment.payer", "client")
    .select("client.id", "id")
    .addSelect(`CONCAT(client.firstName, ' ', client.lastName)`, "fullName")
    .addSelect("SUM(payment.payment)", "totalPaid")
    .where("payment.status = :status", {
      status: "completed"
    })
    .andWhere("payment.createdAt >= :start", { start })
    .andWhere("payment.createdAt < :end", { end })
    .groupBy("client.id")
    .addGroupBy("client.firstName")
    .addGroupBy("client.lastName")
    .orderBy("SUM(payment.payment)", "DESC")
    .addOrderBy("client.id", "ASC")
    .limit(limit)
    .getRawMany<BestClientRow>();

  return z
    .array(
      z.object({
        id: z.string(),
        fullName: z.string(),
        totalPaid: z.coerce.number()
      })
    )
    .parse(rows);
}
