import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { z } from "zod";
import { AppError } from "../../errors/AppError.js";

import {
  generateProjectRecommendations,
  listProjectRecommendations,
} from "./projectRecommendationService.js";

// No external user ID or project data should be accepted.
const emptyRequestSchema = z.object({}).strict();

// ==============================
// 1. GENERATE RECOMMENDATIONS
// ==============================

export async function generateProjectRecommendationsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.user) {
      throw new AppError(
        401,
        "UNAUTHORIZED",
        "Authentication required.",
      );
    }

    // Reject unexpected request fields.
    emptyRequestSchema.parse(req.body ?? {});
    emptyRequestSchema.parse(req.query);

    // Get the user identity from the authenticated session.
    const matches = await generateProjectRecommendations(
      req.user.profileId,
      req.user.accountId,
    );

    return res.status(200).json({
      success: true,
      data: matches,
    });
  } catch (error) {
    next(error);
  }
}

// ==============================
// 2. GET SAVED RECOMMENDATIONS
// ==============================

export async function getProjectRecommendationsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    if (!req.user) {
      throw new AppError(
        401,
        "UNAUTHORIZED",
        "Authentication required.",
      );
    }

    emptyRequestSchema.parse(req.query);

    const matches = await listProjectRecommendations(
      req.user.profileId,
      req.user.accountId,
    );

    return res.status(200).json({
      success: true,
      data: matches,
    });
  } catch (error) {
    next(error);
  }
}