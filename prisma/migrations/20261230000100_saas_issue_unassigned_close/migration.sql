-- QĐ-108h: allow the hourly sweep to auto-close an unassigned NEW SaaS issue when its right ends
-- or its reporter terminates, while still preventing unassigned rows from entering IN_PROGRESS,
-- WAITING_*, RESOLVED, or DUPLICATE.

ALTER TABLE "saas_issues"
  DROP CONSTRAINT "saas_issues_assignee_when_handled";

ALTER TABLE "saas_issues"
  ADD CONSTRAINT "saas_issues_assignee_when_handled"
  CHECK ("assigned_it_admin_employee_id" IS NOT NULL OR "state" IN ('NEW', 'CLOSED'));
