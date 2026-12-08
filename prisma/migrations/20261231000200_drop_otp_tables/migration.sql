-- Backfill confirmed email OTP uses into confirmation_uses, re-point signing_challenge_id FK, and drop the 2 old OTP tables (SPEC 1.2 §4.5).

INSERT INTO "confirmation_uses" (
    "challenge_id",
    "organization_id",
    "purpose",
    "subject_key",
    "actor_employee_id",
    "actor_app_user_id",
    "sent_to_masked",
    "email_outbox_id",
    "statement_version",
    "issued_at",
    "used_at"
)
SELECT
    c."id",
    c."organization_id",
    c."purpose",
    c."subject_key",
    c."actor_employee_id",
    c."actor_app_user_id",
    CASE
        WHEN strpos(c."sent_to", '@') <= 1 THEN '***'
        WHEN strpos(c."sent_to", '@') <= 3 THEN left(c."sent_to", 1) || '***' || substr(c."sent_to", strpos(c."sent_to", '@'))
        ELSE left(c."sent_to", 2) || '***' || substr(c."sent_to", strpos(c."sent_to", '@'))
    END,
    c."email_outbox_id",
    c."statement_version",
    c."created_at",
    c."consumed_at"
FROM "confirmation_challenges" c
WHERE c."consumed_at" IS NOT NULL
ON CONFLICT ("challenge_id") DO NOTHING;

INSERT INTO "confirmation_uses" (
    "challenge_id",
    "organization_id",
    "purpose",
    "subject_key",
    "actor_employee_id",
    "actor_app_user_id",
    "sent_to_masked",
    "email_outbox_id",
    "statement_version",
    "issued_at",
    "used_at"
)
SELECT
    p."id",
    p."organization_id",
    'PURCHASE_INVOICE_SIGN',
    p."purchase_invoice_id"::text,
    p."actor_employee_id",
    p."actor_app_user_id",
    CASE
        WHEN strpos(p."sent_to", '@') <= 1 THEN '***'
        WHEN strpos(p."sent_to", '@') <= 3 THEN left(p."sent_to", 1) || '***' || substr(p."sent_to", strpos(p."sent_to", '@'))
        ELSE left(p."sent_to", 2) || '***' || substr(p."sent_to", strpos(p."sent_to", '@'))
    END,
    p."email_outbox_id",
    p."statement_version",
    p."created_at",
    p."consumed_at"
FROM "purchase_invoice_signing_challenges" p
WHERE p."consumed_at" IS NOT NULL
ON CONFLICT ("challenge_id") DO NOTHING;

DO $$
DECLARE
    missing_count int;
BEGIN
    SELECT count(*) INTO missing_count
      FROM "purchase_invoice_decision_records" d
     WHERE d."signing_challenge_id" IS NOT NULL
       AND NOT EXISTS (
         SELECT 1 FROM "confirmation_uses" u WHERE u."challenge_id" = d."signing_challenge_id"
       );
    IF missing_count > 0 THEN
        RAISE EXCEPTION 'Cannot re-point purchase_invoice_decision_records.signing_challenge_id: % row(s) missing in confirmation_uses', missing_count;
    END IF;
END $$;

ALTER TABLE "purchase_invoice_decision_records"
    DROP CONSTRAINT IF EXISTS "purchase_invoice_decision_records_signing_challenge_id_fkey";

ALTER TABLE "purchase_invoice_decision_records"
    ADD CONSTRAINT "purchase_invoice_decision_records_signing_challenge_id_fkey"
    FOREIGN KEY ("signing_challenge_id") REFERENCES "confirmation_uses"("challenge_id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

DROP TRIGGER IF EXISTS "confirmation_challenges_guard_row" ON "confirmation_challenges";
DROP TRIGGER IF EXISTS "confirmation_challenges_guard_truncate" ON "confirmation_challenges";
DROP FUNCTION IF EXISTS "confirmation_challenges_guard"();

DROP TRIGGER IF EXISTS "pi_signing_challenges_guard_row" ON "purchase_invoice_signing_challenges";
DROP TRIGGER IF EXISTS "pi_signing_challenges_guard_truncate" ON "purchase_invoice_signing_challenges";
DROP FUNCTION IF EXISTS "pi_signing_challenges_guard"();

DROP TABLE IF EXISTS "confirmation_challenges";
DROP TABLE IF EXISTS "purchase_invoice_signing_challenges";
