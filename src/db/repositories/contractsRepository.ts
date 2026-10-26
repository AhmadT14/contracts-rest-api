import { AppDataSource } from "../config.js";
import { Contract } from "../entities/Contract.js";
import { Profile } from "../entities/Profile.js";
import { contractsRequest } from "../../config/schemas.js";
import { z } from "zod";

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
