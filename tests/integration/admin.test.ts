import {
  authHeader,
  bestProfessionResponse,
  createClient,
  createContract,
  createContractor,
  createPaidJob,
  createJob,
  createTestApp,
  parseBody,
  type App
} from "./helpers.js";
import { AppDataSource } from "../../src/db/config.js";
import type { Profile } from "../../src/db/entities/Profile.js";
import { bestClientsResponse } from "../../src/config/schemas.js";

const JAN_15 = new Date("2026-01-15T12:00:00Z");

describe("admin analytics", () => {
  let app: App;
  let admin: Profile;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    admin = await createClient({ isAdmin: true });
  });

  const get = (url: string, user: Profile = admin) =>
    app.inject({ method: "GET", url, headers: authHeader(app, user) });

  const range = "start=2026-01-01&end=2026-01-31";

  async function contractFor(profession: string, client?: Profile) {
    return createContract(
      client ?? (await createClient()),
      await createContractor({ profession })
    );
  }

  describe("access", () => {
    it.each(["best-profession", "best-clients"])(
      "returns 403 FORBIDDEN on /admin/%s for a non-admin",
      async (path) => {
        const user = await createContractor();

        const res = await get(`/admin/${path}?${range}`, user);

        expect(res.statusCode).toBe(403);
      }
    );

    it.each(["best-profession", "best-clients"])(
      "returns 401 on /admin/%s without a token",
      async (path) => {
        const res = await app.inject({
          method: "GET",
          url: `/admin/${path}?${range}`
        });

        expect(res.statusCode).toBe(401);
      }
    );
  });

  describe("validation", () => {
    it.each(["best-profession", "best-clients"])(
      "returns 400 on /admin/%s when start is after end",
      async (path) => {
        const res = await get(`/admin/${path}?start=2026-02-01&end=2026-01-01`);

        expect(res.statusCode).toBe(400);
      }
    );

    it.each(["start=2026-01-01", "start=yesterday&end=2026-01-01"])(
      "returns 400 for ?%s",
      async (query) => {
        const res = await get(`/admin/best-profession?${query}`);

        expect(res.statusCode).toBe(400);
      }
    );
  });

  describe("GET /admin/best-profession", () => {
    it("returns the profession that earned the most in the range", async () => {
      const programmer = await contractFor("Programmer");
      const designer = await contractFor("Designer");
      await createPaidJob(programmer, 100, JAN_15);
      await createPaidJob(designer, 80, JAN_15);
      await createPaidJob(designer, 30, JAN_15);

      const res = await get(`/admin/best-profession?${range}`);

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, bestProfessionResponse)).toEqual({
        profession: "Designer",
        earned: 110
      });
    });

    it("counts the whole end day (end is inclusive)", async () => {
      const programmer = await contractFor("Programmer");
      const designer = await contractFor("Designer");
      await createPaidJob(programmer, 100, JAN_15);
      await createPaidJob(designer, 150, new Date("2026-01-31T23:30:00Z"));

      const res = await get(`/admin/best-profession?${range}`);

      expect(parseBody(res, bestProfessionResponse)).toEqual({
        profession: "Designer",
        earned: 150
      });
    });

    it("uses UTC day boundaries whatever Node's timezone is", async () => {
      const programmer = await contractFor("Programmer");
      const designer = await contractFor("Designer");
      const inRange = await createPaidJob(programmer, 50, JAN_15);
      const outOfRange = await createPaidJob(designer, 500, JAN_15);
      // Timestamps written by Postgres itself, like the now() default on a real payment.
      const setPaidAt = (jobId: string, utc: string) =>
        AppDataSource.query(
          `UPDATE payments SET "createdAt" = $2::timestamptz WHERE "jobId" = $1`,
          [jobId, utc]
        );
      await setPaidAt(inRange.id, "2026-01-01 00:30:00+00");
      await setPaidAt(outOfRange.id, "2026-02-01 01:00:00+00");

      const nodeTimezone = process.env.TZ;
      process.env.TZ = "Asia/Gaza";
      try {
        const res = await get(`/admin/best-profession?${range}`);

        expect(parseBody(res, bestProfessionResponse)).toEqual({
          profession: "Programmer",
          earned: 50
        });
      } finally {
        process.env.TZ = nodeTimezone;
      }
    });

    it("counts the start day and ignores payments outside the range", async () => {
      const programmer = await contractFor("Programmer");
      const designer = await contractFor("Designer");
      await createPaidJob(programmer, 50, new Date("2026-01-01T00:00:00Z"));
      await createPaidJob(designer, 500, new Date("2025-12-31T23:59:59Z"));
      await createPaidJob(designer, 500, new Date("2026-02-01T00:00:00Z"));

      const res = await get(`/admin/best-profession?${range}`);

      expect(parseBody(res, bestProfessionResponse)).toEqual({
        profession: "Programmer",
        earned: 50
      });
    });

    it("ignores unpaid jobs", async () => {
      const programmer = await contractFor("Programmer");
      const designer = await contractFor("Designer");
      await createPaidJob(programmer, 10, JAN_15);
      await createJob(designer, 999);

      const res = await get(`/admin/best-profession?${range}`);

      expect(parseBody(res, bestProfessionResponse)).toEqual({
        profession: "Programmer",
        earned: 10
      });
    });

    it("breaks ties alphabetically", async () => {
      await createPaidJob(await contractFor("Writer"), 100, JAN_15);
      await createPaidJob(await contractFor("Designer"), 100, JAN_15);
      await createPaidJob(await contractFor("Programmer"), 100, JAN_15);

      const res = await get(`/admin/best-profession?${range}`);

      expect(parseBody(res, bestProfessionResponse)).toEqual({
        profession: "Designer",
        earned: 100
      });
    });

    it("returns { profession: null, earned: 0 } for an empty range", async () => {
      await createPaidJob(await contractFor("Programmer"), 100, JAN_15);

      const res = await get(
        "/admin/best-profession?start=2025-01-01&end=2025-01-31"
      );

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, bestProfessionResponse)).toEqual({
        profession: null,
        earned: 0
      });
    });
  });

  describe("GET /admin/best-clients", () => {
    async function clientWhoPaid(
      firstName: string,
      lastName: string,
      amount: number,
      paidAt = JAN_15
    ) {
      const client = await createClient({ firstName, lastName });
      await createPaidJob(
        await contractFor("Programmer", client),
        amount,
        paidAt
      );
      return client;
    }

    it("returns the top 2 clients by default, highest first", async () => {
      const top = await clientWhoPaid("Reece", "Moyer", 300);
      const second = await clientWhoPaid("Debora", "Martin", 200);
      await clientWhoPaid("Third", "Person", 100);

      const res = await get(`/admin/best-clients?${range}`);

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, bestClientsResponse)).toEqual([
        { id: top.id, fullName: "Reece Moyer", totalPaid: 300 },
        { id: second.id, fullName: "Debora Martin", totalPaid: 200 }
      ]);
    });

    it("respects the limit parameter", async () => {
      await clientWhoPaid("A", "A", 300);
      await clientWhoPaid("B", "B", 200);
      await clientWhoPaid("C", "C", 100);

      const one = await get(`/admin/best-clients?${range}&limit=1`);
      const three = await get(`/admin/best-clients?${range}&limit=3`);

      expect(parseBody(one, bestClientsResponse)).toHaveLength(1);
      expect(parseBody(three, bestClientsResponse)).toHaveLength(3);
    });

    it("rejects a limit that is not a positive integer", async () => {
      const zero = await get(`/admin/best-clients?${range}&limit=0`);
      const fraction = await get(`/admin/best-clients?${range}&limit=1.5`);

      expect(zero.statusCode).toBe(400);
      expect(fraction.statusCode).toBe(400);
    });

    it("keeps two clients with the same name apart", async () => {
      const first = await clientWhoPaid("Debora", "Martin", 99);
      const second = await clientWhoPaid("Debora", "Martin", 21);

      const res = await get(`/admin/best-clients?${range}&limit=5`);

      expect(parseBody(res, bestClientsResponse)).toEqual([
        { id: first.id, fullName: "Debora Martin", totalPaid: 99 },
        { id: second.id, fullName: "Debora Martin", totalPaid: 21 }
      ]);
    });

    it("sums every payment of the same client", async () => {
      const client = await clientWhoPaid("Reece", "Moyer", 100.1);
      await createPaidJob(await contractFor("Designer", client), 0.2, JAN_15);

      const res = await get(`/admin/best-clients?${range}`);

      expect(parseBody(res, bestClientsResponse)[0]).toEqual({
        id: client.id,
        fullName: "Reece Moyer",
        totalPaid: 100.3
      });
    });

    it("counts the whole end day (end is inclusive)", async () => {
      const late = await clientWhoPaid(
        "Late",
        "Payer",
        500,
        new Date("2026-01-31T23:30:00Z")
      );

      const res = await get(`/admin/best-clients?${range}`);

      expect(parseBody(res, bestClientsResponse).map((c) => c.id)).toEqual([
        late.id
      ]);
    });

    it("returns [] for an empty range", async () => {
      await clientWhoPaid("A", "A", 300);

      const res = await get(
        "/admin/best-clients?start=2025-01-01&end=2025-01-31"
      );

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, bestClientsResponse)).toEqual([]);
    });
  });

  describe("with payments made through POST /jobs/:id/pay", () => {
    it("counts what the pay endpoint records", async () => {
      const client = await createClient({
        firstName: "Sara",
        lastName: "Ali",
        balance: 500
      });
      const contract = await contractFor("Designer", client);
      for (const price of [120.5, 79.5]) {
        const job = await createJob(contract, price);
        const res = await app.inject({
          method: "POST",
          url: `/jobs/${job.id}/pay`,
          headers: authHeader(app, client)
        });
        expect(res.statusCode).toBe(200);
      }
      // A range around now, so the test doesn't depend on the exact day it runs.
      const day = (offset: number) =>
        new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
      const today = `start=${day(-1)}&end=${day(1)}`;

      const profession = await get(`/admin/best-profession?${today}`);
      const clients = await get(`/admin/best-clients?${today}`);

      expect(parseBody(profession, bestProfessionResponse)).toEqual({
        profession: "Designer",
        earned: 200
      });
      expect(parseBody(clients, bestClientsResponse)).toEqual([
        { id: client.id, fullName: "Sara Ali", totalPaid: 200 }
      ]);
    });
  });
});
