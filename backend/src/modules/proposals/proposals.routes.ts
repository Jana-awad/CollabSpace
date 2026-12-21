import { Router } from "express";

import {
  submitProposal,
} from "./proposals.controller.js";

import {
  requireAuth,
  requireRoles,
} from "../../middlewares/authMiddleware.js";

const proposalRouter = Router();

// Submit a proposal
proposalRouter.post(
  "/",
  requireAuth,
  requireRoles("freelancer"),
  submitProposal
);

export default proposalRouter;