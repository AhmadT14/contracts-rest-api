/// <reference types="vite/client" />
import { Client } from "pg";
import { DataSource } from "typeorm";
import type { MigrationInterface } from "typeorm";
import type { TestProject } from "vitest/node";

const migrationModules = import.meta.glob<
  Record<string, new () => MigrationInterface>
>("../../src/db/migrations/*.ts", { eager: true });
const migrations = Object.values(migrationModules).flatMap((module) =>
  Object.values(module)
);

export default async function setup(project: TestProject) {
  const url = project.config.env.DATABASE_URL;
  if (!url || !new URL(url).pathname.endsWith("_test")) {
    throw new Error(
      `Refusing to reset "${url ?? ""}": the test database name must end in _test`
    );
  }

  await createDatabaseIfMissing(url);

  const dataSource = new DataSource({
    type: "postgres",
    url,
    migrations,
    dropSchema: true
  });
  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();
}

async function createDatabaseIfMissing(url: string) {
  const target = new URL(url);
  const name = target.pathname.slice(1);
  const admin = new URL(url);
  admin.pathname = "/postgres";

  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const exists = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [name]
    );
    if (exists.rowCount === 0) {
      await client.query(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await client.end();
  }
}
