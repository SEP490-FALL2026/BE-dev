CREATE TABLE "workspace_emergency_seats" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "workspace_id" UUID NOT NULL REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "subscription_line_id" UUID NOT NULL REFERENCES "subscription_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "subscription_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_until" DATE,
    "end_reason" "EmergencySeatEndReason",
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "ended_at" TIMESTAMPTZ(6),
    CONSTRAINT "workspace_emergency_seats_dates_check" CHECK ("valid_until" IS NULL OR "valid_until" >= "valid_from"),
    CONSTRAINT "workspace_emergency_seats_reason_check" CHECK (("valid_until" IS NULL) = ("end_reason" IS NULL)),
    CONSTRAINT "workspace_emergency_seats_ended_at_check" CHECK (("ended_at" IS NULL) = ("valid_until" IS NULL)),
    CONSTRAINT "workspace_emergency_seats_no_overlap" EXCLUDE USING gist (
        "workspace_id" WITH =, daterange("valid_from", "valid_until", '[)') WITH &&
    )
);

CREATE INDEX "workspace_emergency_seats_pair_from_idx"
    ON "workspace_emergency_seats" ("subscription_id", "plan_id", "valid_from");
CREATE INDEX "workspace_emergency_seats_subscription_line_id_valid_from_idx"
    ON "workspace_emergency_seats" ("subscription_line_id", "valid_from");

CREATE FUNCTION "workspace_emergency_seats_before_insert"() RETURNS trigger AS $$
DECLARE
    line RECORD;
    plan_type "ProvisioningType";
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'Emergency seats are counted under READ COMMITTED only'
            USING ERRCODE = '55000', CONSTRAINT = 'workspace_emergency_seats_capacity_isolation';
    END IF;

    SELECT l."subscription_id", l."plan_id", l."organization_id", l."workspace_id"
      INTO line FROM "subscription_lines" l WHERE l."id" = NEW."subscription_line_id" FOR UPDATE;
    IF NOT FOUND THEN
        RETURN NEW; -- The foreign key reports a missing line.
    END IF;
    IF ROW(NEW."subscription_id", NEW."plan_id", NEW."organization_id", NEW."workspace_id") IS DISTINCT FROM
       ROW(line."subscription_id", line."plan_id", line."organization_id", line."workspace_id") THEN
        RAISE EXCEPTION 'Emergency seat and subscription line do not match'
            USING ERRCODE = '23514', CONSTRAINT = 'workspace_emergency_seats_line_mismatch';
    END IF;

    SELECT p."provisioning_type" INTO plan_type FROM "plans" p WHERE p."id" = line."plan_id";
    IF plan_type IS DISTINCT FROM 'K2' THEN
        RAISE EXCEPTION 'Emergency seats require a K2 line'
            USING ERRCODE = '23514', CONSTRAINT = 'workspace_emergency_seats_k2_only';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "workspace_emergency_seats_before_insert" BEFORE INSERT ON "workspace_emergency_seats"
    FOR EACH ROW EXECUTE FUNCTION "workspace_emergency_seats_before_insert"();

CREATE FUNCTION "workspace_emergency_seats_immutable"() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW IS NOT DISTINCT FROM OLD THEN
            RETURN NEW;
        END IF;
        IF ROW(NEW."id", NEW."organization_id", NEW."workspace_id", NEW."subscription_line_id",
               NEW."subscription_id", NEW."plan_id", NEW."valid_from", NEW."created_at") IS NOT DISTINCT FROM
           ROW(OLD."id", OLD."organization_id", OLD."workspace_id", OLD."subscription_line_id",
               OLD."subscription_id", OLD."plan_id", OLD."valid_from", OLD."created_at")
           AND NEW."valid_until" >= NEW."valid_from" THEN
            IF (OLD."valid_until" IS NULL AND NEW."end_reason" IS NOT NULL AND NEW."ended_at" IS NOT NULL)
               OR (NEW."valid_until" < OLD."valid_until"
                   AND NEW."end_reason" IS NOT DISTINCT FROM OLD."end_reason"
                   AND NEW."ended_at" IS NOT DISTINCT FROM OLD."ended_at") THEN
                RETURN NEW;
            END IF;
        END IF;
    END IF;
    RAISE EXCEPTION 'Emergency seat intervals may only be ended or shortened'
        USING ERRCODE = '23514', CONSTRAINT = 'workspace_emergency_seats_immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "workspace_emergency_seats_immutable" BEFORE UPDATE OR DELETE ON "workspace_emergency_seats"
    FOR EACH ROW EXECUTE FUNCTION "workspace_emergency_seats_immutable"();

