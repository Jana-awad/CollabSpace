import { z } from "zod";

// Validate project and deliverable IDs.
export const deliverableIdSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().positive().max(2147483647));

// Only allow valid HTTP or HTTPS links.
const linkSchema = z
  .string()
  .trim()
  .url("Please provide a valid URL.")
  .refine(
    (url) => /^https?:\/\//i.test(url),
    "Only HTTP or HTTPS links are allowed.",
  )
  .nullable()
  .optional();

// Validate submission and resubmission data.
export const deliverableSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    description: z.string().trim().nullable().optional(),
    file_url: linkSchema,
    submission_url: linkSchema,
  })
  .strict()
  .refine((data) => Boolean(data.file_url || data.submission_url), {
    message: "A file URL or submission URL is required.",
    path: ["submission_url"],
  });

export type DeliverableData = z.infer<typeof deliverableSchema>;

// CS-104: Validate approval and revision requests.
export const deliverableReviewSchema = z
  .object({
    status: z.enum(["revision_requested", "approved"]),
    revision_feedback: z.string().trim().nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.status !== "revision_requested" || Boolean(data.revision_feedback),
    {
      message: "Revision feedback is required.",
      path: ["revision_feedback"],
    },
  );

export type DeliverableReviewData = z.infer<typeof deliverableReviewSchema>;
