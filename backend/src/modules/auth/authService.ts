import argon2 from "argon2";
import { AppError } from "../../errors/AppError.js";
import {
  createOpaqueToken,
  hashOpaqueToken,
  signAccessToken,
  type AccessTokenPayload,
} from "../../utils/tokens.js";
import type {
  LoginDto,
  RegisterDto,
  ResendVerificationDto,
  VerifyEmailDto,
} from "../../dto/authValidation.js";
import {
  authRepository,
  type AuthRepository,
  type UserAccountRecord,
} from "./authRepository.js";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: {
    accountId: number;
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

    const account = await this.repo.createUserWithAccount({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
      role: input.role,
    });

    const verificationToken = await this.issueVerificationToken(account.profileId);

    return {
      accountId: account.accountId,
      email: account.email,
      fullName: account.fullName,
      roles: account.roles,
      emailVerified: account.emailVerified,
      verificationToken,
    };
  }

  async login(input: LoginDto): Promise<AuthSessionResult> {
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

    return this.issueSession(account);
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

    return {
      accountId: account.accountId,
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

  async verifyEmail(input: VerifyEmailDto): Promise<void> {
    const stored = await this.repo.findAuthToken(
      hashOpaqueToken(input.token),
      "email_verification",
    );

    if (
      !stored ||
      stored.usedAt !== null ||
      stored.revokedAt !== null ||
      stored.expiresAt <= new Date()
    ) {
      throw new AppError(
        400,
        "INVALID_VERIFICATION_TOKEN",
        "Verification token is invalid or expired.",
      );
    }

    await this.repo.consumeAuthToken(stored.id);
    await this.repo.markEmailVerified(stored.userId);
  }

  async resendVerification(
    input: ResendVerificationDto,
  ): Promise<string | null> {
    const account = await this.repo.findAccountByEmail(input.email);
    if (!account || account.emailVerified || !account.isActive) {
      return null;
    }

    await this.repo.revokeTokensByUserAndType(
      account.profileId,
      "email_verification",
    );
    return this.issueVerificationToken(account.profileId);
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

  // Links rotated refresh tokens via replaced_by_token_id for replay auditing.
  private async issueSession(
    account: UserAccountRecord,
    previousTokenId?: number,
  ): Promise<AuthSessionResult> {
    const { rawToken: rawRefreshToken, tokenHash: refreshTokenHash } =
      createOpaqueToken();
    const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    const createdToken = await this.repo.createAuthToken({
      userId: account.profileId,
      tokenHash: refreshTokenHash,
      tokenType: "refresh",
      expiresAt: refreshExpiresAt,
    });

    if (previousTokenId !== undefined) {
      await this.repo.consumeAuthToken(previousTokenId, createdToken.id);
    }

    const payload: AccessTokenPayload = {
      sub: account.profileId,
      accountId: account.accountId,
      roles: account.roles,
    };
    const accessToken = signAccessToken(payload);

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      refreshExpiresAt,
      user: {
        accountId: account.accountId,
        email: account.email,
        fullName: account.fullName,
        roles: account.roles,
        emailVerified: account.emailVerified,
      },
    };
  }
}

export const authService = new AuthService(authRepository);