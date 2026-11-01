import type { UpdateResult } from "typeorm";
import {
  contractsCreation,
  getContractById,
  getContracts,
  updateContractStatus
} from "../../src/services/contractsService.js";
import * as contractsRepo from "../../src/db/repositories/contractsRepository.js";
import * as authRepo from "../../src/db/repositories/authRepository.js";
import type { Contract } from "../../src/db/entities/Contract.js";
import type { Profile } from "../../src/db/entities/Profile.js";

vi.mock("../../src/db/repositories/contractsRepository.js");
vi.mock("../../src/db/repositories/authRepository.js");

const CLIENT_ID = "11111111-1111-4111-8111-111111111111";
const CONTRACTOR_ID = "22222222-2222-4222-8222-222222222222";
const CONTRACT_ID = "33333333-3333-4333-8333-333333333333";

const client = { sub: CLIENT_ID, type: "client" as const };
const contractorUser = { sub: CONTRACTOR_ID, type: "contractor" as const };

const contract = (status: Contract["status"] = "new"): Contract =>
  ({
    id: CONTRACT_ID,
    terms: "terms",
    status,
    clientId: CLIENT_ID,
    contractorId: CONTRACTOR_ID,
    createdAt: new Date(),
    updatedAt: new Date()
  }) as Contract;

const profileOf = (type: Profile["type"]) =>
  ({ id: CONTRACTOR_ID, type }) as Profile;

const updated = (affected: number) => ({ affected }) as UpdateResult;

beforeEach(() => {
  vi.resetAllMocks();
});

describe("contractsCreation", () => {
  const body = { contractorId: CONTRACTOR_ID, terms: "terms" };

  it("creates a contract for the calling client", async () => {
    vi.mocked(authRepo.findProfileById).mockResolvedValue(
      profileOf("contractor")
    );
    vi.mocked(contractsRepo.createContract).mockResolvedValue(contract());

    const result = await contractsCreation(body, client);

    expect(result.status).toBe("new");
    expect(contractsRepo.createContract).toHaveBeenCalledWith({
      clientId: CLIENT_ID,
      ...body
    });
  });

  it("forbids (403) a contractor from creating a contract", async () => {
    await expect(contractsCreation(body, contractorUser)).rejects.toMatchObject(
      { statusCode: 403 }
    );
    expect(contractsRepo.createContract).not.toHaveBeenCalled();
  });

  it("throws 404 when the contractor does not exist", async () => {
    vi.mocked(authRepo.findProfileById).mockResolvedValue(null);

    await expect(contractsCreation(body, client)).rejects.toMatchObject({
      statusCode: 404
    });
  });

  it("refuses a contract with another client", async () => {
    vi.mocked(authRepo.findProfileById).mockResolvedValue(profileOf("client"));

    await expect(contractsCreation(body, client)).rejects.toMatchObject({
      statusCode: 422
    });
    expect(contractsRepo.createContract).not.toHaveBeenCalled();
  });
});

describe("getContractById", () => {
  it("returns the contract when the user is on it", async () => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(contract());

    await expect(
      getContractById(client, { id: CONTRACT_ID })
    ).resolves.toMatchObject({ id: CONTRACT_ID });
    expect(contractsRepo.findContractById).toHaveBeenCalledWith(
      CONTRACT_ID,
      CLIENT_ID
    );
  });

  it("throws 404 when the contract is missing or not the user's", async () => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(null);

    await expect(
      getContractById(client, { id: CONTRACT_ID })
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("getContracts", () => {
  it("passes paging to the repository and returns a page", async () => {
    vi.mocked(contractsRepo.findContractsByStatus).mockResolvedValue({
      contracts: [contract("inProgress")],
      total: 7
    });

    const result = await getContracts(
      { status: "inProgress", page: 2, pageSize: 5 },
      client
    );

    expect(contractsRepo.findContractsByStatus).toHaveBeenCalledWith(
      "inProgress",
      CLIENT_ID,
      2,
      5
    );
    expect(result).toMatchObject({ page: 2, pageSize: 5, total: 7 });
  });

  it("asks only for active (inProgress) contracts when no status is given", async () => {
    vi.mocked(contractsRepo.findContractsByStatus).mockResolvedValue({
      contracts: [],
      total: 0
    });

    await getContracts({ page: 1, pageSize: 20 }, client);

    expect(contractsRepo.findContractsByStatus).toHaveBeenCalledWith(
      "inProgress",
      CLIENT_ID,
      1,
      20
    );
  });
});

describe("updateContractStatus", () => {
  const params = { id: CONTRACT_ID };

  it.each([
    ["new", "inProgress"],
    ["new", "terminated"],
    ["inProgress", "terminated"]
  ] as const)("allows %s -> %s", async (from, to) => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(contract(from));
    vi.mocked(contractsRepo.updateStatus).mockResolvedValue(updated(1));

    await expect(
      updateContractStatus(params, { status: to }, client)
    ).resolves.toBe(to);
    expect(contractsRepo.updateStatus).toHaveBeenCalledWith(
      CLIENT_ID,
      CONTRACT_ID,
      from,
      to
    );
  });

  it.each([
    ["new", "new"],
    ["inProgress", "new"],
    ["inProgress", "inProgress"],
    ["terminated", "new"],
    ["terminated", "inProgress"],
    ["terminated", "terminated"]
  ] as const)(
    "rejects %s -> %s with INVALID_STATUS_CHANGE",
    async (from, to) => {
      vi.mocked(contractsRepo.findContractById).mockResolvedValue(
        contract(from)
      );

      await expect(
        updateContractStatus(params, { status: to }, client)
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "INVALID_STATUS_CHANGE"
      });
      expect(contractsRepo.updateStatus).not.toHaveBeenCalled();
    }
  );

  it("throws 404 when the contract is not the user's", async () => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(null);

    await expect(
      updateContractStatus(params, { status: "inProgress" }, client)
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("throws 409 when the status changed between the read and the update", async () => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(
      contract("new")
    );
    vi.mocked(contractsRepo.updateStatus).mockResolvedValue(updated(0));

    await expect(
      updateContractStatus(params, { status: "inProgress" }, client)
    ).rejects.toMatchObject({ statusCode: 409, code: "INVALID_STATUS_CHANGE" });
  });
});
