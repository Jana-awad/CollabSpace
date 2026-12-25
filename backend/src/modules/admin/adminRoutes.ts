import { Router } from "express";

import { getStatsController, getUsersController } from "./adminController.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const router = Router();

// GET ADMIN STATISTICS
router.get("/stats", requireAuth, requireRoles("admin"), getStatsController);

// GET AND SEARCH USERS
router.get("/users", requireAuth, requireRoles("admin"), getUsersController);

export default router;
