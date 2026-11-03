import { AppDataSource } from "../../src/db/config.js";
import { healthResponse } from "../../src/config/schemas.js";
import { createTestApp, parseBody, type App } from "./helpers.js";

describe("GET /health", () => {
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

  it("returns ok when the database answers", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });

    expect(res.statusCode).toBe(200);
    expect(parseBody(res, healthResponse)).toEqual({ status: "ok" });
  });

  it("returns 503 when the app's own data source fails", async () => {
    vi.spyOn(AppDataSource, "query").mockRejectedValueOnce(
      new Error("pool exhausted")
    );

    const res = await app.inject({ method: "GET", url: "/health" });

    expect(res.statusCode).toBe(503);
    expect(parseBody(res, healthResponse)).toEqual({ status: "unavailable" });
  });
});
