// backend/src/modules/auth/authController.ts
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../../errors/AppError.js";
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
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

function sendSessionResponse(res: Response, statusCode: number, session: AuthSessionResult): void {
  setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt);

  res.status(statusCode).json({
    accessToken: session.accessToken,
    user: session.user,
  });
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = registerSchema.parse(req.body);
    const created = await authService.register(input);

    res.status(201).json({
      user: {
        accountId: created.accountId,
        email: created.email,
        fullName: created.fullName,
        roles: created.roles,
        emailVerified: created.emailVerified,
      },
      // Useful during local/dev testing until email delivery is wired up.
      ...(process.env.NODE_ENV !== "production" && {
        verificationToken: created.verificationToken,
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = loginSchema.parse(req.body);
    const session = await authService.login(input);
    sendSessionResponse(res, 200, session);
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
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

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const session = await authService.refreshSession(rawRefreshToken);
    sendSessionResponse(res, 200, session);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(rawRefreshToken);
    clearRefreshCookie(res);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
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
    const verificationToken = await authService.resendVerification(input);

    res.status(200).json({
      message: "If the account is eligible, a verification token has been issued.",
      ...(process.env.NODE_ENV !== "production" && verificationToken
        ? { verificationToken }
        : {}),
    });
  } catch (err) {
    next(err);
  }
}