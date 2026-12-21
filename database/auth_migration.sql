-- normalize quoting, and harden auth_tokens for verification, reset, and refresh flows.

BEGIN;

-- 1. Normalize users_account password column name to snake_case
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users_account'
          AND column_name = 'passwordHash'
    ) AND NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'users_account'
          AND column_name = 'password_hash'
    ) THEN
        ALTER TABLE users_account RENAME COLUMN "passwordHash" TO password_hash;
    END IF;
END $$;

-- 2. Backfill any missing users_info.password_hash from users_account before removing duplication
UPDATE users_info ui
SET password_hash = ua.password_hash
FROM users_account ua
WHERE ui.account_id = ua.id
  AND ui.password_hash IS NULL
  AND ua.password_hash IS NOT NULL;

-- Backfill any missing users_account.password_hash from users_info (defensive)
UPDATE users_account ua
SET password_hash = ui.password_hash
FROM users_info ui
WHERE ui.account_id = ua.id
  AND ua.password_hash IS NULL
  AND ui.password_hash IS NOT NULL;

-- 3. Drop duplicate password & role columns from users_info (canonical source: users_account)
ALTER TABLE users_info
    DROP COLUMN IF EXISTS password_hash,
    DROP COLUMN IF EXISTS role;

-- 4. Keep users_info.email synchronized via trigger (or drop if you only read from users_account)
--    If your team still queries users_info.email, keep it in sync on users_account updates.
CREATE OR REPLACE FUNCTION sync_users_info_email()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.email IS DISTINCT FROM OLD.email THEN
        UPDATE users_info
        SET email = NEW.email,
            updated_at = NOW()
        WHERE account_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_users_info_email ON users_account;
CREATE TRIGGER trg_sync_users_info_email
AFTER UPDATE OF email ON users_account
FOR EACH ROW
EXECUTE FUNCTION sync_users_info_email();

-- 5. Add timestamps to users_account if missing
ALTER TABLE users_account
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 6. Harden auth_tokens for token rotation, revocation, and type safety
ALTER TABLE auth_tokens
    ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS replaced_by_token_id INTEGER;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'auth_tokens_replaced_by_fkey'
    ) THEN
        ALTER TABLE auth_tokens
            ADD CONSTRAINT auth_tokens_replaced_by_fkey
            FOREIGN KEY (replaced_by_token_id)
            REFERENCES auth_tokens(id)
            ON DELETE SET NULL;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'auth_tokens_token_type_check'
    ) THEN
        ALTER TABLE auth_tokens
            ADD CONSTRAINT auth_tokens_token_type_check
            CHECK (token_type IN ('email_verification', 'password_reset', 'refresh'));
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_auth_tokens_type_hash
    ON auth_tokens (token_type, token_hash);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_active
    ON auth_tokens (user_id, token_type)
    WHERE used_at IS NULL AND revoked_at IS NULL;

COMMIT;