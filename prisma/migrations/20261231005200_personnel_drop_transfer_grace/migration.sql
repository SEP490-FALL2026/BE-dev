-- D2 (D14-5, D14-9, D14-17, SPEC §3.11): drop transfer grace and R-49 replacement columns after all code paths stopped reading/writing them.
-- Guard trigger functions are recreated first so subsequent UPDATEs on `department_transfers` and `license_assignments` do not reference dropped columns.
-- No data backfill (D14-27); idempotent DROP IF EXISTS.

SET LOCAL lock_timeout = '5s';

-- 1. Recreate `department_transfers_guard()` from `20261113002000_personnel_transfer_superseded` without the 4 dropped columns
--    (`grace_ends_on`, `grace_reminder_on`, `reminded_at`, `superseded_by_case_id`) and without the superseded-reopen branch.
CREATE OR REPLACE FUNCTION department_transfers_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'department_transfers keeps its history (% rejected)', TG_OP
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD."status" = 'EFFECTIVE' AND OLD."closed_at" IS NULL THEN
    IF (to_jsonb(NEW) - 'snapshot_before' - 'snapshot_after'
          - 'closed_at' - 'closed_by_app_user_id' - 'closed_by_system')
       IS DISTINCT FROM
       (to_jsonb(OLD) - 'snapshot_before' - 'snapshot_after'
          - 'closed_at' - 'closed_by_app_user_id' - 'closed_by_system') THEN
      RAISE EXCEPTION 'a transfer that took effect changes only its snapshots and its closing'
        USING ERRCODE = 'restrict_violation';
    END IF;
    IF (OLD."snapshot_before" IS NOT NULL AND NEW."snapshot_before" IS DISTINCT FROM OLD."snapshot_before")
       OR (OLD."snapshot_after" IS NOT NULL AND NEW."snapshot_after" IS DISTINCT FROM OLD."snapshot_after") THEN
      RAISE EXCEPTION 'the snapshots of a transfer are written once'
        USING ERRCODE = 'restrict_violation';
    END IF;

    RETURN NEW;
  END IF;
  IF OLD."status" <> 'PENDING' THEN
    RAISE EXCEPTION 'a transfer that is %, cannot change again', OLD."status"
      USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW."employee_id" IS DISTINCT FROM OLD."employee_id"
     OR NEW."from_department_id" IS DISTINCT FROM OLD."from_department_id"
     OR NEW."to_department_id" IS DISTINCT FROM OLD."to_department_id"
     OR NEW."recorded_by_app_user_id" IS DISTINCT FROM OLD."recorded_by_app_user_id"
     OR NEW."recorded_by_ticket_id" IS DISTINCT FROM OLD."recorded_by_ticket_id"
     OR NEW."recorded_at" IS DISTINCT FROM OLD."recorded_at" THEN
    RAISE EXCEPTION 'who is moved, from where to where, and who recorded it never change'
      USING ERRCODE = 'restrict_violation';
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Recreate `license_assignment_reject_change()` from `20261203000300_w3_personal_rights_allocations` without `replaces_assignment_id`.
CREATE OR REPLACE FUNCTION "license_assignment_reject_change"() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A license assignment is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_immutable';
    END IF;

    IF (NEW."id", NEW."organization_id", NEW."kind", NEW."source", NEW."plan_id", NEW."subscription_id",
        NEW."employee_id", NEW."account_identifier", NEW."normalized_account_identifier", NEW."reason",
        NEW."cost_center_id", NEW."owning_department_id", NEW."valid_from", NEW."valid_from_basis", NEW."predecessor_id",
        NEW."baseline_import_id", NEW."created_by_app_user_id", NEW."created_at",
        NEW."personal_commitment_months", NEW."billing_anchor_on")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."kind", OLD."source", OLD."plan_id", OLD."subscription_id",
        OLD."employee_id", OLD."account_identifier", OLD."normalized_account_identifier", OLD."reason",
        OLD."cost_center_id", OLD."owning_department_id", OLD."valid_from", OLD."valid_from_basis", OLD."predecessor_id",
        OLD."baseline_import_id", OLD."created_by_app_user_id", OLD."created_at",
        OLD."personal_commitment_months", OLD."billing_anchor_on") THEN
        RAISE EXCEPTION 'Only when a license assignment ends and when it is expected to end may change'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_immutable';
    END IF;

    IF OLD."failed_at" IS NOT NULL
       AND (NEW."failed_at", NEW."cancelled_at", NEW."valid_until", NEW."expected_end_date")
           IS DISTINCT FROM (OLD."failed_at", OLD."cancelled_at", OLD."valid_until", OLD."expected_end_date") THEN
        RAISE EXCEPTION 'A license assignment that failed never changes again'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_failed_is_final';
    END IF;

    IF OLD."cancelled_at" IS NOT NULL
       AND (NEW."failed_at", NEW."cancelled_at", NEW."valid_until", NEW."expected_end_date")
           IS DISTINCT FROM (OLD."failed_at", OLD."cancelled_at", OLD."valid_until", OLD."expected_end_date") THEN
        RAISE EXCEPTION 'A license assignment that was cancelled never changes again'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_cancelled_is_final';
    END IF;

    IF OLD."failed_at" IS NULL AND NEW."failed_at" IS NOT NULL AND OLD."valid_until" IS NOT NULL THEN
        RAISE EXCEPTION 'Only an assignment that is still open can fail'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_failed_needs_open';
    END IF;

    IF OLD."cancelled_at" IS NULL AND NEW."cancelled_at" IS NOT NULL AND OLD."valid_until" IS NOT NULL THEN
        RAISE EXCEPTION 'Only an assignment that is still open can be cancelled'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_cancelled_needs_open';
    END IF;

    IF OLD."granted_on" IS NOT NULL AND NEW."granted_on" IS DISTINCT FROM OLD."granted_on" THEN
        RAISE EXCEPTION 'The day the task of the grant was completed is written once'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_granted_on_is_final';
    END IF;

    IF OLD."expected_end_date" IS NOT NULL AND NEW."expected_end_date" IS DISTINCT FROM OLD."expected_end_date"
       AND NOT (OLD."granted_on" IS NULL AND NEW."granted_on" IS NOT NULL AND NEW."expected_end_date" < OLD."expected_end_date") THEN
        RAISE EXCEPTION 'The day a license assignment is expected to end is not edited: a renewal is a new record'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_expected_end_is_final';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Drop constraints, foreign keys, indexes, and the 6 columns.
