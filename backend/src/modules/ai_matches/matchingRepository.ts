import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";
import type { AIMatch } from "../../dto/matchingValidation.js";

// GET PROJECT
export async function getProject(projectId: number) {
  const result = await db.query(
    `SELECT
        id,
        client_id,
        title,
        description,
        category,
        budget,
        currency,
        application_deadline,
        delivery_deadline,
        status,
        (
          status = 'applications_closed'
          OR application_deadline <= NOW()
        ) AS deadline_passed
     FROM projects
     WHERE id = $1`,
    [projectId],
  );

  return result.rows[0];
}

// GET PROJECT SKILLS
export async function getProjectSkills(projectId: number) {
  const result = await db.query(
    `SELECT s.name
     FROM project_skills ps
     JOIN skills s ON ps.skill_id = s.id
     WHERE ps.project_id = $1
     ORDER BY s.name`,
    [projectId],
  );

  return result.rows.map((skill) => skill.name);
}

// GET ELIGIBLE APPLICANTS
export async function getEligibleApplicants(projectId: number) {
  const result = await db.query(
    `SELECT
        u.id AS user_id,
        u.professional_title,
        u.bio,
        u.years_of_experience,
        u.availability_status,
        p.id AS proposal_id,
        p.cover_letter,
        p.proposed_price,
        p.estimated_duration_days
     FROM proposals p
     JOIN users_info u ON p.freelancer_id = u.id
     JOIN projects pr ON p.project_id = pr.id
     WHERE p.project_id = $1
       AND p.status = 'pending'
       AND p.submitted_at <= pr.application_deadline
       AND p.freelancer_id <> pr.client_id
     ORDER BY u.id`,
    [projectId],
  );

  return result.rows;
}

// GET FREELANCER SKILLS
export async function getFreelancerSkills(userId: number) {
  const result = await db.query(
    `SELECT
        s.name,
        us.proficiency_level
     FROM user_skills us
     JOIN skills s ON us.skill_id = s.id
     WHERE us.user_id = $1
     ORDER BY s.name`,
    [userId],
  );

  return result.rows;
}

// GET FREELANCER PORTFOLIO
export async function getFreelancerPortfolio(userId: number) {
  const result = await db.query(
    `SELECT title, description
     FROM portfolio_items
     WHERE freelancer_id = $1`,
    [userId],
  );

  return result.rows;
}

// SAVE AI MATCHES
export async function saveMatches(
  projectId: number,
  clientId: number,
  matches: AIMatch[],
) {
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Recheck project eligibility
    const projectResult = await client.query(
      `SELECT id
       FROM projects
       WHERE id = $1
         AND client_id = $2
         AND (
           status = 'applications_closed'
           OR application_deadline <= NOW()
         )
         AND status IN ('open', 'applications_closed')
       FOR UPDATE`,
      [projectId, clientId],
    );

    if (projectResult.rows.length === 0) {
      throw new AppError(
        409,
        "PROJECT_CHANGED",
        "The project is no longer eligible for matching.",
      );
    }

    // Recheck eligible applicants
    const applicantResult = await client.query(
      `SELECT p.freelancer_id AS user_id
       FROM proposals p
       JOIN projects pr ON p.project_id = pr.id
       WHERE p.project_id = $1
         AND p.status = 'pending'
         AND p.submitted_at <= pr.application_deadline
         AND p.freelancer_id <> pr.client_id
       FOR UPDATE OF p`,
      [projectId],
    );

    const eligibleIds = applicantResult.rows.map(
      (applicant) => applicant.user_id,
    );

    if (
      eligibleIds.length !== matches.length ||
      matches.some((match) => !eligibleIds.includes(match.user_id))
    ) {
      throw new AppError(
        409,
        "APPLICANTS_CHANGED",
        "Applicants changed. Please generate matches again.",
      );
    }

    // Remove previous freelancer recommendations
    await client.query(
      `DELETE FROM ai_matches
       WHERE project_id = $1
         AND match_type = 'freelancer_match'`,
      [projectId],
    );

    // Insert new recommendations
    for (const match of matches) {
      await client.query(
        `INSERT INTO ai_matches (
            project_id,
            user_id,
            match_type,
            match_score,
            explanation
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [
          projectId,
          match.user_id,
          "freelancer_match",
          match.match_score,
          match.explanation,
        ],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
// GET SAVED MATCHES
export async function getSavedMatches(projectId: number, clientId: number) {
  const result = await db.query(
    `SELECT
        am.id,
        am.project_id,
        am.user_id,
        am.match_type,
        am.match_score::float AS match_score,
        am.explanation,
        am.generated_at,
        u.first_name,
        u.last_name,
        u.professional_title,
        u.profile_image_url,
        p.id AS proposal_id
     FROM ai_matches am
     JOIN users_info u ON am.user_id = u.id
     JOIN projects pr ON am.project_id = pr.id
     JOIN proposals p
       ON p.project_id = am.project_id
       AND p.freelancer_id = am.user_id
     WHERE am.project_id = $1
       AND pr.client_id = $2
       AND am.match_type = 'freelancer_match'
       AND p.status = 'pending'
       AND p.submitted_at <= pr.application_deadline
     ORDER BY am.match_score DESC, am.user_id ASC`,
    [projectId, clientId],
  );

  return result.rows;
}
