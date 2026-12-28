import { z } from "zod";

export const updateProfileSchema = z
  .object({
    first_name: z.string().trim().min(1).max(100).optional(),

    last_name: z.string().trim().min(1).max(100).optional(),

    bio: z.string().nullable().optional(),

    profile_image_url: z.url().nullable().optional(),

    professional_title: z.string().max(150).nullable().optional(),

    years_of_experience: z.number().int().min(0).optional(),

    availability_status: z
      .enum(["available", "busy", "unavailable"])
      .optional(),
  })
  .strict();

export type UpdateProfileData = z.infer<typeof updateProfileSchema>;
