BEGIN;

SET LOCAL lock_timeout = '5s';

-- 1. Link a pending/completed in-place plan switch seat to the source seat on the same subscription (SPEC-S 2.0 §3).
ALTER TABLE "license_assignments"
    ADD COLUMN "switch_source_assignment_id" UUID,
    ADD CONSTRAINT "license_assignments_switch_source_assignment_id_fkey"
        FOREIGN KEY ("switch_source_assignment_id") REFERENCES "license_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "license_assignments_switch_source_check" CHECK (
        "switch_source_assignment_id" IS NULL OR (
            "kind" = 'PERSONAL'
            AND "source" = 'REQUEST'
            AND "subscription_id" IS NOT NULL
            AND "switch_source_assignment_id" <> "id"
            AND ("granted_on" IS NULL OR "granted_on" >= "valid_from")
            AND ("granted_on" IS NULL OR "valid_until" IS NULL OR "valid_until" >= "granted_on")
        )
    );

CREATE INDEX "license_assignments_switch_source_assignment_id_idx"
    ON "license_assignments"("switch_source_assignment_id");

CREATE UNIQUE INDEX "license_assignments_one_pending_switch"
    ON "license_assignments"("switch_source_assignment_id")
    WHERE "switch_source_assignment_id" IS NOT NULL AND "granted_on" IS NULL AND "valid_until" IS NULL;

-- 2. Immutability guard: copy M2 (20261231010500_licensing_role_right_flag) verbatim and add switch_source_assignment_id.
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
        NEW."personal_commitment_months", NEW."billing_anchor_on",
        NEW."role_right", NEW."role_right_origin_id", NEW."role_right_lot_id",
        NEW."switch_source_assignment_id")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."kind", OLD."source", OLD."plan_id", OLD."subscription_id",
        OLD."employee_id", OLD."account_identifier", OLD."normalized_account_identifier", OLD."reason",
        OLD."cost_center_id", OLD."owning_department_id", OLD."valid_from", OLD."valid_from_basis", OLD."predecessor_id",
        OLD."baseline_import_id", OLD."created_by_app_user_id", OLD."created_at",
        OLD."personal_commitment_months", OLD."billing_anchor_on",
        OLD."role_right", OLD."role_right_origin_id", OLD."role_right_lot_id",
        OLD."switch_source_assignment_id") THEN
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

-- 3. Rebuild EXCLUDE constraints in exact creation order (personal_no_overlap before identifier_no_overlap)
-- so a pending in-place switch row does not block while granted_on IS NULL, and enforces overlap from granted_on once completed.
ALTER TABLE "license_assignments" DROP CONSTRAINT "license_assignments_personal_no_overlap";
ALTER TABLE "license_assignments"
    ADD CONSTRAINT "license_assignments_personal_no_overlap"
    EXCLUDE USING gist (
        (COALESCE("subscription_id", "plan_id")) WITH =,
        "employee_id" WITH =,
        daterange(
            CASE WHEN "switch_source_assignment_id" IS NULL THEN "valid_from" ELSE "granted_on" END,
            "valid_until",
            '[)'
        ) WITH &&
    ) WHERE ("kind" = 'PERSONAL' AND NOT "is_machine_account" AND ("switch_source_assignment_id" IS NULL OR "granted_on" IS NOT NULL));

ALTER TABLE "license_assignments" DROP CONSTRAINT "license_assignments_identifier_no_overlap";
ALTER TABLE "license_assignments"
    ADD CONSTRAINT "license_assignments_identifier_no_overlap"
    EXCLUDE USING gist (
        (COALESCE("subscription_id", "plan_id")) WITH =,
        "normalized_account_identifier" WITH =,
        daterange(
            CASE WHEN "switch_source_assignment_id" IS NULL THEN "valid_from" ELSE "granted_on" END,
            "valid_until",
            '[)'
        ) WITH &&
    ) WHERE ("switch_source_assignment_id" IS NULL OR "granted_on" IS NOT NULL);

-- 4. Append-only durable trace of completed in-place plan switches (case (i)).
CREATE TABLE "license_assignment_in_place_switches" (
    "grant_task_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "source_assignment_id" UUID NOT NULL,
    "new_assignment_id" UUID NOT NULL,
    "ended_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "license_assignment_in_place_switches_pkey" PRIMARY KEY ("grant_task_id")
);

CREATE UNIQUE INDEX "license_assignment_in_place_switches_new_assignment_id_key"
    ON "license_assignment_in_place_switches"("new_assignment_id");

CREATE INDEX "license_assignment_in_place_switches_org_ended_idx"
    ON "license_assignment_in_place_switches"("organization_id", "ended_on");

ALTER TABLE "license_assignment_in_place_switches"
    ADD CONSTRAINT "license_assignment_in_place_switches_grant_task_id_fkey"
        FOREIGN KEY ("grant_task_id") REFERENCES "provisioning_tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "license_assignment_in_place_switches_organization_id_fkey"
        FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "license_assignment_in_place_switches_source_assignment_id_fkey"
        FOREIGN KEY ("source_assignment_id") REFERENCES "license_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "license_assignment_in_place_switches_new_assignment_id_fkey"
        FOREIGN KEY ("new_assignment_id") REFERENCES "license_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
