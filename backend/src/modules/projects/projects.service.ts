import type { PoolClient } from "pg";
import { db } from "../../config/database.js";

import {
  createProjectSchema,
  type CreateProjectData,
  type UpdateProjectData,
  type ProjectDiscoveryData,
} from "../../dto/projectValidation.js";

// ==============================
// CUSTOM ERROR
// ==============================

export class ProjectServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "ProjectServiceError";
  }
}

// ==============================
// SELECT PROJECTS WITH SKILLS
// ==============================

// Return the correct project status even if
// the stored status has not been updated yet.

const projectSelect = `
  SELECT
    p.id,
    p.client_id,
    p.title,
    p.description,
    p.category,
    p.budget,
    p.currency,
    p.application_deadline,
    p.delivery_deadline,

    CASE
      WHEN p.status = 'open'
        AND p.application_deadline <= statement_timestamp()
      THEN 'applications_closed'
      ELSE p.status
    END AS status,

    p.created_at,
    p.updated_at,

    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', s.id,
            'name', s.name
          )
          ORDER BY s.name
        )
        FROM project_skills ps
        JOIN skills s ON s.id = ps.skill_id
        WHERE ps.project_id = p.id
      ),
      '[]'::json
    ) AS skills

  FROM projects p
`;

// ==============================
// HELPER FUNCTIONS
// ==============================

// CS-49: Close projects whose application
// deadlines have been reached.

export async function closeExpiredProjects() {
  await db.query(
    `UPDATE projects
     SET status = 'applications_closed',
         updated_at = NOW()
     WHERE status = 'open'
     AND application_deadline <= NOW()`,
  );
}

// CS-49: Check whether a project
// is still accepting applications.
//
// This function should be called inside
// the proposal creation transaction.

export async function checkProjectApplications(
  client: PoolClient,
  projectId: number,
) {
  const result = await client.query(
    `SELECT id, status
     FROM projects
     WHERE id = $1
     FOR UPDATE`,
    [projectId],
  );

  const project = result.rows[0];

  if (!project) {
    throw new ProjectServiceError("Project not found.", 404);
  }

  // Only open projects accept applications.
  if (project.status !== "open") {
    throw new ProjectServiceError(
      "This project is not accepting applications.",
      409,
    );
  }

  // Check the current database time after locking.
  const deadlineResult = await client.query(
    `SELECT application_deadline > clock_timestamp()
       AS is_open
     FROM projects
     WHERE id = $1`,
    [projectId],
  );

  if (!deadlineResult.rows[0].is_open) {
    throw new ProjectServiceError("The application deadline has passed.", 409);
  }
}

// Check that every selected skill exists.

async function checkSkills(client: PoolClient, skillIds: number[]) {
  if (skillIds.length === 0) {
    return;
  }

  const result = await client.query(
    `SELECT id
     FROM skills
     WHERE id = ANY($1::int[])`,
    [skillIds],
  );

  if (result.rows.length !== skillIds.length) {
    throw new ProjectServiceError("One or more skills do not exist.", 400);
  }
}

// Connect each selected skill to the project.

async function insertSkillLinks(
  client: PoolClient,
  projectId: number,
  skillIds: number[],
) {
  for (const skillId of skillIds) {
    await client.query(
      `INSERT INTO project_skills (
        project_id,
        skill_id
      )
      VALUES ($1, $2)`,
      [projectId, skillId],
    );
  }
}

// ==============================
// 1. LIST ALL PROJECTS
// ==============================

// - Search by project title and description.
// - Category filtering.
// - Skill filtering.
// - Minimum and maximum budget.
// - Pagination.
// - Exclusion of expired and closed projects.
// - Exclusion of the freelancer's own projects.
// - Parameterized SQL queries.

export async function listProjects(
  freelancerId: number,
  filters: ProjectDiscoveryData,
) {
  await closeExpiredProjects();

  const offset = (filters.page - 1) * filters.limit;

  const result = await db.query(
    `
    WITH filtered AS (
      SELECT p.id
      FROM projects p
      WHERE p.status = 'open'
        AND p.application_deadline > statement_timestamp()
        AND p.client_id <> $1

        AND (
          $2::text IS NULL
          OR strpos(lower(p.title), lower($2::text)) > 0
          OR strpos(lower(p.description), lower($2::text)) > 0
        )

        AND (
          $3::text IS NULL
          OR lower(p.category) = lower($3::text)
        )

        AND (
          $4::int IS NULL
          OR EXISTS (
            SELECT 1
            FROM project_skills ps
            WHERE ps.project_id = p.id
              AND ps.skill_id = $4
          )
        )

        AND (
          $5::numeric IS NULL OR p.budget >= $5
        )

        AND (
          $6::numeric IS NULL OR p.budget <= $6
        )
    ),

    page_rows AS (
      ${projectSelect}
      JOIN filtered f ON f.id = p.id
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT $7 OFFSET $8
    )

    SELECT
      COALESCE(
        (
          SELECT json_agg(
            page_rows ORDER BY created_at DESC, id DESC
          )
          FROM page_rows
        ),
        '[]'::json
      ) AS items,

      (SELECT COUNT(*)::int FROM filtered) AS total
    `,
    [
      freelancerId,
      filters.search || null,
      filters.category || null,
      filters.skill_id ?? null,
      filters.min_budget ?? null,
      filters.max_budget ?? null,
      filters.limit,
      offset,
    ],
  );

  return {
    items: result.rows[0].items,
    total: result.rows[0].total,
    page: filters.page,
    limit: filters.limit,
  };
}

