-- A2 #3 (SPEC 3.1 §4): drop retired handover_duties and service_account_duty_notices tables,
-- their orphaned trigger functions, and unused handover enums. Runs before #8 (handover_duties.source
-- references RevocationSource). No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "handover_duties";
  IF n > 0 THEN
    RAISE EXCEPTION 'handover_duties: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "service_account_duty_notices";
  IF n > 0 THEN
    RAISE EXCEPTION 'service_account_duty_notices: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

DROP TABLE "handover_duties";
DROP TABLE "service_account_duty_notices";

DROP FUNCTION "handover_duty_guard"();
DROP FUNCTION "service_account_duty_notice_guard"();

DROP TYPE "HandoverConfirmedRole";
DROP TYPE "HandoverValue";
DROP TYPE "HandoverConfirmerRole";
