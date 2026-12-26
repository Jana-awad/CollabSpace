import { Router } from "express";

import {
  getMyConversations,
  startConversation,
} from "./conversations.controller.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const conversationRouter = Router();

// CS-67: List conversations.
conversationRouter.get(
  "/",
  requireAuth,
  requireRoles("client", "freelancer"),
  getMyConversations,
);

// CS-67: Start a conversation.
conversationRouter.post(
  "/",
  requireAuth,
  requireRoles("client", "freelancer"),
  startConversation,
);

export default conversationRouter;
