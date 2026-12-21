import { z } from "zod";

// CREATE PORTFOLIO ITEM
export const createPortfolioSchema = z
  .object({
    title: z.string().trim().min(1).max(150),

    description: z.string().trim().min(1),

    project_url: z.string().url().nullable().optional(),

    image_url: z.string().url().nullable().optional(),
  })
  .strict();

// UPDATE PORTFOLIO ITEM
export const updatePortfolioSchema = createPortfolioSchema.partial();

// TYPES
export type CreatePortfolioData = z.infer<typeof createPortfolioSchema>;

export type UpdatePortfolioData = z.infer<typeof updatePortfolioSchema>;
