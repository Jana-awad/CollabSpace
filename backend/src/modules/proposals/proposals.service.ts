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

  // Validate proposal message
  if (typeof data.cover_letter !== "string" || !data.cover_letter.trim()) {
    throw new ProposalServiceError("Proposal message is required.", 400);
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

// ==========================================
// CS-98: Retrieve project applicants
// ==========================================

export async function getProjectApplicants(
  projectId: number,
  clientId: number,
) {
  // Validate project ID
  if (
    !Number.isSafeInteger(projectId) ||
    projectId <= 0 ||
    projectId > 2147483647
  ) {
    throw new ProposalServiceError("Invalid project ID.", 400);
  }

  // Check if the project exists
  const projectResult = await db.query(
    `SELECT id, client_id
     FROM projects
     WHERE id = $1`,
    [projectId],
  );

  if (projectResult.rows.length === 0) {
    throw new ProposalServiceError("Project not found.", 404);
  }

  const project = projectResult.rows[0];

  // Check project ownership
  if (project.client_id !== clientId) {
    throw new ProposalServiceError("You do not own this project.", 403);
  }

  // Retrieve proposals with freelancer profiles and skills
  const result = await db.query(
    `SELECT
        p.id,
        p.project_id,
        p.freelancer_id,
        p.cover_letter,
        p.proposed_price,
        p.estimated_duration_days,
        p.status,
        p.submitted_at,
        p.updated_at,

        json_build_object(
          'id', u.id,
          'first_name', u.first_name,
          'last_name', u.last_name,
          'profile_image_url', u.profile_image_url,
          'professional_title', u.professional_title,
          'bio', u.bio,
          'years_of_experience', u.years_of_experience,
          'availability_status', u.availability_status,
          'is_verified', u.is_verified,

          'skills', COALESCE(
            (
              SELECT json_agg( 
                json_build_object(
                  'user_id', us.user_id,
                  'skill_id', us.skill_id,
                  'proficiency_level', us.proficiency_level,
                  'skill', json_build_object(
                    'id', s.id,
                    'name', s.name
                  )
                )
                ORDER BY s.name
              )
              FROM user_skills us
              JOIN skills s ON us.skill_id = s.id
              WHERE us.user_id = u.id
            ),
            '[]'::json
          )
        ) AS freelancer

     FROM proposals p
     JOIN users_info u ON p.freelancer_id = u.id
     JOIN projects pr ON p.project_id = pr.id

     WHERE p.project_id = $1
       AND pr.client_id = $2

     ORDER BY p.submitted_at DESC`,
    [projectId, clientId],
  );

  return result.rows;
}
// ==========================================
// CS-58: Accept or reject a proposal
// ==========================================

export async function updateProposalStatus(
  proposalId: number,
  clientId: number,
  status: "accepted" | "rejected",
) {
  // Validate proposal ID
  if (
    !Number.isSafeInteger(proposalId) ||
    proposalId <= 0 ||
    proposalId > 2147483647
  ) {
    throw new ProposalServiceError("Invalid proposal ID.", 400);
  }

  // Validate status
  if (status !== "accepted" && status !== "rejected") {
    throw new ProposalServiceError("Invalid proposal status.", 400);
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the project associated with the proposal
    const projectResult = await client.query(
      `SELECT projects.*,
              (projects.status = 'applications_closed'
                OR projects.application_deadline <= clock_timestamp())
              AS applications_closed
       FROM projects
       JOIN proposals ON proposals.project_id = projects.id
       WHERE proposals.id = $1
       FOR UPDATE OF projects`,
      [proposalId],
    );

    if (projectResult.rows.length === 0) {
      throw new ProposalServiceError("Proposal not found.", 404);
    }

    const project = projectResult.rows[0];

    // Only the project owner can accept or reject proposals
    if (project.client_id !== clientId) {
      throw new ProposalServiceError("You do not own this project.", 403);
    }

    // Applications must be closed
    if (!project.applications_closed) {
      throw new ProposalServiceError(
        "Hiring decisions are available after applications close.",
        409,
      );
    }

    // Validate project status
    if (project.status !== "open" && project.status !== "applications_closed") {
      throw new ProposalServiceError(
        "This project is no longer available for hiring.",
        409,
      );
    }

    // Find and lock the proposal
    const proposalResult = await client.query(
      `SELECT *
       FROM proposals
       WHERE id = $1
       FOR UPDATE`,
      [proposalId],
    );

    const proposal = proposalResult.rows[0];

    if (!proposal) {
      throw new ProposalServiceError("Proposal not found.", 404);
    }

    // Only pending proposals can be accepted or rejected
    if (proposal.status !== "pending") {
      throw new ProposalServiceError(
        "Only pending proposals can be accepted or rejected.",
        409,
      );
    }

    // Prevent self-hiring
    if (status === "accepted" && proposal.freelancer_id === clientId) {
      throw new ProposalServiceError("You cannot hire yourself.", 403);
    }

    // Check whether another proposal has already been accepted
    const acceptedProposal = await client.query(
      `SELECT id
       FROM proposals
       WHERE project_id = $1
       AND status = 'accepted'`,
      [project.id],
    );

    if (acceptedProposal.rows.length > 0) {
      throw new ProposalServiceError(
        "A freelancer has already been hired.",
        409,
      );
    }

    // Update the selected proposal
    const result = await client.query(
      `UPDATE proposals
       SET status = $1,
           updated_at = NOW()
       WHERE id = $2
       AND status = 'pending'
       RETURNING *`,
      [status, proposalId],
    );

    if (result.rows.length === 0) {
      throw new ProposalServiceError(
        "This proposal is no longer pending.",
        409,
      );
    }

    // If the proposal is accepted
    if (status === "accepted") {
      // Reject all other pending proposals
      await client.query(
        `UPDATE proposals
         SET status = 'rejected',
             updated_at = NOW()
         WHERE project_id = $1
         AND id != $2
         AND status = 'pending'`,
        [project.id, proposalId],
      );

      // Move the project to in_progress
      await client.query(
        `UPDATE projects
         SET status = 'in_progress',
             updated_at = NOW()
         WHERE id = $1`,
        [project.id],
      );
    }

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
