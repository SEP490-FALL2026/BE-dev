-- A version that waits to be issued is still the version in work of its Cost Center and year: no second one is built beside it.
DROP INDEX IF EXISTS "budget_versions_in_flight_key";
CREATE UNIQUE INDEX "budget_versions_in_flight_key" ON "budget_versions"("cost_center_id", "year")
    WHERE "state" IN ('DRAFT', 'SENT', 'CHANGES_REQUESTED', 'APPROVED_AWAITING_ISSUE') AND "detached_at" IS NULL;
