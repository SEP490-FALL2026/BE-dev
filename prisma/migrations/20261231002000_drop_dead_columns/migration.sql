-- Phase B (SPEC 3.1 §5, DDL-APPENDIX §E & §F): drop 30 dead columns across 12 tables and PaymentFrequency enum.
-- No data is deleted; raises P0001 before any DDL/function rewrite if any column holds real data.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  -- 1. budget_cycles
  SELECT count(*) INTO n FROM "budget_cycles" WHERE "published_by_employee_id" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'budget_cycles.published_by_employee_id: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "budget_cycles" WHERE "published_at" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'budget_cycles.published_at: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "budget_cycles" WHERE "first_published_at" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'budget_cycles.first_published_at: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 2. applications
  SELECT count(*) INTO n FROM "applications" WHERE "business_owner_employee_id" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'applications.business_owner_employee_id: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "applications" WHERE "comm_person_to_person_messaging" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'applications.comm_person_to_person_messaging: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "applications" WHERE "comm_calls_or_meetings" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'applications.comm_calls_or_meetings: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "applications" WHERE "comm_mailbox" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'applications.comm_mailbox: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "applications" WHERE "communication_note" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'applications.communication_note: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "applications" WHERE "is_communication_service" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'applications.is_communication_service: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "applications" WHERE "retirement_confirmation_id" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'applications.retirement_confirmation_id: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 3. device_stop_requests
  SELECT count(*) INTO n FROM "device_stop_requests" WHERE "invalid_note" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'device_stop_requests.invalid_note: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 4. subscription_renewals
  SELECT count(*) INTO n FROM "subscription_renewals" WHERE "business_owner_opinion" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'subscription_renewals.business_owner_opinion: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 5. department_transfers
  SELECT count(*) INTO n FROM "department_transfers" WHERE "from_job_title_name" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'department_transfers.from_job_title_name: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "department_transfers" WHERE "to_job_title_name" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'department_transfers.to_job_title_name: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 6. access_requests
  SELECT count(*) INTO n FROM "access_requests" WHERE "many_paid_software" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'access_requests.many_paid_software: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_requests" WHERE "many_paid_software_count" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_requests.many_paid_software_count: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_requests" WHERE "many_paid_software_reason" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_requests.many_paid_software_reason: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_requests" WHERE "delegated_batch_id" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_requests.delegated_batch_id: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 7. access_request_lines
  SELECT count(*) INTO n FROM "access_request_lines" WHERE "many_paid_software" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_lines.many_paid_software: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_request_lines" WHERE "many_paid_software_count" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_lines.many_paid_software_count: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_request_lines" WHERE "many_paid_software_reason" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_lines.many_paid_software_reason: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 8. access_request_steps
  SELECT count(*) INTO n FROM "access_request_steps" WHERE "no_independent_review" IS TRUE;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_steps.no_independent_review: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 9. approval_records
  SELECT count(*) INTO n FROM "approval_records" WHERE "term_confirmation_reason" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'approval_records.term_confirmation_reason: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 10. access_request_assessments
  SELECT count(*) INTO n FROM "access_request_assessments" WHERE "proposed_business_owner_employee_id" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_assessments.proposed_business_owner_employee_id: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_request_assessments" WHERE "payment_frequency" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_assessments.payment_frequency: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "access_request_assessments" WHERE "first_payment_on" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'access_request_assessments.first_payment_on: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 11. request_supplements
  SELECT count(*) INTO n FROM "request_supplements" WHERE "before_expected_spend_on" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'request_supplements.before_expected_spend_on: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "request_supplements" WHERE "after_expected_spend_on" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'request_supplements.after_expected_spend_on: % dòng', n USING ERRCODE = 'P0001'; END IF;

  -- 12. spend_decisions
  SELECT count(*) INTO n FROM "spend_decisions" WHERE "override_reason" IS NOT NULL;
  IF n > 0 THEN RAISE EXCEPTION 'spend_decisions.override_reason: % dòng', n USING ERRCODE = 'P0001'; END IF;
  SELECT count(*) INTO n FROM "spend_decisions" WHERE cardinality("override_years") > 0;
  IF n > 0 THEN RAISE EXCEPTION 'spend_decisions.override_years: % dòng', n USING ERRCODE = 'P0001'; END IF;
END $$;

