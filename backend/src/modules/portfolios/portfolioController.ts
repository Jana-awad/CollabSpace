import type { Request, Response, NextFunction } from "express";

import {
  getMyPortfolio,
  createPortfolioItem,
  updatePortfolioItem,
  deletePortfolioItem,
} from "./portfolioService.js";

import {
  createPortfolioSchema,
  updatePortfolioSchema,
} from "../../dto/portfolioValidation.js";

import { AppError } from "../../errors/AppError.js";

// GET MY PORTFOLIO
export const getMyPortfolioController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.user?.profileId;

    if (!userId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const portfolio = await getMyPortfolio(userId);

    return res.status(200).json({
      message: "Portfolio retrieved successfully",
      data: portfolio,
    });
  } catch (error) {
    next(error);
  }
};

// CREATE PORTFOLIO ITEM
export const createPortfolioItemController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.user?.profileId;

    if (!userId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const data = createPortfolioSchema.parse(req.body);

    const item = await createPortfolioItem(userId, data);

    return res.status(201).json({
      message: "Portfolio item created successfully",
      data: item,
    });
  } catch (error) {
    next(error);
  }
};

// UPDATE PORTFOLIO ITEM
export const updatePortfolioItemController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.user?.profileId;

    if (!userId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const portfolioId = Number(req.params.id);

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
      throw new AppError(400, "INVALID_ID", "Invalid portfolio item ID");
    }

    const data = updatePortfolioSchema.parse(req.body);

    const item = await updatePortfolioItem(userId, portfolioId, data);

    return res.status(200).json({
      message: "Portfolio item updated successfully",
      data: item,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE PORTFOLIO ITEM
export const deletePortfolioItemController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = req.user?.profileId;

    if (!userId) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }

    const portfolioId = Number(req.params.id);

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
      throw new AppError(400, "INVALID_ID", "Invalid portfolio item ID");
    }

    const item = await deletePortfolioItem(userId, portfolioId);

    return res.status(200).json({
      message: "Portfolio item deleted successfully",
      data: item,
    });
  } catch (error) {
    next(error);
  }
};
