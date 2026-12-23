import type { Pool, PoolClient } from "pg";
import { db } from "../../config/database.js";
import { AppError } from "../../errors/AppError.js";

export type AuthTokenType =
  | "email_verification"
  | "password_reset"
  | "refresh"
  | "login_otp";

export interface UserAccountRecord {
  accountId: number;
  profileId: number;
  email: string;
  fullName: string;
  passwordHash: string;
  roles: string[];
  emailVerified: boolean;
  isActive: boolean;
}

export interface AuthTokenRecord {
  id: number;
  userId: number;
  tokenHash: string;
  tokenType: AuthTokenType;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

// Falls back to placeholders if a user only enters a single name token.
function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0] || "User";
  const lastName = parts.slice(1).join(" ") || "Account";
  return { firstName, lastName };
}

export class AuthRepository {
  constructor(private readonly pool: Pool) {}

  async findAccountByEmail(email: string): Promise<UserAccountRecord | null> {
    const result = await this.pool.query<UserAccountRecord>(
      `
      SELECT
        ua.id            AS "accountId",
        ui.id            AS "profileId",
        ua.email         AS "email",
        ua.full_name     AS "fullName",
        ua.password_hash AS "passwordHash",
        ua.role          AS "roles",
        ui.is_verified   AS "emailVerified",
        TRUE             AS "isActive"
      FROM users_account ua
      INNER JOIN users_info ui ON ui.account_id = ua.id
      WHERE ua.email = $1
      LIMIT 1
      `,
      [email],
    );

    return result.rows[0] ?? null;
  }

  async findAccountByProfileId(profileId: number): Promise<UserAccountRecord | null> {
    const result = await this.pool.query<UserAccountRecord>(
      `
      SELECT
        ua.id            AS "accountId",
        ui.id            AS "profileId",
        ua.email         AS "email",
        ua.full_name     AS "fullName",
        ua.password_hash AS "passwordHash",
        ua.role          AS "roles",
        ui.is_verified   AS "emailVerified",
        TRUE             AS "isActive"
      FROM users_info ui
      INNER JOIN users_account ua ON ua.id = ui.account_id
      WHERE ui.id = $1
      LIMIT 1
      `,
      [profileId],
    );

    return result.rows[0] ?? null;
  }

