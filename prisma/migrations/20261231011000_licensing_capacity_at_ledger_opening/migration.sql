-- D23-13: also measure an assignment at the day its subscription line changes from period capacity to ledger capacity.
CREATE OR REPLACE FUNCTION "license_assignment_check_capacity"() RETURNS trigger AS $$
DECLARE
    period_seats INTEGER;
    peak BIGINT;
    line RECORD;
    unknown BOOLEAN;
    plan_type "ProvisioningType";
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'The seats of a subscription are counted under READ COMMITTED only'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_capacity_isolation';
    END IF;

    SELECT p."provisioning_type" INTO plan_type FROM "plans" p WHERE p."id" = NEW."plan_id";
    IF plan_type = 'K4' THEN
        RETURN NULL;
    END IF;

    SELECT l."id", l."ledger_opened_on" INTO line
      FROM "subscription_lines" l
     WHERE l."subscription_id" = NEW."subscription_id" AND l."plan_id" = NEW."plan_id"
       FOR UPDATE;

    IF NOT FOUND THEN
        SELECT s."purchased_quantity" INTO period_seats FROM "subscriptions" s WHERE s."id" = NEW."subscription_id" FOR UPDATE;
        IF period_seats IS NULL THEN
            RAISE EXCEPTION 'The number of seats of the subscription is not known'
                USING ERRCODE = '23514', CONSTRAINT = 'license_assignments_seat_capacity';
        END IF;

        SELECT COALESCE(MAX(per_day."occupied"), 0) INTO peak FROM (
            SELECT (
                SELECT count(*) FROM "license_assignments" b
                 WHERE b."subscription_id" = NEW."subscription_id"
                   AND b."valid_from" <= d."day"
                   AND (b."valid_until" IS NULL OR d."day" < b."valid_until")
            ) AS "occupied"
            FROM (
                SELECT NEW."valid_from" AS "day"
                UNION
                SELECT a."valid_from"
                  FROM "license_assignments" a
                 WHERE a."subscription_id" = NEW."subscription_id"
                   AND a."valid_from" > NEW."valid_from"
                   AND (NEW."valid_until" IS NULL OR a."valid_from" < NEW."valid_until")
            ) d
        ) per_day;

        IF peak > period_seats THEN
            RAISE EXCEPTION 'The seats of the subscription are all taken: % assignments for % seats', peak, period_seats
                USING ERRCODE = '23514', CONSTRAINT = 'license_assignments_seat_capacity';
        END IF;
        RETURN NULL;
    END IF;

    SELECT s."purchased_quantity" INTO period_seats FROM "subscriptions" s WHERE s."id" = NEW."subscription_id";

    SELECT COALESCE(MAX(per_day."occupied" - per_day."seats"), 0), COALESCE(bool_or(per_day."seats" IS NULL), false)
      INTO peak, unknown
      FROM (
        SELECT (
                SELECT count(*) FROM "license_assignments" b
                 WHERE b."subscription_id" = NEW."subscription_id" AND b."plan_id" = NEW."plan_id"
                   AND b."valid_from" <= d."day"
                   AND (b."valid_until" IS NULL OR d."day" < b."valid_until")
               ) + "emergency_seats_on"(NEW."subscription_id", NEW."plan_id", d."day") AS "occupied",
               CASE WHEN line."ledger_opened_on" IS NOT NULL AND line."ledger_opened_on" <= d."day"
                    THEN (SELECT COALESCE(sum(c."delta"), 0) FROM "seat_changes" c
                           WHERE c."subscription_line_id" = line."id" AND c."effective_on" <= d."day")
                    ELSE period_seats END AS "seats"
          FROM (
            SELECT NEW."valid_from" AS "day"
            UNION
            SELECT a."valid_from"
              FROM "license_assignments" a
             WHERE a."subscription_id" = NEW."subscription_id" AND a."plan_id" = NEW."plan_id"
               AND a."valid_from" > NEW."valid_from"
               AND (NEW."valid_until" IS NULL OR a."valid_from" < NEW."valid_until")
            UNION
            SELECT e."valid_from" FROM "workspace_emergency_seats" e
             WHERE e."subscription_id" = NEW."subscription_id" AND e."plan_id" = NEW."plan_id"
               AND e."valid_from" > NEW."valid_from"
               AND (NEW."valid_until" IS NULL OR e."valid_from" < NEW."valid_until")
            UNION
            SELECT line."ledger_opened_on"
             WHERE line."ledger_opened_on" > NEW."valid_from"
               AND (NEW."valid_until" IS NULL OR line."ledger_opened_on" < NEW."valid_until")
            UNION
            SELECT c."effective_on" FROM "seat_changes" c
             WHERE c."subscription_line_id" = line."id" AND c."effective_on" > NEW."valid_from"
               AND (NEW."valid_until" IS NULL OR c."effective_on" < NEW."valid_until")
          ) d
      ) per_day;

    IF unknown THEN
        RAISE EXCEPTION 'The number of seats of the subscription is not known'
            USING ERRCODE = '23514', CONSTRAINT = 'license_assignments_seat_capacity';
    END IF;
    IF peak > 0 THEN
        RAISE EXCEPTION 'The seats of the subscription are all taken: % assignments over the seats', peak
            USING ERRCODE = '23514', CONSTRAINT = 'license_assignments_seat_capacity';
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
