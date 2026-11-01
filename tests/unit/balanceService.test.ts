import { deposit } from "../../src/services/balanceService.js";
import * as repo from "../../src/db/repositories/balanceRepository.js";

vi.mock("../../src/db/repositories/balanceRepository.js");

const CLIENT_ID = "11111111-1111-4111-8111-111111111111";
const client = { sub: CLIENT_ID, type: "client" as const };
const contractor = {
  sub: "22222222-2222-4222-8222-222222222222",
  type: "contractor" as const
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("deposit", () => {
  beforeEach(() => {
    vi.mocked(repo.sumUnpaidJobs).mockResolvedValue(400);
    vi.mocked(repo.depositMoney).mockImplementation((_id, amount) =>
      Promise.resolve(amount)
    );
  });

  it.each([100, 50, 0.01])("allows %d (within 25%% of 400)", async (amount) => {
    await expect(deposit({ amount }, client, CLIENT_ID)).resolves.toBe(amount);
    expect(repo.depositMoney).toHaveBeenCalledWith(CLIENT_ID, amount);
  });

  it("rejects 100.01 with DEPOSIT_LIMIT_EXCEEDED", async () => {
    await expect(
      deposit({ amount: 100.01 }, client, CLIENT_ID)
    ).rejects.toMatchObject({
      statusCode: 409,
      code: "DEPOSIT_LIMIT_EXCEEDED"
    });
    expect(repo.depositMoney).not.toHaveBeenCalled();
  });

  it("rejects every deposit when there are no unpaid jobs", async () => {
    vi.mocked(repo.sumUnpaidJobs).mockResolvedValue(0);

    await expect(
      deposit({ amount: 0.01 }, client, CLIENT_ID)
    ).rejects.toMatchObject({
      code: "DEPOSIT_LIMIT_EXCEEDED"
    });
  });

  it("handles limits that are not exact in binary floating point", async () => {
    vi.mocked(repo.sumUnpaidJobs).mockResolvedValue(0.4);

    await expect(deposit({ amount: 0.1 }, client, CLIENT_ID)).resolves.toBe(
      0.1
    );
  });

  it("forbids a contractor", async () => {
    await expect(
      deposit({ amount: 10 }, contractor, contractor.sub)
    ).rejects.toMatchObject({
      statusCode: 403
    });
    expect(repo.depositMoney).not.toHaveBeenCalled();
  });

  it("answers 404 when depositing into someone else's balance", async () => {
    await expect(
      deposit({ amount: 10 }, client, contractor.sub)
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(repo.sumUnpaidJobs).not.toHaveBeenCalled();
    expect(repo.depositMoney).not.toHaveBeenCalled();
  });
});
