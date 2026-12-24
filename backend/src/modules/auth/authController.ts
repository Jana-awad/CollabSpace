import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../errors/AppError.js";
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
  verifyLoginOtpSchema,
  resendLoginOtpSchema,
} from "../../dto/authValidation.js";
import { authService, type AuthSessionResult } from "./authService.js";

const REFRESH_COOKIE_NAME = "refreshToken";

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  const isProd = process.env.NODE_ENV === "production";

  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    expires: expiresAt,
    path: "/api/auth",
  });
}

function clearRefreshCookie(res: Response): void {
  const isProd = process.env.NODE_ENV === "production";

  res.cookie(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    maxAge: 0,
    path: "/api/auth",
  });
}

function sendSessionResponse(
  res: Response,
  statusCode: number,
  session: AuthSessionResult,
): void {
  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);

  res.status(statusCode).json({
    accessToken: session.accessToken,
    user: session.user,
  });
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = registerSchema.parse(req.body);
    const created = await authService.register(input);

    res.status(201).json({
      user: {
        accountId: created.accountId,
        profileId: created.profileId,
        email: created.email,
        fullName: created.fullName,
        roles: created.roles,
        emailVerified: created.emailVerified,
      },

      message: "Please check your email to verify your account.",
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = loginSchema.parse(req.body);
    const challenge = await authService.login(input);

    // Do not return session tokens before OTP verification.
    res.status(200).json(challenge);
  } catch (error) {
    next(error);
  }
}

// Verify the login OTP and create the authenticated session.
export async function verifyLoginOtp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = verifyLoginOtpSchema.parse(req.body);

    const session = await authService.verifyLoginOtp(input);

    sendSessionResponse(res, 200, session);
  } catch (error) {
    next(error);
  }
}

// Send another OTP for an existing login challenge.
export async function resendLoginOtp(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = resendLoginOtpSchema.parse(req.body);

    const challenge = await authService.resendLoginOtp(input);

    res.status(200).json(challenge);
  } catch (error) {
    next(error);
  }
}

export async function me(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
    }
    const user = await authService.getCurrentUser(req.user.profileId);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;
    const session = await authService.refreshSession(rawRefreshToken);
    sendSessionResponse(res, 200, session);
  } catch (err) {
    next(err);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;
    await authService.logout(rawRefreshToken);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = verifyEmailSchema.parse(req.body);
    await authService.verifyEmail(input);
    res.status(200).json({ message: "Email verified successfully." });
  } catch (err) {
    next(err);
  }
}

export async function resendVerification(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = resendVerificationSchema.parse(req.body);

    await authService.resendVerification(input);

    res.status(200).json({
      message:
        "If the account is eligible, a verification email has been sent.",
    });
  } catch (error) {
    next(error);
  }
}
