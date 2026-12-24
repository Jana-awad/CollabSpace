import { Router } from "express";

import {
  submitProposal,
  listMyProposals,
  withdrawMyProposal,
  changeProposalStatus,
} from "./proposals.controller.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const proposalRouter = Router();

// CS-55: Submit a proposal
proposalRouter.post(
  "/",
  requireAuth,
  requireRoles("freelancer"),
  submitProposal,
);

// CS-96: Retrieve my proposals
proposalRouter.get(
  "/mine",
  requireAuth,
  requireRoles("freelancer"),
  listMyProposals,
);

// CS-96: Withdraw my proposal
proposalRouter.patch(
  "/:id/withdraw",
  requireAuth,
  requireRoles("freelancer"),
  withdrawMyProposal,
);

// CS-58: Accept or reject a proposal
proposalRouter.patch(
  "/:id/status",
  requireAuth,
  requireRoles("client"),
  changeProposalStatus,
);

export default proposalRouter;
