import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";

import type { ProjectMatch } from "../../dto/matchingValidation.js";

import type {
  FreelancerMatchingProfile,
  ProjectMatchingCandidate,
} from "./projectMatchingService.js";

// ==============================
// 1. GET FREELANCER PROFILE
// ==============================

export async function getMatchingProfile(
  profileId: number,
  accountId: number,
): Promise<FreelancerMatchingProfile> {
  const result = await db.query<FreelancerMatchingProfile>(
    `SELECT
        ui.id,
        ui.professional_title,
        ui.bio,
        ui.years_of_experience,

        COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'name', s.name,
                'proficiency_level', us.proficiency_level
              )
              ORDER BY s.name
            )
            FROM user_skills us
            JOIN skills s ON us.skill_id = s.id
            WHERE us.user_id = ui.id
          ),
          '[]'::json
        ) AS skills

     FROM users_info ui
     JOIN users_account ua ON ui.account_id = ua.id
     WHERE ui.id = $1
       AND ua.id = $2
       AND 'freelancer' = ANY(ua.role)`,
    [profileId, accountId],
  );

  // Check that the account still has the freelancer role.
  if (result.rows.length === 0) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only freelancers can access project recommendations.",
    );
  }

  return result.rows[0];
}

// ==============================
// 2. GET ELIGIBLE PROJECTS
// ==============================

export async function getEligibleProjects(
  freelancerId: number,
): Promise<ProjectMatchingCandidate[]> {
  const result = await db.query<ProjectMatchingCandidate>(
    `SELECT
        p.id,
        p.client_id,
        p.title,
        p.description,
        p.category,
        p.status,
        p.application_deadline,

        ARRAY(
          SELECT s.name
          FROM project_skills ps
          JOIN skills s ON ps.skill_id = s.id
          WHERE ps.project_id = p.id
          ORDER BY s.name
        ) AS skills

     FROM projects p
     WHERE p.status = 'open'
       AND p.application_deadline > NOW()
       AND p.client_id <> $1

     ORDER BY (
       SELECT COUNT(*)
       FROM project_skills ps
       JOIN user_skills us ON ps.skill_id = us.skill_id
       WHERE ps.project_id = p.id
         AND us.user_id = $1
     ) DESC,
     p.created_at DESC,
     p.id DESC

     LIMIT 15`,
    [freelancerId],
  );

  return result.rows;
}

// ==============================
// 3. SAVE PROJECT RECOMMENDATIONS
// ==============================

export async function saveProjectRecommendations(
  profileId: number,
  accountId: number,
  matches: ProjectMatch[],
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Lock the profile to prevent conflicting recommendation updates.
    // Recheck the account and freelancer role.
    const profileResult = await client.query(
      `SELECT ui.id
       FROM users_info ui
       JOIN users_account ua ON ui.account_id = ua.id
       WHERE ui.id = $1
         AND ua.id = $2
         AND 'freelancer' = ANY(ua.role)
       FOR UPDATE OF ui
       FOR SHARE OF ua`,
      [profileId, accountId],
    );

    if (profileResult.rows.length === 0) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Freelancer access is required.",
      );
    }

    // Lock matching projects before checking their latest eligibility.
    await client.query(
      `SELECT id
       FROM projects
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR SHARE`,
      [matches.map((match) => match.project_id)],
    );

    // Remove only this freelancer's previous project recommendations.
    await client.query(
      `DELETE FROM ai_matches
       WHERE user_id = $1
         AND match_type = 'project_match'`,
      [profileId],
    );

    // Save each new recommendation.
    for (const match of matches) {
      // Recheck project eligibility because the project
      // may have closed while waiting for the AI response.
      await client.query(
        `INSERT INTO ai_matches (
            project_id,
            user_id,
            match_type,
            match_score,
            explanation
         )
         SELECT
           p.id,
           $1::int,
           'project_match',
           $3::numeric,
           $4::text
         FROM projects p
         WHERE p.id = $2
           AND p.client_id <> $1
           AND p.status = 'open'
           AND p.application_deadline > clock_timestamp()`,
        [
          profileId,
          match.project_id,
          match.match_score,
          match.explanation,
        ],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    // Restore previous data if saving fails.
    await client.query("ROLLBACK");

    throw error;
  } finally {
    // Always release the database connection.
    client.release();
  }
}

// ==============================
// 4. GET SAVED RECOMMENDATIONS
// ==============================

export async function getSavedProjectRecommendations(
  freelancerId: number,
) {
  const result = await db.query(
    `SELECT
        am.id,
        am.project_id,
        am.user_id,
        am.match_type,
        am.match_score::float AS match_score,
        am.explanation,
        am.generated_at,

        json_build_object(
          'id', p.id,
          'client_id', p.client_id,
          'title', p.title,
          'description', p.description,
          'category', p.category,
          'budget', p.budget,
          'currency', p.currency,
          'application_deadline', p.application_deadline,
          'delivery_deadline', p.delivery_deadline,
          'status', p.status,
          'created_at', p.created_at,
          'updated_at', p.updated_at,
          'completed_at', p.completed_at,

          'skills', COALESCE(
            (
              SELECT json_agg(
                json_build_object(
                  'id', s.id,
                  'name', s.name
                )
                ORDER BY s.name
              )
              FROM project_skills ps
              JOIN skills s ON ps.skill_id = s.id
              WHERE ps.project_id = p.id
            ),
            '[]'::json
          )
        ) AS project

     FROM ai_matches am
     JOIN projects p ON am.project_id = p.id

     WHERE am.user_id = $1
       AND am.match_type = 'project_match'
       AND p.status = 'open'
       AND p.application_deadline > NOW()
       AND p.client_id <> $1

     ORDER BY am.match_score DESC, am.project_id ASC`,
    [freelancerId],
  );

  return result.rows;
}