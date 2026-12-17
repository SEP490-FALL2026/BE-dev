-- R12 M4 (SPEC §3 R12.3, §11.3.4): drop the retired case-B flow tables (`access_request_proposals`,
-- `access_request_assessments`), their 4 standalone enums (`AssessmentClassification`, `AssessmentStatus`,
-- `ItRejectionKind`, `OpinionStatus`), and the 4 retired enum values:
--   - `AccessRequestBranch.NEW_SOFTWARE`
--   - `AccessRequestState.{AWAITING_IT_ASSESSMENT, IT_REJECTED}`
--   - `AccessRequestStepKind.IT_ASSESSMENT`
--
-- Dependent objects audited across `prisma/migrations/` and dropped/recreated safely in this transaction:
--   - `access_requests`:
--       CHECKs: `access_requests_cancellation_columns`, `access_requests_cost_center_unless_draft`,
--               `access_requests_grant_completed_at_check`, `access_requests_group_check`,
--               `access_requests_monthly_price_check`, `access_requests_plan_check` (updated: `"plan_id" IS NOT NULL`),
--               `access_requests_pricing_check`, `access_requests_submitted_unless_draft`,
--               `access_requests_ticket_kind`, `access_requests_withdrawal_columns`
--       Indexes: `access_requests_spend_queue_idx`, `access_requests_no_need_approver_idx`
--       Trigger: `access_requests_queue_clock` (`BEFORE INSERT OR UPDATE OF state`)
--   - `access_request_steps`:
--       CHECKs: `access_request_steps_holder_check`, `access_request_steps_finance_review_retired_check`
--       Index:  `access_request_steps_one_open_spend_step`
--   - `controlled_wait_alerts`: no enum-literal CHECK/index/trigger on `step_kind`
--   - `step_sla_reminders`:
--       CHECK:  `step_sla_reminders_kind_check`
--
-- No data is deleted; raises P0001 with every count before any DDL if any retired row remains.
-- Runs inside Prisma's per-migration transaction (or psql -1); explicit BEGIN/COMMIT omitted so Prisma
-- reports P0001 cleanly instead of masking it with "current transaction is aborted" on COMMIT.

SET LOCAL lock_timeout = '5s';

LOCK TABLE "access_requests", "access_request_steps", "controlled_wait_alerts", "step_sla_reminders", "access_request_proposals", "access_request_assessments" IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
  n_proposals     bigint;
  n_assessments   bigint;
  n_branch        bigint;
  n_state         bigint;
  n_step_kind     bigint;
  n_alert_kind    bigint;
  n_reminder_kind bigint;
BEGIN
  SELECT count(*) INTO n_proposals     FROM "access_request_proposals";
  SELECT count(*) INTO n_assessments   FROM "access_request_assessments";
  SELECT count(*) INTO n_branch        FROM "access_requests"        WHERE "branch"::text = 'NEW_SOFTWARE';
  SELECT count(*) INTO n_state         FROM "access_requests"        WHERE "state"::text IN ('AWAITING_IT_ASSESSMENT', 'IT_REJECTED');
  SELECT count(*) INTO n_step_kind     FROM "access_request_steps"   WHERE "kind"::text = 'IT_ASSESSMENT';
  SELECT count(*) INTO n_alert_kind    FROM "controlled_wait_alerts" WHERE "step_kind"::text = 'IT_ASSESSMENT';
  SELECT count(*) INTO n_reminder_kind FROM "step_sla_reminders"     WHERE "step_kind"::text = 'IT_ASSESSMENT';

  IF n_proposals > 0 OR n_assessments > 0 OR n_branch > 0 OR n_state > 0 OR n_step_kind > 0 OR n_alert_kind > 0 OR n_reminder_kind > 0 THEN
    RAISE EXCEPTION 'R12 M4 precheck failed: access_request_proposals=%, access_request_assessments=%, access_requests.branch(NEW_SOFTWARE)=%, access_requests.state(AWAITING_IT_ASSESSMENT|IT_REJECTED)=%, access_request_steps.kind(IT_ASSESSMENT)=%, controlled_wait_alerts.step_kind(IT_ASSESSMENT)=%, step_sla_reminders.step_kind(IT_ASSESSMENT)=%',
      n_proposals, n_assessments, n_branch, n_state, n_step_kind, n_alert_kind, n_reminder_kind
      USING ERRCODE = 'P0001';
  END IF;
END $$;

-- Drop retired case-B tables and their 4 standalone enums.
DROP TABLE "access_request_assessments";
DROP TABLE "access_request_proposals";
DROP TYPE "AssessmentClassification";
DROP TYPE "AssessmentStatus";
DROP TYPE "ItRejectionKind";
DROP TYPE "OpinionStatus";

