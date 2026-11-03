import { ERROR_CODES } from "../config/domain/constants.js";
import type {
  SignUpRequest,
  SignUpResponse,
  LogInRequest,
  ProfileResponse,
  JwtUser
} from "../config/schemas.js";
import {
  createProfile,
  findProfileByUserName,
  findProfileById
} from "../db/repositories/profileRepository.js";
import argon2 from "argon2";
import {
  ConflictError,
  NotFoundError,
  UserNotAuthenticatedError
} from "../errors/appErrors.js";
import { isUniqueViolation } from "../errors/databaseErrors.js";

export const signUp = async (body: SignUpRequest): Promise<SignUpResponse> => {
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

  const response: SignUpResponse = {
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

export const logIn = async (body: LogInRequest): Promise<JwtUser> => {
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

export const getProfile = async (user: JwtUser): Promise<ProfileResponse> => {
  const profile = await findProfileById(user.sub);

  if (!profile) {
    throw new NotFoundError("Profile not found");
  }
  const response: ProfileResponse = {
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
