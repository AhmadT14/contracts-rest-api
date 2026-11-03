import Fastify from "fastify";
import fastifyJwt from "@fastify/jwt";
import { AppDataSource } from "../../src/db/config.js";
import { Profile } from "../../src/db/entities/Profile.js";
import {
  logInResponse,
  profileResponse,
  signUpResponse
} from "../../src/config/schemas.js";
import {
  createClient,
  createTestApp,
  errorOf,
  parseBody,
  tokenFor,
  type App
} from "./helpers.js";

const validSignup = {
  userName: "alice",
  password: "correct-horse",
  firstName: "Alice",
  lastName: "Smith",
  type: "client"
};

describe("auth & profiles", () => {
  let app: App;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const signup = (payload: object) =>
    app.inject({ method: "POST", url: "/signup", payload });

  const login = (payload: object) =>
    app.inject({ method: "POST", url: "/login", payload });

  describe("POST /signup", () => {
    it("creates a profile with balance 0 and never returns passwordHash", async () => {
      const res = await signup(validSignup);

      expect(res.statusCode).toBe(201);
      const body = parseBody(res, signUpResponse.strict());
      expect(body).toMatchObject({
        userName: "alice",
        firstName: "Alice",
        lastName: "Smith",
        type: "client",
        balance: 0
      });
    });

    it("can create a contractor with a profession", async () => {
      const res = await signup({
        ...validSignup,
        type: "contractor",
        profession: "Designer"
      });

      expect(res.statusCode).toBe(201);
      expect(parseBody(res, signUpResponse.strict())).toMatchObject({
        type: "contractor",
        profession: "Designer"
      });
    });

    it("stores an argon2 hash, not the plain password", async () => {
      await signup(validSignup);

      const stored = await AppDataSource.getRepository(Profile).findOneByOrFail(
        { userName: "alice" }
      );
      expect(stored.passwordHash).not.toBe(validSignup.password);
      expect(stored.passwordHash).toMatch(/^\$argon2/);
    });

    it("returns 409 when the username is already taken", async () => {
      await signup(validSignup);
      const res = await signup({ ...validSignup, firstName: "Other" });

      expect(res.statusCode).toBe(409);
    });

    it("ignores isAdmin in the body", async () => {
      await signup({ ...validSignup, isAdmin: true });

      const stored = await AppDataSource.getRepository(Profile).findOneByOrFail(
        { userName: "alice" }
      );
      expect(stored.isAdmin).toBe(false);
    });

    it.each([
      ["username shorter than 3", { userName: "ab" }],
      ["username longer than 30", { userName: "a".repeat(31) }],
      ["password shorter than 8", { password: "1234567" }],
      ["unknown type", { type: "admin" }],
      ["missing type", { type: undefined }],
      ["contractor without a profession", { type: "contractor" }],
      [
        "contractor with a null profession",
        { type: "contractor", profession: null }
      ],
      [
        "contractor with a blank profession",
        { type: "contractor", profession: "  " }
      ],
      ["client with a profession", { type: "client", profession: "Designer" }]
    ])("returns 400 for %s", async (_name, change) => {
      const res = await signup({ ...validSignup, ...change });

      expect(res.statusCode).toBe(400);
    });

    it("accepts the boundary lengths (3 and 30 chars, 8 char password)", async () => {
      const short = await signup({
        ...validSignup,
        userName: "abc",
        password: "12345678"
      });
      const long = await signup({ ...validSignup, userName: "b".repeat(30) });

      expect(short.statusCode).toBe(201);
      expect(long.statusCode).toBe(201);
    });
  });

  describe("POST /login", () => {
    it("returns a JWT for the right credentials", async () => {
      await signup(validSignup);

      const res = await login({
        userName: validSignup.userName,
        password: validSignup.password
      });

      expect(res.statusCode).toBe(200);
      const body = parseBody(res, logInResponse);
      expect(body.expiresIn).toBe(3600);
      expect(app.jwt.verify(body.token)).toMatchObject({ type: "client" });
    });

    it("returns the same 401 for a wrong username and a wrong password", async () => {
      await signup(validSignup);

      const wrongUser = await login({
        userName: "nobody",
        password: validSignup.password
      });
      const wrongPassword = await login({
        userName: validSignup.userName,
        password: "wrong-password"
      });

      expect(wrongUser.statusCode).toBe(401);
      expect(wrongPassword.statusCode).toBe(401);
      expect(errorOf(wrongUser)).toEqual(errorOf(wrongPassword));
    });
  });

  describe("GET /profile", () => {
    it("returns the logged-in user's profile without passwordHash", async () => {
      await signup(validSignup);
      const loginRes = await login({
        userName: validSignup.userName,
        password: validSignup.password
      });
      const { token } = parseBody(loginRes, logInResponse);

      const res = await app.inject({
        method: "GET",
        url: "/profile",
        headers: { authorization: `Bearer ${token}` }
      });

      expect(res.statusCode).toBe(200);
      const body = parseBody(res, profileResponse.strict());
      expect(body.userName).toBe("alice");
    });

    it("returns 401 without a token", async () => {
      const res = await app.inject({ method: "GET", url: "/profile" });

      expect(res.statusCode).toBe(401);
      expect(errorOf(res).code).toBe("UNAUTHORIZED");
    });

    it("returns 401 with an expired token", async () => {
      const client = await createClient();
      const expired = app.jwt.sign(
        { sub: client.id, type: client.type },
        { expiresIn: "1m", clockTimestamp: Date.now() - 60 * 60 * 1000 }
      );

      const res = await app.inject({
        method: "GET",
        url: "/profile",
        headers: { authorization: `Bearer ${expired}` }
      });

      expect(res.statusCode).toBe(401);
    });

    it("returns 401 with a token signed with another secret", async () => {
      const client = await createClient();
      const other = Fastify();
      await other.register(fastifyJwt, { secret: "a-different-secret" });
      await other.ready();
      const forged = other.jwt.sign({ sub: client.id, type: client.type });
      await other.close();

      const res = await app.inject({
        method: "GET",
        url: "/profile",
        headers: { authorization: `Bearer ${forged}` }
      });

      expect(res.statusCode).toBe(401);
    });

    it("works with a token for an existing profile", async () => {
      const client = await createClient();

      const res = await app.inject({
        method: "GET",
        url: "/profile",
        headers: { authorization: `Bearer ${tokenFor(app, client)}` }
      });

      expect(res.statusCode).toBe(200);
      expect(parseBody(res, profileResponse.strict())).toMatchObject({
        id: client.id
      });
    });
  });
});
