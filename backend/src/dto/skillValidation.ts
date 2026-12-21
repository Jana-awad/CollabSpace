import { z } from "zod";

// DTO for creating a skill
export const createSkillSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
  })
  .strict();

// DTO for updating freelancer skills
export const updateUserSkillsSchema = z
  .object({
    skills: z.array(
      z
        .object({
          skill_id: z.number().int().positive(),
          proficiency_level: z.enum(["beginner", "intermediate", "advanced"]),
        })
        .strict(),
    ),
  })
  .strict();

// TypeScript types
export type CreateSkillData = z.infer<typeof createSkillSchema>;

export type UpdateUserSkillsData = z.infer<typeof updateUserSkillsSchema>;
