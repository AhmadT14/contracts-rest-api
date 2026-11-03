import { Writable } from "node:stream";
import Fastify from "fastify";
import { QueryFailedError } from "typeorm";
import { loggerOptions } from "../../src/buildApp.js";

describe("logger", () => {
  it("redacts query parameters, so a failed insert never logs the passwordHash", () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      }
    });
    const { log } = Fastify({ logger: { ...loggerOptions, stream } });

    const driverError = Object.assign(new Error("duplicate key value"), {
      code: "23505"
    });
    log.error(
      new QueryFailedError(
        'INSERT INTO "profile"("userName", "passwordHash") VALUES ($1, $2)',
        ["sara", "$argon2id$v=19$secret-hash"],
        driverError
      )
    );

    const logged = lines.join("");
    expect(logged).not.toContain("secret-hash");
    expect(logged).toContain("[Redacted]");
    expect(logged).toContain('"code":"23505"');
  });
});
