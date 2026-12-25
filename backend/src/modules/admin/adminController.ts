import type { Request, Response, NextFunction } from "express";

import { getDashboardStatistics, getUsers } from "./adminService.js";

import { adminUserSearchSchema } from "../../dto/adminValidation.js";
import { getProjects, cancelProject } from "./adminService.js";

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
