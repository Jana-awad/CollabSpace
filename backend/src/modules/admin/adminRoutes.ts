import { Router } from "express";

import {
  getStatsController,
  getUsersController,
  getProjectsController,
  cancelProjectController,
} from "./adminController.js";
import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const router = Router();

// GET ADMIN STATISTICS
router.get("/stats", requireAuth, requireRoles("admin"), getStatsController);

// GET AND SEARCH USERS
router.get("/users", requireAuth, requireRoles("admin"), getUsersController);

// GET ALL PROJECTS
router.get(
  "/projects",
  requireAuth,
  requireRoles("admin"),
  getProjectsController,
);

// CANCEL PROJECT
router.patch(
  "/projects/:id/status",
  requireAuth,
  requireRoles("admin"),
  cancelProjectController,
);
export default router;