-- Rewrite 3 trigger functions that directly reference dropped columns (DDL-APPENDIX §F).
CREATE OR REPLACE FUNCTION access_request_steps_retired_flags() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.same_person_as_spend AND
     (TG_OP = 'INSERT' OR NEW.same_person_as_spend IS DISTINCT FROM OLD.same_person_as_spend) THEN
    RAISE EXCEPTION 'Retired approval flags cannot be written' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION "application_retirement_is_final"() RETURNS trigger AS $$
BEGIN
    IF OLD."catalog_status" = 'RETIRED'
       AND (NEW."catalog_status", NEW."retired_at", NEW."retired_by_app_user_id")
           IS DISTINCT FROM
           (OLD."catalog_status", OLD."retired_at", OLD."retired_by_app_user_id") THEN
        RAISE EXCEPTION 'A retired application is never brought back or changed in how it was retired'
            USING ERRCODE = '55000', CONSTRAINT = 'applications_retirement_final';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION "subscription_renewals_guard"() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A subscription renewal is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_immutable';
    END IF;

    IF (NEW."id", NEW."organization_id", NEW."subscription_id", NEW."notice_basis", NEW."notice_base_date",
        NEW."proposed_choice", NEW."proposed_quantity", NEW."proposal_note",
        NEW."proposed_by_employee_id", NEW."proposed_by_app_user_id", NEW."proposed_at", NEW."created_at")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."subscription_id", OLD."notice_basis", OLD."notice_base_date",
        OLD."proposed_choice", OLD."proposed_quantity", OLD."proposal_note",
        OLD."proposed_by_employee_id", OLD."proposed_by_app_user_id", OLD."proposed_at", OLD."created_at") THEN
        RAISE EXCEPTION 'The proposal of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_proposal_is_final';
    END IF;

    IF (OLD."state" = 'PROPOSED' AND NEW."state" NOT IN ('PROPOSED', 'DECIDED', 'STALE'))
       OR (OLD."state" = 'DECIDED' AND NEW."state" NOT IN ('DECIDED', 'OUTCOME_RECORDED'))
       OR (OLD."state" = 'OUTCOME_RECORDED' AND NEW."state" <> 'OUTCOME_RECORDED')
       OR (OLD."state" = 'STALE' AND NEW."state" <> 'STALE') THEN
        RAISE EXCEPTION 'A renewal moves one way: proposed, decided, outcome recorded (or closed as out of date from proposed)'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_one_way';
    END IF;

    IF OLD."state" <> 'PROPOSED'
       AND (NEW."decided_choice", NEW."decided_quantity", NEW."decision_reason", NEW."decided_by_employee_id",
            NEW."decided_by_app_user_id", NEW."decider_role", NEW."decided_at", NEW."decided_on",
            NEW."decided_after_deadline", NEW."execution_point", NEW."active_seats_at_decision", NEW."decision_snapshot")
           IS DISTINCT FROM
           (OLD."decided_choice", OLD."decided_quantity", OLD."decision_reason", OLD."decided_by_employee_id",
            OLD."decided_by_app_user_id", OLD."decider_role", OLD."decided_at", OLD."decided_on",
            OLD."decided_after_deadline", OLD."execution_point", OLD."active_seats_at_decision", OLD."decision_snapshot") THEN
        RAISE EXCEPTION 'A recorded decision of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_decision_is_final';
    END IF;

    IF OLD."state" = 'OUTCOME_RECORDED'
       AND (NEW."outcome", NEW."outcome_note", NEW."outcome_recorded_by_employee_id", NEW."outcome_recorded_by_app_user_id",
            NEW."outcome_recorded_at", NEW."vendor_follow_up_open", NEW."next_subscription_id")
           IS DISTINCT FROM
           (OLD."outcome", OLD."outcome_note", OLD."outcome_recorded_by_employee_id", OLD."outcome_recorded_by_app_user_id",
            OLD."outcome_recorded_at", OLD."vendor_follow_up_open", OLD."next_subscription_id") THEN
        RAISE EXCEPTION 'A recorded outcome of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_outcome_is_final';
    END IF;

    IF (OLD."realised_savings_minor" IS NOT NULL OR OLD."realised_savings_recorded_at" IS NOT NULL)
       AND (NEW."realised_savings_minor", NEW."realised_savings_currency",
            NEW."realised_savings_recorded_at", NEW."realised_savings_invoice_id")
           IS DISTINCT FROM
           (OLD."realised_savings_minor", OLD."realised_savings_currency",
            OLD."realised_savings_recorded_at", OLD."realised_savings_invoice_id") THEN
        RAISE EXCEPTION 'A recorded saving of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_savings_is_final';
    END IF;

    IF OLD."late_flagged_at" IS NOT NULL AND NEW."late_flagged_at" IS DISTINCT FROM OLD."late_flagged_at" THEN
        RAISE EXCEPTION 'The late flag of a renewal is set once and kept'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_late_is_final';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop 30 dead columns across 12 tables.