CREATE FUNCTION "workspace_emergency_seat_check_flag"() RETURNS trigger AS $$
DECLARE
    affected_workspace_id UUID;
BEGIN
    IF TG_TABLE_NAME = 'workspaces' THEN
        affected_workspace_id := NEW."id";
    ELSE
        affected_workspace_id := NEW."workspace_id";
    END IF;
    IF EXISTS (
        SELECT 1 FROM "workspace_emergency_seats" e JOIN "workspaces" w ON w."id" = e."workspace_id"
         WHERE e."workspace_id" = affected_workspace_id AND e."valid_until" IS NULL
           AND (w."emergency_occupies_seat" IS NOT TRUE OR w."emergency_identity" IS NULL)
    ) THEN
        RAISE EXCEPTION 'An open emergency seat requires the workspace emergency account and its seat flag'
            USING ERRCODE = '23514', CONSTRAINT = 'workspace_emergency_seat_flag';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "workspace_emergency_seat_flag_on_workspace" AFTER UPDATE ON "workspaces"
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "workspace_emergency_seat_check_flag"();
CREATE CONSTRAINT TRIGGER "workspace_emergency_seat_flag_on_interval" AFTER INSERT ON "workspace_emergency_seats"
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "workspace_emergency_seat_check_flag"();

CREATE FUNCTION "emergency_seats_on"(p_subscription_id UUID, p_plan_id UUID, p_day DATE) RETURNS BIGINT
    LANGUAGE sql STABLE AS $$
    SELECT count(*) FROM "workspace_emergency_seats" e
     WHERE e."subscription_id" = p_subscription_id AND e."plan_id" = p_plan_id
       AND e."valid_from" <= p_day AND (e."valid_until" IS NULL OR p_day < e."valid_until");
$$;

CREATE FUNCTION "emergency_seat_start_days"(p_subscription_ids UUID[], p_from DATE)
    RETURNS TABLE(subscription_id UUID, plan_id UUID, day DATE) LANGUAGE sql STABLE AS $$
    SELECT e."subscription_id", e."plan_id", GREATEST(e."valid_from", p_from)
      FROM "workspace_emergency_seats" e
     WHERE e."subscription_id" = ANY(p_subscription_ids)
       AND (e."valid_until" IS NULL OR e."valid_until" > GREATEST(e."valid_from", p_from));
$$;

CREATE FUNCTION "emergency_seat_line_fits"(p_line_id UUID, p_from DATE, p_until DATE, p_extra INTEGER)
    RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
    WITH line AS (
        SELECT l."id", l."subscription_id", l."plan_id", l."ledger_opened_on", s."purchased_quantity"
          FROM "subscription_lines" l JOIN "subscriptions" s ON s."id" = l."subscription_id"
         WHERE l."id" = p_line_id
    ), boundaries AS (
        -- Opening the ledger can change capacity before its first entry (GAP-1).
        SELECT l."ledger_opened_on" AS day FROM line l
        UNION
        SELECT a."valid_from" FROM "license_assignments" a JOIN line l
          ON a."subscription_id" = l."subscription_id" AND a."plan_id" = l."plan_id"
        UNION
        SELECT e."valid_from" FROM "workspace_emergency_seats" e WHERE e."subscription_line_id" = p_line_id
        UNION
        SELECT c."effective_on" FROM "seat_changes" c WHERE c."subscription_line_id" = p_line_id
    ), days AS (
        SELECT p_from AS day
        UNION
        SELECT b.day FROM boundaries b WHERE b.day > p_from AND (p_until IS NULL OR b.day < p_until)
    ), capacity AS (
        SELECT d.day, l."subscription_id", l."plan_id",
               CASE WHEN l."ledger_opened_on" IS NOT NULL AND l."ledger_opened_on" <= d.day
                    THEN (SELECT COALESCE(sum(c."delta"), 0) FROM "seat_changes" c
                           WHERE c."subscription_line_id" = l."id" AND c."effective_on" <= d.day)
                    ELSE l."purchased_quantity" END AS seats
          FROM line l CROSS JOIN days d
    )
    SELECT COALESCE(bool_and(c.seats IS NOT NULL AND c.seats >= p_extra
        + "emergency_seats_on"(c."subscription_id", c."plan_id", c.day)
        + (SELECT count(*) FROM "license_assignments" a
            WHERE a."subscription_id" = c."subscription_id" AND a."plan_id" = c."plan_id"
              AND a."valid_from" <= c.day AND (a."valid_until" IS NULL OR c.day < a."valid_until"))), false)
      FROM capacity c;
