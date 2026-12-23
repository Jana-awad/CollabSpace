import { Router } from "express";

import {
  generateMatchesController,
  getMatchesController,
} from "./matchingController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const router = Router();

// GENERATE AI MATCHES
router.post(
  "/projects/:id/matches",
  requireAuth,
  requireRoles("client"),
  generateMatchesController,
);

// GET SAVED AI MATCHES
router.get(
  "/projects/:id/matches",
  requireAuth,
  requireRoles("client"),
  getMatchesController,
);

export default router;
