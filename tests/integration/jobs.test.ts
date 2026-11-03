import { AppDataSource } from "../../src/db/config.js";
import { Job } from "../../src/db/entities/Job.js";
import { jobResponse, jobsPage } from "../../src/config/schemas.js";
import {
  authHeader,
  createClient,
  createContract,
  createContractor,
  createJob,
  createTestApp,
  errorOf,
  getContract,
  parseBody,
  type App
} from "./helpers.js";

describe("jobs", () => {
  let app: App;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const countJobs = () => AppDataSource.getRepository(Job).count();

  describe("POST /contracts/:id/jobs", () => {
    it("lets the contract's client add a job and moves a new contract to in_progress", async () => {
      const client = await createClient();
      const contract = await createContract(
        client,
        await createContractor(),
        "new"
      );

      const res = await app.inject({
        method: "POST",
        url: `/contracts/${contract.id}/jobs`,
        headers: authHeader(app, client),
        payload: { description: "Logo", price: 120.5 }
      });

      expect(res.statusCode).toBe(201);
      expect(parseBody(res, jobResponse)).toMatchObject({
        description: "Logo",
        price: 120.5,
        paid: false,
        paymentDate: null,
        contractId: contract.id
      });
      expect(await countJobs()).toBe(1);
      expect((await getContract(contract)).status).toBe("in_progress");
    });

    it("returns 404 to a client who is not on the contract", async () => {
      const contract = await createContract(
        await createClient(),
        await createContractor()
      );
      const stranger = await createClient();

      const res = await app.inject({
        method: "POST",
        url: `/contracts/${contract.id}/jobs`,
        headers: authHeader(app, stranger),
        payload: { description: "Logo", price: 10 }
      });

      expect(res.statusCode).toBe(404);
      expect(await countJobs()).toBe(0);
    });

    it("does not let the contract's contractor add a job", async () => {
      const contractor = await createContractor();
      const contract = await createContract(await createClient(), contractor);

      const res = await app.inject({
        method: "POST",
        url: `/contracts/${contract.id}/jobs`,
        headers: authHeader(app, contractor),
        payload: { description: "Logo", price: 10 }
      });

      expect(res.statusCode).toBe(403);
      expect(await countJobs()).toBe(0);
    });

    it("rejects a job on a terminated contract", async () => {
      const client = await createClient();
      const contract = await createContract(
        client,
        await createContractor(),
        "terminated"
      );

      const res = await app.inject({
        method: "POST",
        url: `/contracts/${contract.id}/jobs`,
        headers: authHeader(app, client),
        payload: { description: "Logo", price: 10 }
      });

      expect(res.statusCode).toBe(409);
      expect(errorOf(res).code).toBe("CONTRACT_TERMINATED");
      expect(await countJobs()).toBe(0);
    });

    it.each([
      ["missing description", { price: 10 }],
      ["zero price", { description: "x", price: 0 }],
      ["negative price", { description: "x", price: -5 }],
      ["more than 2 decimals", { description: "x", price: 10.001 }],
      ["boolean price", { description: "x", price: true }],
      ["string price", { description: "x", price: "1e1" }]
    ])("returns 400 for %s", async (_name, payload) => {
      const client = await createClient();
      const contract = await createContract(client, await createContractor());

      const res = await app.inject({
        method: "POST",
        url: `/contracts/${contract.id}/jobs`,
        headers: authHeader(app, client),
        payload
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe("GET /jobs", () => {
    it("returns the jobs of both the client and the contractor, paginated", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      const contract = await createContract(client, contractor);
      await createJob(contract, 10);
      await createJob(contract, 20);
      await createJob(contract, 30, { paymentDate: new Date() });

      for (const user of [client, contractor]) {
        const res = await app.inject({
          method: "GET",
          url: "/jobs?page=1&pageSize=2",
          headers: authHeader(app, user)
        });

        expect(res.statusCode).toBe(200);
        const body = parseBody(res, jobsPage);
        expect(body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
        expect(body.items).toHaveLength(2);
      }
    });

    it("never returns another user's jobs", async () => {
      const others = await createContract(
        await createClient(),
        await createContractor()
      );
      await createJob(others, 10);
      await createJob(others, 20);
      const stranger = await createClient();
      const own = await createContract(stranger, await createContractor());
      const ownJob = await createJob(own, 30);

      const res = await app.inject({
        method: "GET",
        url: "/jobs",
        headers: authHeader(app, stranger)
      });

      expect(res.statusCode).toBe(200);
      const body = parseBody(res, jobsPage);
      expect(body.items.map((j) => j.id)).toEqual([ownJob.id]);
      expect(body.total).toBe(1);
    });

    it("returns 400 for pageSize over 100", async () => {
      const client = await createClient();

      const res = await app.inject({
        method: "GET",
        url: "/jobs?pageSize=101",
        headers: authHeader(app, client)
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe("GET /jobs/unpaid", () => {
    it("returns only unpaid jobs on active (in_progress) contracts", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      const active = await createContract(client, contractor, "in_progress");
      const fresh = await createContract(client, contractor, "new");
      const ended = await createContract(client, contractor, "terminated");
      const wanted = await createJob(active, 10);
      await createJob(active, 20, { paymentDate: new Date() });
      await createJob(fresh, 30);
      await createJob(ended, 40);

      for (const user of [client, contractor]) {
        const res = await app.inject({
          method: "GET",
          url: "/jobs/unpaid",
          headers: authHeader(app, user)
        });

        expect(res.statusCode).toBe(200);
        const body = parseBody(res, jobsPage);
        expect(body.items.map((j) => j.id)).toEqual([wanted.id]);
        expect(body.total).toBe(1);
      }
    });

    it("never returns another user's unpaid jobs", async () => {
      const others = await createContract(
        await createClient(),
        await createContractor()
      );
      await createJob(others, 10);
      await createJob(others, 20);
      const stranger = await createContractor();
      const own = await createContract(await createClient(), stranger);
      const ownJob = await createJob(own, 30);

      const res = await app.inject({
        method: "GET",
        url: "/jobs/unpaid",
        headers: authHeader(app, stranger)
      });

      expect(res.statusCode).toBe(200);
      const body = parseBody(res, jobsPage);
      expect(body.items.map((j) => j.id)).toEqual([ownJob.id]);
      expect(body.total).toBe(1);
    });
  });
});
