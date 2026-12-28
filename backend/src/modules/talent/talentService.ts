import { db } from "../../config/database.js";

import type { TalentQueryData } from "../../dto/talentValidation.js";

// GET FREELANCERS
export const getFreelancers = async (data: TalentQueryData) => {
  const search = data.search || "";
  const skillId = data.skill_id ?? null;

  const page = data.page;
  const limit = data.limit;

  const offset = (page - 1) * limit;

  // Shared search and filtering conditions
  const conditions = `
    FROM users_info ui
    JOIN users_account ua ON ui.account_id = ua.id

    WHERE 'freelancer' = ANY(ua.role)

    AND (
      CONCAT(ui.first_name, ' ', ui.last_name) ILIKE $1
      OR ui.professional_title ILIKE $1
      OR ui.bio ILIKE $1
    )

    AND (
      $2::integer IS NULL

      OR EXISTS (
        SELECT 1
        FROM user_skills us
        WHERE us.user_id = ui.id
        AND us.skill_id = $2
      )
    )
  `;

  // Retrieve freelancers
  const result = await db.query(
    `SELECT
       ui.id,
       ui.first_name,
       ui.last_name,
       ua.role,
       ui.profile_image_url,
       ui.bio,
       ui.professional_title,
       ui.years_of_experience,
       ui.availability_status,
       ui.is_verified

     ${conditions}

     ORDER BY ui.created_at DESC, ui.id DESC
     LIMIT $3 OFFSET $4`,

    [`%${search}%`, skillId, limit, offset],
  );

  // Count matching freelancers
  const countResult = await db.query(
    `SELECT COUNT(*) AS total
     ${conditions}`,

    [`%${search}%`, skillId],
  );

  return {
    items: result.rows,
    total: Number(countResult.rows[0].total),
    page,
    limit,
  };
};
