import { ERROR_CODES } from "../config/domain/constants.js";
import type {
  signUpRequestSchema,
  signUpResponseSchema,
  logInRequestSchema,
  ProfileResponseSchema,
  userSchema
} from "../config/schemas.js";
import {
  createProfile,
  findProfileByUserName,
  findProfileById
} from "../db/repositories/authRepository.js";
import argon2 from "argon2";
import {
  ConflictError,
  NotFoundError,
  UserNotAuthenticatedError
} from "../errors/appErrors.js";
import { isUniqueViolation } from "../errors/databaseErrors.js";

export const signUp = async (
  body: signUpRequestSchema
): Promise<signUpResponseSchema> => {
  const { password, ...profileData } = body;
  const passwordHash = await argon2.hash(password);
  let profile;

  try {
    profile = await createProfile({
      ...profileData,
      passwordHash
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError(
        "Username already exists",
        ERROR_CODES.USERNAME_EXISTS
      );
    }
    throw error;
  }

  const response: signUpResponseSchema = {
    id: profile.id,
    userName: profile.userName,
    firstName: profile.firstName,
    lastName: profile.lastName,
    profession: profile.profession,
    type: profile.type,
    balance: profile.balance,
    createdAt: profile.createdAt
  };
  return response;
};

export const logIn = async (body: logInRequestSchema): Promise<userSchema> => {
  const profile = await findProfileByUserName(body.userName);

  if (!profile) {
    throw new UserNotAuthenticatedError("Invalid username or password");
  }

  const correct = await argon2.verify(profile.passwordHash, body.password);

  if (!correct) {
    throw new UserNotAuthenticatedError("Invalid username or password");
  }

  return { sub: profile.id, type: profile.type };
};

export const profile = async (
  user: userSchema
): Promise<ProfileResponseSchema> => {
  const profile = await findProfileById(user.sub);

  if (!profile) {
    throw new NotFoundError("Profile not found");
  }
  const response: ProfileResponseSchema = {
    id: profile.id,
    userName: profile.userName,
    firstName: profile.firstName,
    lastName: profile.lastName,
    profession: profile.profession,
    type: profile.type,
    balance: profile.balance,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt
  };

  return response;
};
