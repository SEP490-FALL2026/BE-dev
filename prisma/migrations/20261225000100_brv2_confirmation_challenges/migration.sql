-- The emailed codes that confirm an act of Finance (budget-review-v2 R4, R5): one table for every purpose; the invoice keeps its own.
CREATE TABLE IF NOT EXISTS "confirmation_challenges" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "subject_key" TEXT NOT NULL,
    "actor_employee_id" UUID NOT NULL,
    "actor_app_user_id" UUID NOT NULL,
    "sent_to" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "statement_version" TEXT NOT NULL,
    "email_outbox_id" UUID NOT NULL,
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "superseded_at" TIMESTAMPTZ(3),
    "locked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "confirmation_challenges_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "confirmation_challenges_attempts_range" CHECK ("attempts" BETWEEN 0 AND 5),
    CONSTRAINT "confirmation_challenges_single_terminal" CHECK (
        (("consumed_at" IS NOT NULL)::int + ("superseded_at" IS NOT NULL)::int + ("locked_at" IS NOT NULL)::int) <= 1
    ),
    CONSTRAINT "confirmation_challenges_locked_attempts" CHECK (("locked_at" IS NOT NULL) = ("attempts" = 5)),
    CONSTRAINT "confirmation_challenges_purpose_length" CHECK (length(btrim("purpose")) > 0 AND length("purpose") <= 60),
    CONSTRAINT "confirmation_challenges_subject_key_length" CHECK (
        length(btrim("subject_key")) > 0 AND length("subject_key") <= 200
    ),
    CONSTRAINT "confirmation_challenges_sent_to_nonempty" CHECK (length(btrim("sent_to")) > 0),
    CONSTRAINT "confirmation_challenges_code_hash_nonempty" CHECK (length(btrim("code_hash")) > 0),
    CONSTRAINT "confirmation_challenges_statement_version_nonempty" CHECK (length(btrim("statement_version")) > 0)
);

CREATE INDEX IF NOT EXISTS "confirmation_challenges_actor_subject_created_idx"
    ON "confirmation_challenges"("actor_employee_id", "purpose", "subject_key", "created_at" DESC);

-- Guard triggers: a challenge allows only attempt increments and one terminal timestamp (including attempts 4->5 + locked_at).
CREATE OR REPLACE FUNCTION "confirmation_challenges_guard"() RETURNS trigger AS $$
DECLARE
    terminal_set int;
BEGIN
    IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
        RAISE EXCEPTION 'Confirmation challenges cannot be deleted or truncated'
            USING ERRCODE = '55000', CONSTRAINT = 'confirmation_challenges_no_delete';
    END IF;

    IF NEW."id" IS DISTINCT FROM OLD."id"
       OR NEW."organization_id" IS DISTINCT FROM OLD."organization_id"
       OR NEW."purpose" IS DISTINCT FROM OLD."purpose"
       OR NEW."subject_key" IS DISTINCT FROM OLD."subject_key"
       OR NEW."actor_employee_id" IS DISTINCT FROM OLD."actor_employee_id"
       OR NEW."actor_app_user_id" IS DISTINCT FROM OLD."actor_app_user_id"
       OR NEW."sent_to" IS DISTINCT FROM OLD."sent_to"
       OR NEW."code_hash" IS DISTINCT FROM OLD."code_hash"
       OR NEW."statement_version" IS DISTINCT FROM OLD."statement_version"
       OR NEW."email_outbox_id" IS DISTINCT FROM OLD."email_outbox_id"
       OR NEW."expires_at" IS DISTINCT FROM OLD."expires_at"
       OR NEW."created_at" IS DISTINCT FROM OLD."created_at" THEN
        RAISE EXCEPTION 'Confirmation challenge identity fields are immutable'
            USING ERRCODE = '55000', CONSTRAINT = 'confirmation_challenges_immutable_fields';
    END IF;

    IF OLD."consumed_at" IS NOT NULL OR OLD."superseded_at" IS NOT NULL OR OLD."locked_at" IS NOT NULL THEN
        RAISE EXCEPTION 'Closed confirmation challenges cannot be updated'
            USING ERRCODE = '55000', CONSTRAINT = 'confirmation_challenges_closed';
    END IF;

    terminal_set := (NEW."consumed_at" IS NOT NULL)::int
                  + (NEW."superseded_at" IS NOT NULL)::int
                  + (NEW."locked_at" IS NOT NULL)::int;

    -- (a) attempts + 1 with no terminal timestamp
    IF NEW."attempts" = OLD."attempts" + 1 AND terminal_set = 0 THEN
        RETURN NEW;
    END IF;

    -- (b) single terminal timestamp set without changing attempts
    IF NEW."attempts" = OLD."attempts" AND terminal_set = 1 THEN
        RETURN NEW;
    END IF;

    -- (c) attempts 4 -> 5 combined with locked_at
    IF NEW."attempts" = OLD."attempts" + 1 AND NEW."attempts" = 5 AND NEW."locked_at" IS NOT NULL AND terminal_set = 1 THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Invalid confirmation challenge transition'
        USING ERRCODE = '55000', CONSTRAINT = 'confirmation_challenges_transition';
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER "confirmation_challenges_guard_row"
    BEFORE UPDATE OR DELETE ON "confirmation_challenges"
    FOR EACH ROW EXECUTE FUNCTION "confirmation_challenges_guard"();

CREATE OR REPLACE TRIGGER "confirmation_challenges_guard_truncate"
    BEFORE TRUNCATE ON "confirmation_challenges"
    FOR EACH STATEMENT EXECUTE FUNCTION "confirmation_challenges_guard"();
