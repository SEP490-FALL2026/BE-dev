SET LOCAL lock_timeout = '5s';

-- Allow device_return_tasks to belong to either an offboarding case or a department transfer (SPEC 0.5 §3.7).
-- `transfer_id` is stored as a value without a foreign key across module boundaries, matching `offboarding_case_id`.
ALTER TABLE "device_return_tasks"
  ALTER COLUMN "offboarding_case_id" DROP NOT NULL,
  ADD COLUMN "transfer_id" UUID;

CREATE INDEX "device_return_tasks_transfer_id_idx" ON "device_return_tasks"("transfer_id");

ALTER TABLE "device_return_tasks"
  ADD CONSTRAINT "device_return_tasks_one_owner" CHECK (
    ("offboarding_case_id" IS NULL) <> ("transfer_id" IS NULL)
  );

-- Recreated from 20261124134500_device_return_tasks_guard_open_columns with `transfer_id` added to immutable identity columns.
CREATE OR REPLACE FUNCTION device_return_tasks_guard() RETURNS trigger AS $$ BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'A job of taking a machine back is never deleted'
     USING ERRCODE = '55000', CONSTRAINT = 'device_return_tasks_kept'; END IF;
  IF (NEW.id, NEW.organization_id, NEW.device_id, NEW.registration_id, NEW.employee_id, NEW.offboarding_case_id, NEW.transfer_id, NEW.department_id, NEW.created_at)
     IS DISTINCT FROM (OLD.id, OLD.organization_id, OLD.device_id, OLD.registration_id, OLD.employee_id, OLD.offboarding_case_id, OLD.transfer_id, OLD.department_id, OLD.created_at)
  THEN RAISE EXCEPTION 'A job of taking a machine back keeps what it is about'
     USING ERRCODE = '55000', CONSTRAINT = 'device_return_tasks_identity_fixed'; END IF;
  IF OLD.state <> 'OPEN' AND ROW(NEW.*) IS DISTINCT FROM ROW(OLD.*)
  THEN RAISE EXCEPTION 'A job of taking a machine back that was closed does not change any more'
     USING ERRCODE = '55000', CONSTRAINT = 'device_return_tasks_closed_fixed'; END IF;
  IF OLD.state = 'OPEN' AND NEW.state = 'OPEN'
     AND (NEW.condition_on_receipt, NEW.software_removal, NEW.software_removal_note, NEW.outcome_note, NEW.handled_by_app_user_id, NEW.handled_at)
         IS DISTINCT FROM (OLD.condition_on_receipt, OLD.software_removal, OLD.software_removal_note, OLD.outcome_note, OLD.handled_by_app_user_id, OLD.handled_at)
  THEN RAISE EXCEPTION 'A job of taking a machine back that is open only moves its due date and reminder day'
     USING ERRCODE = '55000', CONSTRAINT = 'device_return_tasks_open_fixed'; END IF;
  RETURN NEW; END; $$ LANGUAGE plpgsql;