ALTER TABLE "department_transfers"
  DROP CONSTRAINT IF EXISTS "department_transfers_grace_check",
  DROP CONSTRAINT IF EXISTS "department_transfers_superseded_check",
  DROP CONSTRAINT IF EXISTS "department_transfers_superseded_by_case_id_fkey",
  DROP COLUMN IF EXISTS "grace_ends_on",
  DROP COLUMN IF EXISTS "grace_reminder_on",
  DROP COLUMN IF EXISTS "reminded_at",
  DROP COLUMN IF EXISTS "superseded_by_case_id";

DROP INDEX IF EXISTS "license_assignments_replaces_assignment_id_idx";

ALTER TABLE "license_assignments"
  DROP CONSTRAINT IF EXISTS "license_assignments_replaces_check",
  DROP CONSTRAINT IF EXISTS "license_assignments_replaces_assignment_id_fkey",
  DROP COLUMN IF EXISTS "replaces_assignment_id";

ALTER TABLE "access_requests"
  DROP CONSTRAINT IF EXISTS "access_requests_replaces_or_switch_check",
  DROP CONSTRAINT IF EXISTS "access_requests_replaces_assignment_check",
  DROP CONSTRAINT IF EXISTS "access_requests_replaces_assignment_id_fkey",
  DROP COLUMN IF EXISTS "replaces_assignment_id";
