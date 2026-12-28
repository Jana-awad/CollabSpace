import { Router } from "express";

import {
  getMyConversations,
  startConversation,
  getConversationMessages,
  submitMessage,
  readConversationMessages,
} from "./conversations.controller.js";

import { requireAuth, requireRoles } from "../../middlewares/authMiddleware.js";

const conversationRouter = Router();

// CS-67: Retrieve conversations
conversationRouter.get(
  "/",
  requireAuth,
  requireRoles("client", "freelancer"),
  getMyConversations,
);

// CS-67: Create a conversation
conversationRouter.post(
  "/",
  requireAuth,
  requireRoles("client", "freelancer"),
  startConversation,
);

// CS-102: Retrieve messages
conversationRouter.get(
  "/:id/messages",
  requireAuth,
  requireRoles("client", "freelancer"),
  getConversationMessages,
);

// CS-102: Send a message
conversationRouter.post(
  "/:id/messages",
  requireAuth,
  requireRoles("client", "freelancer"),
  submitMessage,
);

// CS-102: Mark messages as read
conversationRouter.patch(
  "/:id/read",
  requireAuth,
  requireRoles("client", "freelancer"),
  readConversationMessages,
);

export default conversationRouter;
