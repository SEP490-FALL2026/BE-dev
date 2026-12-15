-- MF-2: departure revocation deadline is the last working day itself (no grace day after).
-- Relax CHECK offboarding_cases_revocation_due_check from > to >=; no data rewrite.
SET LOCAL lock_timeout = '5s';

ALTER TABLE "offboarding_cases" DROP CONSTRAINT IF EXISTS "offboarding_cases_revocation_due_check";
ALTER TABLE "offboarding_cases" ADD CONSTRAINT "offboarding_cases_revocation_due_check" CHECK (
  "revocation_due_on" IS NULL
  OR ("last_working_day" IS NOT NULL AND "revocation_due_on" >= "last_working_day")
);
