import type { Request, Response, NextFunction } from "express";

import {
  listConversations,
  createConversation,
  listMessages,
  sendMessage,
  markMessagesAsRead,
} from "./conversations.service.js";

import { AppError } from "../../errors/AppError.js";

// Validate conversation ID.
function parseConversationId(id: unknown): number {
  if (typeof id !== "string" || !/^\d+$/.test(id)) {
    throw new AppError(400, "INVALID_ID", "Invalid conversation ID.");
  }

  return Number(id);
}

// ==========================================
// CS-67: Retrieve my conversations
// ==========================================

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

// ==========================================
// CS-67: Create a conversation
// ==========================================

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

// ==========================================
// CS-102: Retrieve message history
// ==========================================

export async function getConversationMessages(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user;

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const conversationId = parseConversationId(req.params.id);

    const messages = await listMessages(conversationId, user.profileId);

    return res.status(200).json(messages);
  } catch (error) {
    next(error);
  }
}

// ==========================================
// CS-102: Send a message
// ==========================================

export async function submitMessage(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user;

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const conversationId = parseConversationId(req.params.id);

    const { content } = req.body ?? {};

    const message = await sendMessage(conversationId, user.profileId, content);

    return res.status(201).json(message);
  } catch (error) {
    next(error);
  }
}

// ==========================================
// CS-102: Mark messages as read
// ==========================================

export async function readConversationMessages(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = req.user;

    if (!user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }

    const conversationId = parseConversationId(req.params.id);

    const result = await markMessagesAsRead(conversationId, user.profileId);

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
