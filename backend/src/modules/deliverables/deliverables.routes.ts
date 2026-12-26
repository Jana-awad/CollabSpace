import { Router } from "express";

import {
  getDeliverables,
  submitDeliverable,
  resubmitWork,
  reviewWork,
  completeCollaboration,
} from "./deliverables.controller.js";

import {
  requireAuth,
  requireRoles,
} from "../../middlewares/authMiddleware.js";

const deliverableRoutes = Router();

// Project participants can retrieve deliverables.
deliverableRoutes.get(
  "/projects/:id/deliverables",
  requireAuth,
  requireRoles("client", "freelancer"),
  getDeliverables,
);

// Only freelancers can submit deliverables.
deliverableRoutes.post(
  "/projects/:id/deliverables",
  requireAuth,
  requireRoles("freelancer"),
  submitDeliverable,
);

// Only freelancers can resubmit revised work.
deliverableRoutes.patch(
  "/deliverables/:id/resubmit",
  requireAuth,
  requireRoles("freelancer"),
  resubmitWork,
);


// CS-104: Review a deliverable.
deliverableRoutes.patch(
  "/deliverables/:id/review",
  requireAuth,
  requireRoles("client"),
  reviewWork,
);

// CS-104: Complete a project.
deliverableRoutes.post(
  "/projects/:id/complete",
  requireAuth,
  requireRoles("client"),
  completeCollaboration,
);


export default deliverableRoutes;