import "reflect-metadata";
import { DataSource } from "typeorm";
import { env } from "../config/configSchema.js";
import { Profile } from "./entities/Profile.js";
import { Contract } from "./entities/Contract.js";
import { Job } from "./entities/Job.js";
import { Payments } from "./entities/Payments.js";

export const AppDataSource = new DataSource({
  type: "postgres",
  url: env.DATABASE_URL,
  entities: [Profile, Contract, Job, Payments],
  migrations: ["dist/db/migrations/*.js"],
  synchronize: false
});
