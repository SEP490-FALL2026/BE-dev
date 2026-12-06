-- CreateEnum
CREATE TYPE "PurchaseInvoiceDecision" AS ENUM ('CONFIRMED', 'RETURNED');

-- CreateEnum
CREATE TYPE "PurchaseInvoiceExchangeSource" AS ENUM ('RATE_TABLE', 'MANUAL');

-- CreateTable
CREATE TABLE "purchase_invoice_signing_challenges" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_invoice_id" UUID NOT NULL,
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

    CONSTRAINT "purchase_invoice_signing_challenges_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pi_signing_challenges_attempts_range" CHECK ("attempts" BETWEEN 0 AND 5),
    CONSTRAINT "pi_signing_challenges_single_terminal" CHECK (
        (("consumed_at" IS NOT NULL)::int + ("superseded_at" IS NOT NULL)::int + ("locked_at" IS NOT NULL)::int) <= 1
    ),
    CONSTRAINT "pi_signing_challenges_locked_attempts" CHECK ("locked_at" IS NULL OR "attempts" = 5),
    CONSTRAINT "pi_signing_challenges_sent_to_nonempty" CHECK (length(btrim("sent_to")) > 0),
    CONSTRAINT "pi_signing_challenges_code_hash_nonempty" CHECK (length(btrim("code_hash")) > 0),
    CONSTRAINT "pi_signing_challenges_statement_version_nonempty" CHECK (length(btrim("statement_version")) > 0)
);

-- CreateTable
CREATE TABLE "purchase_invoice_decision_records" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_invoice_id" UUID NOT NULL,
    "decision" "PurchaseInvoiceDecision" NOT NULL,
    "actor_employee_id" UUID NOT NULL,
    "actor_app_user_id" UUID NOT NULL,
    "actor_role" TEXT NOT NULL,
    "actor_full_name" TEXT NOT NULL,
    "actor_employee_code" TEXT NOT NULL,
    "decided_at" TIMESTAMPTZ(3) NOT NULL,
    "statement" TEXT,
    "statement_version" TEXT,
    "signing_challenge_id" UUID,
    "verified_via" TEXT,
    "verified_email" TEXT,
    "return_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_invoice_decision_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pi_decision_records_actor_role_finance" CHECK ("actor_role" = 'FINANCE'),
    CONSTRAINT "pi_decision_records_shape" CHECK (
        (
            "decision" = 'CONFIRMED'
            AND "statement" IS NOT NULL AND length(btrim("statement")) > 0
            AND "statement_version" IS NOT NULL AND length(btrim("statement_version")) > 0
            AND "signing_challenge_id" IS NOT NULL
            AND "verified_via" = 'EMAIL_OTP'
            AND "verified_email" IS NOT NULL AND length(btrim("verified_email")) > 0
            AND "return_reason" IS NULL
        )
        OR (
            "decision" = 'RETURNED'
            AND "return_reason" IS NOT NULL AND length(btrim("return_reason")) > 0
            AND "statement" IS NULL
            AND "statement_version" IS NULL
            AND "signing_challenge_id" IS NULL
            AND "verified_via" IS NULL
            AND "verified_email" IS NULL
        )
    )
);

-- CreateTable
CREATE TABLE "purchase_invoice_exchange_records" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_invoice_id" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "rate" DECIMAL(20,10) NOT NULL,
    "rate_date" DATE NOT NULL,
    "source" "PurchaseInvoiceExchangeSource" NOT NULL,
    "exchange_rate_id" UUID,
    "net_original_minor" BIGINT NOT NULL,
    "card_fee_bp" SMALLINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_invoice_exchange_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "pi_exchange_records_currency_not_vnd" CHECK ("currency" <> 'VND'),
    CONSTRAINT "pi_exchange_records_rate_positive" CHECK ("rate" > 0),
    CONSTRAINT "pi_exchange_records_net_original_positive" CHECK ("net_original_minor" > 0),
    CONSTRAINT "pi_exchange_records_card_fee_bp_range" CHECK ("card_fee_bp" BETWEEN 0 AND 500),
    CONSTRAINT "pi_exchange_records_source_rate_fk" CHECK (
        ("source" = 'RATE_TABLE' AND "exchange_rate_id" IS NOT NULL)
        OR ("source" = 'MANUAL' AND "exchange_rate_id" IS NULL)
    )
);

-- CreateIndex
CREATE INDEX "pi_signing_challenges_invoice_actor_created_idx" ON "purchase_invoice_signing_challenges"("purchase_invoice_id", "actor_employee_id", "created_at");

