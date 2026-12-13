-- A2 #5 (SPEC 3.1 §4): drop retired budget_information_requests and request_finance_reviews tables,
-- orphaned trigger function budget_information_requests_guard (request_budget_records_reject_change
-- stays because 6 live tables still use it), and unused enums. No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "budget_information_requests";
  IF n > 0 THEN
    RAISE EXCEPTION 'budget_information_requests: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "request_finance_reviews";
  IF n > 0 THEN
    RAISE EXCEPTION 'request_finance_reviews: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

DROP TABLE "budget_information_requests";
DROP TABLE "request_finance_reviews";

DROP FUNCTION "budget_information_requests_guard"();

DROP TYPE "FinanceReviewOutcome";
DROP TYPE "FinanceDirection";
DROP TYPE "BudgetInformationState";
DROP TYPE "BudgetInformationAnswer";
DROP TYPE "BudgetInformationCloseReason";
