import { db } from "../../config/database.js";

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
