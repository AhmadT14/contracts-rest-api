import "reflect-metadata";
import { DataSource } from "typeorm";
import { env } from "../config/configSchema.js";

export const AppDataSource = new DataSource({
  type: "postgres",
  url: env.DB_URL,
  entities: ["dist/db/entities/*.js"],
  migrations: ["dist/db/migrations/*.js"],
  synchronize: false
});
