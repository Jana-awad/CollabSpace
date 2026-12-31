import nodemailer from "nodemailer";
import { google } from "googleapis";
import { AppError } from "../errors/AppError.js";

// ==========================================
// SMTP EMAIL - LOCAL DEVELOPMENT
// ==========================================

async function sendSmtpEmail(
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

  // Allow unencrypted SMTP only for local testing.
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

// ==========================================
// GMAIL API - PRODUCTION
// ==========================================

async function sendGmailEmail(
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const gmailUser = process.env.GMAIL_USER;

  // Validate Gmail configuration.
  if (!clientId || !clientSecret || !refreshToken || !gmailUser) {
    throw new AppError(
      500,
      "EMAIL_CONFIG_ERROR",
      "Gmail service is not configured.",
    );
  }

  // Configure Google OAuth authentication.
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  // Connect to Gmail API.
  const gmail = google.gmail({
    version: "v1",
    auth: oauth2Client,
  });

  try {
    // Generate a properly formatted email without using SMTP.
    const transporter = nodemailer.createTransport({
      streamTransport: true,
      buffer: true,
      newline: "windows",
    });

    const message = await transporter.sendMail({
      from: {
        name: "CollabSpace",
        address: gmailUser,
      },
      to,
      subject,
      text,
    });

    // Convert the email into Gmail API's required format.
    const raw = message.message.toString("base64url");

    // Send through HTTPS.
    await gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw,
      },
    });
  } catch {
    // Never log credentials, tokens or email contents.
    console.error("Gmail API email delivery failed.");

    throw new AppError(
      503,
      "EMAIL_DELIVERY_FAILED",
      "Unable to send email. Please try again later.",
    );
  }
}

// ==========================================
// SELECT EMAIL PROVIDER
// ==========================================

async function sendEmail(
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  const provider = process.env.EMAIL_PROVIDER || "smtp";

  if (provider === "gmail") {
    await sendGmailEmail(to, subject, text);
    return;
  }

  if (provider === "smtp") {
    await sendSmtpEmail(to, subject, text);
    return;
  }

  throw new AppError(500, "EMAIL_CONFIG_ERROR", "Invalid email provider.");
}

// ==========================================
// EMAIL VERIFICATION
// ==========================================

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

// ==========================================
// LOGIN OTP
// ==========================================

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
