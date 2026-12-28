import { z } from "zod";

export const openRouterResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().trim().min(1),
        }),
        finish_reason: z.string().nullable().optional(),
      }),
    )
    .min(1),
});

export type OpenRouterResponse = z.infer<typeof openRouterResponseSchema>;
