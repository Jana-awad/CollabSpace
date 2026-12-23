import { z } from "zod";

// VALIDATE PROJECT ID
export const projectIdSchema = z.coerce.number().int().positive();

// VALIDATE ONE AI MATCH
export const aiMatchSchema = z.object({
  user_id: z.number().int().positive(),

  match_score: z.number().min(0).max(100),

  explanation: z.string().trim().min(1).max(1000),
});

// VALIDATE ALL AI MATCHES
export const aiMatchesSchema = z.object({
  matches: z.array(aiMatchSchema),
});

// TYPES
export type AIMatch = z.infer<typeof aiMatchSchema>;

export type AIMatches = z.infer<typeof aiMatchesSchema>;
