import { AppDataSource } from "../config.js";
import { Contract } from "../entities/Contract.js";
import { Profile } from "../entities/Profile.js";
import {
  contractsRequest,
  type ContractStatus,
  type contractsQuerySchema
} from "../../config/schemas.js";
import { z } from "zod";
import { In } from "typeorm";

const getContractRepository = () => AppDataSource.getRepository(Contract);

type CreateContractData = z.infer<typeof contractsRequest> & {
  clientId: string;
};

export async function createContract(body: CreateContractData) {
  const newContract = new Contract();

  newContract.terms = body.terms;
  newContract.status = "new";
  newContract.client = Object.assign(new Profile(), {
    id: body.clientId
  });
  newContract.contractor = Object.assign(new Profile(), {
    id: body.contractorId
  });

  return getContractRepository().save(newContract);
}

export async function findContractById(id: string, userId: string) {
  return getContractRepository().findOne({
    where: [
      { id, clientId: userId },
      { id, contractorId: userId }
    ]
  });
}

export async function findContractsByStatus(
  status: contractsQuerySchema["status"],
  userId: string
) {
  const statuses: ContractStatus[] = status
    ? [status]
    : ["new", "inProgress"];

  return getContractRepository().find({
    where: [
      { status: In(statuses), clientId: userId },
      { status: In(statuses), contractorId: userId }
    ]
  });
}
