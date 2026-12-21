import { z } from "zod";

export const talentQuerySchema = z
  .object({
    search: z.string().trim().optional(),

    skill_id: z.coerce.number().int().positive().optional(),

    page: z.coerce.number().int().positive().default(1),

    limit: z.coerce.number().int().min(1).max(100).default(12),
  })
  .strict();

export type TalentQueryData = z.infer<typeof talentQuerySchema>;
