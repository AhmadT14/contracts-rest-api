import { env } from "./config/configSchema.js";
import { AppDataSource } from "./db/config.js";
import { buildApp } from "./buildApp.js";

await AppDataSource.initialize();

const fastify = await buildApp();

fastify.listen({ host: "0.0.0.0", port: env.SERVER_PORT }, function (err) {
  if (err) {
    fastify.log.error(err);
    process.exit(1);
  }
});
