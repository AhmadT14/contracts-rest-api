import type { Contract } from "../../src/db/entities/Contract.js";
import { contractsPage, contractsResponse } from "../../src/config/schemas.js";
import {
  authHeader,
  createClient,
  createContract,
  createContractor,
  createTestApp,
  getContract,
  parseBody,
  type App,
  errorOf
} from "./helpers.js";

describe("contracts", () => {
  let app: App;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("POST /contracts", () => {
    it("lets a client create a contract with a contractor, status new", async () => {
      const client = await createClient();
      const contractor = await createContractor();

      const res = await app.inject({
        method: "POST",
        url: "/contracts",
        headers: authHeader(app, client),
        payload: { contractorId: contractor.id, terms: "Build a website" }
      });

      expect(res.statusCode).toBe(201);
      expect(parseBody(res, contractsResponse)).toMatchObject({
        status: "new",
        clientId: client.id,
        contractorId: contractor.id,
        terms: "Build a website"
      });
    });

    it("returns 403 when a contractor tries to create a contract", async () => {
      const contractor = await createContractor();
      const other = await createContractor();

      const res = await app.inject({
        method: "POST",
        url: "/contracts",
        headers: authHeader(app, contractor),
        payload: { contractorId: other.id, terms: "x" }
      });

      expect(res.statusCode).toBe(403);
    });

    it("rejects a client contracting with another client", async () => {
      const client = await createClient();
      const otherClient = await createClient();

      const res = await app.inject({
        method: "POST",
        url: "/contracts",
        headers: authHeader(app, client),
        payload: { contractorId: otherClient.id, terms: "x" }
      });

      expect(res.statusCode).toBe(409);
      expect(errorOf(res).code).toBe("INVALID_CONTRACTOR");
    });

    it("returns 404 when the contractor does not exist", async () => {
      const client = await createClient();

      const res = await app.inject({
        method: "POST",
        url: "/contracts",
        headers: authHeader(app, client),
        payload: {
          contractorId: "00000000-0000-4000-8000-000000000000",
          terms: "x"
        }
      });

      expect(res.statusCode).toBe(404);
    });

    it("returns 401 without a token", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/contracts",
        payload: { contractorId: crypto.randomUUID(), terms: "x" }
      });

      expect(res.statusCode).toBe(401);
    });
  });

  describe("GET /contracts/:id", () => {
    it("returns the contract to its client and its contractor", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      const contract = await createContract(client, contractor);

      for (const user of [client, contractor]) {
        const res = await app.inject({
          method: "GET",
          url: `/contracts/${contract.id}`,
          headers: authHeader(app, user)
        });
        expect(res.statusCode).toBe(200);
        expect(parseBody(res, contractsResponse)).toMatchObject({
          id: contract.id
        });
      }
    });

    it("returns 404 (not 403) to a user who is not on the contract", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      const contract = await createContract(client, contractor);
      const stranger = await createClient();

      const res = await app.inject({
        method: "GET",
        url: `/contracts/${contract.id}`,
        headers: authHeader(app, stranger)
      });

      expect(res.statusCode).toBe(404);
      expect(errorOf(res).code).toBe("NOT_FOUND");
    });

    it("returns 400 for an id that is not a uuid", async () => {
      const client = await createClient();

      const res = await app.inject({
        method: "GET",
        url: "/contracts/12",
        headers: authHeader(app, client)
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe("GET /contracts", () => {
    it("returns only active (in_progress) contracts by default", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      const active = await createContract(client, contractor, "in_progress");
      await createContract(client, contractor, "new");
      await createContract(client, contractor, "terminated");

      const res = await app.inject({
        method: "GET",
        url: "/contracts",
        headers: authHeader(app, client)
      });

      expect(res.statusCode).toBe(200);
      const body = parseBody(res, contractsPage);
      expect(body.items.map((c) => c.id)).toEqual([active.id]);
      expect(body.total).toBe(1);
    });

    it("filters by ?status=", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      await createContract(client, contractor, "in_progress");
      const terminated = await createContract(client, contractor, "terminated");

      const res = await app.inject({
        method: "GET",
        url: "/contracts?status=terminated",
        headers: authHeader(app, contractor)
      });

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, contractsPage).items.map((c) => c.id)).toEqual([
        terminated.id
      ]);
    });

    it("never includes another user's contracts", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      await createContract(client, contractor);
      const stranger = await createClient();

      const res = await app.inject({
        method: "GET",
        url: "/contracts",
        headers: authHeader(app, stranger)
      });

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, contractsPage)).toMatchObject({
        items: [],
        total: 0
      });
    });

    it("paginates with { items, page, pageSize, total }", async () => {
      const client = await createClient();
      const contractor = await createContractor();
      for (let i = 0; i < 5; i++) {
        await createContract(client, contractor);
      }

      const first = await app.inject({
        method: "GET",
        url: "/contracts?page=1&pageSize=2",
        headers: authHeader(app, client)
      });
      const last = await app.inject({
        method: "GET",
        url: "/contracts?page=3&pageSize=2",
        headers: authHeader(app, client)
      });

      expect(parseBody(first, contractsPage)).toMatchObject({
        page: 1,
        pageSize: 2,
        total: 5
      });
      expect(parseBody(first, contractsPage).items).toHaveLength(2);
      expect(parseBody(last, contractsPage).items).toHaveLength(1);
    });

    it("defaults to page 1 and pageSize 20", async () => {
      const client = await createClient();

      const res = await app.inject({
        method: "GET",
        url: "/contracts",
        headers: authHeader(app, client)
      });

      expect(parseBody(res, contractsPage)).toMatchObject({
        page: 1,
        pageSize: 20
      });
    });

    it.each(["pageSize=101", "pageSize=0", "page=0", "status=done"])(
      "returns 400 for ?%s",
      async (query) => {
        const client = await createClient();

        const res = await app.inject({
          method: "GET",
          url: `/contracts?${query}`,
          headers: authHeader(app, client)
        });

        expect(res.statusCode).toBe(400);
      }
    );
  });

  describe("PATCH /contracts/:id/status", () => {
    const patchStatus = async (
      contract: Contract,
      userIsClient: boolean,
      status: string
    ) => {
      const user = userIsClient
        ? { id: contract.clientId, type: "client" as const }
        : { id: contract.contractorId, type: "contractor" as const };
      return app.inject({
        method: "PATCH",
        url: `/contracts/${contract.id}/status`,
        headers: {
          authorization: `Bearer ${app.jwt.sign({ sub: user.id, type: user.type })}`
        },
        payload: { status }
      });
    };

    it.each([
      ["new", "in_progress"],
      ["new", "terminated"],
      ["in_progress", "terminated"]
    ] as const)("allows %s -> %s", async (from, to) => {
      const contract = await createContract(
        await createClient(),
        await createContractor(),
        from
      );

      const res = await patchStatus(contract, true, to);

      expect(res.statusCode).toBe(200);
      expect((await getContract(contract)).status).toBe(to);
    });

    it("lets the contractor move the status too", async () => {
      const contract = await createContract(
        await createClient(),
        await createContractor(),
        "new"
      );

      const res = await patchStatus(contract, false, "in_progress");

      expect(res.statusCode).toBe(200);
      expect((await getContract(contract)).status).toBe("in_progress");
    });

    it.each([
      ["new", "new"],
      ["in_progress", "new"],
      ["in_progress", "in_progress"],
      ["terminated", "new"],
      ["terminated", "in_progress"],
      ["terminated", "terminated"]
    ] as const)(
      "rejects %s -> %s with 409 INVALID_STATUS_CHANGE",
      async (from, to) => {
        const contract = await createContract(
          await createClient(),
          await createContractor(),
          from
        );

        const res = await patchStatus(contract, true, to);

        expect(res.statusCode).toBe(409);
        expect(errorOf(res).code).toBe("INVALID_STATUS_CHANGE");
        expect((await getContract(contract)).status).toBe(from);
      }
    );

    it("returns 404 to a user who is not on the contract, and changes nothing", async () => {
      const contract = await createContract(
        await createClient(),
        await createContractor(),
        "new"
      );
      const stranger = await createContractor();

      const res = await app.inject({
        method: "PATCH",
        url: `/contracts/${contract.id}/status`,
        headers: authHeader(app, stranger),
        payload: { status: "in_progress" }
      });

      expect(res.statusCode).toBe(404);
      expect((await getContract(contract)).status).toBe("new");
    });

    it("returns 400 for an unknown status", async () => {
      const contract = await createContract(
        await createClient(),
        await createContractor(),
        "new"
      );

      const res = await patchStatus(contract, true, "done");

      expect(res.statusCode).toBe(400);
    });
  });
});
