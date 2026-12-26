import type { PoolClient } from "pg";
import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";
import type { AuthenticatedUser } from "../../middlewares/authMiddleware.js";
import type {
  DeliverableData,
  DeliverableReviewData,
} from "../../dto/deliverableValidation.js";

// Check whether the user is allowed to access the project.
async function checkProjectAccess(
  client: PoolClient,
  projectId: number,
  user: AuthenticatedUser,
  writing: boolean,
) {
  // Lock the project during submission or resubmission
  // to prevent conflicting project status changes.
  const projectResult = await client.query(
    `SELECT id, client_id, status
     FROM projects
     WHERE id = $1
     ${writing ? "FOR UPDATE" : ""}`,
    [projectId],
  );

  if (projectResult.rows.length === 0) {
    throw new AppError(
      404,
      "PROJECT_NOT_FOUND",
      "Project not found.",
    );
  }

  const project = projectResult.rows[0];

  // The accepted proposal identifies the hired freelancer.
  const proposalResult = await client.query(
    `SELECT freelancer_id
     FROM proposals
     WHERE project_id = $1
       AND status = 'accepted'`,
    [projectId],
  );

  const hiredFreelancer = proposalResult.rows[0];

  const isClient =
    project.client_id === user.profileId &&
    user.roles.includes("client");

  const isHired =
    hiredFreelancer?.freelancer_id === user.profileId &&
    user.roles.includes("freelancer");

  // Only the hired freelancer can submit work.
  if (writing && !isHired) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the hired freelancer can submit deliverables.",
    );
  }

  // Only project participants can view deliverables.
  if (!writing && !isClient && !isHired) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only project participants can view deliverables.",
    );
  }

  // New submissions are allowed only during active work.
  if (writing && project.status !== "in_progress") {
    throw new AppError(
      409,
      "INVALID_PROJECT_STATUS",
      "The project must be in progress.",
    );
  }

  // Participants can view active and completed projects.
  if (
    !writing &&
    (!hiredFreelancer ||
      !["in_progress", "completed"].includes(project.status))
  ) {
    throw new AppError(
      409,
      "WORKSPACE_UNAVAILABLE",
      "The project workspace is not available.",
    );
  }
}

// CS-70: Retrieve project deliverables.
export async function listDeliverables(
  projectId: number,
  user: AuthenticatedUser,
) {
  const client = await db.connect();

  try {
    await checkProjectAccess(client, projectId, user, false);

    const result = await client.query(
      `SELECT *
       FROM deliverables
       WHERE project_id = $1
       ORDER BY submitted_at DESC, id DESC`,
      [projectId],
    );

    return result.rows;
  } finally {
    client.release();
  }
}

