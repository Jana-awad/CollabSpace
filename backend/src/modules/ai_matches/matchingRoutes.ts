import { Router } from "express";

import {
  generateMatchesController,
  getMatchesController,
} from "./matchingController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

import {
  generateProjectRecommendationsController,
  getProjectRecommendationsController,
} from "./projectRecommendationController.js";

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


// CS-101: Generate and save AI project recommendations.
router.post(
  "/matches/projects",
  requireAuth,
  requireRoles("freelancer"),
  generateProjectRecommendationsController,
);

// CS-101: Retrieve saved AI project recommendations.
router.get(
  "/matches/projects",
  requireAuth,
  requireRoles("freelancer"),
  getProjectRecommendationsController,
);


export default router;
