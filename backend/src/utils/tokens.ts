import crypto from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { AppError } from "../errors/AppError.js";

// Claims stored inside short-lived JWT access tokens.
export interface AccessTokenPayload {
  sub: number;       // users_info.id
  accountId: number; // users_account.id
  roles: string[];
}

// Generates a raw opaque token for links/cookies plus its SHA-256 hash for DB storage.
export function createOpaqueToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashOpaqueToken(rawToken);
  return { rawToken, tokenHash };
}

// Hashes an incoming opaque token so lookups match auth_tokens.token_hash.
export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}


// Generate a secure six-digit login OTP.
export function createLoginOtp(): string {
  return crypto.randomInt(0, 1000000)
    .toString()
    .padStart(6, "0"); //ensures that a code such as 3842 becomes 003842
}

// Protect the OTP using the challenge ID and a private secret.
export function hashLoginOtp(
  challengeId: string,
  code: string,
): string {
  const secret = process.env.OTP_HASH_SECRET;

  if (!secret || secret.length < 32) {
    throw new AppError(
      500,
      "CONFIG_ERROR",
      "OTP secret is not configured correctly.",
    );
  }

  return crypto
    .createHmac("sha256", secret)
    .update(`${challengeId}:${code}`)
    .digest("hex");
}


export function signAccessToken(payload: AccessTokenPayload): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new AppError(500, "CONFIG_ERROR", "JWT_ACCESS_SECRET is not configured.");
  }

  const expiresIn = (process.env.JWT_ACCESS_EXPIRES_IN || "15m") as SignOptions["expiresIn"];
  return jwt.sign(payload, secret, { expiresIn });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new AppError(500, "CONFIG_ERROR", "JWT_ACCESS_SECRET is not configured.");
  }

  const decoded = jwt.verify(token, secret);
  if (typeof decoded !== "object" || decoded === null) {
    throw new AppError(401, "INVALID_TOKEN", "Invalid authentication token.");
  }

  const candidate = decoded as Partial<AccessTokenPayload>;
  return {
    sub: Number(candidate.sub),
    accountId: Number(candidate.accountId),
    roles: Array.isArray(candidate.roles) ? candidate.roles.map(String) : [],
  };
}