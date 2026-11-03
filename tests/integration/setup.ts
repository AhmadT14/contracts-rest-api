import { AppDataSource } from "../../src/db/config.js";

beforeAll(async () => {
  if (!process.env.DATABASE_URL?.endsWith("_test")) {
    throw new Error("Integration tests must run against a *_test database");
  }
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }
});

beforeEach(async () => {
  await AppDataSource.query(
    `TRUNCATE "payments", "job", "contracts", "profile" RESTART IDENTITY CASCADE`
  );
});

afterAll(async () => {
  await AppDataSource.destroy();
});