// ==============================
// 2. LIST MY PROJECTS
// ==============================

export async function listMyProjects(clientId: number) {
  await closeExpiredProjects();

  const result = await db.query(
    `${projectSelect}
     WHERE p.client_id = $1
     ORDER BY p.created_at DESC`,
    [clientId],
  );

  return result.rows;
}

// ==============================
// 3. GET PROJECT BY ID
// ==============================

export async function getProjectById(
  projectId: number,
  profileId: number,
  roles: string[],
) {
  await closeExpiredProjects();

  const result = await db.query(
    `${projectSelect}
     WHERE p.id = $1
       AND (
         ('client' = ANY($3::text[]) AND p.client_id = $2)
         OR (
           'freelancer' = ANY($3::text[])
           AND (
             (
               p.status = 'open'
               AND p.application_deadline > statement_timestamp()
             )
             OR EXISTS (
               SELECT 1
               FROM proposals pr
               WHERE pr.project_id = p.id
                 AND pr.freelancer_id = $2
             )
           )
         )
       )`,
    [projectId, profileId, roles],
  );

  return result.rows[0] ?? null;
}

// ==============================
// 4. CREATE PROJECT
// ==============================

export async function createProject(
  clientId: number,
  project: CreateProjectData,
) {
  // Get a database connection.
  const client = await db.connect();

  try {
    // Start a transaction.
    await client.query("BEGIN");

    // Check that the selected skills exist.
    await checkSkills(client, project.skill_ids);

    // Insert the project only if
    // its application deadline is still valid.

    const result = await client.query(
      `INSERT INTO projects (
        client_id,
        title,
        description,
        category,
        budget,
        currency,
        application_deadline,
        delivery_deadline
      )
      SELECT
        $1, $2, $3, $4, $5, $6,
        $7::timestamptz,
        $8::timestamptz
      WHERE $7::timestamptz > clock_timestamp()
      RETURNING id`,
      [
        clientId,
        project.title,
        project.description,
        project.category,
        project.budget,
        project.currency,
        project.application_deadline,
        project.delivery_deadline,
      ],
    );

    if (result.rows.length === 0) {
      throw new ProjectServiceError(
        "Application deadline must be in the future.",
        400,
      );
    }

    // Get the new project ID.
    const projectId = result.rows[0].id;

    // Connect skills to the project.
    await insertSkillLinks(client, projectId, project.skill_ids);

    // Retrieve the created project.
    const createdProject = await client.query(
      `${projectSelect}
       WHERE p.id = $1`,
      [projectId],
    );

    // Save all changes.
    await client.query("COMMIT");

    return createdProject.rows[0];
  } catch (error) {
    // Undo changes if something fails.
    await client.query("ROLLBACK");

    throw error;
  } finally {
    // Release the database connection.
    client.release();
  }
}

// ==============================
// 5. UPDATE PROJECT
// ==============================

export async function updateProject(
  clientId: number,
  projectId: number,
  changes: UpdateProjectData,
) {
  // Update expired application statuses.
  await closeExpiredProjects();

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the project and check ownership.
    const result = await client.query(
      `SELECT *
       FROM projects
       WHERE id = $1
       AND client_id = $2
       FOR UPDATE`,
      [projectId, clientId],
    );

    const existingProject = result.rows[0];

    if (!existingProject) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    // CS-49: Only open projects can be edited.
    if (existingProject.status !== "open") {
      throw new ProjectServiceError("Only open projects can be edited.", 409);
    }

    // Retrieve the existing project skills.
    const skillsResult = await client.query(
      `SELECT skill_id
       FROM project_skills
       WHERE project_id = $1`,
      [projectId],
    );

    const existingSkills = skillsResult.rows.map((row) => row.skill_id);

    // Combine existing project data
    // with the new changes.

    const updatedData = {
      ...existingProject,
      ...changes,
      skill_ids: changes.skill_ids ?? existingSkills,
    };

    // Validate the complete project using DTO.
    const validated = createProjectSchema.safeParse(updatedData);

    if (!validated.success) {
      throw new ProjectServiceError(validated.error.issues[0].message, 400);
    }

    const project = validated.data;

    // Check that selected skills exist.
    await checkSkills(client, project.skill_ids);

    // CS-49: Update only if the original
    // application deadline has not passed.
    // The new deadline must also be in the future.

    const updateResult = await client.query(
      `UPDATE projects
       SET title = $1,
           description = $2,
           category = $3,
           budget = $4,
           currency = $5,
           application_deadline = $6,
           delivery_deadline = $7,
           updated_at = NOW()
       WHERE id = $8
       AND client_id = $9
       AND status = 'open'
       AND application_deadline > clock_timestamp()
       AND $6::timestamptz > clock_timestamp()
       RETURNING id`,
      [
        project.title,
        project.description,
        project.category,
        project.budget,
        project.currency,
        project.application_deadline,
        project.delivery_deadline,
        projectId,
        clientId,
      ],
    );

    if (updateResult.rows.length === 0) {
      throw new ProjectServiceError(
        "The application deadline has passed.",
        409,
      );
    }

    // Replace skills only when new skills
    // are provided by the client.

    if (changes.skill_ids !== undefined) {
      // Remove old skill links.
      await client.query(
        `DELETE FROM project_skills
         WHERE project_id = $1`,
        [projectId],
      );

      // Insert new skill links.
      await insertSkillLinks(client, projectId, project.skill_ids);
    }

    // Retrieve the updated project.
    const updatedProject = await client.query(
      `${projectSelect}
       WHERE p.id = $1`,
      [projectId],
    );

    await client.query("COMMIT");

    return updatedProject.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}

