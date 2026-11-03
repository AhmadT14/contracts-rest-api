import { AppDataSource } from "../../src/db/config.js";
import type { Profile } from "../../src/db/entities/Profile.js";
import {
  authHeader,
  createClient,
  createContract,
  createContractor,
  createJob,
  createTestApp,
  getBalance,
  type App,
  errorOf
} from "./helpers.js";

describe("POST /balances/deposit/:userId", () => {
  let app: App;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const deposit = (user: Profile, amount: unknown, userId = user.id) =>
    app.inject({
      method: "POST",
      url: `/balances/deposit/${userId}`,
      headers: authHeader(app, user),
      payload: { amount }
    });

  /** A client with unpaid jobs on active contracts worth 200 + 150 + 50 = 400. */
  async function clientWithUnpaid400() {
    const client = await createClient();
    const contract = await createContract(client, await createContractor());
    await createJob(contract, 200);
    await createJob(contract, 150);
    await createJob(contract, 50);
    return client;
  }

  it.each([
    [100, 100],
    [50, 50]
  ])(
    "allows a deposit of %d when the limit is 100",
    async (amount, expected) => {
      const client = await clientWithUnpaid400();

      const res = await deposit(client, amount);

      expect(res.statusCode).toBe(200);
      expect(await getBalance(client)).toBe(expected);
    }
  );

  it("waits for a payment holding the client's row, then checks the new limit", async () => {
    const client = await createClient();
    const contract = await createContract(client, await createContractor());
    const job = await createJob(contract, 400);

    // Hold the client's row and pay the only job, like payJob, while a deposit arrives.
    const payment = AppDataSource.createQueryRunner();
    await payment.connect();
    await payment.startTransaction();
    await payment.query(`SELECT id FROM profile WHERE id = $1 FOR UPDATE`, [
      client.id
    ]);
    await payment.query(`UPDATE job SET paid = true WHERE id = $1`, [job.id]);

    const pending = deposit(client, 100);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await payment.commitTransaction();
    await payment.release();
    const res = await pending;

    // Read before the payment, the limit was 100; after it there is nothing unpaid.
    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe("DEPOSIT_LIMIT_EXCEEDED");
    expect(await getBalance(client)).toBe(0);
  });

  it("rejects 100.01 with 409 DEPOSIT_LIMIT_EXCEEDED", async () => {
    const client = await clientWithUnpaid400();

    const res = await deposit(client, 100.01);

    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe("DEPOSIT_LIMIT_EXCEEDED");
    expect(await getBalance(client)).toBe(0);
  });

  it("rejects every deposit when the client has no unpaid jobs", async () => {
    const client = await createClient();

    const res = await deposit(client, 0.01);

    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe("DEPOSIT_LIMIT_EXCEEDED");
  });

  it("ignores paid jobs and jobs on non-active contracts for the limit", async () => {
    const client = await createClient();
    const contractor = await createContractor();
    const active = await createContract(client, contractor, "in_progress");
    await createJob(active, 40);
    await createJob(active, 1000, { paymentDate: new Date() });
    await createJob(await createContract(client, contractor, "new"), 1000);
    await createJob(
      await createContract(client, contractor, "terminated"),
      1000
    );

    const atLimit = await deposit(client, 10);
    const overLimit = await deposit(client, 10.01);

    expect(atLimit.statusCode).toBe(200);
    expect(overLimit.statusCode).toBe(409);
  });

  it("returns 404 when :userId is not the logged-in user", async () => {
    const client = await clientWithUnpaid400();
    const other = await clientWithUnpaid400();

    const res = await deposit(client, 10, other.id);

    expect(res.statusCode).toBe(404);
    expect(await getBalance(client)).toBe(0);
    expect(await getBalance(other)).toBe(0);
  });

  it("does not let a contractor deposit", async () => {
    const contractor = await createContractor();

    const res = await deposit(contractor, 10);

    expect(res.statusCode).toBe(403);
    expect(await getBalance(contractor)).toBe(0);
  });

  it.each([
    ["zero", 0],
    ["negative", -10],
    ["more than 2 decimals", 10.001],
    ["not a number", "ten"],
    ["boolean", true],
    ["numeric string", "10"],
    ["exponent string", "1e1"]
  ])("returns 400 for a %s amount", async (_name, amount) => {
    const client = await clientWithUnpaid400();

    const res = await deposit(client, amount);

    expect(res.statusCode).toBe(400);
    expect(await getBalance(client)).toBe(0);
  });

  it("returns 401 without a token", async () => {
    const client = await createClient();

    const res = await app.inject({
      method: "POST",
      url: `/balances/deposit/${client.id}`,
      payload: { amount: 10 }
    });

    expect(res.statusCode).toBe(401);
  });
});
