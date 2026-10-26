import {
  signUpRequest,
  signUpResponse,
  logInRequest,
  logInReply,
  profileResponse
} from "../config/schemas.js";
import type {
  signUpRequestSchema,
  SignUpResponseSchema,
  logInRequestSchema,
  logInReplySchema,
  ProfileResponseSchema
} from "../config/schemas.js";
import {
  createProfile,
  findProfileByUserName,
  findProfileById
} from "../db/repositories/authRepository.js";
import type { FastifyReply, FastifyRequest } from "fastify";
import argon2 from "argon2";
import { ZodError } from "zod";
import { isUniqueViolation } from "../errors/databaseErrors.js";

export const signUp = async (
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> => {
  let body: signUpRequestSchema;

  try {
    body = signUpRequest.parse(request.body);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      throw error;
    }

    reply.code(400).send({
      message: "Invalid request body"
    });
    return;
  }

  const passwordHash = await argon2.hash(body.password);
  let profile;

  try {
    profile = await createProfile({
      ...body,
      passwordHash
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      reply.code(409).send({
        message: "Username already exists"
      });
      return;
    }

    throw error;
  }

  const response: SignUpResponseSchema = signUpResponse.parse({
    id: profile.id,
    userName: profile.userName,
    firstName: profile.firstName,
    lastName: profile.lastName,
    profession: profile.profession,
    type: profile.type,
    balance: profile.balance,
    createdAt: profile.createdAt
  });
  reply.code(201).send(response);
};

export const logIn = async (
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> => {
  let body: logInRequestSchema;

  try {
    body = logInRequest.parse(request.body);
  } catch (error) {
    if (!(error instanceof ZodError)) {
      throw error;
    }

    reply.code(422).send({
      message: "Malformed login request"
    });
    return;
  }

  const profile = await findProfileByUserName(body.userName);

  if (!profile) {
    reply.code(401).send({ message: "Invalid username or password" });
    return;
  }

  const correct = await argon2.verify(profile.passwordHash, body.password);

  if (!correct) {
    reply.code(401).send({ message: "Invalid username or password" });
    return;
  }

  const token = request.server.jwt.sign(
    {
      sub: profile.id,
      type: profile.type
    },
    {
      expiresIn: "1h"
    }
  );

  const response: logInReplySchema = logInReply.parse({
    token,
    expiresIn: 3600
  });

  reply.code(200).send(response);
};

export const profile = async (
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> => {
  const payload = request.user;

  const profile = await findProfileById(payload.sub);

  if (!profile) {
    reply.code(404).send({
      message: "Profile not found"
    });
    return;
  }

  const response: ProfileResponseSchema = profileResponse.parse({
    id: profile.id,
    userName: profile.userName,
    firstName: profile.firstName,
    lastName: profile.lastName,
    profession: profile.profession,
    type: profile.type,
    balance: profile.balance,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt
  });

  reply.code(200).send(response);
};
