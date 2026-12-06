-- Allow a NEED step ended NOT_REQUIRED after submission (`endNeedStepNotRequired`, I-1) to record `decided_at`
-- while keeping steps born NOT_REQUIRED at submission with `decided_at IS NULL`.
ALTER TABLE "access_request_steps" DROP CONSTRAINT "access_request_steps_holder_check";
ALTER TABLE "access_request_steps" ADD CONSTRAINT "access_request_steps_holder_check" CHECK (
  (state = 'PENDING' AND assignee_employee_id IS NOT NULL AND assigned_at IS NOT NULL AND waiting_reason IS NULL AND decided_at IS NULL)
  OR (state = 'WAITING' AND assignee_employee_id IS NULL AND assigned_at IS NULL AND waiting_reason IS NOT NULL AND decided_at IS NULL)
  OR (state IN ('APPROVED','REJECTED','COMPLETED') AND assignee_employee_id IS NOT NULL AND assigned_at IS NOT NULL AND waiting_reason IS NULL AND decided_at IS NOT NULL)
  OR (state = 'CLOSED' AND (assignee_employee_id IS NULL) = (assigned_at IS NULL) AND waiting_reason IS NULL AND decided_at IS NOT NULL)
  OR (state = 'NOT_REQUIRED' AND kind = 'NEED' AND assignee_employee_id IS NULL AND assigned_at IS NULL AND waiting_reason IS NULL)
);
