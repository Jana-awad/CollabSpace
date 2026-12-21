import { Router } from "express";

import { getFreelancersController } from "./talentController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const router = Router();

// GET FREELANCERS
router.get(
  "/freelancers",
  requireAuth,
  requireRoles("client"),
  getFreelancersController,
);

export default router;
