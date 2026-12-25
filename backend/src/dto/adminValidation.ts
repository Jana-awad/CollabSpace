import { z } from "zod";

// Validate user search
export const adminUserSearchSchema = z.object({
  search: z.string().trim().max(200).optional(),
});

export type AdminUserSearch = z.infer<typeof adminUserSearchSchema>;
