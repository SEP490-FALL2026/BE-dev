-- SPEC 1.7 §4.3.6 (C, D12-3b, D13-33..D13-35, D13-72..D13-76):
-- Add access_requests.term_until_year_end + CHECK and backfill open legacy long-term records to 31/12/2026 (pinned Y = 2026).
-- Single transaction, roll-forward only (no down migration), idempotent on re-run.

SET LOCAL lock_timeout = '5s';

-- Guard: pinned calendar year Y = 2026; refuse if any organization's current year has passed 2026.
DO $$
DECLARE
  v_future_orgs integer;
BEGIN
  SELECT count(*) INTO v_future_orgs
    FROM organizations
   WHERE EXTRACT(YEAR FROM (now() AT TIME ZONE time_zone))::int > 2026;
  IF v_future_orgs > 0 THEN
    RAISE EXCEPTION 'Migration 20261231003000_requests_term_until_year_end is pinned to Y=2026; review before running after 2026.'
      USING ERRCODE = 'P0001';
  END IF;
END $$;

ALTER TABLE access_requests
  ADD COLUMN IF NOT EXISTS term_until_year_end boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'access_requests_term_until_year_end_needs_months'
  ) THEN
    ALTER TABLE access_requests
      ADD CONSTRAINT access_requests_term_until_year_end_needs_months
      CHECK (NOT term_until_year_end OR term_months IS NOT NULL);
  END IF;
END $$;

-- Capture affected open requests once at the start of the migration so re-runs never touch requests created later.
DROP TABLE IF EXISTS _d1_affected_requests;
CREATE TEMP TABLE _d1_affected_requests ON COMMIT DROP AS
SELECT
  r.id,
  r.type,
  r.submitted_at,
  o.time_zone
FROM access_requests r
JOIN plans p ON p.id = r.plan_id
JOIN organizations o ON o.id = r.organization_id
WHERE r.state NOT IN ('COMPLETED', 'REJECTED', 'IT_REJECTED', 'WITHDRAWN', 'CANCELLED', 'FAILED', 'DRAFT')
  AND r.type IN ('GRANT', 'GROUP_GRANT', 'RENEWAL')
  AND r.term_months IS NULL
  AND r.expected_end_date IS NULL
  AND r.plan_id IS NOT NULL
  AND p.provisioning_type IN ('K1', 'K2', 'K5')
  AND (p.provisioning_type <> 'K1' OR p.reference_commitment_months IS DISTINCT FROM 12);

DO $$
DECLARE
  v_ids text;
BEGIN
  SELECT string_agg(id::text, ', ' ORDER BY id) INTO v_ids FROM _d1_affected_requests;
  RAISE NOTICE 'd1-term-until-year-end affected_requests: %', COALESCE(v_ids, '(none)');
END $$;

-- 1. Running K1/K2 assignments with no expected_end_date (exclude K5, K4, machine accounts, K1 annual, ended/failed/cancelled).
DO $$
DECLARE
  v_ids text;
BEGIN
  WITH updated AS (
    UPDATE license_assignments a
       SET expected_end_date = DATE '2026-12-31'
      FROM plans p
     WHERE p.id = a.plan_id
       AND a.valid_until IS NULL
       AND a.failed_at IS NULL
       AND a.cancelled_at IS NULL
       AND a.expected_end_date IS NULL
       AND a.is_machine_account = false
       AND a.valid_from <= DATE '2026-12-31'
       AND p.provisioning_type IN ('K1', 'K2')
       AND a.personal_commitment_months IS DISTINCT FROM 12
    RETURNING a.id
  )
  SELECT string_agg(id::text, ', ' ORDER BY id) INTO v_ids FROM updated;
  RAISE NOTICE 'd1-term-until-year-end updated license_assignments: %', COALESCE(v_ids, '(none)');
END $$;

-- 2. Affected GRANT and GROUP_GRANT requests: set flag, compute term_months from submitted_at in org tz, zero next_year_amount_minor.
DO $$
DECLARE
  v_ids text;
BEGIN
  WITH updated AS (
    UPDATE access_requests r
       SET term_until_year_end = true,
           term_months = 13 - EXTRACT(MONTH FROM (r.submitted_at AT TIME ZONE a.time_zone))::int,
           next_year_amount_minor = CASE WHEN r.next_year_amount_minor IS NOT NULL THEN 0 ELSE NULL END
      FROM _d1_affected_requests a
     WHERE r.id = a.id
       AND a.type IN ('GRANT', 'GROUP_GRANT')
    RETURNING r.id
  )
  SELECT string_agg(id::text, ', ' ORDER BY id) INTO v_ids FROM updated;
  RAISE NOTICE 'd1-term-until-year-end updated GRANT/GROUP_GRANT access_requests: %', COALESCE(v_ids, '(none)');
END $$;

-- 3. Affected RENEWAL requests: backfill access_request_renewals.new_expected_end_date (disabling immutability trigger only for the UPDATE) and access_requests.
ALTER TABLE access_request_renewals DISABLE TRIGGER access_request_renewals_immutable;

DO $$
DECLARE
  v_ids text;
BEGIN
  WITH updated_renewals AS (
    UPDATE access_request_renewals rn
       SET new_expected_end_date = make_date(EXTRACT(YEAR FROM (rn.previous_expected_end_date + 1))::int, 12, 31)
      FROM _d1_affected_requests a
     WHERE rn.request_id = a.id
       AND a.type = 'RENEWAL'
       AND rn.new_expected_end_date IS NULL
       AND rn.successor_assignment_id IS NULL
    RETURNING rn.request_id, rn.previous_expected_end_date
  ),
  updated_requests AS (
    UPDATE access_requests r
       SET term_until_year_end = true,
           term_months = 13 - EXTRACT(MONTH FROM (ur.previous_expected_end_date + 1))::int,
           next_year_amount_minor = CASE WHEN r.next_year_amount_minor IS NOT NULL THEN 0 ELSE NULL END
      FROM updated_renewals ur
     WHERE r.id = ur.request_id
    RETURNING r.id
  )
  SELECT string_agg(id::text, ', ' ORDER BY id) INTO v_ids FROM updated_requests;
  RAISE NOTICE 'd1-term-until-year-end updated RENEWAL access_requests: %', COALESCE(v_ids, '(none)');
END $$;

ALTER TABLE access_request_renewals ENABLE TRIGGER access_request_renewals_immutable;

-- 4. Delete unheld 2027 group line amounts for affected requests (disabling no_change trigger only for the DELETE; never touch access_request_lines).
ALTER TABLE access_request_line_amounts DISABLE TRIGGER access_request_line_amounts_no_change;

DO $$
DECLARE
  v_ids text;
BEGIN
  WITH deleted AS (
    DELETE FROM access_request_line_amounts la
     WHERE la.held = false
       AND la.budget_year = 2027
       AND la.request_id IN (SELECT id FROM _d1_affected_requests)
    RETURNING la.request_id
  )
  SELECT string_agg(DISTINCT request_id::text, ', ' ORDER BY request_id::text) INTO v_ids FROM deleted;
  RAISE NOTICE 'd1-term-until-year-end deleted 2027 line_amounts for requests: %', COALESCE(v_ids, '(none)');
END $$;

ALTER TABLE access_request_line_amounts ENABLE TRIGGER access_request_line_amounts_no_change;
