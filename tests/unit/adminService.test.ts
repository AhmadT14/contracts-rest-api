import {
  adminBestClients,
  adminBestProfession
} from "../../src/services/adminService.js";
import { adminQuery } from "../../src/config/schemas.js";
import * as repo from "../../src/db/repositories/adminRepository.js";
import type { Profile } from "../../src/db/entities/Profile.js";

vi.mock("../../src/db/repositories/adminRepository.js");

const user = {
  sub: "11111111-1111-4111-8111-111111111111",
  type: "client" as const
};
const query = {
  start: new Date("2026-01-01"),
  end: new Date("2026-01-31"),
  limit: 2
};
const FEB_1 = new Date("2026-02-01");

beforeEach(() => {
  vi.resetAllMocks();
});

const asAdmin = () =>
  vi.mocked(repo.findAdmin).mockResolvedValue({ isAdmin: true } as Profile);

describe("adminBestProfession", () => {
  it("returns the repository result for an admin", async () => {
    asAdmin();
    vi.mocked(repo.findBestProfession).mockResolvedValue({
      profession: "Designer",
      earned: 110
    });

    await expect(adminBestProfession(user, query)).resolves.toEqual({
      profession: "Designer",
      earned: 110
    });
    expect(repo.findBestProfession).toHaveBeenCalledWith(query.start, FEB_1);
  });

  it("forbids (403) a non-admin", async () => {
    vi.mocked(repo.findAdmin).mockResolvedValue(null);

    await expect(adminBestProfession(user, query)).rejects.toMatchObject({
      code: "FORBIDDEN"
    });
    expect(repo.findBestProfession).not.toHaveBeenCalled();
  });
});

describe("adminBestClients", () => {
  it("passes the range (end inclusive) and limit to the repository", async () => {
    asAdmin();
    vi.mocked(repo.findBestClients).mockResolvedValue([]);

    await expect(adminBestClients(user, query)).resolves.toEqual([]);
    expect(repo.findBestClients).toHaveBeenCalledWith(query.start, FEB_1, 2);
  });

  it("forbids (403) a non-admin", async () => {
    vi.mocked(repo.findAdmin).mockResolvedValue(null);

    await expect(adminBestClients(user, query)).rejects.toMatchObject({
      code: "FORBIDDEN"
    });
    expect(repo.findBestClients).not.toHaveBeenCalled();
  });
});

describe("adminQuery", () => {
  it("parses the dates and defaults limit to 2", () => {
    expect(
      adminQuery.parse({ start: "2026-01-01", end: "2026-01-31" })
    ).toEqual(query);
  });

  it("accepts the same day as start and end", () => {
    const result = adminQuery.safeParse({
      start: "2026-01-31",
      end: "2026-01-31"
    });

    expect(result.success).toBe(true);
  });

  it.each([
    ["start after end", { start: "2026-02-01", end: "2026-01-01" }],
    ["a date that isn't YYYY-MM-DD", { start: "yesterday", end: "2026-01-01" }],
    ["a missing end", { start: "2026-01-01" }],
    ["limit 0", { start: "2026-01-01", end: "2026-01-31", limit: "0" }],
    [
      "a fractional limit",
      { start: "2026-01-01", end: "2026-01-31", limit: "1.5" }
    ]
  ])("rejects %s", (_name, input) => {
    expect(adminQuery.safeParse(input).success).toBe(false);
  });
});
