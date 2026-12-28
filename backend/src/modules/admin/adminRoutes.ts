import { Router } from "express";

import {
  getStatsController,
  getUsersController,
  getProjectsController,
  cancelProjectController,
  getSkillsController,
  addSkillController,
  renameSkillController,
  deleteSkillController,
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
// GET ALL SKILLS
router.get("/skills", requireAuth, requireRoles("admin"), getSkillsController);

// CREATE OR REUSE SKILL
router.post("/skills", requireAuth, requireRoles("admin"), addSkillController);

// RENAME SKILL
router.patch(
  "/skills/:id",
  requireAuth,
  requireRoles("admin"),
  renameSkillController,
);

// DELETE SKILL
router.delete(
  "/skills/:id",
  requireAuth,
  requireRoles("admin"),
  deleteSkillController,
);

export default router;
