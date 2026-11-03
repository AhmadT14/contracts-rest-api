import {
  createJob,
  getJobs,
  getUnpaidJobs,
  payJob
} from "../../src/services/jobsService.js";
import * as jobsRepo from "../../src/db/repositories/jobsRepository.js";
import * as contractsRepo from "../../src/db/repositories/contractsRepository.js";
import type { Contract } from "../../src/db/entities/Contract.js";
import type { Job } from "../../src/db/entities/Job.js";

vi.mock("../../src/db/repositories/jobsRepository.js");
vi.mock("../../src/db/repositories/contractsRepository.js");

const CLIENT_ID = "11111111-1111-4111-8111-111111111111";
const CONTRACTOR_ID = "22222222-2222-4222-8222-222222222222";
const CONTRACT_ID = "33333333-3333-4333-8333-333333333333";
const JOB_ID = "44444444-4444-4444-8444-444444444444";

const client = { sub: CLIENT_ID, type: "client" as const };
const contractor = { sub: CONTRACTOR_ID, type: "contractor" as const };
const paging = { page: 1, pageSize: 20 };

const contract = (id: string, status: Contract["status"]): Contract =>
  ({
    id,
    status,
    clientId: CLIENT_ID,
    contractorId: CONTRACTOR_ID
  }) as Contract;

beforeEach(() => {
  vi.resetAllMocks();
});

describe("createJob", () => {
  const body = { description: "Logo", price: 10 };
  const params = { id: CONTRACT_ID };

  it.each(["new", "in_progress"] as const)(
    "creates a job on a %s contract",
    async (status) => {
      vi.mocked(contractsRepo.findContractById).mockResolvedValue(
        contract(CONTRACT_ID, status)
      );
      vi.mocked(jobsRepo.createJob).mockResolvedValue({ id: JOB_ID } as Job);

      await expect(createJob(body, params, client)).resolves.toMatchObject({
        id: JOB_ID
      });
    }
  );

  it("forbids a contractor", async () => {
    await expect(createJob(body, params, contractor)).rejects.toMatchObject({
      code: "FORBIDDEN"
    });
    expect(jobsRepo.createJob).not.toHaveBeenCalled();
  });

  it("throws 404 when the contract is not the client's", async () => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(null);

    await expect(createJob(body, params, client)).rejects.toMatchObject({
      code: "NOT_FOUND"
    });
  });

  it("rejects a terminated contract", async () => {
    vi.mocked(contractsRepo.findContractById).mockResolvedValue(
      contract(CONTRACT_ID, "terminated")
    );

    await expect(createJob(body, params, client)).rejects.toMatchObject({
      code: "CONTRACT_TERMINATED"
    });
    expect(jobsRepo.createJob).not.toHaveBeenCalled();
  });
});

describe("getJobs", () => {
  it("looks up jobs on all of the user's contracts", async () => {
    vi.mocked(contractsRepo.findUserContracts).mockResolvedValue([
      contract("a", "new"),
      contract("b", "terminated")
    ]);
    vi.mocked(jobsRepo.findJobs).mockResolvedValue({ jobs: [], total: 0 });

    await getJobs(client, paging);

    expect(jobsRepo.findJobs).toHaveBeenCalledWith(["a", "b"], 1, 20);
  });

  it("returns an empty page when the user has no contracts", async () => {
    vi.mocked(contractsRepo.findUserContracts).mockResolvedValue([]);

    const result = await getJobs(client, { page: 2, pageSize: 5 });

    expect(result).toEqual({ items: [], page: 2, pageSize: 5, total: 0 });
    expect(jobsRepo.findJobs).not.toHaveBeenCalled();
  });
});

describe("getUnpaidJobs", () => {
  it("only looks at active (in_progress) contracts", async () => {
    vi.mocked(contractsRepo.findUserContracts).mockResolvedValue([
      contract("new-one", "new"),
      contract("active", "in_progress"),
      contract("ended", "terminated")
    ]);
    vi.mocked(jobsRepo.findUnpaidJobs).mockResolvedValue({
      jobs: [],
      total: 0
    });

    await getUnpaidJobs(contractor, paging);

    expect(jobsRepo.findUnpaidJobs).toHaveBeenCalledWith(["active"], 1, 20);
  });

  it("returns an empty page when no contract is active", async () => {
    vi.mocked(contractsRepo.findUserContracts).mockResolvedValue([
      contract("ended", "terminated")
    ]);

    const result = await getUnpaidJobs(client, paging);

    expect(result).toEqual({ items: [], page: 1, pageSize: 20, total: 0 });
    expect(jobsRepo.findUnpaidJobs).not.toHaveBeenCalled();
  });
});

describe("payJob", () => {
  it("pays through the repository as the calling client", async () => {
    const receipt = {
      paymentId: "55555555-5555-4555-8555-555555555555",
      jobId: JOB_ID,
      amountPaid: 10,
      payerBalance: 0
    };
    vi.mocked(jobsRepo.payJob).mockResolvedValue(receipt);

    await expect(payJob(client, { id: JOB_ID })).resolves.toEqual(receipt);
    expect(jobsRepo.payJob).toHaveBeenCalledWith(JOB_ID, CLIENT_ID);
  });

  it("answers a contractor with 404, like any job that isn't theirs to pay", async () => {
    await expect(payJob(contractor, { id: JOB_ID })).rejects.toMatchObject({
      code: "NOT_FOUND"
    });
    expect(jobsRepo.payJob).not.toHaveBeenCalled();
  });
});
