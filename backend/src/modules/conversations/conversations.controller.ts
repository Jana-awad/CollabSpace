import type { Request, Response, NextFunction } from "express";

import {
  listConversations,
  createConversation,
} from "./conversations.service.js";

import { AppError } from "../../errors/AppError.js";

// Retrieve my conversations.
export async function getMyConversations(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user;
    const role = req.query.role;

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    if (role !== "client" && role !== "freelancer") {
      throw new AppError(400, "INVALID_ROLE", "Invalid role.");
    }

    if (!user.roles.includes(role)) {
      throw new AppError(403, "FORBIDDEN", "You do not have this role.");
    }

    const conversations = await listConversations(user.profileId, role);

    return res.status(200).json(conversations);
  } catch (error) {
    next(error);
  }
}

// Create or retrieve a conversation.
export async function startConversation(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user;

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const { project_id, freelancer_id } = req.body ?? {};

    const conversation = await createConversation(
      user.profileId,
      user.roles,
      project_id,
      freelancer_id,
    );

    return res.status(200).json(conversation);
  } catch (error) {
    next(error);
  }
}
