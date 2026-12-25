import { z } from "zod";

// Validate user search
export const adminUserSearchSchema = z.object({
  search: z.string().trim().max(200).optional(),
});

export type AdminUserSearch = z.infer<typeof adminUserSearchSchema>;
// VALIDATE PROJECT SEARCH
export const adminProjectSearchSchema = z.object({
  search: z.string().trim().max(200).optional(),
});

// VALIDATE PROJECT ID
export const adminProjectIdSchema = z.coerce.number().int().positive();

// VALIDATE PROJECT MODERATION
export const adminProjectStatusSchema = z.object({
  status: z.literal("cancelled"),
});
// VALIDATE SKILL ID
export const adminSkillIdSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(2147483647);