ALTER TABLE "budget_cycles"
  DROP COLUMN "published_by_employee_id",
  DROP COLUMN "published_at",
  DROP COLUMN "first_published_at";

ALTER TABLE "applications"
  DROP COLUMN "business_owner_employee_id",
  DROP COLUMN "comm_person_to_person_messaging",
  DROP COLUMN "comm_calls_or_meetings",
  DROP COLUMN "comm_mailbox",
  DROP COLUMN "communication_note",
  DROP COLUMN "is_communication_service",
  DROP COLUMN "retirement_confirmation_id";

ALTER TABLE "device_stop_requests"
  DROP COLUMN "invalid_note";

ALTER TABLE "subscription_renewals"
  DROP COLUMN "business_owner_opinion";

ALTER TABLE "department_transfers"
  DROP COLUMN "from_job_title_name",
  DROP COLUMN "to_job_title_name";

ALTER TABLE "access_requests"
  DROP COLUMN "many_paid_software",
  DROP COLUMN "many_paid_software_count",
  DROP COLUMN "many_paid_software_reason",
  DROP COLUMN "delegated_batch_id";

ALTER TABLE "access_request_lines"
  DROP COLUMN "many_paid_software",
  DROP COLUMN "many_paid_software_count",
  DROP COLUMN "many_paid_software_reason";

ALTER TABLE "access_request_steps"
  DROP COLUMN "no_independent_review";

ALTER TABLE "approval_records"
  DROP COLUMN "term_confirmation_reason";

ALTER TABLE "access_request_assessments"
  DROP COLUMN "proposed_business_owner_employee_id",
  DROP COLUMN "payment_frequency",
  DROP COLUMN "first_payment_on";

ALTER TABLE "request_supplements"
  DROP COLUMN "before_expected_spend_on",
  DROP COLUMN "after_expected_spend_on";

ALTER TABLE "spend_decisions"
  DROP COLUMN "override_reason",
  DROP COLUMN "override_years";

-- Recreate surviving multi-column CHECK constraints verbatim from DDL-APPENDIX §E.
ALTER TABLE applications ADD CONSTRAINT applications_retired_state CHECK ((((catalog_status = 'RETIRED'::"CatalogStatus") = (retired_at IS NOT NULL)) AND ((retired_at IS NOT NULL) OR (retired_by_app_user_id IS NULL))));
ALTER TABLE spend_decisions ADD CONSTRAINT spend_decisions_shape_check CHECK ((((decision = 'APPROVED'::"ApprovalDecision") AND (check_id IS NOT NULL)) OR (decision = 'REJECTED'::"ApprovalDecision")));
ALTER TABLE subscription_renewals ADD CONSTRAINT subscription_renewals_texts_not_blank CHECK ((((proposal_note IS NULL) OR (length(btrim(proposal_note)) > 0)) AND ((decision_reason IS NULL) OR (length(btrim(decision_reason)) > 0)) AND ((outcome_note IS NULL) OR (length(btrim(outcome_note)) > 0))));
ALTER TABLE device_stop_requests ADD CONSTRAINT device_stop_requests_outcome CHECK ((((state = 'OPEN'::"DeviceStopRequestState") AND (handled_at IS NULL) AND (invalid_reason IS NULL) AND (due_at IS NOT NULL)) OR ((state = 'COMPLETED'::"DeviceStopRequestState") AND (handled_at IS NOT NULL) AND (handled_by_app_user_id IS NOT NULL) AND (invalid_reason IS NULL)) OR ((state = 'INVALID'::"DeviceStopRequestState") AND (handled_at IS NOT NULL) AND (invalid_reason IS NOT NULL) AND (invalid_reason <> 'IT_ADMIN'::"DeviceStopInvalidReason"))));

DROP TYPE "PaymentFrequency";
