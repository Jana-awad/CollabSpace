import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";
import type { PoolClient } from "pg";

type ChatRole = "client" | "freelancer";

// Retrieve conversations with participant and project information.
const conversationSelect = `
  SELECT
    c.*,

    json_build_object(
      'id', p.id,
      'title', p.title,
      'currency', p.currency,
      'status', p.status
    ) AS project,

    json_build_object(
      'id', cl.id,
      'first_name', cl.first_name,
      'last_name', cl.last_name,
      'profile_image_url', cl.profile_image_url
    ) AS client,

    json_build_object(
      'id', f.id,
      'first_name', f.first_name,
      'last_name', f.last_name,
      'profile_image_url', f.profile_image_url
    ) AS freelancer,

    (
      SELECT COUNT(*)::int
      FROM messages m
      WHERE m.conversation_id = c.id
        AND m.sender_id <> $1
        AND m.is_read = false
    ) AS unread_count,

    row_to_json(lm) AS last_message

  FROM conversations c
  JOIN projects p ON p.id = c.project_id
  JOIN users_info cl ON cl.id = c.client_id
  JOIN users_info f ON f.id = c.freelancer_id

  LEFT JOIN LATERAL (
    SELECT *
    FROM messages
    WHERE conversation_id = c.id
    ORDER BY sent_at DESC, id DESC
    LIMIT 1
  ) lm ON true
`;

// Validate database IDs.
function validateId(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError(400, "INVALID_ID", "Invalid ID.");
  }
}

// ==========================================
// CS-67: List my conversations
// ==========================================

export async function listConversations(userId: number, role: ChatRole) {
  const result = await db.query(
    `${conversationSelect}
     WHERE (
       ($2 = 'client' AND c.client_id = $1)
       OR
       ($2 = 'freelancer' AND c.freelancer_id = $1)
     )
     ORDER BY COALESCE(lm.sent_at, c.created_at) DESC,
              c.id DESC`,
    [userId, role],
  );

  return result.rows;
}

// ==========================================
// CS-67: Create a conversation
// ==========================================

export async function createConversation(
  userId: number,
  roles: string[],
  projectId: number,
  freelancerId: number,
) {
  validateId(projectId);
  validateId(freelancerId);

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the project and lock it.
    const projectResult = await client.query(
      `SELECT id, client_id
       FROM projects
       WHERE id = $1
       FOR UPDATE`,
      [projectId],
    );

    if (projectResult.rows.length === 0) {
      throw new AppError(404, "NOT_FOUND", "Project not found.");
    }

    const clientId = projectResult.rows[0].client_id;

    // Prevent self-chat.
    if (clientId === freelancerId) {
      throw new AppError(400, "SELF_CHAT", "You cannot chat with yourself.");
    }

    // Only conversation participants can create it.
    const isClient = userId === clientId && roles.includes("client");

    const isFreelancer =
      userId === freelancerId && roles.includes("freelancer");

    if (!isClient && !isFreelancer) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You are not a conversation participant.",
      );
    }

    // Verify a valid proposal relationship.
    const proposal = await client.query(
      `SELECT id
       FROM proposals
       WHERE project_id = $1
         AND freelancer_id = $2
         AND status IN ('pending', 'accepted', 'rejected')
       FOR SHARE`,
      [projectId, freelancerId],
    );

    if (proposal.rows.length === 0) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "A proposal relationship is required to start a conversation.",
      );
    }

    // Create the conversation if it does not exist.
    await client.query(
      `INSERT INTO conversations (
         project_id,
         client_id,
         freelancer_id
       )
       VALUES ($1, $2, $3)
       ON CONFLICT (project_id, client_id, freelancer_id)
       DO NOTHING`,
      [projectId, clientId, freelancerId],
    );

    // Return the new or existing conversation.
    const result = await client.query(
      `${conversationSelect}
       WHERE c.project_id = $2
         AND c.client_id = $3
         AND c.freelancer_id = $4`,
      [userId, projectId, clientId, freelancerId],
    );

    await client.query("COMMIT");

    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ==========================================
// CS-102: Check conversation participation
// ==========================================

async function withConversationParticipant<T>(
  conversationId: number,
  userId: number,
  action: (client: PoolClient) => Promise<T>,
): Promise<T> {
  validateId(conversationId);

  const client = await db.connect();

  try {
    await client.query("BEGIN");

    // Find the conversation and its participants.
    const result = await client.query(
      `SELECT client_id, freelancer_id
       FROM conversations
       WHERE id = $1
       FOR SHARE`,
      [conversationId],
    );

    const conversation = result.rows[0];

    if (!conversation) {
      throw new AppError(404, "NOT_FOUND", "Conversation not found.");
    }

    // Prevent unauthorized access.
    if (
      conversation.client_id !== userId &&
      conversation.freelancer_id !== userId
    ) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You are not a conversation participant.",
      );
    }

    // Execute the requested message operation.
    const resultData = await action(client);

    await client.query("COMMIT");

    return resultData;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ==========================================
// CS-102: Retrieve message history
// ==========================================

export async function listMessages(conversationId: number, userId: number) {
  return withConversationParticipant(conversationId, userId, async (client) => {
    const result = await client.query(
      `SELECT *
         FROM messages
         WHERE conversation_id = $1
         ORDER BY sent_at ASC, id ASC`,
      [conversationId],
    );

    return result.rows;
  });
}

// ==========================================
// CS-102: Send a message
// ==========================================

export async function sendMessage(
  conversationId: number,
  userId: number,
  content: unknown,
) {
  // Validate message content.
  if (
    typeof content !== "string" ||
    !content.trim() ||
    content.includes("\0")
  ) {
    throw new AppError(
      400,
      "INVALID_MESSAGE",
      "Valid message content is required.",
    );
  }

  return withConversationParticipant(conversationId, userId, async (client) => {
    // The sender ID comes from the authenticated user.
    const result = await client.query(
      `INSERT INTO messages (
           conversation_id,
           sender_id,
           content
         )
         VALUES ($1, $2, $3)
         RETURNING *`,
      [conversationId, userId, content.trim()],
    );

    return result.rows[0];
  });
}

// ==========================================
// CS-102: Mark received messages as read
// ==========================================

export async function markMessagesAsRead(
  conversationId: number,
  userId: number,
) {
  return withConversationParticipant(conversationId, userId, async (client) => {
    const result = await client.query(
      `UPDATE messages
         SET is_read = true
         WHERE conversation_id = $1
           AND sender_id <> $2
           AND is_read = false`,
      [conversationId, userId],
    );

    return {
      updated_count: result.rowCount ?? 0,
    };
  });
}