$$;

CREATE FUNCTION "workspace_emergency_seat_check_capacity"() RETURNS trigger AS $$
BEGIN
    IF NOT "emergency_seat_line_fits"(NEW."subscription_line_id", NEW."valid_from", NEW."valid_until", 0) THEN
        RAISE EXCEPTION 'The subscription line has no capacity for the emergency seat interval'
            USING ERRCODE = '23514', CONSTRAINT = 'workspace_emergency_seats_capacity';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "workspace_emergency_seat_check_capacity" AFTER INSERT ON "workspace_emergency_seats"
    FOR EACH ROW WHEN (NEW."valid_until" IS DISTINCT FROM NEW."valid_from")
    EXECUTE FUNCTION "workspace_emergency_seat_check_capacity"();

-- S1: the existing assignment capacity check also counts emergency seats on the line.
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

-- S2: ledger reductions also check future starts of emergency seats on the line.
CREATE OR REPLACE FUNCTION "seat_changes_check_capacity"() RETURNS trigger AS $$
DECLARE
    line RECORD;
    bad_day DATE;
BEGIN
    IF current_setting('transaction_isolation') <> 'read committed' THEN
        RAISE EXCEPTION 'The seats of a line are counted under READ COMMITTED only'
            USING ERRCODE = '55000', CONSTRAINT = 'seat_changes_capacity_isolation';
    END IF;
    SELECT l."id", l."subscription_id", l."plan_id", l."closed_on" INTO line FROM "subscription_lines" l WHERE l."id" = NEW."subscription_line_id";

    SELECT d."day" INTO bad_day
      FROM (
            SELECT NEW."effective_on" AS "day"
            UNION
            SELECT c."effective_on" FROM "seat_changes" c
             WHERE c."subscription_line_id" = line."id" AND c."effective_on" > NEW."effective_on"
               AND (line."closed_on" IS NULL OR c."effective_on" <= line."closed_on")
            UNION
            SELECT a."valid_from" FROM "license_assignments" a
             WHERE a."subscription_id" = line."subscription_id" AND a."plan_id" = line."plan_id"
               AND a."valid_from" > NEW."effective_on" AND (line."closed_on" IS NULL OR a."valid_from" <= line."closed_on")
            UNION
            SELECT e."valid_from" FROM "workspace_emergency_seats" e
             WHERE e."subscription_line_id" = line."id" AND e."valid_from" > NEW."effective_on"
               AND (line."closed_on" IS NULL OR e."valid_from" <= line."closed_on")
           ) d
     CROSS JOIN LATERAL (
            SELECT COALESCE(sum(c."delta"), 0) AS "seats" FROM "seat_changes" c
             WHERE c."subscription_line_id" = line."id" AND c."effective_on" <= d."day"
           ) s
     CROSS JOIN LATERAL (
            SELECT count(*) + "emergency_seats_on"(line."subscription_id", line."plan_id", d."day") AS "taken" FROM "license_assignments" b
             WHERE b."subscription_id" = line."subscription_id" AND b."plan_id" = line."plan_id"
               AND b."valid_from" <= d."day" AND (b."valid_until" IS NULL OR d."day" < b."valid_until")
           ) o
     WHERE s."seats" < 0 OR s."seats" < o."taken"
     ORDER BY d."day"
     LIMIT 1;

    IF bad_day IS NOT NULL THEN
        RAISE EXCEPTION 'The seats of the line fall below the seats taken on %', bad_day
            USING ERRCODE = '23514', CONSTRAINT = 'seat_changes_below_occupancy';
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;
