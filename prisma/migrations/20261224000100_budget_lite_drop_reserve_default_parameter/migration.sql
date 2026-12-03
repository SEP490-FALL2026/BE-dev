-- Finance types the reserve of a department as an amount (budget-lite H1, Owner 03/12): the default share no longer exists and nothing reads it.
-- Every open value is closed, not deleted. Only data changes. Running it again closes nothing more.
DO $$
DECLARE other_than_default INTEGER;
BEGIN
    SELECT count(*) INTO other_than_default FROM "parameter_values"
     WHERE "valid_to" IS NULL AND "key" = 'BUDGET_RESERVE_DEFAULT_PERCENT' AND "value" <> '10'::jsonb;
    IF other_than_default > 0 THEN
        RAISE NOTICE 'BUDGET_RESERVE_DEFAULT_PERCENT: % open value(s) other than the default are closed.', other_than_default;
    END IF;
END $$;
UPDATE "parameter_values" SET "valid_to" = GREATEST(CURRENT_TIMESTAMP, "valid_from")
 WHERE "key" = 'BUDGET_RESERVE_DEFAULT_PERCENT' AND "valid_to" IS NULL;