  // Creates account credentials first, then links the profile row via account_id.
  async createUserWithAccount(params: {
    email: string;
    fullName: string;
    passwordHash: string;
    role: "freelancer" | "client";
  }): Promise<UserAccountRecord> {
    const client: PoolClient = await this.pool.connect();
    const { firstName, lastName } = splitFullName(params.fullName);

    try {
      await client.query("BEGIN");

      const accountResult = await client.query<{
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        role: string[];
      }>(
        `
        INSERT INTO users_account (full_name, email, password_hash, role)
        VALUES ($1, $2, $3, $4::text[])
        RETURNING id, full_name, email, password_hash, role
        `,
        [params.fullName, params.email, params.passwordHash, [params.role]],
      );

      const account = accountResult.rows[0];

      const profileResult = await client.query<{
        id: number;
        is_verified: boolean;
      }>(
        `
        INSERT INTO users_info (
          account_id,
          first_name,
          last_name,
          email,
          is_verified
        )
        VALUES ($1, $2, $3, $4, FALSE)
        RETURNING id, is_verified
        `,
        [account.id, firstName, lastName, account.email],
      );

      await client.query("COMMIT");

      const profile = profileResult.rows[0];
      return {
        accountId: account.id,
        profileId: profile.id,
        email: account.email,
        fullName: account.full_name,
        passwordHash: account.password_hash,
        roles: account.role,
        emailVerified: profile.is_verified,
        isActive: true,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  // Stores only the SHA-256 token hash; raw tokens stay in cookies or email links.
  async createAuthToken(params: {
    userId: number;
    tokenHash: string;
    tokenType: AuthTokenType;
    expiresAt: Date;
  }): Promise<AuthTokenRecord> {
    const result = await this.pool.query<AuthTokenRecord>(
      `
      INSERT INTO auth_tokens (user_id, token_hash, token_type, expires_at)
      VALUES ($1, $2, $3, $4)
      RETURNING
        id,
        user_id    AS "userId",
        token_hash AS "tokenHash",
        token_type AS "tokenType",
        expires_at AS "expiresAt",
        used_at    AS "usedAt",
        revoked_at AS "revokedAt"
      `,
      [params.userId, params.tokenHash, params.tokenType, params.expiresAt],
    );

    return result.rows[0];
  }

  async findAuthToken(
    tokenHash: string,
    tokenType: AuthTokenType,
  ): Promise<AuthTokenRecord | null> {
    const result = await this.pool.query<AuthTokenRecord>(
      `
      SELECT
        id,
        user_id    AS "userId",
        token_hash AS "tokenHash",
        token_type AS "tokenType",
        expires_at AS "expiresAt",
        used_at    AS "usedAt",
        revoked_at AS "revokedAt"
      FROM auth_tokens
      WHERE token_hash = $1
        AND token_type = $2
      LIMIT 1
      `,
      [tokenHash, tokenType],
    );

    return result.rows[0] ?? null;
  }

  // Single-use guard: only updates tokens that are still unused and unrevoked.
  async consumeAuthToken(
    tokenId: number,
    replacedByTokenId?: number,
  ): Promise<void> {
    await this.pool.query(
      `
      UPDATE auth_tokens
      SET
        used_at = NOW(),
        replaced_by_token_id = COALESCE($2, replaced_by_token_id)
      WHERE id = $1
        AND used_at IS NULL
        AND revoked_at IS NULL
      `,
      [tokenId, replacedByTokenId ?? null],
    );
  }

  async revokeTokensByUserAndType(
    userId: number,
    tokenType: AuthTokenType,
  ): Promise<void> {
    await this.pool.query(
      `
      UPDATE auth_tokens
      SET revoked_at = NOW()
      WHERE user_id = $1
        AND token_type = $2
        AND used_at IS NULL
        AND revoked_at IS NULL
      `,
      [userId, tokenType],
    );
  }


  // Store a new login OTP and invalidate previous login codes.
async saveLoginOtp(params: {
  userId: number;
  challengeId: string;
  tokenHash: string;
  expiresAt: Date;
  previousChallengeId?: string;
  maxAttempts: number;
}): Promise<Date> {
  const client = await this.pool.connect();

  try {
    await client.query("BEGIN");

    // Prevent simultaneous OTP generation for the same user.
    await client.query(
      "SELECT id FROM users_info WHERE id = $1 FOR UPDATE",
      [params.userId],
    );

    // Limit email requests to prevent repeated OTP generation.
    const recent = await client.query(
      `SELECT COUNT(*)::int AS total,
              (COUNT(*) FILTER (
                WHERE created_at > NOW() - INTERVAL '30 seconds'
              ))::int AS recent
       FROM auth_tokens
       WHERE user_id = $1
         AND token_type = 'login_otp'
         AND created_at > NOW() - INTERVAL '15 minutes'`,
      [params.userId],
    );

    if (
      recent.rows[0].recent > 0 ||
      recent.rows[0].total >= 5
    ) {
      throw new AppError(
        429,
        "OTP_RATE_LIMIT",
        "Too many code requests. Please try again later.",
      );
    }

    let expiresAt = params.expiresAt;
    let attemptCount = 0;

    // When resending, preserve the original expiry and attempt count.
    if (params.previousChallengeId) {
      const previous = await client.query(
        `SELECT expires_at, attempt_count
         FROM auth_tokens
         WHERE user_id = $1
           AND challenge_id = $2
           AND token_type = 'login_otp'
           AND used_at IS NULL
           AND revoked_at IS NULL
           AND expires_at > clock_timestamp()
           AND attempt_count < $3
         FOR UPDATE`,
        [
          params.userId,
          params.previousChallengeId,
          params.maxAttempts,
        ],
      );

      if (previous.rows.length === 0) {
        throw new AppError(
          400,
          "INVALID_CHALLENGE",
          "Login challenge is no longer valid. Please sign in again.",
        );
      }

      expiresAt = previous.rows[0].expires_at;
      attemptCount = previous.rows[0].attempt_count;
    }

    // Invalidate previous unused login OTPs.
    await client.query(
      `UPDATE auth_tokens
       SET revoked_at = NOW()
       WHERE user_id = $1
         AND token_type = 'login_otp'
         AND used_at IS NULL
         AND revoked_at IS NULL`,
      [params.userId],
    );

    // Store only the protected OTP hash.
    await client.query(
      `INSERT INTO auth_tokens (
         user_id,
         token_hash,
         token_type,
         expires_at,
         challenge_id,
         attempt_count
       )
       VALUES ($1, $2, 'login_otp', $3, $4, $5)`,
      [
        params.userId,
        params.tokenHash,
        expiresAt,
        params.challengeId,
        attemptCount,
      ],
    );

    await client.query("COMMIT");

    return expiresAt;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


// Find the user associated with an active login challenge.
async findLoginOtpOwner(
  challengeId: string,
): Promise<number | null> {
  const result = await this.pool.query(
    `SELECT user_id
     FROM auth_tokens
     WHERE challenge_id = $1
       AND token_type = 'login_otp'
       AND used_at IS NULL
       AND revoked_at IS NULL
       AND expires_at > NOW()`,
    [challengeId],
  );

  if (result.rows.length === 0) {
    return null;
  }

  return result.rows[0].user_id;
}


// Check the OTP and consume it only once.
async checkLoginOtp(
  challengeId: string,
  tokenHash: string,
  maxAttempts: number,
): Promise<number | null> {
  const result = await this.pool.query(
    `UPDATE auth_tokens
     SET attempt_count = attempt_count +
         CASE WHEN token_hash = $2 THEN 0 ELSE 1 END,
         used_at =
         CASE WHEN token_hash = $2
              THEN clock_timestamp()
              ELSE used_at
         END
     WHERE challenge_id = $1
       AND token_type = 'login_otp'
       AND used_at IS NULL
       AND revoked_at IS NULL
       AND expires_at > clock_timestamp()
       AND attempt_count < $3
     RETURNING user_id, (token_hash = $2) AS verified`,
    [challengeId, tokenHash, maxAttempts],
  );

  if (
    result.rows.length === 0 ||
    !result.rows[0].verified
  ) {
    return null;
  }

  return result.rows[0].user_id;
}


// Invalidate this challenge if email delivery fails.
async revokeLoginOtp(challengeId: string): Promise<void> {
  await this.pool.query(
    `UPDATE auth_tokens
     SET revoked_at = NOW()
     WHERE challenge_id = $1
       AND token_type = 'login_otp'
       AND used_at IS NULL
       AND revoked_at IS NULL`,
    [challengeId],
  );
}

  async markEmailVerified(profileId: number): Promise<void> {
    await this.pool.query(
      `
      UPDATE users_info
      SET
        is_verified = TRUE,
        updated_at = NOW()
      WHERE id = $1
      `,
      [profileId],
    );
  }
}

export const authRepository = new AuthRepository(db);