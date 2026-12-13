-- A2 #6 (SPEC 3.1 §4, DDL-APPENDIX §A, §B): drop retired enum values
-- AccessRequestState.{AWAITING_FINANCE_REVIEW, AWAITING_BUDGET} and ApprovalDeciderRole.FALLBACK_APPROVER.
-- ApprovalDeciderRole.CONFLICT_SUBSTITUTE is kept. No data is deleted; raises P0001 before any DDL if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "access_requests" WHERE "state"::text = 'AWAITING_FINANCE_REVIEW';
  IF n > 0 THEN
    RAISE EXCEPTION 'access_requests.state = AWAITING_FINANCE_REVIEW: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "access_requests" WHERE "state"::text = 'AWAITING_BUDGET';
  IF n > 0 THEN
    RAISE EXCEPTION 'access_requests.state = AWAITING_BUDGET: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "approval_records" WHERE "decider_role"::text = 'FALLBACK_APPROVER';
  IF n > 0 THEN
    RAISE EXCEPTION 'approval_records.decider_role = FALLBACK_APPROVER: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "access_request_line_decisions" WHERE "decider_role"::text = 'FALLBACK_APPROVER';
  IF n > 0 THEN
    RAISE EXCEPTION 'access_request_line_decisions.decider_role = FALLBACK_APPROVER: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

-- Drop retired guard CHECK permanently (the two values leave the enum type).
ALTER TABLE access_requests DROP CONSTRAINT access_requests_state_not_retired_check;

-- Drop dependent CHECKs, partial index and UPDATE OF trigger before altering enum types.
ALTER TABLE access_requests DROP CONSTRAINT access_requests_cancellation_columns;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_cost_center_unless_draft;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_grant_completed_at_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_group_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_monthly_price_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_pricing_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_submitted_unless_draft;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_withdrawal_columns;
DROP INDEX access_requests_spend_queue_idx;
DROP TRIGGER access_requests_queue_clock ON access_requests;
ALTER TABLE approval_records DROP CONSTRAINT approval_records_current_role;
ALTER TABLE access_request_line_decisions DROP CONSTRAINT access_request_line_decisions_current_role;

-- Recreate AccessRequestState without AWAITING_FINANCE_REVIEW and AWAITING_BUDGET.
ALTER TYPE "AccessRequestState" RENAME TO "AccessRequestState_old";
CREATE TYPE "AccessRequestState" AS ENUM (
  'AWAITING_REQUESTER_REVISION',
  'PENDING',
  'AWAITING_EXECUTION',
  'AWAITING_IT_ASSESSMENT',
  'AWAITING_SPEND_SUBMISSION',
  'REJECTED',
  'IT_REJECTED',
  'EXECUTING',
  'COMPLETED',
  'FAILED',
  'WAITING_CONTROLLED',
  'AWAITING_SPEND_DECISION',
  'AWAITING_IT_CLOSE',
  'WITHDRAWN',
  'CANCELLED',
  'DRAFT'
);
ALTER TABLE "access_requests"
  ALTER COLUMN "state" TYPE "AccessRequestState" USING ("state"::text::"AccessRequestState");
DROP TYPE "AccessRequestState_old";

-- Recreate ApprovalDeciderRole without FALLBACK_APPROVER (CONFLICT_SUBSTITUTE kept).
ALTER TYPE "ApprovalDeciderRole" RENAME TO "ApprovalDeciderRole_old";
CREATE TYPE "ApprovalDeciderRole" AS ENUM (
  'MANAGER',
  'SPENDING_APPROVER',
  'CONFLICT_SUBSTITUTE'
);
ALTER TABLE "approval_records"
  ALTER COLUMN "decider_role" TYPE "ApprovalDeciderRole" USING ("decider_role"::text::"ApprovalDeciderRole");
ALTER TABLE "access_request_line_decisions"
  ALTER COLUMN "decider_role" TYPE "ApprovalDeciderRole" USING ("decider_role"::text::"ApprovalDeciderRole");
DROP TYPE "ApprovalDeciderRole_old";