-- Drop dependent CHECKs, partial indexes and UPDATE OF trigger before altering enum types.
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_cancellation_columns";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_cost_center_unless_draft";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_grant_completed_at_check";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_group_check";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_monthly_price_check";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_plan_check";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_pricing_check";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_submitted_unless_draft";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_ticket_kind";
ALTER TABLE "access_requests" DROP CONSTRAINT "access_requests_withdrawal_columns";
DROP INDEX "access_requests_spend_queue_idx";
DROP INDEX "access_requests_no_need_approver_idx";
DROP TRIGGER "access_requests_queue_clock" ON "access_requests";

ALTER TABLE "access_request_steps" DROP CONSTRAINT "access_request_steps_holder_check";
ALTER TABLE "access_request_steps" DROP CONSTRAINT "access_request_steps_finance_review_retired_check";
DROP INDEX "access_request_steps_one_open_spend_step";

ALTER TABLE "step_sla_reminders" DROP CONSTRAINT "step_sla_reminders_kind_check";

-- Recreate AccessRequestBranch without NEW_SOFTWARE.
ALTER TYPE "AccessRequestBranch" RENAME TO "AccessRequestBranch_old";
CREATE TYPE "AccessRequestBranch" AS ENUM (
  'INTERNAL_FREE',
  'PAID_IN_CATALOG'
);
ALTER TABLE "access_requests"
  ALTER COLUMN "branch" TYPE "AccessRequestBranch" USING ("branch"::text::"AccessRequestBranch");
DROP TYPE "AccessRequestBranch_old";

