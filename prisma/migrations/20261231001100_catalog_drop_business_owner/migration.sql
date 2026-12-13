-- A2 #2 (SPEC 3.1 §4): drop retired catalog business-owner, retirement-confirmation,
-- plan-term-opinion and plan-workspace-admin tables plus orphaned trigger functions.
-- WorkspaceRole enum is kept (WorkspaceAdmin still uses it). No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "application_retirement_confirmations";
  IF n > 0 THEN
    RAISE EXCEPTION 'application_retirement_confirmations: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "application_business_owners";
  IF n > 0 THEN
    RAISE EXCEPTION 'application_business_owners: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "plan_term_opinions";
  IF n > 0 THEN
    RAISE EXCEPTION 'plan_term_opinions: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "plan_workspace_admins";
  IF n > 0 THEN
    RAISE EXCEPTION 'plan_workspace_admins: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

ALTER TABLE "applications" DROP CONSTRAINT "applications_retirement_confirmation_id_fkey";

DROP TABLE "application_retirement_confirmations";
DROP TABLE "application_business_owners";
DROP TABLE "plan_term_opinions";
DROP TABLE "plan_workspace_admins";

DROP FUNCTION "application_business_owners_guard"();
DROP FUNCTION "application_retirement_confirmation_reject_change"();
DROP FUNCTION "plan_term_opinions_reject_change"();
