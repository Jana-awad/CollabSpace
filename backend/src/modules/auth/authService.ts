import argon2 from "argon2";
import { AppError } from "../../errors/AppError.js";
import {
  createOpaqueToken,
  hashOpaqueToken,
  signAccessToken,
  type AccessTokenPayload,
  createLoginOtp,
  hashLoginOtp,
} from "../../utils/tokens.js";
import type {
  LoginDto,
  RegisterDto,
  ResendVerificationDto,
  VerifyEmailDto,
  VerifyLoginOtpDto,
  ResendLoginOtpDto,
} from "../../dto/authValidation.js";
import {
  authRepository,
  type AuthRepository,
  type UserAccountRecord,
} from "./authRepository.js";

import { randomUUID } from "node:crypto";

import { sendVerificationEmail, sendLoginOtpEmail } from "../../utils/email.js";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Login codes are valid for five minutes.
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

interface LoginChallenge {
  requires_otp: boolean;
  challenge_id: string;
  email: string;
  expires_at: string;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: {
    accountId: number;
    profileId: number;
    email: string;
    fullName: string;
    roles: string[];
    emailVerified: boolean;
  };
}

export class AuthService {
  constructor(private readonly repo: AuthRepository) {}

  async register(input: RegisterDto) {
    const existing = await this.repo.findAccountByEmail(input.email);
    if (existing) {
      throw new AppError(
        409,
        "EMAIL_TAKEN",
        "An account with this email already exists.",
      );
    }

    const passwordHash = await argon2.hash(input.password, {
      type: argon2.argon2id,
    });

    // Create one account with all selected marketplace roles.
    const account = await this.repo.createUserWithAccount({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
      roles: input.roles,
    });

    const verificationToken = await this.issueVerificationToken(
      account.profileId,
    );

    // Send the registration verification token by email.
    await sendVerificationEmail(account.email, verificationToken);

    return {
      accountId: account.accountId,
      profileId: account.profileId,
      email: account.email,
      fullName: account.fullName,
      roles: account.roles,
      emailVerified: account.emailVerified,
    };
  }

