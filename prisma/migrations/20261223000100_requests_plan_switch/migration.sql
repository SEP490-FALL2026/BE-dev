-- Plan switch (SPEC 2.2 §3.2, §6): a GRANT request that replaces an open right of another K1/K2 plan of the same application
-- names the old right in `switch_from_assignment_id` (separate from R-49 `replaces_assignment_id`). Expand-only, safe to run twice.

ALTER TABLE "access_requests" ADD COLUMN IF NOT EXISTS "switch_from_assignment_id" UUID;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'access_requests_switch_from_assignment_id_fkey') THEN
    ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_switch_from_assignment_id_fkey"
      FOREIGN KEY ("switch_from_assignment_id") REFERENCES "license_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS "access_requests_switch_from_assignment_id_idx" ON "access_requests"("switch_from_assignment_id");

ALTER TABLE "access_requests" DROP CONSTRAINT IF EXISTS "access_requests_replaces_or_switch_check";
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_replaces_or_switch_check" CHECK (
  num_nonnulls("replaces_assignment_id", "switch_from_assignment_id") <= 1
);

ALTER TABLE "access_requests" DROP CONSTRAINT IF EXISTS "access_requests_switch_from_grant_only_check";
ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_switch_from_grant_only_check" CHECK (
  "switch_from_assignment_id" IS NULL OR "type" = 'GRANT'
);
