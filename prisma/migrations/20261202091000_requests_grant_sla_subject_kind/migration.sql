-- Grant SLA reminders (`TC-1007`, `FR-8.2`, `FR-2.5`, `QĐ-94j`): add `GRANT` to `SlaSubjectKind`.
-- Not reversible (`ALTER TYPE ... ADD VALUE`, DB-05). `step_sla_reminders_kind_check` already allows
-- `step_kind IS NULL` whenever `subject_kind <> 'STEP'`.

ALTER TYPE "SlaSubjectKind" ADD VALUE 'GRANT';
