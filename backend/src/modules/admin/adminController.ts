import type { Request, Response, NextFunction } from "express";

import { getDashboardStatistics, getUsers } from "./adminService.js";

import { adminUserSearchSchema } from "../../dto/adminValidation.js";
import { getProjects, cancelProject } from "./adminService.js";
import {
  getSkills,
  addSkill,
  renameSkill,
  deleteSkill,
} from "./adminService.js";

import { adminSkillIdSchema } from "../../dto/adminValidation.js";

import { createSkillSchema } from "../../dto/skillValidation.js";
import {
  adminProjectSearchSchema,
  adminProjectIdSchema,
  adminProjectStatusSchema,
} from "../../dto/adminValidation.js";
// GET DASHBOARD STATISTICS
export async function getStatsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const stats = await getDashboardStatistics();

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
}

// GET AND SEARCH USERS
export async function getUsersController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const validated = adminUserSearchSchema.parse(req.query);

    const users = await getUsers(validated.search);

    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    next(error);
  }
}
// GET ALL PROJECTS
export async function getProjectsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const validated = adminProjectSearchSchema.parse(req.query);

    const projects = await getProjects(validated.search);

    return res.status(200).json({
      success: true,
      data: projects,
    });
  } catch (error) {
    next(error);
  }
}

// CANCEL PROJECT
export async function cancelProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const projectId = adminProjectIdSchema.parse(req.params.id);

    adminProjectStatusSchema.parse(req.body);

    const project = await cancelProject(projectId);

    return res.status(200).json({
      success: true,
      message: "Project cancelled successfully.",
      data: project,
    });
  } catch (error) {
    next(error);
  }
}
// GET ALL SKILLS
export async function getSkillsController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const skills = await getSkills();

    return res.status(200).json({
      success: true,
      data: skills,
    });
  } catch (error) {
    next(error);
  }
}

// CREATE OR REUSE SKILL
export async function addSkillController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const validated = createSkillSchema.parse(req.body);

    const skill = await addSkill(validated);

    return res.status(200).json({
      success: true,
      message: "Skill saved successfully.",
      data: skill,
    });
  } catch (error) {
    next(error);
  }
}

// RENAME SKILL
export async function renameSkillController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const skillId = adminSkillIdSchema.parse(req.params.id);

    const validated = createSkillSchema.parse(req.body);

    const skill = await renameSkill(skillId, validated.name);

    return res.status(200).json({
      success: true,
      message: "Skill updated successfully.",
      data: skill,
    });
  } catch (error) {
    next(error);
  }
}

// DELETE SKILL
export async function deleteSkillController(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const skillId = adminSkillIdSchema.parse(req.params.id);

    await deleteSkill(skillId);

    return res.status(200).json({
      success: true,
      message: "Skill deleted successfully.",
    });
  } catch (error) {
    next(error);
  }
}
