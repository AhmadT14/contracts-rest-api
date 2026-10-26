import { AppDataSource } from "../config.js";
import { Profile } from "../entities/Profile.js";
import type { signUpRequestSchema } from "../../config/schemas.js";

const getProfileRepository = () => AppDataSource.getRepository(Profile);

type CreateProfileData = Omit<signUpRequestSchema, "password"> & {
  passwordHash: string;
};

export async function createProfile(body: CreateProfileData) {
  const newProfile = new Profile();
  newProfile.userName = body.userName;
  newProfile.passwordHash = body.passwordHash;
  newProfile.firstName = body.firstName;
  newProfile.lastName = body.lastName;
  newProfile.type = body.type;
  newProfile.profession = body.profession ?? null;

  return getProfileRepository().save(newProfile);
}

export async function findProfileByUserName(userName: string) {
  return getProfileRepository().findOne({
    where: {
      userName: userName
    }
  });
}

export async function findProfileById(id: string) {
  return getProfileRepository().findOne({
    where: {
      id
    }
  });
}
