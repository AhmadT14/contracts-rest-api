import "reflect-metadata";
import { DataSource } from "typeorm";
import { databaseEnvSchema } from "../config/databaseEnv.js";
import { parseEnv } from "../config/parseEnv.js";
import { Profile } from "./entities/Profile.js";
import { Contract } from "./entities/Contract.js";
import { Job } from "./entities/Job.js";
import { Payments } from "./entities/Payments.js";

const databaseEnv = parseEnv(databaseEnvSchema);

export const AppDataSource = new DataSource({
  type: "postgres",
  url: databaseEnv.DATABASE_URL,
  entities: [Profile, Contract, Job, Payments],
  migrations: ["dist/db/migrations/*.js"],
  synchronize: false,
  extra: {
    max: 10,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 5000,
    idle_in_transaction_session_timeout: 30000
  }
});