export async function closeProjectApplications(
  projectId: number,
  clientId: number,
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT id, client_id, status,
              application_deadline > clock_timestamp() AS applications_open
       FROM projects
       WHERE id = $1
       FOR UPDATE`,
      [projectId],
    );
    const project = result.rows[0];

    if (!project || project.client_id !== clientId) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    if (
      project.status !== "open" ||
      !project.applications_open
    ) {
      throw new ProjectServiceError(
        "Applications are already closed for this project.",
        409,
      );
    }

    await client.query(
      `UPDATE projects
       SET status = 'applications_closed',
           updated_at = NOW()
       WHERE id = $1
      `,
      [projectId],
    );

    const fullProject = await client.query(
      `${projectSelect}
       WHERE p.id = $1`,
      [projectId],
    );

    await client.query("COMMIT");
    return fullProject.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ==============================
// 6. DELETE PROJECT
// ==============================

export async function deleteProject(clientId: number, projectId: number) {
  // Update expired application statuses.
  await closeExpiredProjects();

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the project and check ownership.
    const result = await client.query(
      `SELECT id, status
       FROM projects
       WHERE id = $1
       AND client_id = $2
       FOR UPDATE`,
      [projectId, clientId],
    );

    const project = result.rows[0];

    if (!project) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    // Prevent deleting ongoing and completed projects.
    if (project.status === "in_progress" || project.status === "completed") {
      throw new ProjectServiceError(
        "Ongoing or completed projects cannot be deleted.",
        409,
      );
    }

    // Check whether a proposal has been accepted.
    const proposals = await client.query(
      `SELECT id
       FROM proposals
       WHERE project_id = $1
       AND status = 'accepted'
       LIMIT 1`,
      [projectId],
    );

    if (proposals.rows.length > 0) {
      throw new ProjectServiceError(
        "Projects with accepted proposals cannot be deleted.",
        409,
      );
    }

    // Delete the project.
    const deleted = await client.query(
      `DELETE FROM projects
       WHERE id = $1
       AND client_id = $2
       RETURNING id`,
      [projectId, clientId],
    );

    await client.query("COMMIT");

    return deleted.rowCount === 1;
  } catch (error) {
    await client.query("ROLLBACK");

    throw error;
  } finally {
    client.release();
  }
}
// CS-58: Close a project without hiring
export async function cancelProjectWithoutHiring(
  projectId: number,
  clientId: number,
) {
  // Validate project ID
  if (
    !Number.isSafeInteger(projectId) ||
    projectId <= 0 ||
    projectId > 2147483647
  ) {
    throw new ProjectServiceError("Invalid project ID.", 400);
  }

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find and lock the project
    const result = await client.query(
      `SELECT *,
              (status = 'applications_closed'
                OR application_deadline <= clock_timestamp())
              AS applications_closed
       FROM projects
       WHERE id = $1
       FOR UPDATE`,
      [projectId],
    );

    if (result.rows.length === 0) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    const project = result.rows[0];

    // Verify ownership
    if (project.client_id !== clientId) {
      throw new ProjectServiceError("You do not own this project.", 403);
    }

    // Check application deadline
    if (!project.applications_closed) {
      throw new ProjectServiceError("Applications must be closed first.", 409);
    }

    // Validate project status
    if (project.status !== "open" && project.status !== "applications_closed") {
      throw new ProjectServiceError(
        "This project cannot be cancelled through this action.",
        409,
      );
    }

    // Check whether a freelancer has been hired
    const acceptedProposal = await client.query(
      `SELECT id
       FROM proposals
       WHERE project_id = $1
       AND status = 'accepted'`,
      [projectId],
    );

    if (acceptedProposal.rows.length > 0) {
      throw new ProjectServiceError(
        "A freelancer has already been hired.",
        409,
      );
    }

    // Reject all pending proposals
    await client.query(
      `UPDATE proposals
       SET status = 'rejected',
           updated_at = NOW()
       WHERE project_id = $1
       AND status = 'pending'`,
      [projectId],
    );

    // Cancel the project
    const updatedProject = await client.query(
      `UPDATE projects
       SET status = 'cancelled',
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [projectId],
    );

    await client.query("COMMIT");

    return updatedProject.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
