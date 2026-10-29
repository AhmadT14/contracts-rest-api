import { AppDataSource } from "../config.js";
import { Contract } from "../entities/Contract.js";
import {
  contractsRequest,
  contractsResponseSchema
} from "../../config/schemas.js";
import { z } from "zod";

const getContractRepository = () => AppDataSource.getRepository(Contract);

type CreateContractData = z.infer<typeof contractsRequest> & {
  clientId: string;
};

export async function createContract(body: CreateContractData) {
  const newContract = new Contract();

  newContract.terms = body.terms;
  newContract.status = "new";
  newContract.clientId = body.clientId;
  newContract.contractorId = body.contractorId;

  return await getContractRepository().save(newContract);
}

export async function findContractById(id: string, userId: string) {
  return await getContractRepository().findOne({
    where: [
      { id, clientId: userId },
      { id, contractorId: userId }
    ]
  });
}

export async function findContractsByStatus(
  status: Contract["status"] | undefined,
  userId: string,
  page: number,
  pageSize: number
) {
  const statusFilter = status ? { status } : {};

  const [contracts, total] = await getContractRepository().findAndCount({
    where: [
      { ...statusFilter, clientId: userId },
      { ...statusFilter, contractorId: userId }
    ],
    order: { createdAt: "DESC", id: "ASC" },
    take: pageSize,
    skip: (page - 1) * pageSize
  });

  return { contracts, total };
}

export async function updateStatus(
  userId: string,
  contractId: string,
  currentStatus: contractsResponseSchema["status"],
  status: contractsResponseSchema["status"]
) {
  return await getContractRepository().update(
    [
      { id: contractId, clientId: userId, status: currentStatus },
      { id: contractId, contractorId: userId, status: currentStatus }
    ],
    { status: status }
  );
}

export async function findUserContracts(userId: string) {
  return await getContractRepository().find({
    where: [{ clientId: userId }, { contractorId: userId }]
  });
}
