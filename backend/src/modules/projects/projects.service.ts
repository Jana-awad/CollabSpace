import { z } from "zod";
import type { PoolClient } from "pg";
import { db } from "../../config/database.js";

// ==============================
// VALIDATION
// ==============================

// Validate skill IDs and prevent duplicates.
const skillIdsSchema = z
  .array(z.coerce.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "A skill can only be selected once.",
  });

// Project fields.
const projectSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1),
  category: z.string().trim().min(1).max(100),
  budget: z.coerce.number().positive(),
  currency: z.string().trim().length(3),
  application_deadline: z.coerce.date(),
  delivery_deadline: z.coerce.date(),
  skill_ids: skillIdsSchema,
});

// Validation when creating a project.
const createProjectSchema = projectSchema
  .extend({
    currency: z.string().trim().length(3).default("USD"),
    skill_ids: skillIdsSchema.default([]),
  })
  .superRefine((project, context) => {
    if (project.application_deadline <= new Date()) {
      context.addIssue({
        code: "custom",
        path: ["application_deadline"],
        message: "Application deadline must be in the future.",
      });
    }

    if (project.delivery_deadline <= project.application_deadline) {
      context.addIssue({
        code: "custom",
        path: ["delivery_deadline"],
        message: "Delivery deadline must be after application deadline.",
      });
    }
  });

// Allow the client to update only selected fields.
const updateProjectSchema = projectSchema.partial();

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
    p.status,
    p.created_at,
    p.updated_at,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object('id', s.id, 'name', s.name)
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

// Check that every selected skill exists.
async function checkSkills(client: PoolClient, skillIds: number[]) {
  if (skillIds.length === 0) {
    return;
  }

  const result = await client.query(
    "SELECT id FROM skills WHERE id = ANY($1::int[])",
    [skillIds],
  );

  if (result.rows.length !== skillIds.length) {
    throw new ProjectServiceError("One or more skills do not exist.", 400);
  }
}

// Connect each skill to the project.
async function insertSkillLinks(
  client: PoolClient,
  projectId: number,
  skillIds: number[],
) {
  for (const skillId of skillIds) {
    await client.query(
      `INSERT INTO project_skills (project_id, skill_id)
       VALUES ($1, $2)`,
      [projectId, skillId],
    );
  }
}

// ==============================
// 1. LIST ALL PROJECTS
// ==============================

export async function listProjects() {
  const result = await db.query(
    `${projectSelect}
     ORDER BY p.created_at DESC`,
  );

  return result.rows;
}

// ==============================
// 2. LIST MY PROJECTS
// ==============================

export async function listMyProjects(clientId: number) {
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

export async function getProjectById(projectId: number) {
  const result = await db.query(
    `${projectSelect}
     WHERE p.id = $1`,
    [projectId],
  );

  return result.rows[0] ?? null;
}

// ==============================
// 4. CREATE PROJECT
// ==============================

export async function createProject(clientId: number, input: unknown) {
  // Validate the received data.
  const parsed = createProjectSchema.safeParse(input);

  if (!parsed.success) {
    throw new ProjectServiceError(parsed.error.issues[0].message, 400);
  }

  const project = parsed.data;

  // Get a database connection.
  const client = await db.connect();

  try {
    // Start a transaction.
    await client.query("BEGIN");

    // Check the selected skills.
    await checkSkills(client, project.skill_ids);

    // Insert the project.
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
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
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

    // Get the new project ID.
    const projectId = result.rows[0].id;

    // Connect the selected skills.
    await insertSkillLinks(client, projectId, project.skill_ids);

    // Retrieve the created project.
    const createdProject = await client.query(
      `${projectSelect} WHERE p.id = $1`,
      [projectId],
    );

    // Save all changes.
    await client.query("COMMIT");

    return createdProject.rows[0];
  } catch (error) {
    // Undo all changes if something fails.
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
  input: unknown,
) {
  // Validate the received changes.
  const parsed = updateProjectSchema.safeParse(input);

  if (!parsed.success) {
    throw new ProjectServiceError(parsed.error.issues[0].message, 400);
  }

  const changes = parsed.data;
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the project and check ownership.
    const result = await client.query(
      `SELECT *
       FROM projects
       WHERE id = $1 AND client_id = $2
       FOR UPDATE`,
      [projectId, clientId],
    );

    const existingProject = result.rows[0];

    if (!existingProject) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    // Retrieve the existing skills.
    const skillsResult = await client.query(
      `SELECT skill_id
       FROM project_skills
       WHERE project_id = $1`,
      [projectId],
    );

    const existingSkills = skillsResult.rows.map((row) => row.skill_id);

    // Combine old project data with the new changes.
    const updatedData = {
      ...existingProject,
      ...changes,
      skill_ids: changes.skill_ids ?? existingSkills,
    };

    // Validate the complete updated project.
    const validated = createProjectSchema.safeParse(updatedData);

    if (!validated.success) {
      throw new ProjectServiceError(validated.error.issues[0].message, 400);
    }

    const project = validated.data;

    await checkSkills(client, project.skill_ids);

    // Update the project.
    await client.query(
      `UPDATE projects
       SET title = $1,
           description = $2,
           category = $3,
           budget = $4,
           currency = $5,
           application_deadline = $6,
           delivery_deadline = $7,
           updated_at = NOW()
       WHERE id = $8 AND client_id = $9`,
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

    // Replace skills only if new skills were provided.
    if (changes.skill_ids !== undefined) {
      await client.query(
        `DELETE FROM project_skills
         WHERE project_id = $1`,
        [projectId],
      );

      await insertSkillLinks(client, projectId, project.skill_ids);
    }

    // Retrieve the updated project.
    const updatedProject = await client.query(
      `${projectSelect} WHERE p.id = $1`,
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

// ==============================
// 6. DELETE PROJECT
// ==============================

export async function deleteProject(clientId: number, projectId: number) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Check project ownership.
    const result = await client.query(
      `SELECT id, status
       FROM projects
       WHERE id = $1 AND client_id = $2
       FOR UPDATE`,
      [projectId, clientId],
    );

    const project = result.rows[0];

    if (!project) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    // Prevent deleting ongoing or completed projects.
    if (project.status === "in_progress" || project.status === "completed") {
      throw new ProjectServiceError(
        "Ongoing or completed projects cannot be deleted.",
        409,
      );
    }

    // Check whether a proposal has been accepted.
    const proposals = await client.query(
      `SELECT id FROM proposals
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
       WHERE id = $1 AND client_id = $2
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
