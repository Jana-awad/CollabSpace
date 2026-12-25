import type { Request, Response, NextFunction } from "express";

import { getDashboardStatistics, getUsers } from "./adminService.js";

import { adminUserSearchSchema } from "../../dto/adminValidation.js";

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
