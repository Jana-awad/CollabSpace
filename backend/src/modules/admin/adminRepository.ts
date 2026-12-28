import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";
// GET ADMIN DASHBOARD STATISTICS
export async function getAdminStats() {
  const result = await db.query(`
    SELECT
      (SELECT COUNT(*)::int FROM users_account)
        AS total_users,

      (SELECT COUNT(*)::int FROM users_account
       WHERE 'client' = ANY(role))
        AS total_clients,

      (SELECT COUNT(*)::int FROM users_account
       WHERE 'freelancer' = ANY(role))
        AS total_freelancers,

      (SELECT COUNT(*)::int FROM users_account
       WHERE 'admin' = ANY(role))
        AS total_admins,

      (SELECT COUNT(*)::int FROM projects)
        AS total_projects,

      (SELECT COUNT(*)::int FROM projects
       WHERE status = 'open'
       AND application_deadline > NOW())
        AS open_projects,

      (SELECT COUNT(*)::int FROM projects
       WHERE status = 'applications_closed'
       OR (
         status = 'open'
         AND application_deadline <= NOW()
       ))
        AS applications_closed_projects,

      (SELECT COUNT(*)::int FROM projects
       WHERE status = 'in_progress')
        AS in_progress_projects,

      (SELECT COUNT(*)::int FROM projects
       WHERE status = 'completed')
        AS completed_projects,

      (SELECT COUNT(*)::int FROM projects
       WHERE status = 'cancelled')
        AS cancelled_projects,

      (SELECT COUNT(*)::int FROM proposals)
        AS total_proposals,

      (SELECT COUNT(*)::int FROM skills)
        AS total_skills
  `);

  return result.rows[0];
}

// GET ALL USERS OR SEARCH USERS
export async function getAdminUsers(search: string = "") {
  const result = await db.query(
    `SELECT
       ui.id,
       ui.first_name,
       ui.last_name,
       ua.email,
       ua.role,
       ui.profile_image_url,
       ui.is_verified,
       ui.created_at
     FROM users_info ui
     JOIN users_account ua
       ON ui.account_id = ua.id
     WHERE
       CONCAT(ui.first_name, ' ', ui.last_name) ILIKE $1
       OR ua.email ILIKE $1
     ORDER BY ui.created_at DESC`,
    [`%${search}%`],
  );

  return result.rows;
}

// GET AND SEARCH PROJECTS
export async function getAdminProjects(search: string = "") {
  const result = await db.query(
    `SELECT
       p.*,
       ui.first_name AS client_first_name,
       ui.last_name AS client_last_name
     FROM projects p
     JOIN users_info ui
       ON p.client_id = ui.id
     WHERE
       p.title ILIKE $1
       OR p.category ILIKE $1
     ORDER BY p.created_at DESC`,
    [`%${search}%`],
  );

  return result.rows;
}
// CANCEL PROJECT
export async function cancelAdminProject(projectId: number) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find and lock the project
    const result = await client.query(
      `SELECT id, status
       FROM projects
       WHERE id = $1
       FOR UPDATE`,
      [projectId],
    );

    // Check if project exists
    if (result.rows.length === 0) {
      throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found.");
    }

    const project = result.rows[0];

    // Only open or closed applications can be cancelled
    if (project.status !== "open" && project.status !== "applications_closed") {
      throw new AppError(
        409,
        "INVALID_PROJECT_STATUS",
        "This project cannot be cancelled.",
      );
    }

    // Check if a freelancer has already been hired
    const acceptedProposal = await client.query(
      `SELECT id
       FROM proposals
       WHERE project_id = $1
       AND status = 'accepted'`,
      [projectId],
    );

    if (acceptedProposal.rows.length > 0) {
      throw new AppError(
        409,
        "FREELANCER_ALREADY_HIRED",
        "A freelancer has already been hired.",
      );
    }

    // Reject pending proposals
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
// DELETE AN UNUSED SKILL
export async function deleteAdminSkill(skillId: number) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find and lock the skill
    const skill = await client.query(
      `SELECT id FROM skills
       WHERE id = $1
       FOR UPDATE`,
      [skillId],
    );

    if (skill.rows.length === 0) {
      throw new AppError(404, "SKILL_NOT_FOUND", "Skill not found.");
    }

    // Check freelancer skills
    const userSkills = await client.query(
      `SELECT skill_id FROM user_skills
       WHERE skill_id = $1
       LIMIT 1`,
      [skillId],
    );

    // Check project skills
    const projectSkills = await client.query(
      `SELECT skill_id FROM project_skills
       WHERE skill_id = $1
       LIMIT 1`,
      [skillId],
    );

    // Prevent deleting a skill that is in use
    if (userSkills.rows.length > 0 || projectSkills.rows.length > 0) {
      throw new AppError(
        409,
        "SKILL_IN_USE",
        "Cannot delete a skill used by freelancers or projects.",
      );
    }

    // Delete the skill
    await client.query(`DELETE FROM skills WHERE id = $1`, [skillId]);

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
// RENAME SKILL
export async function renameAdminSkill(skillId: number, name: string) {
  try {
    const result = await db.query(
      `UPDATE skills
       SET name = $1
       WHERE id = $2
       RETURNING id, name`,
      [name.trim(), skillId],
    );

    if (result.rows.length === 0) {
      throw new AppError(404, "SKILL_NOT_FOUND", "Skill not found.");
    }

    return result.rows[0];
  } catch (error) {
    // Prevent duplicate skill names
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new AppError(
        409,
        "DUPLICATE_SKILL",
        "A skill with this name already exists.",
      );
    }

    throw error;
  }
}