-- CreateIndex
CREATE INDEX "pi_signing_challenges_org_invoice_idx" ON "purchase_invoice_signing_challenges"("organization_id", "purchase_invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "pi_decision_records_invoice_key" ON "purchase_invoice_decision_records"("purchase_invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "pi_exchange_records_invoice_key" ON "purchase_invoice_exchange_records"("purchase_invoice_id");

-- AddForeignKey
ALTER TABLE "purchase_invoice_signing_challenges" ADD CONSTRAINT "purchase_invoice_signing_challenges_purchase_invoice_id_fkey" FOREIGN KEY ("purchase_invoice_id") REFERENCES "purchase_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_decision_records" ADD CONSTRAINT "purchase_invoice_decision_records_purchase_invoice_id_fkey" FOREIGN KEY ("purchase_invoice_id") REFERENCES "purchase_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_decision_records" ADD CONSTRAINT "purchase_invoice_decision_records_signing_challenge_id_fkey" FOREIGN KEY ("signing_challenge_id") REFERENCES "purchase_invoice_signing_challenges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_exchange_records" ADD CONSTRAINT "purchase_invoice_exchange_records_purchase_invoice_id_fkey" FOREIGN KEY ("purchase_invoice_id") REFERENCES "purchase_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_exchange_records" ADD CONSTRAINT "purchase_invoice_exchange_records_currency_fkey" FOREIGN KEY ("currency") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_exchange_records" ADD CONSTRAINT "purchase_invoice_exchange_records_exchange_rate_id_fkey" FOREIGN KEY ("exchange_rate_id") REFERENCES "exchange_rates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Guard triggers: signing challenges allow only attempt increments and one terminal timestamp (including attempts 4->5 + locked_at).
CREATE FUNCTION "pi_signing_challenges_guard"() RETURNS trigger AS $$
DECLARE
    terminal_set int;
BEGIN
    IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
        RAISE EXCEPTION 'Signing challenges cannot be deleted or truncated'
            USING ERRCODE = '55000', CONSTRAINT = 'pi_signing_challenges_no_delete';
    END IF;

    IF NEW."id" IS DISTINCT FROM OLD."id"
       OR NEW."organization_id" IS DISTINCT FROM OLD."organization_id"
       OR NEW."purchase_invoice_id" IS DISTINCT FROM OLD."purchase_invoice_id"
       OR NEW."actor_employee_id" IS DISTINCT FROM OLD."actor_employee_id"
       OR NEW."actor_app_user_id" IS DISTINCT FROM OLD."actor_app_user_id"
       OR NEW."sent_to" IS DISTINCT FROM OLD."sent_to"
       OR NEW."code_hash" IS DISTINCT FROM OLD."code_hash"
       OR NEW."statement_version" IS DISTINCT FROM OLD."statement_version"
       OR NEW."email_outbox_id" IS DISTINCT FROM OLD."email_outbox_id"
       OR NEW."expires_at" IS DISTINCT FROM OLD."expires_at"
       OR NEW."created_at" IS DISTINCT FROM OLD."created_at" THEN
        RAISE EXCEPTION 'Signing challenge identity fields are immutable'
            USING ERRCODE = '55000', CONSTRAINT = 'pi_signing_challenges_immutable_fields';
    END IF;

    IF OLD."consumed_at" IS NOT NULL OR OLD."superseded_at" IS NOT NULL OR OLD."locked_at" IS NOT NULL THEN
        RAISE EXCEPTION 'Closed signing challenges cannot be updated'
            USING ERRCODE = '55000', CONSTRAINT = 'pi_signing_challenges_closed';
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

    -- (c) attempts 4 -> 5 combined with locked_at (M3)
    IF NEW."attempts" = OLD."attempts" + 1 AND NEW."attempts" = 5 AND NEW."locked_at" IS NOT NULL AND terminal_set = 1 THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Invalid signing challenge transition'
        USING ERRCODE = '55000', CONSTRAINT = 'pi_signing_challenges_transition';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "pi_signing_challenges_guard_row"
    BEFORE UPDATE OR DELETE ON "purchase_invoice_signing_challenges"
    FOR EACH ROW EXECUTE FUNCTION "pi_signing_challenges_guard"();

CREATE TRIGGER "pi_signing_challenges_guard_truncate"
    BEFORE TRUNCATE ON "purchase_invoice_signing_challenges"
    FOR EACH STATEMENT EXECUTE FUNCTION "pi_signing_challenges_guard"();

-- Append-only guard for decision records and exchange records.
CREATE FUNCTION "pi_evidence_record_append_only"() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'Purchase invoice evidence records are append-only'
        USING ERRCODE = '55000', CONSTRAINT = 'pi_evidence_record_append_only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "pi_decision_records_append_only_row"
    BEFORE UPDATE OR DELETE ON "purchase_invoice_decision_records"
    FOR EACH ROW EXECUTE FUNCTION "pi_evidence_record_append_only"();

CREATE TRIGGER "pi_decision_records_append_only_truncate"
    BEFORE TRUNCATE ON "purchase_invoice_decision_records"
    FOR EACH STATEMENT EXECUTE FUNCTION "pi_evidence_record_append_only"();

CREATE TRIGGER "pi_exchange_records_append_only_row"
    BEFORE UPDATE OR DELETE ON "purchase_invoice_exchange_records"
    FOR EACH ROW EXECUTE FUNCTION "pi_evidence_record_append_only"();

CREATE TRIGGER "pi_exchange_records_append_only_truncate"
    BEFORE TRUNCATE ON "purchase_invoice_exchange_records"
    FOR EACH STATEMENT EXECUTE FUNCTION "pi_evidence_record_append_only"();
