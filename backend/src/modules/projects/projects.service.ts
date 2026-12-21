import { z } from "zod";
import type { PoolClient } from "pg";
import { db } from "../../config/database.js";

// Check that skill IDs are positive numbers and aren't repeated.
const skillIdsSchema = z
  .array(z.coerce.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "A skill can only be selected once.",
  });

// The project fields, without any create or update defaults.
const projectFieldsSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1),
  category: z.string().trim().min(1).max(100),
  budget: z.coerce.number().positive(),
  currency: z.string().trim().length(3),
  application_deadline: z.coerce.date(),
  delivery_deadline: z.coerce.date(),
  skill_ids: skillIdsSchema,
});

// Creating a project may omit currency and skills.
const createProjectSchema = projectFieldsSchema
  .extend({
    currency: z.string().trim().length(3).default("USD"),
    skill_ids: skillIdsSchema.default([]),
  })
  .superRefine((project, context) => {
    if (project.application_deadline <= new Date()) {
      context.addIssue({
        code: "custom",
        path: ["application_deadline"],
        message: "The application deadline must be in the future.",
      });
    }

    if (project.delivery_deadline <= project.application_deadline) {
      context.addIssue({
        code: "custom",
        path: ["delivery_deadline"],
        message: "The delivery deadline must be after the application deadline.",
      });
    }
  });

// An update may include only the fields the client wants to change.
const updateProjectSchema = projectFieldsSchema.partial().extend({
  skill_ids: skillIdsSchema.optional(),
});

// The controller uses this to return the right HTTP error code.
export class ProjectServiceError extends Error {
  constructor(
    message: string,
    public statusCode: number,
  ) {
    super(message);
    this.name = "ProjectServiceError";
  }
}

// Fetch one project with its linked skills.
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

async function checkSkills(
  client: PoolClient,
  skillIds: number[],
): Promise<void> {
  if (skillIds.length === 0) return;

  const result = await client.query(
    "SELECT id FROM skills WHERE id = ANY($1::int[])",
    [skillIds],
  );

  if (result.rows.length !== skillIds.length) {
    throw new ProjectServiceError(
      "One or more selected skills do not exist.",
      400,
    );
  }
}

async function insertSkillLinks(
  client: PoolClient,
  projectId: number,
  skillIds: number[],
): Promise<void> {
  if (skillIds.length === 0) return;

  // Add one project_skills row for each selected skill.
  await client.query(
    `INSERT INTO project_skills (project_id, skill_id)
     SELECT $1, unnest($2::int[])`,
    [projectId, skillIds],
  );
}

export async function listProjects() {
  const result = await db.query(
    `${projectSelect} ORDER BY p.created_at DESC`,
  );

  return result.rows;
}

export async function getProjectById(projectId: number) {
  const result = await db.query(
    `${projectSelect} WHERE p.id = $1`,
    [projectId],
  );

  return result.rows[0] ?? null;
}

export async function listMyProjects(clientId: number) {
  const result = await db.query(
    `${projectSelect}
     WHERE p.client_id = $1
     ORDER BY p.created_at DESC`,
    [clientId],
  );

  return result.rows;
}

export async function createProject(clientId: number, input: unknown) {
  const parsed = createProjectSchema.safeParse(input);

  if (!parsed.success) {
    throw new ProjectServiceError(parsed.error.issues[0].message, 400);
  }

  const project = parsed.data;
  const client = await db.connect();

  try {
    // Both the project and its skills are saved together.
    await client.query("BEGIN");

    await checkSkills(client, project.skill_ids);

    const inserted = await client.query(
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

    const projectId = inserted.rows[0].id as number;

    await insertSkillLinks(client, projectId, project.skill_ids);
    await client.query("COMMIT");

    return await getProjectById(projectId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateProject(
  clientId: number,
  projectId: number,
  input: unknown,
) {
  const parsedChanges = updateProjectSchema.safeParse(input);

  if (!parsedChanges.success) {
    throw new ProjectServiceError(
      parsedChanges.error.issues[0].message,
      400,
    );
  }

  const changes = parsedChanges.data;
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find and lock this client's project while updating it.
    const existingResult = await client.query(
      `SELECT *
       FROM projects
       WHERE id = $1 AND client_id = $2
       FOR UPDATE`,
      [projectId, clientId],
    );

    const existing = existingResult.rows[0];

    if (!existing) {
      throw new ProjectServiceError("Project not found.", 404);
    }

    const existingSkillsResult = await client.query(
      "SELECT skill_id FROM project_skills WHERE project_id = $1",
      [projectId],
    );

    const currentSkillIds = existingSkillsResult.rows.map(
      (row: { skill_id: number }) => row.skill_id,
    );

    // Keep old values for fields the request didn't include.
    const mergedInput = {
      title: changes.title ?? existing.title,
      description: changes.description ?? existing.description,
      category: changes.category ?? existing.category,
      budget: changes.budget ?? existing.budget,
      currency: changes.currency ?? existing.currency,
      application_deadline:
        changes.application_deadline ?? existing.application_deadline,
      delivery_deadline:
        changes.delivery_deadline ?? existing.delivery_deadline,
      skill_ids: changes.skill_ids ?? currentSkillIds,
    };

    // Validate the complete project after combining old and new values.
    const validated = createProjectSchema.safeParse(mergedInput);

    if (!validated.success) {
      throw new ProjectServiceError(
        validated.error.issues[0].message,
        400,
      );
    }

    const project = validated.data;

    await checkSkills(client, project.skill_ids);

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

    // Replace skill links only if the request included skill_ids.
    if (changes.skill_ids !== undefined) {
      await client.query(
        "DELETE FROM project_skills WHERE project_id = $1",
        [projectId],
      );

      await insertSkillLinks(client, projectId, project.skill_ids);
    }

    await client.query("COMMIT");

    return await getProjectById(projectId);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteProject(clientId: number, projectId: number) {
  const result = await db.query(
    `DELETE FROM projects
     WHERE id = $1 AND client_id = $2
     RETURNING id`,
    [projectId, clientId],
  );

  return result.rowCount === 1;
}