// CS-70: Submit a new deliverable.
export async function createDeliverable(
  projectId: number,
  user: AuthenticatedUser,
  data: DeliverableData,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    await checkProjectAccess(client, projectId, user, true);

    // Use the authenticated profile ID, not an ID from the body.
    const result = await client.query(
      `INSERT INTO deliverables (
         project_id,
         freelancer_id,
         title,
         description,
         file_url,
         submission_url,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'submitted')
       RETURNING *`,
      [
        projectId,
        user.profileId,
        data.title,
        data.description || null,
        data.file_url || null,
        data.submission_url || null,
      ],
    );

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// CS-70: Resubmit work after a revision request.
export async function resubmitDeliverable(
  deliverableId: number,
  user: AuthenticatedUser,
  data: DeliverableData,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the original deliverable.
    const existingResult = await client.query(
      `SELECT id, project_id, freelancer_id
       FROM deliverables
       WHERE id = $1`,
      [deliverableId],
    );

    if (existingResult.rows.length === 0) {
      throw new AppError(
        404,
        "DELIVERABLE_NOT_FOUND",
        "Deliverable not found.",
      );
    }

    const existing = existingResult.rows[0];

    // Prevent resubmitting another freelancer's work.
    if (existing.freelancer_id !== user.profileId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You cannot resubmit another freelancer's deliverable.",
      );
    }

    await checkProjectAccess(
      client,
      existing.project_id,
      user,
      true,
    );

    // Only a deliverable requiring revision can be resubmitted.
    const result = await client.query(
      `UPDATE deliverables
       SET title = $1,
           description = $2,
           file_url = $3,
           submission_url = $4,
           status = 'submitted',
           revision_feedback = NULL,
           reviewed_at = NULL,
           submitted_at = NOW()
       WHERE id = $5
         AND freelancer_id = $6
         AND project_id = $7
         AND status = 'revision_requested'
       RETURNING *`,
      [
        data.title,
        data.description || null,
        data.file_url || null,
        data.submission_url || null,
        deliverableId,
        user.profileId,
        existing.project_id,
      ],
    );

    if (result.rows.length === 0) {
      throw new AppError(
        409,
        "INVALID_DELIVERABLE_STATUS",
        "Only deliverables requiring revision can be resubmitted.",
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


// CS-104: Check project ownership and eligibility.
// This function ensures that only the correct client can perform the review and completion actions.
async function checkClientProjectAccess(
  client: PoolClient,
  projectId: number,
  user: AuthenticatedUser,
) {
  // Lock the project to prevent conflicting status changes.
  const result = await client.query(
    `SELECT id, client_id, status
     FROM projects
     WHERE id = $1
     FOR UPDATE`,
    [projectId],
  );

  if (result.rows.length === 0) {
    throw new AppError(
      404,
      "PROJECT_NOT_FOUND",
      "Project not found.",
    );
  }

  const project = result.rows[0];

  // Only the project owner can review or complete it.
  if (
    project.client_id !== user.profileId ||
    !user.roles.includes("client")
  ) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the project owner can perform this action.",
    );
  }

  // The project must still be in progress.
  if (project.status !== "in_progress") {
    throw new AppError(
      409,
      "INVALID_PROJECT_STATUS",
      "The project must be in progress.",
    );
  }

  // Ensure that a freelancer has been hired.
  const proposalResult = await client.query(
    `SELECT freelancer_id
     FROM proposals
     WHERE project_id = $1
       AND status = 'accepted'`,
    [projectId],
  );

  if (proposalResult.rows.length === 0) {
    throw new AppError(
      409,
      "FREELANCER_NOT_HIRED",
      "A freelancer must be hired first.",
    );
  }

  return proposalResult.rows[0].freelancer_id;
}


// CS-104: Approve a deliverable or request revisions.
// This function allows the client to change a deliverable's status from submitted to either revision_requested or approved.
export async function reviewDeliverable(
  deliverableId: number,
  user: AuthenticatedUser,
  data: DeliverableReviewData,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the requested deliverable.
    const existingResult = await client.query(
      `SELECT id, project_id, freelancer_id
       FROM deliverables
       WHERE id = $1`,
      [deliverableId],
    );

    if (existingResult.rows.length === 0) {
      throw new AppError(
        404,
        "DELIVERABLE_NOT_FOUND",
        "Deliverable not found.",
      );
    }

    const existing = existingResult.rows[0];

    // Verify the project owner and hired freelancer.
    const hiredFreelancerId = await checkClientProjectAccess(
      client,
      existing.project_id,
      user,
    );

    if (existing.freelancer_id !== hiredFreelancerId) {
      throw new AppError(
        409,
        "INVALID_DELIVERABLE_OWNER",
        "This deliverable does not belong to the hired freelancer.",
      );
    }

    // Feedback is stored only for revision requests.
    const feedback =
      data.status === "revision_requested"
        ? data.revision_feedback
        : null;

    // Only submitted deliverables can be reviewed.
    const result = await client.query(
      `UPDATE deliverables
       SET status = $1,
           revision_feedback = $2,
           reviewed_at = NOW()
       WHERE id = $3
         AND project_id = $4
         AND freelancer_id = $5
         AND status = 'submitted'
       RETURNING *`,
      [
        data.status,
        feedback,
        deliverableId,
        existing.project_id,
        hiredFreelancerId,
      ],
    );

    if (result.rows.length === 0) {
      throw new AppError(
        409,
        "INVALID_DELIVERABLE_STATUS",
        "Only submitted deliverables can be reviewed.",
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


// CS-104: Complete a project when all deliverables are approved.
export async function completeProject(
  projectId: number,
  user: AuthenticatedUser,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Check project ownership and hired freelancer.
    const hiredFreelancerId = await checkClientProjectAccess(
      client,
      projectId,
      user,
    );

    // Retrieve all project deliverables.
    const deliverablesResult = await client.query(
      `SELECT id, status, freelancer_id
       FROM deliverables
       WHERE project_id = $1`,
      [projectId],
    );

    const deliverables = deliverablesResult.rows;

    // At least one deliverable must exist.
    if (deliverables.length === 0) {
      throw new AppError(
        409,
        "NO_DELIVERABLES",
        "At least one deliverable is required.",
      );
    }

    // Check that all deliverables belong to the hired freelancer.
    const invalidOwner = deliverables.some(
      (item) => item.freelancer_id !== hiredFreelancerId,
    );

    if (invalidOwner) {
      throw new AppError(
        409,
        "INVALID_DELIVERABLE_OWNER",
        "All deliverables must belong to the hired freelancer.",
      );
    }

    // Every deliverable must be approved.
    const hasUnapprovedDeliverables = deliverables.some(
      (item) => item.status !== "approved",
    );

    if (hasUnapprovedDeliverables) {
      throw new AppError(
        409,
        "UNAPPROVED_DELIVERABLES",
        "All deliverables must be approved before completing the project.",
      );
    }

    // Update the project status and completion date.
    const result = await client.query(
      `UPDATE projects
       SET status = 'completed',
           completed_at = NOW(),
           updated_at = NOW()
       WHERE id = $1
         AND status = 'in_progress'
       RETURNING *`,
      [projectId],
    );

    if (result.rows.length === 0) {
      throw new AppError(
        409,
        "INVALID_PROJECT_STATUS",
        "The project cannot be completed.",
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