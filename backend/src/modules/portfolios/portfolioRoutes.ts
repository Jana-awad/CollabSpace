import { Router } from "express";

import {
  getMyPortfolioController,
  createPortfolioItemController,
  updatePortfolioItemController,
  deletePortfolioItemController,
} from "./portfolioController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const router = Router();

// GET MY PORTFOLIO
router.get(
  "/profiles/me/portfolio",
  requireAuth,
  requireRoles("freelancer"),
  getMyPortfolioController,
);

// CREATE PORTFOLIO ITEM
router.post(
  "/profiles/me/portfolio",
  requireAuth,
  requireRoles("freelancer"),
  createPortfolioItemController,
);

// UPDATE PORTFOLIO ITEM
router.patch(
  "/profiles/me/portfolio/:id",
  requireAuth,
  requireRoles("freelancer"),
  updatePortfolioItemController,
);

// DELETE PORTFOLIO ITEM
router.delete(
  "/profiles/me/portfolio/:id",
  requireAuth,
  requireRoles("freelancer"),
  deletePortfolioItemController,
);

export default router;
