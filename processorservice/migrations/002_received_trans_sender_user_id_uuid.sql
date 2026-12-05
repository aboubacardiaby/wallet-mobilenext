-- ─────────────────────────────────────────────────────────────────────────────
-- Migration 002 — ReceivedTrans.sender_user_id BIGINT → UUID
--
-- transactions.from_user_id (wallet-backend) is a UUID, and the processor
-- copies it into sender_user_id. BIGINT values cannot be cast to UUID, and no
-- valid sender id can have been stored in the BIGINT column, so existing
-- values are reset to NULL.
-- ─────────────────────────────────────────────────────────────────────────────

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'ReceivedTrans'
          AND column_name = 'sender_user_id'
          AND data_type = 'bigint'
    ) THEN
        ALTER TABLE "ReceivedTrans"
            ALTER COLUMN sender_user_id TYPE UUID USING NULL;
    END IF;
END
$$;
