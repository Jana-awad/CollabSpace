import { db } from "../../config/database.js";

import {
  checkProjectApplications,
  ProjectServiceError,
} from "../projects/projects.service.js";

// Proposal input data
type CreateProposalData = {
  project_id: number;
  cover_letter: string;
  proposed_price: number;
  estimated_duration_days: number;
};

// Custom error
export class ProposalServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "ProposalServiceError";
  }
}

// ==========================================
// CS-55: Create a proposal
// ==========================================

export async function createProposal(
  freelancerId: number,
  data: CreateProposalData,
) {
  // Validate project ID
  if (
    !Number.isSafeInteger(data.project_id) ||
    data.project_id <= 0 ||
    data.project_id > 2147483647
  ) {
    throw new ProposalServiceError("Invalid project ID.", 400);
  }

  // Validate cover letter
  if (typeof data.cover_letter !== "string" || !data.cover_letter.trim()) {
    throw new ProposalServiceError("Cover letter is required.", 400);
  }

  // Validate price
  if (
    typeof data.proposed_price !== "number" ||
    !Number.isFinite(data.proposed_price) ||
    data.proposed_price < 0.01 ||
    data.proposed_price > 9999999999.99
  ) {
    throw new ProposalServiceError(
      "Proposed price must be a valid positive amount.",
      400,
    );
  }

  // Validate duration
  if (
    !Number.isSafeInteger(data.estimated_duration_days) ||
    data.estimated_duration_days <= 0 ||
    data.estimated_duration_days > 2147483647
  ) {
    throw new ProposalServiceError(
      "Estimated duration must be a positive integer.",
      400,
    );
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Check project status and application deadline
    await checkProjectApplications(client, data.project_id);

    // Prevent self-application
    const projectResult = await client.query(
      `SELECT client_id
       FROM projects
       WHERE id = $1`,
      [data.project_id],
    );

    if (projectResult.rows[0].client_id === freelancerId) {
      throw new ProposalServiceError(
        "You cannot apply to your own project.",
        403,
      );
    }

    // Check for an existing proposal
    const existingProposal = await client.query(
      `SELECT id
       FROM proposals
       WHERE project_id = $1
       AND freelancer_id = $2`,
      [data.project_id, freelancerId],
    );

    if (existingProposal.rows.length > 0) {
      throw new ProposalServiceError(
        "You have already applied to this project.",
        409,
      );
    }

    // Insert only if the deadline is still valid
    const result = await client.query(
      `INSERT INTO proposals (
         project_id,
         freelancer_id,
         cover_letter,
         proposed_price,
         estimated_duration_days
       )
       SELECT id, $2, $3, $4, $5
       FROM projects
       WHERE id = $1
         AND status = 'open'
         AND application_deadline > clock_timestamp()
       RETURNING *`,
      [
        data.project_id,
        freelancerId,
        data.cover_letter.trim(),
        data.proposed_price,
        data.estimated_duration_days,
      ],
    );

    if (result.rows.length === 0) {
      throw new ProposalServiceError(
        "The project is no longer accepting applications.",
        409,
      );
    }

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");

    if (
      error instanceof ProposalServiceError ||
      error instanceof ProjectServiceError
    ) {
      throw error;
    }

    // PostgreSQL unique constraint violation
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new ProposalServiceError(
        "You have already applied to this project.",
        409,
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

// ==========================================
// CS-96: Retrieve my proposals
// ==========================================

export async function getMyProposals(freelancerId: number) {
  const result = await db.query(
    `SELECT proposals.*,
       json_build_object(
         'title', projects.title,
         'currency', projects.currency
       ) AS project
     FROM proposals
     JOIN projects
       ON proposals.project_id = projects.id
     WHERE proposals.freelancer_id = $1
     ORDER BY proposals.submitted_at DESC`,
    [freelancerId],
  );

  return result.rows;
}

// ==========================================
// CS-96: Withdraw a proposal
// ==========================================

export async function withdrawProposal(
  proposalId: number,
  freelancerId: number,
) {
  // Validate proposal ID
  if (
    !Number.isSafeInteger(proposalId) ||
    proposalId <= 0 ||
    proposalId > 2147483647
  ) {
    throw new ProposalServiceError("Invalid proposal ID.", 400);
  }

  // Find the proposal
  const result = await db.query(
    `SELECT id, freelancer_id, status
     FROM proposals
     WHERE id = $1`,
    [proposalId],
  );

  // Check if the proposal exists
  if (result.rows.length === 0) {
    throw new ProposalServiceError("Proposal not found.", 404);
  }

  const proposal = result.rows[0];

  // Check ownership
  if (proposal.freelancer_id !== freelancerId) {
    throw new ProposalServiceError(
      "You cannot withdraw another freelancer's proposal.",
      403,
    );
  }

  // Only pending proposals can be withdrawn
  if (proposal.status !== "pending") {
    throw new ProposalServiceError(
      "Only pending proposals can be withdrawn.",
      409,
    );
  }

  // Update proposal status
  const updatedProposal = await db.query(
    `UPDATE proposals
     SET status = 'withdrawn',
         updated_at = NOW()
     WHERE id = $1
       AND freelancer_id = $2
       AND status = 'pending'
     RETURNING *`,
    [proposalId, freelancerId],
  );

  // Prevent conflicting status changes
  if (updatedProposal.rows.length === 0) {
    throw new ProposalServiceError(
      "The proposal is no longer available for withdrawal.",
      409,
    );
  }

  return updatedProposal.rows[0];
}
