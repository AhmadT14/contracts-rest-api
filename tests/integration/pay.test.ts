import { EntityManager } from "typeorm";
import { AppDataSource } from "../../src/db/config.js";
import { Payments } from "../../src/db/entities/Payments.js";
import { paymentResponse } from "../../src/config/schemas.js";
import type { Contract } from "../../src/db/entities/Contract.js";
import type { Job } from "../../src/db/entities/Job.js";
import type { Profile } from "../../src/db/entities/Profile.js";
import {
  authHeader,
  createClient,
  createContract,
  createContractor,
  createJob,
  createTestApp,
  getBalance,
  getJob,
  parseBody,
  totalBalance,
  type App,
  errorOf
} from "./helpers.js";

describe("POST /jobs/:id/pay", () => {
  let app: App;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const pay = (job: Job, user: Profile) =>
    app.inject({
      method: "POST",
      url: `/jobs/${job.id}/pay`,
      headers: authHeader(app, user)
    });

  async function setup(
    clientBalance: number,
    price: number,
    status: Contract["status"] = "in_progress"
  ) {
    const client = await createClient({ balance: clientBalance });
    const contractor = await createContractor({ balance: 10 });
    const contract = await createContract(client, contractor, status);
    const job = await createJob(contract, price);
    return { client, contractor, contract, job };
  }

  it("moves the price from client to contractor and marks the job paid", async () => {
    const { client, contractor, job } = await setup(100, 75.5);

    const res = await pay(job, client);

    expect(res.statusCode).toBe(200);
    expect(parseBody(res, paymentResponse)).toMatchObject({
      jobId: job.id,
      payerBalance: 24.5
    });
    expect(await getBalance(client)).toBe(24.5);
    expect(await getBalance(contractor)).toBe(85.5);
    const paid = await getJob(job);
    expect(paid.paid).toBe(true);
    expect(paid.paymentDate).toBeInstanceOf(Date);
    const payments = await AppDataSource.getRepository(Payments).find();
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({
      jobId: job.id,
      payerId: client.id,
      receiverId: contractor.id,
      status: "completed"
    });
    expect(Number(String(payments[0]?.payment))).toBe(75.5);
  });

  it("allows a balance exactly equal to the price, leaving 0", async () => {
    const { client, job } = await setup(75.5, 75.5);

    const res = await pay(job, client);

    expect(res.statusCode).toBe(200);
    expect(await getBalance(client)).toBe(0);
  });

  it("returns 404 for a job that does not exist", async () => {
    const { client } = await setup(100, 10);

    const res = await app.inject({
      method: "POST",
      url: "/jobs/00000000-0000-4000-8000-000000000000/pay",
      headers: authHeader(app, client)
    });

    expect(res.statusCode).toBe(404);
  });

  it("returns 404 to a client who is not on the contract", async () => {
    const { client, job } = await setup(100, 10);
    const stranger = await createClient({ balance: 100 });

    const res = await pay(job, stranger);

    expect(res.statusCode).toBe(404);
    expect(await getBalance(stranger)).toBe(100);
    expect(await getBalance(client)).toBe(100);
    expect((await getJob(job)).paid).toBe(false);
  });

  it("returns 404 to the contract's contractor (only the client may pay)", async () => {
    const { contractor, job } = await setup(100, 10);

    const res = await pay(job, contractor);

    expect(res.statusCode).toBe(404);
    expect((await getJob(job)).paid).toBe(false);
  });

  it("returns 409 JOB_ALREADY_PAID for a paid job", async () => {
    const { client, job } = await setup(100, 10);
    await pay(job, client);

    const res = await pay(job, client);

    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe("JOB_ALREADY_PAID");
    expect(await getBalance(client)).toBe(90);
  });

  it.each(["new", "terminated"] as const)(
    "returns 409 CONTRACT_NOT_ACTIVE when the contract is %s",
    async (status) => {
      const { client, job } = await setup(100, 10, status);

      const res = await pay(job, client);

      expect(res.statusCode).toBe(409);
      expect(errorOf(res).code).toBe("CONTRACT_NOT_ACTIVE");
      expect(await getBalance(client)).toBe(100);
      expect((await getJob(job)).paid).toBe(false);
    }
  );

  it("returns 409 INSUFFICIENT_FUNDS when the balance is lower than the price", async () => {
    const { client, contractor, job } = await setup(75.49, 75.5);

    const res = await pay(job, client);

    expect(res.statusCode).toBe(409);
    expect(errorOf(res).code).toBe("INSUFFICIENT_FUNDS");
    expect(await getBalance(client)).toBe(75.49);
    expect(await getBalance(contractor)).toBe(10);
    expect((await getJob(job)).paid).toBe(false);
  });

  it("rolls everything back when the contractor update fails halfway", async () => {
    const { client, contractor, job } = await setup(100, 40);
    vi.spyOn(EntityManager.prototype, "increment").mockRejectedValueOnce(
      new Error("contractor update failed")
    );

    const res = await pay(job, client);

    expect(res.statusCode).toBe(500);
    expect(errorOf(res).message).not.toContain("contractor update failed");
    expect(await getBalance(client)).toBe(100);
    expect(await getBalance(contractor)).toBe(10);
    expect((await getJob(job)).paid).toBe(false);
    expect(await AppDataSource.getRepository(Payments).count()).toBe(0);
  });

  it("pays only once when two requests arrive at the same time", async () => {
    const { client, contractor, job } = await setup(100, 30);

    const results = await Promise.all([pay(job, client), pay(job, client)]);

    const codes = results.map((r) => r.statusCode).sort();
    expect(codes).toEqual([200, 409]);
    const conflict = results.find((r) => r.statusCode === 409);
    expect(conflict && errorOf(conflict).code).toBe("JOB_ALREADY_PAID");
    expect(await getBalance(client)).toBe(70);
    expect(await getBalance(contractor)).toBe(40);
  });

  it("keeps the sum of all balances unchanged across many payments", async () => {
    const clientA = await createClient({ balance: 500.1 });
    const clientB = await createClient({ balance: 0.3 });
    const contractorA = await createContractor({ balance: 0.1 });
    const contractorB = await createContractor({ balance: 0.2 });
    const jobs: [Job, Profile][] = [];
    for (const [client, contractor] of [
      [clientA, contractorA],
      [clientA, contractorB],
      [clientB, contractorA]
    ] as const) {
      const contract = await createContract(client, contractor);
      for (const price of [0.1, 0.2, 33.33, 100.01]) {
        jobs.push([await createJob(contract, price), client]);
      }
    }
    const before = await totalBalance();

    const sequential: number[] = [];
    for (const [job, client] of jobs) {
      sequential.push((await pay(job, client)).statusCode);
    }

    expect(sequential.filter((status) => status === 200)).toHaveLength(10);
    expect(await getBalance(clientA)).toBe(232.82);
    expect(await getBalance(clientB)).toBe(0);

    const contract = await createContract(clientA, contractorB);
    const fresh = await Promise.all(
      [1, 2, 3, 4, 5].map(() => createJob(contract, 100))
    );
    const concurrent = await Promise.all(fresh.map((job) => pay(job, clientA)));
    const statuses = concurrent.map((res) => res.statusCode);

    expect(statuses.filter((status) => status === 200)).toHaveLength(2);
    expect(statuses.filter((status) => status === 409)).toHaveLength(3);
    expect(await getBalance(clientA)).toBe(32.82);
    expect(await totalBalance()).toBe(before);
  });
});
