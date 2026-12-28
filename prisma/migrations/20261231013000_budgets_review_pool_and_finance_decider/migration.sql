-- Preserve unknown breakdowns for snapshots already on disk.
BEGIN;

ALTER TABLE budget_review_periods
    ADD COLUMN shared_pool_role_right_minor BIGINT,
    ADD COLUMN shared_pool_unplaced_minor BIGINT,
    ADD COLUMN shared_pool_emergency_minor BIGINT,
    ADD CONSTRAINT budget_review_periods_pool_breakdown_nonnegative CHECK (
        shared_pool_role_right_minor >= 0
        AND shared_pool_unplaced_minor >= 0
        AND shared_pool_emergency_minor >= 0
    );

CREATE OR REPLACE FUNCTION budget_review_periods_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  rank_old integer;
  rank_new integer;
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'budget_review_periods keeps its picture (% rejected)', TG_OP USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.state = 'SIGNED' THEN
    RAISE EXCEPTION 'a signed review period does not change again (UPDATE rejected)' USING ERRCODE = 'restrict_violation';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.organization_id IS DISTINCT FROM OLD.organization_id OR NEW.year IS DISTINCT FROM OLD.year
     OR NEW.month IS DISTINCT FROM OLD.month OR NEW.kind IS DISTINCT FROM OLD.kind OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.snapshot_by_employee_id IS DISTINCT FROM OLD.snapshot_by_employee_id OR NEW.snapshot_at IS DISTINCT FROM OLD.snapshot_at
     OR NEW.company_spent_minor IS DISTINCT FROM OLD.company_spent_minor
     OR NEW.shared_pool_unallocated_minor IS DISTINCT FROM OLD.shared_pool_unallocated_minor
     OR NEW.shared_pool_reserve_minor IS DISTINCT FROM OLD.shared_pool_reserve_minor
     OR NEW.annual_ceiling_minor IS DISTINCT FROM OLD.annual_ceiling_minor
     OR NEW.shared_pool_idle_minor IS DISTINCT FROM OLD.shared_pool_idle_minor
     OR NEW.shared_pool_role_right_minor IS DISTINCT FROM OLD.shared_pool_role_right_minor
     OR NEW.shared_pool_unplaced_minor IS DISTINCT FROM OLD.shared_pool_unplaced_minor
     OR NEW.shared_pool_emergency_minor IS DISTINCT FROM OLD.shared_pool_emergency_minor
     OR NEW.shared_pool_device_lot_minor IS DISTINCT FROM OLD.shared_pool_device_lot_minor
     OR NEW.shared_pool_replacement_minor IS DISTINCT FROM OLD.shared_pool_replacement_minor
     OR NEW.shared_pool_variance_minor IS DISTINCT FROM OLD.shared_pool_variance_minor
     OR NEW.shared_pool_variance_in_review_minor IS DISTINCT FROM OLD.shared_pool_variance_in_review_minor THEN
    RAISE EXCEPTION 'the figures of a review period are a picture and never change (UPDATE rejected)' USING ERRCODE = 'restrict_violation';
  END IF;
  rank_old := CASE OLD.state WHEN 'SNAPSHOT' THEN 1 WHEN 'AWAITING_EXPLANATIONS' THEN 2 ELSE 3 END;
  rank_new := CASE NEW.state WHEN 'SNAPSHOT' THEN 1 WHEN 'AWAITING_EXPLANATIONS' THEN 2 ELSE 3 END;
  IF rank_new < rank_old THEN
    RAISE EXCEPTION 'a review period moves forward only (UPDATE rejected)' USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE budget_version_decisions
    DROP CONSTRAINT budget_version_decisions_role_check,
    ADD CONSTRAINT budget_version_decisions_role_check CHECK (
        decider_role IN ('SPENDING_APPROVER', 'CONFLICT_SUBSTITUTE', 'FINANCE')
    );

-- The audit event carries the actor's roles at confirmation time.
-- The account join is solely for matching the employee recorded on the decision.
ALTER TABLE budget_version_decisions DISABLE TRIGGER budget_version_decisions_no_update_delete;
DO $$
DECLARE
    corrected bigint;
    without_proof bigint;
BEGIN
    WITH candidates AS (
        SELECT d.id, EXISTS (
            SELECT 1
            FROM audit_events e
            JOIN app_users u
              ON u.id = e.actor_app_user_id
             AND u.organization_id = e.organization_id
            WHERE e.organization_id = a.organization_id
              AND e.action = 'BUDGET_ADJUSTMENT.TRANSFERRED'
              AND e.resource_type = 'BUDGET_ADJUSTMENT'
              AND e.resource_id = a.id::text
              AND e.actor_kind = 'USER'
              AND 'FINANCE' = ANY(e.actor_roles)
              AND u.employee_id = d.decided_by_employee_id
              AND e."after"->>'createdVersionId' = d.version_id::text
        ) AS proven
        FROM budget_version_decisions d
        JOIN budget_adjustments a
          ON a.organization_id = d.organization_id
         AND a.created_version_id = d.version_id
         AND a.decided_by_employee_id = d.decided_by_employee_id
        WHERE d.decider_role = 'SPENDING_APPROVER'
          AND d.decision = 'APPROVED'
          AND a.state = 'APPROVED'
    ), changed AS (
        UPDATE budget_version_decisions d
        SET decider_role = 'FINANCE'
        FROM candidates c
        WHERE d.id = c.id AND c.proven
        RETURNING d.id
    )
    SELECT (SELECT count(*) FROM changed),
           (SELECT count(DISTINCT id) FROM candidates WHERE NOT proven)
      INTO corrected, without_proof;

    RAISE NOTICE 'Finance adjustment decisions corrected: %, without audit proof: %', corrected, without_proof;
END;
$$;
ALTER TABLE budget_version_decisions ENABLE TRIGGER budget_version_decisions_no_update_delete;

COMMIT;