-- Recreate dependent CHECKs, partial index and trigger verbatim from DDL-APPENDIX §A and §B.
ALTER TABLE access_requests ADD CONSTRAINT access_requests_cancellation_columns CHECK (((((state = 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NOT NULL) AND (cancel_cause IS NOT NULL) AND ((cancelled_by_employee_id IS NOT NULL) OR (cancel_cause = ANY (ARRAY['SPENDING_APPROVER_PARTY'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"]))) AND ((cancel_cause <> ALL (ARRAY['SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"])) OR (cancelled_by_employee_id IS NULL))) OR ((state <> 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NULL) AND (cancelled_by_employee_id IS NULL) AND (cancel_cause IS NULL) AND (cancel_note IS NULL))) AND ((cancel_note IS NULL) OR (length(btrim(cancel_note)) > 0))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_cost_center_unless_draft CHECK (((state = 'DRAFT'::"AccessRequestState") OR (cost_center_id IS NOT NULL) OR ((branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (type <> 'SERVICE_ACCOUNT'::"AccessRequestType"))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_grant_completed_at_check CHECK (((grant_completed_at IS NULL) OR (state = 'COMPLETED'::"AccessRequestState")));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_group_check CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((type <> 'GROUP_GRANT'::"AccessRequestType") OR ((branch = 'PAID_IN_CATALOG'::"AccessRequestBranch") AND (plan_id IS NOT NULL)))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_monthly_price_check CHECK ((((monthly_price_minor IS NULL) OR (monthly_price_minor >= 0)) AND ((state = 'DRAFT'::"AccessRequestState") OR (pricing_status <> 'PRICED'::"AccessRequestPricingStatus") OR (price_kind IS DISTINCT FROM 'RECURRING'::"AccessRequestPriceKind") OR (monthly_price_minor IS NOT NULL))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_pricing_check CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((pricing_status = 'NOT_APPLICABLE'::"AccessRequestPricingStatus") AND (branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NULL)) OR ((pricing_status = 'PRICED'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NOT NULL) AND (amount_minor >= 0) AND (amount_currency IS NOT NULL) AND (unit_price_minor IS NOT NULL) AND (unit_price_minor >= 0) AND (billing_cycle IS NOT NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NOT NULL)) OR ((pricing_status = 'MISSING'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NOT NULL) AND (btrim(price_missing_reason) <> ''::text) AND (budget_year IS NOT NULL))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_submitted_unless_draft CHECK (((state = 'DRAFT'::"AccessRequestState") = (submitted_at IS NULL)));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_withdrawal_columns CHECK (((((state = 'AWAITING_IT_CLOSE'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NULL)) OR ((state = 'WITHDRAWN'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NOT NULL) AND (withdrawn_at >= withdrawal_requested_at)) OR ((state <> ALL (ARRAY['AWAITING_IT_CLOSE'::"AccessRequestState", 'WITHDRAWN'::"AccessRequestState"])) AND (withdrawal_requested_at IS NULL) AND (withdrawn_by_employee_id IS NULL) AND (withdrawal_reason IS NULL) AND (withdrawn_at IS NULL))) AND ((withdrawal_reason IS NULL) OR (length(btrim(withdrawal_reason)) > 0))));
CREATE INDEX access_requests_spend_queue_idx ON public.access_requests USING btree (spend_queued_at, id) WHERE (state = 'AWAITING_SPEND_SUBMISSION'::"AccessRequestState");
CREATE TRIGGER access_requests_queue_clock BEFORE INSERT OR UPDATE OF state ON public.access_requests FOR EACH ROW EXECUTE FUNCTION access_requests_queue_clock();
ALTER TABLE access_request_line_decisions ADD CONSTRAINT access_request_line_decisions_current_role CHECK ((decider_role = ANY (ARRAY['MANAGER'::"ApprovalDeciderRole", 'SPENDING_APPROVER'::"ApprovalDeciderRole"]))) NOT VALID;
ALTER TABLE approval_records ADD CONSTRAINT approval_records_current_role CHECK ((decider_role = ANY (ARRAY['MANAGER'::"ApprovalDeciderRole", 'SPENDING_APPROVER'::"ApprovalDeciderRole"]))) NOT VALID;
