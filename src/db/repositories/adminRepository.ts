import { AppDataSource } from "../config.js";
import { Payments } from "../entities/Payments.js";
import { Profile } from "../entities/Profile.js";

type BestProfessionRow = {
  profession: string | null;
  earned: string | number;
};

type BestClientRow = {
  id: string;
  fullName: string;
  totalPaid: number;
};

const getProfileRepository = () => AppDataSource.getRepository(Profile);

export async function isAdmin(profileId: string) {
  const profile = await getProfileRepository().findOne({
    where: { id: profileId, isAdmin: true }
  });
  return profile;
}

export async function findBestProfession(start: Date, endExclusive: Date) {
  const result = await AppDataSource.getRepository(Payments)
    .createQueryBuilder("payment")
    .innerJoin("payment.receiver", "contractor")
    .select("contractor.profession", "profession")
    .addSelect("SUM(payment.payment)", "earned")
    .where("payment.status = :status", {
      status: "completed"
    })
    .andWhere("payment.createdAt >= :start", { start })
    .andWhere("payment.createdAt < :endExclusive", { endExclusive })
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

export async function findBestClients(
  start: Date,
  endExclusive: Date,
  limit: number
) {
  const rows = await AppDataSource.getRepository(Payments)
    .createQueryBuilder("payment")
    .innerJoin("payment.payer", "client")
    .select("client.id", "id")
    .addSelect(`CONCAT(client.firstName, ' ', client.lastName)`, "fullName")
    .addSelect("SUM(payment.payment)", "totalPaid")
    .where("payment.status = :status", {
      status: "completed"
    })
    .andWhere("payment.createdAt >= :start", { start })
    .andWhere("payment.createdAt < :endExclusive", { endExclusive })
    .groupBy("client.id")
    .addGroupBy("client.id")
    .orderBy("SUM(payment.payment)", "DESC")
    .addOrderBy("client.id", "ASC")
    .limit(limit)
    .getRawMany<BestClientRow>();

  return rows;
}
