import type { Request, Response, NextFunction } from "express";

import { getAllSkills, createSkill, updateUserSkills } from "./skillService.js";

import { AppError } from "../../errors/AppError.js";
import {
  createSkillSchema,
  updateUserSkillsSchema,
} from "../../dto/skillValidation.js";
// GET ALL SKILLS
export const getAllSkillsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const skills = await getAllSkills();

    return res.status(200).json({
      message: "Skills retrieved successfully",
      data: skills,
    });
  } catch (error) {
    next(error);
  }
};

// CREATE OR REUSE SKILL
export const createSkillController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = createSkillSchema.parse(req.body);

    const skill = await createSkill(data);
    return res.status(200).json({
      message: "Skill retrieved or created successfully",
      data: skill,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE MY SKILLS
export const updateUserSkillsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.user?.profileId;

    if (!userId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const data = updateUserSkillsSchema.parse(req.body);

    const skills = await updateUserSkills(userId, data);
    return res.status(200).json({
      message: "User skills updated successfully",
      data: skills,
    });
  } catch (error) {
    next(error);
  }
};
