import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";

import type {
  CreateSkillData,
  UpdateUserSkillsData,
} from "../../dto/skillValidation.js";

// GET ALL SKILLS
export const getAllSkills = async () => {
  const result = await db.query(
    `SELECT id, name
     FROM skills
     ORDER BY name ASC`,
  );

  return result.rows;
};

// CREATE OR REUSE SKILL
export const createSkill = async (data: CreateSkillData) => {
  const result = await db.query(
    `INSERT INTO skills (name)
     VALUES ($1)
     ON CONFLICT (LOWER(TRIM(name)))
     DO UPDATE SET name = skills.name
     RETURNING id, name`,
    [data.name.trim()],
  );

  return result.rows[0];
};

// UPDATE USER SKILLS
export const updateUserSkills = async (
  userId: number,
  data: UpdateUserSkillsData,
) => {
  const skillIds = data.skills.map((skill) => skill.skill_id);

  // Prevent duplicate skill IDs
  if (new Set(skillIds).size !== skillIds.length) {
    throw new AppError(
      400,
      "DUPLICATE_SKILLS",
      "Duplicate skills are not allowed",
    );
  }

  const client = await db.connect();

  try {
    // Start transaction
    await client.query("BEGIN");

    // Serialize updates to the same user's skills
    await client.query(
      `SELECT id FROM users_info
       WHERE id = $1
       FOR UPDATE`,
      [userId],
    );

    // Check that all selected skills exist
    for (const skill of data.skills) {
      const result = await client.query(`SELECT id FROM skills WHERE id = $1`, [
        skill.skill_id,
      ]);

      if (result.rows.length === 0) {
        throw new AppError(
          400,
          "INVALID_SKILL",
          `Skill with ID ${skill.skill_id} does not exist`,
        );
      }
    }

    // Remove only this user's old skills
    await client.query(`DELETE FROM user_skills WHERE user_id = $1`, [userId]);

    // Insert the user's new skills
    for (const skill of data.skills) {
      await client.query(
        `INSERT INTO user_skills
         (user_id, skill_id, proficiency_level)
         VALUES ($1, $2, $3)`,
        [userId, skill.skill_id, skill.proficiency_level],
      );
    }

    // Retrieve updated skills
    const result = await client.query(
      `SELECT
         us.user_id,
         us.skill_id,
         us.proficiency_level,
         json_build_object(
           'id', s.id,
           'name', s.name
         ) AS skill
       FROM user_skills us
       JOIN skills s ON us.skill_id = s.id
       WHERE us.user_id = $1
       ORDER BY s.name`,
      [userId],
    );

    await client.query("COMMIT");

    return result.rows;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
