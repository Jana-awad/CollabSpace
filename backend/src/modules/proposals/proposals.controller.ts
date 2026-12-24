import type { Request, Response } from "express";

import {
  createProposal,
  getMyProposals,
  withdrawProposal,
  getProjectApplicants,
  updateProposalStatus,
  ProposalServiceError,
} from "./proposals.service.js";

import { ProjectServiceError } from "../projects/projects.service.js";

// CS-55: Create proposal controller
export async function submitProposal(req: Request, res: Response) {
  try {
    const freelancerId = req.user?.profileId;

    if (!freelancerId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({
        message: "Invalid request body.",
      });
    }

    const {
      project_id,
      cover_letter,
      proposed_price,
      estimated_duration_days,
    } = req.body;

    const proposal = await createProposal(freelancerId, {
      project_id,
      cover_letter,
      proposed_price,
      estimated_duration_days,
    });

    return res.status(201).json(proposal);
  } catch (error) {
    if (
      error instanceof ProposalServiceError ||
      error instanceof ProjectServiceError
    ) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
}

// CS-96: Retrieve my proposals
export async function listMyProposals(req: Request, res: Response) {
  try {
    const freelancerId = req.user?.profileId;

    if (!freelancerId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const proposals = await getMyProposals(freelancerId);

    return res.status(200).json(proposals);
  } catch (error) {
    if (error instanceof ProposalServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
}

// CS-96: Withdraw my proposal
export async function withdrawMyProposal(req: Request, res: Response) {
  try {
    const freelancerId = req.user?.profileId;

    if (!freelancerId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !/^\d+$/.test(id)) {
      return res.status(400).json({
        message: "Invalid proposal ID.",
      });
    }

    const proposalId = Number(id);

    const proposal = await withdrawProposal(proposalId, freelancerId);

    return res.status(200).json(proposal);
  } catch (error) {
    if (error instanceof ProposalServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
}
// CS-98: Retrieve project applicants
export async function listProjectApplicants(req: Request, res: Response) {
  try {
    const clientId = req.user?.profileId;

    // Check authentication
    if (!clientId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    // Validate project ID
    const id = req.params.id;

    if (typeof id !== "string" || !/^\d+$/.test(id)) {
      return res.status(400).json({
        message: "Invalid project ID.",
      });
    }

    const projectId = Number(id);

    // Retrieve project applicants
    const applicants = await getProjectApplicants(projectId, clientId);

    return res.status(200).json(applicants);
  } catch (error) {
    if (error instanceof ProposalServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
}
// CS-58: Accept or reject a proposal
export async function changeProposalStatus(req: Request, res: Response) {
  try {
    const clientId = req.user?.profileId;

    if (!clientId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const id = req.params.id;

    if (typeof id !== "string" || !/^\d+$/.test(id)) {
      return res.status(400).json({
        message: "Invalid proposal ID.",
      });
    }

    const proposalId = Number(id);

    const status = req.body?.status;

    if (status !== "accepted" && status !== "rejected") {
      return res.status(400).json({
        message: "Status must be accepted or rejected.",
      });
    }

    const proposal = await updateProposalStatus(proposalId, clientId, status);

    return res.status(200).json(proposal);
  } catch (error) {
    if (error instanceof ProposalServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Internal server error.",
    });
  }
}
