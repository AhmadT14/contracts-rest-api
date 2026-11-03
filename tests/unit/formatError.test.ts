import { formatError } from "../../src/errors/formatError.js";
import { ConflictError } from "../../src/errors/appErrors.js";

const internal = {
  statusCode: 500,
  body: {
    error: {
      code: "INTERNAL_ERROR",
      message: "Internal Server Error",
      details: {}
    }
  }
};

describe("formatError", () => {
  it("hides the code and message of a database error", () => {
    const fkViolation = Object.assign(
      new Error('insert violates foreign key constraint "FK_job_contract"'),
      { code: "23503" }
    );

    expect(formatError(fkViolation)).toEqual(internal);
  });

  it("hides a connection error even when it carries a 5xx status", () => {
    const refused = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1"), {
      code: "ECONNREFUSED",
      statusCode: 503
    });

    expect(formatError(refused)).toEqual(internal);
  });

  it("keeps the code and message of a framework 4xx error", () => {
    const badMediaType = Object.assign(new Error("Unsupported Media Type"), {
      code: "FST_ERR_CTP_INVALID_MEDIA_TYPE",
      statusCode: 415
    });

    expect(formatError(badMediaType)).toEqual({
      statusCode: 415,
      body: {
        error: {
          code: "FST_ERR_CTP_INVALID_MEDIA_TYPE",
          message: "Unsupported Media Type",
          details: {}
        }
      }
    });
  });

  it("maps a domain error to the status for its code", () => {
    const error = new ConflictError("Job already paid", "JOB_ALREADY_PAID");

    expect(formatError(error)).toMatchObject({
      statusCode: 409,
      body: { error: { code: "JOB_ALREADY_PAID" } }
    });
  });
});
