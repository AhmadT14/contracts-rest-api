import argon2 from "argon2";
import { QueryFailedError } from "typeorm";
import { signUp, logIn, getProfile } from "../../src/services/authService.js";
import * as repo from "../../src/db/repositories/profileRepository.js";
import type { Profile } from "../../src/db/entities/Profile.js";

vi.mock("../../src/db/repositories/profileRepository.js");

const stored = (overrides: Partial<Profile> = {}): Profile => ({
  id: "6a1f0b1e-8d9c-4c4f-9a49-6b6f0b1e8d9c",
  userName: "alice",
  passwordHash: "hash",
  firstName: "Alice",
  lastName: "Smith",
  profession: null,
  type: "client",
  balance: 0,
  isAdmin: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

const body = {
  userName: "alice",
  password: "correct-horse",
  firstName: "Alice",
  lastName: "Smith",
  type: "client" as const
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe("signUp", () => {
  it("hashes the password and never passes the plain one to the repository", async () => {
    vi.mocked(repo.createProfile).mockResolvedValue(stored());

    await signUp(body);

    const [saved] = vi.mocked(repo.createProfile).mock.calls[0];
    expect(saved).not.toHaveProperty("password");
    expect(saved.passwordHash).not.toBe(body.password);
    expect(await argon2.verify(saved.passwordHash, body.password)).toBe(true);
  });

  it("returns the profile without passwordHash", async () => {
    vi.mocked(repo.createProfile).mockResolvedValue(stored());

    const result = await signUp(body);

    expect(result).not.toHaveProperty("passwordHash");
    expect(result.balance).toBe(0);
  });

  it("turns a unique violation into a 409 conflict", async () => {
    const duplicate = new QueryFailedError("INSERT", [], {
      code: "23505"
    } as unknown as Error);
    vi.mocked(repo.createProfile).mockRejectedValue(duplicate);

    await expect(signUp(body)).rejects.toMatchObject({
      code: "USERNAME_EXISTS"
    });
  });

  it("rethrows other database errors", async () => {
    const failure = new Error("connection lost");
    vi.mocked(repo.createProfile).mockRejectedValue(failure);

    await expect(signUp(body)).rejects.toBe(failure);
  });
});

describe("logIn", () => {
  it("returns the user id and type for the right password", async () => {
    const hash = await argon2.hash(body.password);
    vi.mocked(repo.findProfileByUserName).mockResolvedValue(
      stored({ passwordHash: hash })
    );

    await expect(
      logIn({ userName: "alice", password: body.password })
    ).resolves.toEqual({ sub: stored().id, type: "client" });
  });

  it("throws the same 401 for an unknown user and a wrong password", async () => {
    vi.mocked(repo.findProfileByUserName).mockResolvedValueOnce(null);
    const unknownUser = await logIn({
      userName: "nobody",
      password: "whatever1"
    }).catch((e: unknown) => e);

    vi.mocked(repo.findProfileByUserName).mockResolvedValueOnce(
      stored({ passwordHash: await argon2.hash(body.password) })
    );
    const wrongPassword = await logIn({
      userName: "alice",
      password: "wrong-password"
    }).catch((e: unknown) => e);

    expect(unknownUser).toMatchObject({ code: "UNAUTHORIZED" });
    expect(wrongPassword).toMatchObject({ code: "UNAUTHORIZED" });
    expect((unknownUser as Error).message).toBe(
      (wrongPassword as Error).message
    );
  });
});

describe("getProfile", () => {
  it("returns the profile without passwordHash", async () => {
    vi.mocked(repo.findProfileById).mockResolvedValue(stored());

    const result = await getProfile({ sub: stored().id, type: "client" });

    expect(result.id).toBe(stored().id);
    expect(result).not.toHaveProperty("passwordHash");
  });

  it("throws 404 when the profile no longer exists", async () => {
    vi.mocked(repo.findProfileById).mockResolvedValue(null);

    await expect(
      getProfile({ sub: stored().id, type: "client" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