  async login(input: LoginDto): Promise<LoginChallenge> {
    const account = await this.repo.findAccountByEmail(input.email);
    if (!account) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
      );
    }

    if (!account.isActive) {
      throw new AppError(403, "ACCOUNT_INACTIVE", "This account is inactive.");
    }

    const passwordValid = await argon2.verify(
      account.passwordHash,
      input.password,
    );
    if (!passwordValid) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password.",
      );
    }

    if (!account.emailVerified) {
      throw new AppError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Please verify your email address before signing in.",
      );
    }

    // Correct credentials require OTP verification before login.
    return this.issueLoginChallenge(account);
  }

  // Generate and deliver a new login challenge.
  private async issueLoginChallenge(
    account: UserAccountRecord,
    previousChallengeId?: string,
  ): Promise<LoginChallenge> {
    const challengeId = randomUUID();
    const code = createLoginOtp();
    const tokenHash = hashLoginOtp(challengeId, code);

    const expiresAt = await this.repo.saveLoginOtp({
      userId: account.profileId,
      challengeId,
      tokenHash,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
      previousChallengeId,
      maxAttempts: OTP_MAX_ATTEMPTS,
    });

    try {
      await sendLoginOtpEmail(account.email, code);
    } catch (error) {
      await this.repo.revokeLoginOtp(challengeId);
      throw error;
    }

    // Return the challenge information, never the OTP itself.
    return {
      requires_otp: true,
      challenge_id: challengeId,
      email: account.email,
      expires_at: expiresAt.toISOString(),
    };
  }

  // Issue a session only after successful OTP verification.
  async verifyLoginOtp(input: VerifyLoginOtpDto): Promise<AuthSessionResult> {
    const tokenHash = hashLoginOtp(input.challenge_id, input.code);

    const userId = await this.repo.checkLoginOtp(
      input.challenge_id,
      tokenHash,
      OTP_MAX_ATTEMPTS,
    );

    if (!userId) {
      throw new AppError(
        401,
        "INVALID_OTP",
        "Invalid, expired, or unavailable login code.",
      );
    }

    const account = await this.repo.findAccountByProfileId(userId);

    if (!account || !account.emailVerified || !account.isActive) {
      throw new AppError(403, "ACCOUNT_UNAVAILABLE", "Account is unavailable.");
    }

    return this.issueSession(account);
  }

  // Resend a login code using an existing valid challenge.
  async resendLoginOtp(input: ResendLoginOtpDto): Promise<LoginChallenge> {
    const userId = await this.repo.findLoginOtpOwner(input.challenge_id);

    if (!userId) {
      throw new AppError(400, "INVALID_CHALLENGE", "Please sign in again.");
    }

    const account = await this.repo.findAccountByProfileId(userId);

    if (!account || !account.emailVerified || !account.isActive) {
      throw new AppError(400, "INVALID_CHALLENGE", "Please sign in again.");
    }

    return this.issueLoginChallenge(account, input.challenge_id);
  }

  // Rejects reused, revoked, or expired refresh tokens before issuing a replacement.
  async refreshSession(
    rawRefreshToken: string | undefined,
  ): Promise<AuthSessionResult> {
    if (!rawRefreshToken) {
      throw new AppError(
        401,
        "MISSING_REFRESH_TOKEN",
        "Refresh token is required.",
      );
    }

    const stored = await this.repo.findAuthToken(
      hashOpaqueToken(rawRefreshToken),
      "refresh",
    );

    if (
      !stored ||
      stored.usedAt !== null ||
      stored.revokedAt !== null ||
      stored.expiresAt <= new Date()
    ) {
      throw new AppError(
        401,
        "INVALID_REFRESH_TOKEN",
        "Refresh token is invalid or expired.",
      );
    }

    const account = await this.repo.findAccountByProfileId(stored.userId);
    if (!account || !account.isActive || !account.emailVerified) {
      throw new AppError(
        401,
        "INVALID_REFRESH_TOKEN",
        "Account is unavailable.",
      );
    }

    const nextSession = await this.issueSession(account, stored.id);
    return nextSession;
  }

  async getCurrentUser(profileId: number) {
    const account = await this.repo.findAccountByProfileId(profileId);

    if (!account || !account.isActive) {
      throw new AppError(404, "USER_NOT_FOUND", "Account not found.");
    }

    // Return both IDs and the roles stored in users_account.
    return {
      accountId: account.accountId,
      profileId: account.profileId,
      email: account.email,
      fullName: account.fullName,
      roles: account.roles,
      emailVerified: account.emailVerified,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;

    const stored = await this.repo.findAuthToken(
      hashOpaqueToken(rawRefreshToken),
      "refresh",
    );
    if (stored && stored.usedAt === null && stored.revokedAt === null) {
      await this.repo.consumeAuthToken(stored.id);
    }
  }

  // Verify registration safely using a database transaction.
  async verifyEmail(input: VerifyEmailDto): Promise<void> {
    const tokenHash = hashOpaqueToken(input.token);

    await this.repo.verifyEmailAtomically(tokenHash);
  }

  // Resend the registration verification email.
  async resendVerification(input: ResendVerificationDto): Promise<void> {
    const account = await this.repo.findAccountByEmail(input.email);

    if (!account || account.emailVerified || !account.isActive) {
      return;
    }

    // Invalidate previous registration verification tokens.
    await this.repo.revokeTokensByUserAndType(
      account.profileId,
      "email_verification",
    );

    const token = await this.issueVerificationToken(account.profileId);

    await sendVerificationEmail(account.email, token);
  }

  private async issueVerificationToken(profileId: number): Promise<string> {
    const { rawToken, tokenHash } = createOpaqueToken();

    await this.repo.createAuthToken({
      userId: profileId,
      tokenHash,
      tokenType: "email_verification",
      expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
    });

    return rawToken;
  }

  // Create a new session or rotate an existing refresh token.
  private async issueSession(
    account: UserAccountRecord,
    previousTokenId?: number,
  ): Promise<AuthSessionResult> {
    const { rawToken: rawRefreshToken, tokenHash: refreshTokenHash } =
      createOpaqueToken();

    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    const payload: AccessTokenPayload = {
      sub: account.profileId,
      accountId: account.accountId,
      roles: account.roles,
    };

    const accessToken = signAccessToken(payload);

    if (previousTokenId !== undefined) {
      // Securely rotate an existing refresh token.
      await this.repo.rotateRefreshToken({
        previousTokenId,
        userId: account.profileId,
        tokenHash: refreshTokenHash,
        expiresAt: refreshExpiresAt,
      });
    } else {
      // Create a refresh token after successful OTP login.
      await this.repo.createAuthToken({
        userId: account.profileId,
        tokenHash: refreshTokenHash,
        tokenType: "refresh",
        expiresAt: refreshExpiresAt,
      });
    }

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      refreshExpiresAt,
      user: {
        accountId: account.accountId,
        profileId: account.profileId,
        email: account.email,
        fullName: account.fullName,
        roles: account.roles,
        emailVerified: account.emailVerified,
      },
    };
  }
}

export const authService = new AuthService(authRepository);
