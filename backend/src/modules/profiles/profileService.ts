import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";
import type { UpdateProfileData } from "../../dto/profileValidation.js";
// GET MY PROFILE
export const getMyProfile = async (userId: number) => {
  const result = await db.query(
    `SELECT
        ui.id,
        ui.account_id,
        ui.first_name,
        ui.last_name,
        ui.email,
        ua.role,
        ui.profile_image_url,
        ui.bio,
        ui.professional_title,
        ui.years_of_experience,
        ui.availability_status,
        ui.is_verified,
        ui.created_at,
        ui.updated_at
     FROM users_info ui
     JOIN users_account ua ON ui.account_id = ua.id
     WHERE ui.id = $1`,
    [userId],
  );

  if (result.rows.length === 0) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "Profile not found");
  }
  const profile = result.rows[0];

  // Retrieve the user's personal skills
  const skillsResult = await db.query(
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

  return {
    ...profile,
    skills: skillsResult.rows,
  };
};

// GET FREELANCER PROFILE BY ID// GET FREELANCER PUBLIC PROFILE BY ID
export const getProfileById = async (userId: number) => {
  // Retrieve public profile information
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

     FROM users_info ui
     JOIN users_account ua ON ui.account_id = ua.id

     WHERE ui.id = $1
     AND 'freelancer' = ANY(ua.role)`,
    [userId],
  );

  if (result.rows.length === 0) {
    throw new AppError(
      404,
      "PROFILE_NOT_FOUND",
      "Freelancer profile not found",
    );
  }

  const profile = result.rows[0];

  // Retrieve freelancer skills
  const skillsResult = await db.query(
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

  // Retrieve freelancer portfolio
  const portfolioResult = await db.query(
    `SELECT *
     FROM portfolio_items
     WHERE freelancer_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );

  // Combine profile information
  return {
    ...profile,
    skills: skillsResult.rows,
    portfolio_items: portfolioResult.rows,
  };
};
// UPDATE MY PROFILE
export const updateMyProfile = async (
  userId: number,
  data: UpdateProfileData,
) => {
  const profile = await getMyProfile(userId);

  // Check if the request contains any fields
  if (Object.keys(data).length === 0) {
    throw new AppError(
      400,
      "EMPTY_UPDATE",
      "Please provide at least one field to update",
    );
  }

  // Only freelancers can update professional information
  if (!profile.role.includes("freelancer")) {
    if (
      data.professional_title !== undefined ||
      data.years_of_experience !== undefined ||
      data.availability_status !== undefined
    ) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only freelancers can update professional information",
      );
    }
  }

  // Validate profile image protocol
  if (data.profile_image_url) {
    const url = new URL(data.profile_image_url);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new AppError(
        400,
        "INVALID_URL",
        "Image URL must use HTTP or HTTPS",
      );
    }
  }

  // Keep existing values if no new values are provided
  const firstName = data.first_name ?? profile.first_name;
  const lastName = data.last_name ?? profile.last_name;

  const bio = data.bio !== undefined ? data.bio : profile.bio;

  const profileImage =
    data.profile_image_url !== undefined
      ? data.profile_image_url
      : profile.profile_image_url;

  const professionalTitle =
    data.professional_title !== undefined
      ? data.professional_title
      : profile.professional_title;

  const experience = data.years_of_experience ?? profile.years_of_experience;

  const availability = data.availability_status ?? profile.availability_status;

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Update users_info
    await client.query(
      `UPDATE users_info
       SET first_name = $1,
           last_name = $2,
           bio = $3,
           profile_image_url = $4,
           professional_title = $5,
           years_of_experience = $6,
           availability_status = $7,
           updated_at = NOW()
       WHERE id = $8`,
      [
        firstName,
        lastName,
        bio,
        profileImage,
        professionalTitle,
        experience,
        availability,
        userId,
      ],
    );

    // Synchronize full name in users_account
    await client.query(
      `UPDATE users_account
       SET full_name = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [`${firstName} ${lastName}`, profile.account_id],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return await getMyProfile(userId);
};
