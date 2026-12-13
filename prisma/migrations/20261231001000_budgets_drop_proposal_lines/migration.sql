-- A2 #1 (SPEC 3.1 §4): drop retired budget proposal/version lines and department ceilings tables,
-- their orphaned trigger functions, and unused enums. No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "budget_version_line_changes";
  IF n > 0 THEN
    RAISE EXCEPTION 'budget_version_line_changes: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "budget_version_lines";
  IF n > 0 THEN
    RAISE EXCEPTION 'budget_version_lines: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "budget_proposal_lines";
  IF n > 0 THEN
    RAISE EXCEPTION 'budget_proposal_lines: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "budget_department_ceilings";
  IF n > 0 THEN
    RAISE EXCEPTION 'budget_department_ceilings: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

DROP TABLE "budget_version_line_changes";
DROP TABLE "budget_version_lines";
DROP TABLE "budget_proposal_lines";
DROP TABLE "budget_department_ceilings";

DROP FUNCTION "budget_lines_retired_columns_guard"();
DROP FUNCTION "budget_version_line_changes_retired"();

DROP TYPE "BudgetRepeatCycle";
DROP TYPE "BudgetLineType";
