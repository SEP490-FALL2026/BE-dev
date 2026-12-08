-- Append-only record of every confirmed email OTP use (SPEC 1.2 §4.5): PK challenge_id is the final single-use backstop.
CREATE TABLE IF NOT EXISTS "confirmation_uses" (
    "challenge_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "subject_key" TEXT NOT NULL,
    "actor_employee_id" UUID NOT NULL,
    "actor_app_user_id" UUID NOT NULL,
    "sent_to_masked" TEXT NOT NULL,
    "email_outbox_id" UUID NOT NULL,
    "statement_version" TEXT NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "confirmation_uses_pkey" PRIMARY KEY ("challenge_id")
);

CREATE INDEX IF NOT EXISTS "confirmation_uses_actor_used_idx"
    ON "confirmation_uses"("actor_employee_id", "used_at" DESC);

CREATE INDEX IF NOT EXISTS "confirmation_uses_org_purpose_subject_idx"
    ON "confirmation_uses"("organization_id", "purpose", "subject_key");

CREATE OR REPLACE FUNCTION "confirmation_uses_guard"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Confirmation uses are append-only and cannot be updated, deleted, or truncated'
        USING ERRCODE = '55000', CONSTRAINT = 'confirmation_uses_append_only';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "confirmation_uses_guard_row"
    BEFORE UPDATE OR DELETE ON "confirmation_uses"
    FOR EACH ROW EXECUTE FUNCTION "confirmation_uses_guard"();

CREATE OR REPLACE TRIGGER "confirmation_uses_guard_truncate"
    BEFORE TRUNCATE ON "confirmation_uses"
    FOR EACH STATEMENT EXECUTE FUNCTION "confirmation_uses_guard"();
