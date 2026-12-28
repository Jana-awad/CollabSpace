import type { Request, Response, NextFunction } from "express";

import { getFreelancers } from "./talentService.js";

import { talentQuerySchema } from "../../dto/talentValidation.js";

// GET FREELANCERS
export const getFreelancersController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = talentQuerySchema.parse(req.query);

    const freelancers = await getFreelancers(data);

    return res.status(200).json({
      message: "Freelancers retrieved successfully",
      data: freelancers,
    });
  } catch (error) {
    next(error);
  }
};
