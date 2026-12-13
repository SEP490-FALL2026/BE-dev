-- A2 #8 (SPEC 3.1 §4, DDL-APPENDIX §D): drop retired RevocationSource.RE_EXECUTION.
-- handover_duties (the third table referencing RevocationSource) was dropped in #3.
-- Unique index provisioning_task_reasons_one_per_source_reference rebuilds automatically.
-- No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "provisioning_tasks" WHERE "revocation_source"::text = 'RE_EXECUTION';
  IF n > 0 THEN
    RAISE EXCEPTION 'provisioning_tasks.revocation_source = RE_EXECUTION: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "provisioning_task_reasons" WHERE "source"::text = 'RE_EXECUTION';
  IF n > 0 THEN
    RAISE EXCEPTION 'provisioning_task_reasons.source = RE_EXECUTION: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

ALTER TYPE "RevocationSource" RENAME TO "RevocationSource_old";
CREATE TYPE "RevocationSource" AS ENUM (
  'RETURN',
  'MANAGER_NOT_NEEDED',
  'TRANSFER_REVIEW',
  'GHOST_SEAT',
  'DEPARTURE',
  'ABRUPT_DEPARTURE',
  'TIME_LIMITED_EXPIRY',
  'SUBSCRIPTION_REDUCTION',
  'SUBSCRIPTION_CANCELLATION',
  'SUBSCRIPTION_EXPIRED',
  'NOT_LEGALIZED',
  'POST_SETUP_REVIEW',
  'TRANSFER',
  'PLAN_SWITCH'
);
ALTER TABLE "provisioning_tasks"
  ALTER COLUMN "revocation_source" TYPE "RevocationSource" USING ("revocation_source"::text::"RevocationSource");
ALTER TABLE "provisioning_task_reasons"
  ALTER COLUMN "source" TYPE "RevocationSource" USING ("source"::text::"RevocationSource");
DROP TYPE "RevocationSource_old";
