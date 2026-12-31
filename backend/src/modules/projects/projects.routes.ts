import { Router } from "express";

import {
  createProject,
  deleteProject,
  getProject,
  listMyProjects,
  listProjects,
  updateProject,
  cancelProject,
  closeProjectApplications,
} from "./projects.controller.js";

import { listProjectApplicants } from "../proposals/proposals.controller.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const projectRouter = Router();

// List all projects
projectRouter.get("/", requireAuth, requireRoles("freelancer"), listProjects);

// List the client's own projects
projectRouter.get("/mine", requireAuth, requireRoles("client"), listMyProjects);

// CS-98: Retrieve project applicants
projectRouter.get(
  "/:id/proposals",
  requireAuth,
  requireRoles("client"),
  listProjectApplicants,
);

// Get projects visible to the authenticated client or freelancer.
projectRouter.get(
  "/:id",
  requireAuth,
  requireRoles("client", "freelancer"),
  getProject,
);

// Create a project
projectRouter.post("/", requireAuth, requireRoles("client"), createProject);

// Update a project
projectRouter.patch("/:id", requireAuth, requireRoles("client"), updateProject);

// Close applications early while keeping the project available for review.
projectRouter.patch(
  "/:id/applications/close",
  requireAuth,
  requireRoles("client"),
  closeProjectApplications,
);

// Delete a project
projectRouter.delete(
  "/:id",
  requireAuth,
  requireRoles("client"),
  deleteProject,
);
// CS-58: Choose not to hire
projectRouter.patch(
  "/:id/status",
  requireAuth,
  requireRoles("client"),
  cancelProject,
);
export default projectRouter;
