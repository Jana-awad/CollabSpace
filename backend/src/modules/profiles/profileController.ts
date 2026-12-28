import type { Request, Response, NextFunction } from "express";

import {
  getMyProfile,
  getProfileById,
  updateMyProfile,
} from "./profileService.js";

import { updateProfileSchema } from "../../dto/profileValidation.js";
import { AppError } from "../../errors/AppError.js";

// GET MY PROFILE
export const getMyProfileController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const profile = await getMyProfile(req.user.profileId);

    return res.status(200).json({
      message: "Profile retrieved successfully",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};

// GET FREELANCER PROFILE BY ID
export const getProfileByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new AppError(400, "INVALID_ID", "Invalid profile ID");
    }

    const profile = await getProfileById(userId);

    return res.status(200).json({
      message: "Freelancer profile retrieved successfully",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE MY PROFILE
export const updateMyProfileController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    if (!req.user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const data = updateProfileSchema.parse(req.body);

    const profile = await updateMyProfile(req.user.profileId, data);

    return res.status(200).json({
      message: "Profile updated successfully",
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};
