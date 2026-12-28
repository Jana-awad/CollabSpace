import type { NextFunction, Request, Response } from "express";
import { AppError } from "../errors/AppError.js";
import { verifyAccessToken, type AccessTokenPayload } from "../utils/tokens.js";

export type AppRole = "client" | "freelancer" | "admin";

export interface AuthenticatedUser {
  profileId: number;
  accountId: number;
  roles: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header("Authorization");
  if (!header || !header.startsWith("Bearer ")) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication token is required."));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication token is required."));
    return;
  }

  try {
    const payload: AccessTokenPayload = verifyAccessToken(token);
    if (
      typeof payload.sub !== "number" ||
      typeof payload.accountId !== "number" ||
      !Array.isArray(payload.roles)
    ) {
      next(new AppError(401, "INVALID_TOKEN", "Invalid authentication token."));
      return;
    }

    req.user = {
      profileId: payload.sub,
      accountId: payload.accountId,
      roles: payload.roles,
    };
    next();
  } catch {
    next(new AppError(401, "INVALID_TOKEN", "Invalid or expired authentication token."));
  }
}

// Multi-role safe: grants access if the user holds AT LEAST ONE allowed role.
export function requireRoles(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required."));
      return;
    }

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action.",
        ),
      );
      return;
    }

    next();
  };
}

// Ownership guard for single-resource routes; admins bypass ownership checks.
export function assertOwnerOrAdmin(
  ownerId: number,
  user: AuthenticatedUser | undefined,
  options?: { matchField?: "profileId" | "accountId" },
): void {
  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required.");
  }

  if (user.roles.includes("admin")) {
    return;
  }

  const actorId =
    options?.matchField === "accountId" ? user.accountId : user.profileId;

  if (actorId !== ownerId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have access to this resource.",
    );
  }
}