import type { Request, Response, NextFunction } from "express";

import {
  generateApplicantMatches,
  getApplicantMatches,
} from "./matchingService.js";

import { projectIdSchema } from "../../dto/matchingValidation.js";
import { AppError } from "../../errors/AppError.js";

// GENERATE APPLICANT MATCHES
export async function generateMatchesController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const projectId = projectIdSchema.parse(req.params.id);
    const clientId = Number(req.user?.profileId);

    if (!clientId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const matches = await generateApplicantMatches(projectId, clientId);

    return res.status(200).json({
      success: true,
      data: matches,
    });
  } catch (error) {
    next(error);
  }
}

// GET SAVED APPLICANT MATCHES
export async function getMatchesController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const projectId = projectIdSchema.parse(req.params.id);
    const clientId = req.user?.profileId;

    if (!clientId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const matches = await getApplicantMatches(projectId, clientId);

    return res.status(200).json({
      success: true,
      data: matches,
    });
  } catch (error) {
    next(error);
  }
}
