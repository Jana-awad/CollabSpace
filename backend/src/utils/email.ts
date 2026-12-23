import nodemailer from "nodemailer";
import { AppError } from "../errors/AppError.js";

// Send an email using the configured SMTP server.
async function sendEmail(
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM;

  if (!host || !from || Boolean(user) !== Boolean(pass)) {
    throw new AppError(
      500,
      "EMAIL_CONFIG_ERROR",
      "Email service is not configured.",
    );
  }

  // Unencrypted SMTP is allowed only for explicit local testing.
  const localTesting =
    process.env.NODE_ENV !== "production" &&
    (host === "localhost" || host === "127.0.0.1") &&
    process.env.SMTP_REQUIRE_TLS === "false";

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && !localTesting,
    auth: user && pass ? { user, pass } : undefined,
    connectionTimeout: 10000,
  });

  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      text,
    });
  } catch (error) {
  // Display safe SMTP error details during development.
  if (process.env.NODE_ENV !== "production") {
    const smtpError = error as {
      code?: string;
      command?: string;
      responseCode?: number;
    };

    console.error("SMTP Error:", smtpError.code);
    console.error("SMTP Command:", smtpError.command);
    console.error("SMTP Response Code:", smtpError.responseCode);
  }

  throw new AppError(
    503,
    "EMAIL_DELIVERY_FAILED",
    "Unable to send email. Please try again later.",
  );
}
}

// Send the account registration verification token.
export async function sendVerificationEmail(
  email: string,
  token: string,
): Promise<void> {
  await sendEmail(
    email,
    "Verify your CollabSpace account",
    `Your verification token is: ${token}\n\n` +
      "Enter this token on the CollabSpace email verification page.",
  );
}

// Send the login OTP.
export async function sendLoginOtpEmail(
  email: string,
  code: string,
): Promise<void> {
  await sendEmail(
    email,
    "Your CollabSpace login code",
    `Your login code is: ${code}\n\n` +
      "This code expires within 5 minutes. Do not share it.",
  );
}