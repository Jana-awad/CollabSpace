import type { Pool, PoolClient } from "pg";
import { db } from "../../config/database.js";

export type AuthTokenType =
  | "email_verification"
  | "password_reset"
  | "refresh";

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