-- Recreate AccessRequestState without AWAITING_IT_ASSESSMENT and IT_REJECTED.
ALTER TYPE "AccessRequestState" RENAME TO "AccessRequestState_old";
CREATE TYPE "AccessRequestState" AS ENUM (
  'AWAITING_REQUESTER_REVISION',
  'PENDING',
  'AWAITING_EXECUTION',
  'AWAITING_SPEND_SUBMISSION',
  'REJECTED',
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

-- Recreate AccessRequestStepKind without IT_ASSESSMENT (FINANCE_REVIEW kept for historical compatibility).
ALTER TYPE "AccessRequestStepKind" RENAME TO "AccessRequestStepKind_old";
CREATE TYPE "AccessRequestStepKind" AS ENUM (
  'NEED',
  'FINANCE_REVIEW',
  'SPEND_APPROVAL'
);
ALTER TABLE "access_request_steps"
  ALTER COLUMN "kind" TYPE "AccessRequestStepKind" USING ("kind"::text::"AccessRequestStepKind");
ALTER TABLE "controlled_wait_alerts"
  ALTER COLUMN "step_kind" TYPE "AccessRequestStepKind" USING ("step_kind"::text::"AccessRequestStepKind");
ALTER TABLE "step_sla_reminders"
  ALTER COLUMN "step_kind" TYPE "AccessRequestStepKind" USING ("step_kind"::text::"AccessRequestStepKind");
DROP TYPE "AccessRequestStepKind_old";

-- Recreate dependent CHECKs, partial indexes and trigger (with access_requests_plan_check updated without NEW_SOFTWARE).
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_cancellation_columns" CHECK (((((state = 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NOT NULL) AND (cancel_cause IS NOT NULL) AND ((cancelled_by_employee_id IS NOT NULL) OR (cancel_cause = ANY (ARRAY['SPENDING_APPROVER_PARTY'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"]))) AND ((cancel_cause <> ALL (ARRAY['SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"])) OR (cancelled_by_employee_id IS NULL))) OR ((state <> 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NULL) AND (cancelled_by_employee_id IS NULL) AND (cancel_cause IS NULL) AND (cancel_note IS NULL))) AND ((cancel_note IS NULL) OR (length(btrim(cancel_note)) > 0))));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_cost_center_unless_draft" CHECK (((state = 'DRAFT'::"AccessRequestState") OR (cost_center_id IS NOT NULL) OR ((branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (type <> 'SERVICE_ACCOUNT'::"AccessRequestType"))));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_grant_completed_at_check" CHECK (((grant_completed_at IS NULL) OR (state = 'COMPLETED'::"AccessRequestState")));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_group_check" CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((type <> 'GROUP_GRANT'::"AccessRequestType") OR ((branch = 'PAID_IN_CATALOG'::"AccessRequestBranch") AND (plan_id IS NOT NULL)))));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_monthly_price_check" CHECK ((((monthly_price_minor IS NULL) OR (monthly_price_minor >= 0)) AND ((state = 'DRAFT'::"AccessRequestState") OR (pricing_status <> 'PRICED'::"AccessRequestPricingStatus") OR (price_kind IS DISTINCT FROM 'RECURRING'::"AccessRequestPriceKind") OR (monthly_price_minor IS NOT NULL))));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_plan_check" CHECK ("plan_id" IS NOT NULL);
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_pricing_check" CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((pricing_status = 'NOT_APPLICABLE'::"AccessRequestPricingStatus") AND (branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NULL)) OR ((pricing_status = 'PRICED'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NOT NULL) AND (amount_minor >= 0) AND (amount_currency IS NOT NULL) AND (unit_price_minor IS NOT NULL) AND (unit_price_minor >= 0) AND (billing_cycle IS NOT NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NOT NULL)) OR ((pricing_status = 'MISSING'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NOT NULL) AND (btrim(price_missing_reason) <> ''::text) AND (budget_year IS NOT NULL))));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_submitted_unless_draft" CHECK (((state = 'DRAFT'::"AccessRequestState") = (submitted_at IS NULL)));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_ticket_kind" CHECK (("ticket_id" IS NULL) OR (("type" = 'GRANT'::"AccessRequestType") AND ("branch" = 'PAID_IN_CATALOG'::"AccessRequestBranch")));
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_withdrawal_columns" CHECK (((((state = 'AWAITING_IT_CLOSE'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NULL)) OR ((state = 'WITHDRAWN'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NOT NULL) AND (withdrawn_at >= withdrawal_requested_at)) OR ((state <> ALL (ARRAY['AWAITING_IT_CLOSE'::"AccessRequestState", 'WITHDRAWN'::"AccessRequestState"])) AND (withdrawal_requested_at IS NULL) AND (withdrawn_by_employee_id IS NULL) AND (withdrawal_reason IS NULL) AND (withdrawn_at IS NULL))) AND ((withdrawal_reason IS NULL) OR (length(btrim(withdrawal_reason)) > 0))));
CREATE INDEX "access_requests_spend_queue_idx" ON public.access_requests USING btree (spend_queued_at, id) WHERE (state = 'AWAITING_SPEND_SUBMISSION'::"AccessRequestState");
CREATE INDEX "access_requests_no_need_approver_idx" ON public.access_requests USING btree (submitted_at DESC, id DESC) WHERE ((routing_mode = 'ONE_STEP'::"RequestRoutingMode") AND (branch = 'INTERNAL_FREE'::"AccessRequestBranch"));
CREATE TRIGGER access_requests_queue_clock BEFORE INSERT OR UPDATE OF state ON public.access_requests FOR EACH ROW EXECUTE FUNCTION access_requests_queue_clock();

ALTER TABLE "access_request_steps" ADD CONSTRAINT "access_request_steps_holder_check" CHECK ((("state" = 'PENDING'::"AccessRequestStepState" AND "assignee_employee_id" IS NOT NULL AND "assigned_at" IS NOT NULL AND "waiting_reason" IS NULL AND "decided_at" IS NULL) OR ("state" = 'WAITING'::"AccessRequestStepState" AND "assignee_employee_id" IS NULL AND "assigned_at" IS NULL AND "waiting_reason" IS NOT NULL AND "decided_at" IS NULL) OR ("state" = ANY (ARRAY['APPROVED'::"AccessRequestStepState", 'REJECTED'::"AccessRequestStepState", 'COMPLETED'::"AccessRequestStepState"]) AND "assignee_employee_id" IS NOT NULL AND "assigned_at" IS NOT NULL AND "waiting_reason" IS NULL AND "decided_at" IS NOT NULL) OR ("state" = 'CLOSED'::"AccessRequestStepState" AND ("assignee_employee_id" IS NULL) = ("assigned_at" IS NULL) AND "waiting_reason" IS NULL AND "decided_at" IS NOT NULL) OR ("state" = 'NOT_REQUIRED'::"AccessRequestStepState" AND "kind" = 'NEED'::"AccessRequestStepKind" AND "assignee_employee_id" IS NULL AND "assigned_at" IS NULL AND "waiting_reason" IS NULL)));
ALTER TABLE "access_request_steps" ADD CONSTRAINT "access_request_steps_finance_review_retired_check" CHECK ("kind" <> 'FINANCE_REVIEW'::"AccessRequestStepKind") NOT VALID;
CREATE UNIQUE INDEX "access_request_steps_one_open_spend_step" ON public.access_request_steps USING btree (request_id, kind) WHERE ((kind = ANY (ARRAY['FINANCE_REVIEW'::"AccessRequestStepKind", 'SPEND_APPROVAL'::"AccessRequestStepKind"])) AND (state = ANY (ARRAY['PENDING'::"AccessRequestStepState", 'WAITING'::"AccessRequestStepState"])));

ALTER TABLE "step_sla_reminders" ADD CONSTRAINT "step_sla_reminders_kind_check" CHECK (("subject_kind" = 'STEP'::"SlaSubjectKind") = ("step_kind" IS NOT NULL));
