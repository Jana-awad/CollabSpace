import { Router } from "express";

import {
  getMyProfileController,
  getProfileByIdController,
  updateMyProfileController,
} from "./profileController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

export const profileRoutes = Router();

// GET MY PROFILE
profileRoutes.get("/me", requireAuth, getMyProfileController);

// UPDATE MY PROFILE
profileRoutes.patch("/me", requireAuth, updateMyProfileController);

// GET FREELANCER PROFILE BY ID
profileRoutes.get(
  "/:id",
  requireAuth,
  requireRoles("client"),
  getProfileByIdController,
);
