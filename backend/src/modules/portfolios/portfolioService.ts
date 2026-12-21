import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";

import type {
  CreatePortfolioData,
  UpdatePortfolioData,
} from "../../dto/portfolioValidation.js";

// VALIDATE URL PROTOCOL
const validateUrl = (url?: string | null) => {
  if (url) {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new AppError(400, "INVALID_URL", "URL must use HTTP or HTTPS");
    }
  }
};

// GET MY PORTFOLIO
export const getMyPortfolio = async (userId: number) => {
  const result = await db.query(
    `SELECT *
     FROM portfolio_items
     WHERE freelancer_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );

  return result.rows;
};

// CREATE PORTFOLIO ITEM
export const createPortfolioItem = async (
  userId: number,
  data: CreatePortfolioData,
) => {
  validateUrl(data.project_url);
  validateUrl(data.image_url);

  const result = await db.query(
    `INSERT INTO portfolio_items
     (freelancer_id, title, description, project_url, image_url)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      userId,
      data.title,
      data.description,
      data.project_url ?? null,
      data.image_url ?? null,
    ],
  );

  return result.rows[0];
};

// UPDATE PORTFOLIO ITEM
export const updatePortfolioItem = async (
  userId: number,
  portfolioId: number,
  data: UpdatePortfolioData,
) => {
  if (Object.keys(data).length === 0) {
    throw new AppError(
      400,
      "EMPTY_UPDATE",
      "Please provide at least one field to update",
    );
  }

  validateUrl(data.project_url);
  validateUrl(data.image_url);

  // Check that the item belongs to the logged-in user
  const existing = await db.query(
    `SELECT *
     FROM portfolio_items
     WHERE id = $1 AND freelancer_id = $2`,
    [portfolioId, userId],
  );

  if (existing.rows.length === 0) {
    throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio item not found");
  }

  const item = existing.rows[0];

  const result = await db.query(
    `UPDATE portfolio_items
     SET title = $1,
         description = $2,
         project_url = $3,
         image_url = $4
     WHERE id = $5 AND freelancer_id = $6
     RETURNING *`,
    [
      data.title ?? item.title,
      data.description ?? item.description,

      data.project_url !== undefined ? data.project_url : item.project_url,

      data.image_url !== undefined ? data.image_url : item.image_url,

      portfolioId,
      userId,
    ],
  );

  if (result.rows.length === 0) {
    throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio item not found");
  }

  return result.rows[0];
};

// DELETE PORTFOLIO ITEM
export const deletePortfolioItem = async (
  userId: number,
  portfolioId: number,
) => {
  const result = await db.query(
    `DELETE FROM portfolio_items
     WHERE id = $1 AND freelancer_id = $2
     RETURNING id`,
    [portfolioId, userId],
  );

  if (result.rows.length === 0) {
    throw new AppError(404, "PORTFOLIO_NOT_FOUND", "Portfolio item not found");
  }

  return result.rows[0];
};
