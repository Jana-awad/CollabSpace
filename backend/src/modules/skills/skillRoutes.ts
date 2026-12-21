import { Router } from "express";

import {
  getAllSkillsController,
  createSkillController,
  updateUserSkillsController,
} from "./skillController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const router = Router();

// GET ALL SKILLS
router.get(
  "/skills",
  requireAuth,
  requireRoles("client", "freelancer"),
  getAllSkillsController,
);

// CREATE OR REUSE SKILL
router.post(
  "/skills",
  requireAuth,
  requireRoles("client", "freelancer"),
  createSkillController,
);

// UPDATE MY SKILLS
router.put(
  "/profiles/me/skills",
  requireAuth,
  requireRoles("freelancer"),
  updateUserSkillsController,
);

export default router;
