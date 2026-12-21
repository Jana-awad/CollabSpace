import { z } from "zod";

// Validate skill IDs and prevent duplicates
const skillIdsSchema = z
  .array(z.coerce.number().int().positive())
  .refine((ids) => new Set(ids).size === ids.length, {
    message: "A skill can only be selected once.",
  });

// Shared project fields
const projectSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1),
  category: z.string().trim().min(1).max(100),
  budget: z.coerce.number().positive(),
  currency: z.string().trim().length(3),
  application_deadline: z.coerce.date(),
  delivery_deadline: z.coerce.date(),
  skill_ids: skillIdsSchema,
});

// Create project validation
export const createProjectSchema = projectSchema
  .extend({
    currency: z.string().trim().length(3).default("USD"),
    skill_ids: skillIdsSchema.default([]),
  })
  .superRefine((project, context) => {
    if (project.application_deadline <= new Date()) {
      context.addIssue({
        code: "custom",
        path: ["application_deadline"],
        message: "Application deadline must be in the future.",
      });
    }

    if (project.delivery_deadline <= project.application_deadline) {
      context.addIssue({
        code: "custom",
        path: ["delivery_deadline"],
        message: "Delivery deadline must be after application deadline.",
      });
    }
  });

// Update project validation
export const updateProjectSchema = projectSchema.partial();

// TypeScript types
export type CreateProjectData = z.infer<typeof createProjectSchema>;
export type UpdateProjectData = z.infer<typeof updateProjectSchema>;



// Rayyan's Note: Implement query validation
// This validates all the search filters and prevents invalid pagination and budget values.

const discoveryBudgetSchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/)
  .transform(Number)
  .pipe(z.number().min(0).max(9999999999.99));

const discoveryIntegerSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().positive().max(2147483647));

export const projectDiscoverySchema = z
  .object({
    search: z.string().trim().max(200).optional(),

    category: z.string().trim().max(100).optional(),

    skill_id: discoveryIntegerSchema.optional(),

    min_budget: discoveryBudgetSchema.optional(),

    max_budget: discoveryBudgetSchema.optional(),

    page: discoveryIntegerSchema
      .pipe(z.number().max(1000000))
      .default(1),

    limit: discoveryIntegerSchema
      .pipe(z.number().max(100))
      .default(12),
  })
  .refine(
    (data) =>
      data.min_budget === undefined ||
      data.max_budget === undefined ||
      data.min_budget <= data.max_budget,
    {
      message:
        "Minimum budget cannot exceed maximum budget.",
      path: ["min_budget"],
    }
  );

export type ProjectDiscoveryData = z.infer<
  typeof projectDiscoverySchema
>;
