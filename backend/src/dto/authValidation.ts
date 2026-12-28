import { z } from "zod";

// Shared field rules matching users_info / users_account constraints
export const authRoleSchema = z.enum(["freelancer", "client"]);

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(150, "Email must be 150 characters or fewer.")
  .pipe(z.email("Invalid email address."));

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be 128 characters or fewer.");

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters.")
  .max(120, "Full name must be 120 characters or fewer.");

const tokenSchema = z.string().trim().min(1, "Token is required.");

export const registerSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    fullName: fullNameSchema,

    // Support the existing single-role registration.
    role: authRoleSchema.optional(),

    // Allow one or both marketplace roles.
    roles: z
      .array(authRoleSchema)
      .min(1, "Select at least one role.")
      .max(2, "You can select at most two roles.")
      .refine(
        (roles) => new Set(roles).size === roles.length,
        "Duplicate roles are not allowed.",
      )
      .optional(),
  })
  .strict()
  .refine(
    (data) => !(data.role && data.roles),
    "Provide either role or roles, not both.",
  )
  .transform(({ role, roles, ...data }) => {
    // Convert the selected roles into one consistent array.
    const selectedRoles = roles ?? [role ?? "freelancer"];

    return {
      ...data,
      roles: selectedRoles.sort(),
    };
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(128),
});


// Validate the challenge ID and six-digit login code.
export const verifyLoginOtpSchema = z.object({
  challenge_id: z.uuid(),
  code: z.string().regex(
    /^\d{6}$/,
    "Enter a valid six-digit code.",
  ),
});

// A resend request requires an existing login challenge.
export const resendLoginOtpSchema = z.object({
  challenge_id: z.uuid(),
});


export const verifyEmailSchema = z.object({
  token: tokenSchema,
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: tokenSchema,
  newPassword: passwordSchema,
});

// Inferred DTO types for controllers and services
export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationDto = z.infer<typeof resendVerificationSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

// Inferred DTO types for OTP login
// This prevents invalid OTP formats from reaching the database.
export type VerifyLoginOtpDto =
  z.infer<typeof verifyLoginOtpSchema>;

export type ResendLoginOtpDto =
  z.infer<typeof resendLoginOtpSchema>;