-- D6-E2: replace the four enum types after checking that no retired value is stored.

SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    n bigint;
BEGIN
    SELECT count(*) INTO n FROM plans WHERE provisioning_type::text = 'K3';
    IF n > 0 THEN
        RAISE EXCEPTION 'plans.provisioning_type = K3: % dòng', n USING ERRCODE = 'P0001';
    END IF;
    SELECT count(*) INTO n FROM subscriptions WHERE kind::text = 'PERPETUAL';
    IF n > 0 THEN
        RAISE EXCEPTION 'subscriptions.kind = PERPETUAL: % dòng', n USING ERRCODE = 'P0001';
    END IF;
    SELECT count(*) INTO n FROM access_requests WHERE billing_cycle::text = 'QUARTERLY';
    IF n > 0 THEN
        RAISE EXCEPTION 'access_requests.billing_cycle = QUARTERLY: % dòng', n USING ERRCODE = 'P0001';
    END IF;
    SELECT count(*) INTO n FROM subscriptions WHERE billing_cycle::text = 'QUARTERLY';
    IF n > 0 THEN
        RAISE EXCEPTION 'subscriptions.billing_cycle = QUARTERLY: % dòng', n USING ERRCODE = 'P0001';
    END IF;
    SELECT count(*) INTO n FROM subscription_renewals WHERE state::text = 'STALE';
    IF n > 0 THEN
        RAISE EXCEPTION 'subscription_renewals.state = STALE: % dòng', n USING ERRCODE = 'P0001';
    END IF;
END $$;

ALTER TABLE plans DROP CONSTRAINT plans_control_level_required;
ALTER TABLE plans DROP CONSTRAINT plans_admin_console_k4_only;
ALTER TABLE plans DROP CONSTRAINT plans_reference_price_valid;
ALTER TABLE plans DROP CONSTRAINT plans_key_binding_k4;
ALTER TABLE plans DROP CONSTRAINT plans_reference_commitment_kind;
ALTER TABLE plans DROP CONSTRAINT plans_tier_k2;
ALTER TABLE plans DROP CONSTRAINT plans_pricing_model_by_kind;
ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_active_term_monthly_price;
ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_active_complete;
ALTER TABLE subscription_renewals DROP CONSTRAINT subscription_renewals_decision_whole;
ALTER TABLE subscription_renewals DROP CONSTRAINT subscription_renewals_outcome_whole;
ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_perpetual_no_term;
ALTER TABLE subscriptions DROP CONSTRAINT subscriptions_perpetual_no_commitment;

DROP TRIGGER plans_kind_matches_application ON plans;
DROP TRIGGER plans_keep_workspace_kind ON plans;
DROP TRIGGER plans_keep_terms_kind ON plans;
DROP TRIGGER plans_keep_children_valid ON plans;
DROP TRIGGER subscriptions_fit_plan ON subscriptions;
DROP INDEX subscription_renewals_one_live_per_period;

ALTER TYPE "ProvisioningType" RENAME TO "ProvisioningType_old";
CREATE TYPE "ProvisioningType" AS ENUM ('K1', 'K2', 'K4', 'K5');
ALTER TABLE plans ALTER COLUMN provisioning_type TYPE "ProvisioningType" USING (provisioning_type::text::"ProvisioningType");
DROP TYPE "ProvisioningType_old";

ALTER TYPE "SubscriptionKind" RENAME TO "SubscriptionKind_old";
CREATE TYPE "SubscriptionKind" AS ENUM ('TERM');
ALTER TABLE subscriptions ALTER COLUMN kind TYPE "SubscriptionKind" USING (kind::text::"SubscriptionKind");
DROP TYPE "SubscriptionKind_old";

ALTER TYPE "BillingCycle" RENAME TO "BillingCycle_old";
CREATE TYPE "BillingCycle" AS ENUM ('MONTHLY', 'ANNUAL', 'OTHER');
ALTER TABLE access_requests ALTER COLUMN billing_cycle TYPE "BillingCycle" USING (billing_cycle::text::"BillingCycle");
ALTER TABLE subscriptions ALTER COLUMN billing_cycle TYPE "BillingCycle" USING (billing_cycle::text::"BillingCycle");
DROP TYPE "BillingCycle_old";

ALTER TABLE subscription_renewals ALTER COLUMN state DROP DEFAULT;
ALTER TYPE "RenewalState" RENAME TO "RenewalState_old";
CREATE TYPE "RenewalState" AS ENUM ('PROPOSED', 'DECIDED', 'OUTCOME_RECORDED');
ALTER TABLE subscription_renewals ALTER COLUMN state TYPE "RenewalState" USING (state::text::"RenewalState");
ALTER TABLE subscription_renewals ALTER COLUMN state SET DEFAULT 'PROPOSED';
DROP TYPE "RenewalState_old";

-- Recompile functions that may have cached the retired types on an open connection.

CREATE OR REPLACE FUNCTION public.license_assignment_check_capacity()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.license_assignments_k1_terms()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    plan_type "ProvisioningType";
BEGIN
    IF NEW."subscription_id" IS NULL THEN
        SELECT p."provisioning_type" INTO plan_type FROM "plans" p WHERE p."id" = NEW."plan_id";
        IF plan_type = 'K1' AND (NEW."personal_commitment_months" IS NULL OR NEW."billing_anchor_on" IS NULL) THEN
            RAISE EXCEPTION 'A personal right of a K1 plan names its months and the day its billing counts from'
                USING ERRCODE = '23514', CONSTRAINT = 'license_assignments_k1_terms';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.license_lots_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    plan_type "ProvisioningType";
    plan_binding "PlanKeyBinding";
    plan_console BOOLEAN;
    plan_vendor UUID;
    workspace_vendor UUID;
    contract_vendor UUID;
BEGIN
    SELECT p."provisioning_type", p."key_binding", p."has_admin_console", a."vendor_id"
      INTO plan_type, plan_binding, plan_console, plan_vendor
      FROM "plans" p JOIN "applications" a ON a."id" = p."application_id" WHERE p."id" = NEW."plan_id";
    IF plan_type IS DISTINCT FROM 'K4' OR plan_binding IS NOT DISTINCT FROM 'DEVICE_BUNDLED' THEN
        RAISE EXCEPTION 'A lot is of a K4 plan whose license is not bundled with the machine'
            USING ERRCODE = '23514', CONSTRAINT = 'license_lots_plan_k4';
    END IF;
    IF NEW."workspace_id" IS NULL THEN
        IF plan_console THEN
            RAISE EXCEPTION 'A lot of a plan with an admin console is in a workspace'
                USING ERRCODE = '23514', CONSTRAINT = 'license_lots_workspace_required';
        END IF;
    ELSE
        SELECT w."vendor_id" INTO workspace_vendor FROM "workspaces" w WHERE w."id" = NEW."workspace_id";
        IF workspace_vendor IS DISTINCT FROM plan_vendor THEN
            RAISE EXCEPTION 'The workspace of a lot is of the vendor of its plan'
                USING ERRCODE = '23514', CONSTRAINT = 'license_lots_workspace_vendor';
        END IF;
    END IF;
    IF (NEW."purpose" = 'REQUEST' AND plan_binding IS DISTINCT FROM 'ACCOUNT')
       OR (NEW."purpose" = 'STOCK' AND (plan_binding IS NULL OR plan_binding NOT IN ('ACCOUNT', 'DEVICE_KEY'))) THEN
        RAISE EXCEPTION 'The purpose of a lot fits the binding of its plan'
            USING ERRCODE = '23514', CONSTRAINT = 'license_lots_purpose_binding';
    END IF;
    IF NEW."contract_id" IS NOT NULL THEN
        SELECT c."vendor_id" INTO contract_vendor FROM "contracts" c WHERE c."id" = NEW."contract_id";
        IF contract_vendor IS DISTINCT FROM plan_vendor THEN
            RAISE EXCEPTION 'The contract of a lot is of the vendor of its plan'
                USING ERRCODE = '23514', CONSTRAINT = 'license_lots_contract_vendor';
        END IF;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.plan_terms_fit_plan()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    plan_type "ProvisioningType";
BEGIN
    SELECT p."provisioning_type" INTO plan_type FROM "plans" p WHERE p."id" = NEW."plan_id";
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    IF plan_type = 'K5' THEN
        RAISE EXCEPTION 'A K5 plan of an internal application has no terms'
            USING ERRCODE = '23514', CONSTRAINT = 'plan_terms_plan_has_terms';
    END IF;
    IF NEW."install_limit_max_devices" IS NOT NULL AND plan_type <> 'K4' THEN
        RAISE EXCEPTION 'Only a K4 plan keeps the install limit as a number'
            USING ERRCODE = '23514', CONSTRAINT = 'plan_terms_numeric_limit_only_k4';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.plan_workspace_profiles_for_workspace_kinds()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM "plans" p WHERE p."id" = NEW."plan_id" AND p."provisioning_type" IN ('K2', 'K4')
    ) THEN
        RAISE EXCEPTION 'A workspace profile belongs to a K2 or K4 plan'
            USING ERRCODE = '23514', CONSTRAINT = 'plan_workspace_profiles_for_workspace_kinds';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.plans_keep_children_valid()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    -- An active subscription of a per-seat plan has its quantity (subscriptions_fit_plan).
    IF NEW."pricing_model" IS DISTINCT FROM OLD."pricing_model" AND NEW."pricing_model" = 'PER_SEAT'
       AND EXISTS (
           SELECT 1 FROM "subscriptions" s
            WHERE s."plan_id" = NEW."id" AND s."status" = 'ACTIVE' AND s."purchased_quantity" IS NULL
       ) THEN
        RAISE EXCEPTION 'plan_change_blocked: ACTIVE_SUBSCRIPTION_WITHOUT_QUANTITY'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_active_quantity';
    END IF;

    -- The keys kept for a K4 purchase belong to K4 (US-04-07): the keys of its lots, and the older ones by their subscription.
    IF NEW."provisioning_type" IS DISTINCT FROM OLD."provisioning_type" AND OLD."provisioning_type" = 'K4'
       AND EXISTS (
           SELECT 1
             FROM "license_keys" k
             LEFT JOIN "license_lots" l ON l."id" = k."license_lot_id"
             LEFT JOIN "subscriptions" s ON s."id" = k."subscription_id"
            WHERE COALESCE(l."plan_id", s."plan_id") = NEW."id"
       ) THEN
        RAISE EXCEPTION 'plan_change_blocked: LICENSE_KEYS'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_license_keys';
    END IF;

    -- A plan that has lots stays K4: a lot is a purchase of a plan bought once.
    IF NEW."provisioning_type" IS DISTINCT FROM OLD."provisioning_type" AND OLD."provisioning_type" = 'K4'
       AND EXISTS (SELECT 1 FROM "license_lots" l WHERE l."plan_id" = NEW."id") THEN
        RAISE EXCEPTION 'plan_change_blocked: LICENSE_LOTS'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_license_lots';
    END IF;

    -- A plan bought once (K4) has no subscription over a term (B-5): a plan of seats cannot enter K4 with one hanging on it.
    IF NEW."provisioning_type" IS DISTINCT FROM OLD."provisioning_type" AND NEW."provisioning_type" = 'K4'
       AND EXISTS (SELECT 1 FROM "subscriptions" s WHERE s."plan_id" = NEW."id" AND s."kind" = 'TERM') THEN
        RAISE EXCEPTION 'plan_change_blocked: TERM_SUBSCRIPTIONS'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_terms';
    END IF;

    -- A K5 plan of an internal application has no subscription (subscriptions_fit_plan).
    IF NEW."provisioning_type" IS DISTINCT FROM OLD."provisioning_type" AND NEW."provisioning_type" = 'K5'
       AND EXISTS (SELECT 1 FROM "subscriptions" s WHERE s."plan_id" = NEW."id") THEN
        RAISE EXCEPTION 'plan_change_blocked: SUBSCRIPTIONS'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_no_subscription';
    END IF;

    -- A subscription that rests on a contract is of a shared stock (K2 or K4, QĐ-111t): the plan cannot leave K2 and K4 under the link. The rule is
    -- judged when a subscription is linked and never again, so without this the link of a subscription of a plan that left K2 or K4 would stay.
    IF NEW."provisioning_type" IS DISTINCT FROM OLD."provisioning_type" AND NEW."provisioning_type" NOT IN ('K2', 'K4')
       AND EXISTS (
           SELECT 1
             FROM "contract_subscriptions" l
             JOIN "subscriptions" s ON s."id" = l."subscription_id"
            WHERE s."plan_id" = NEW."id"
       ) THEN
        RAISE EXCEPTION 'plan_change_blocked: CONTRACT_LINKS'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_contract_links';
    END IF;

    -- The binding of a K4 plan cannot move while something rests on it: a lot, an assignment of a person, an activation of a machine.
    IF NEW."key_binding" IS DISTINCT FROM OLD."key_binding" THEN
        IF NEW."key_binding" IS NOT NULL AND NEW."key_binding" IS DISTINCT FROM COALESCE(OLD."key_binding", 'ACCOUNT') THEN
            IF EXISTS (SELECT 1 FROM "license_lots" l WHERE l."plan_id" = NEW."id") THEN
                RAISE EXCEPTION 'plan_change_blocked: KEY_BINDING_PURCHASES'
                    USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_key_binding';
            END IF;
            IF EXISTS (SELECT 1 FROM "license_assignments" a WHERE a."plan_id" = NEW."id") THEN
                RAISE EXCEPTION 'plan_change_blocked: KEY_BINDING_ASSIGNMENTS'
                    USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_key_binding_assignments';
            END IF;
        END IF;
        IF EXISTS (SELECT 1 FROM "device_activations" d WHERE d."plan_id" = NEW."id") THEN
            RAISE EXCEPTION 'plan_change_blocked: DEVICE_ACTIVATIONS'
                USING ERRCODE = '23514', CONSTRAINT = 'plans_change_keeps_device_activations';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.plans_keep_workspace_kind()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF NEW."provisioning_type" NOT IN ('K2', 'K4') AND EXISTS (
        SELECT 1 FROM "plan_workspace_profiles" w WHERE w."plan_id" = NEW."id"
    ) THEN
        RAISE EXCEPTION 'The plan still has a workspace profile'
            USING ERRCODE = '23514', CONSTRAINT = 'plans_keep_workspace_kind';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.subscription_lines_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    period_workspace UUID;
    period_organization UUID;
    plan_type "ProvisioningType";
    plan_vendor UUID;
    workspace_vendor UUID;
BEGIN
    SELECT s."workspace_id", s."organization_id" INTO period_workspace, period_organization
      FROM "subscriptions" s WHERE s."id" = NEW."subscription_id";
    IF period_workspace IS DISTINCT FROM NEW."workspace_id" OR period_organization <> NEW."organization_id" THEN
        RAISE EXCEPTION 'A line sits in the workspace of its period'
            USING ERRCODE = '23514', CONSTRAINT = 'subscription_lines_workspace_matches_period';
    END IF;
    SELECT p."provisioning_type", a."vendor_id" INTO plan_type, plan_vendor
      FROM "plans" p JOIN "applications" a ON a."id" = p."application_id" WHERE p."id" = NEW."plan_id";
    IF plan_type IS DISTINCT FROM 'K2' THEN
        RAISE EXCEPTION 'The plan of a line is a plan of seats (K2)'
            USING ERRCODE = '23514', CONSTRAINT = 'subscription_lines_plan_is_k2';
    END IF;
    SELECT w."vendor_id" INTO workspace_vendor FROM "workspaces" w WHERE w."id" = NEW."workspace_id";
    IF plan_vendor IS DISTINCT FROM workspace_vendor THEN
        RAISE EXCEPTION 'The plan of a line is of the vendor of its workspace'
            USING ERRCODE = '23514', CONSTRAINT = 'subscription_lines_plan_vendor';
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.subscription_renewals_guard()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A subscription renewal is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_immutable';
    END IF;

    IF (NEW."id", NEW."organization_id", NEW."subscription_id", NEW."notice_basis", NEW."notice_base_date",
        NEW."proposed_choice", NEW."proposed_quantity", NEW."proposal_note",
        NEW."proposed_by_employee_id", NEW."proposed_by_app_user_id", NEW."proposed_at", NEW."created_at")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."subscription_id", OLD."notice_basis", OLD."notice_base_date",
        OLD."proposed_choice", OLD."proposed_quantity", OLD."proposal_note",
        OLD."proposed_by_employee_id", OLD."proposed_by_app_user_id", OLD."proposed_at", OLD."created_at") THEN
        RAISE EXCEPTION 'The proposal of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_proposal_is_final';
    END IF;

    IF (OLD."state" = 'PROPOSED' AND NEW."state" NOT IN ('PROPOSED', 'DECIDED'))
       OR (OLD."state" = 'DECIDED' AND NEW."state" NOT IN ('DECIDED', 'OUTCOME_RECORDED'))
       OR (OLD."state" = 'OUTCOME_RECORDED' AND NEW."state" <> 'OUTCOME_RECORDED') THEN
        RAISE EXCEPTION 'A renewal moves one way: proposed, decided, outcome recorded'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_one_way';
    END IF;

    IF OLD."state" <> 'PROPOSED'
       AND (NEW."decided_choice", NEW."decided_quantity", NEW."decision_reason", NEW."decided_by_employee_id",
            NEW."decided_by_app_user_id", NEW."decider_role", NEW."decided_at", NEW."decided_on",
            NEW."decided_after_deadline", NEW."execution_point", NEW."active_seats_at_decision", NEW."decision_snapshot")
           IS DISTINCT FROM
           (OLD."decided_choice", OLD."decided_quantity", OLD."decision_reason", OLD."decided_by_employee_id",
            OLD."decided_by_app_user_id", OLD."decider_role", OLD."decided_at", OLD."decided_on",
            OLD."decided_after_deadline", OLD."execution_point", OLD."active_seats_at_decision", OLD."decision_snapshot") THEN
        RAISE EXCEPTION 'A recorded decision of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_decision_is_final';
    END IF;

    IF OLD."state" = 'OUTCOME_RECORDED'
       AND (NEW."outcome", NEW."outcome_note", NEW."outcome_recorded_by_employee_id", NEW."outcome_recorded_by_app_user_id",
            NEW."outcome_recorded_at", NEW."vendor_follow_up_open", NEW."next_subscription_id")
           IS DISTINCT FROM
           (OLD."outcome", OLD."outcome_note", OLD."outcome_recorded_by_employee_id", OLD."outcome_recorded_by_app_user_id",
            OLD."outcome_recorded_at", OLD."vendor_follow_up_open", OLD."next_subscription_id") THEN
        RAISE EXCEPTION 'A recorded outcome of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_outcome_is_final';
    END IF;

    IF (OLD."realised_savings_minor" IS NOT NULL OR OLD."realised_savings_recorded_at" IS NOT NULL)
       AND (NEW."realised_savings_minor", NEW."realised_savings_currency",
            NEW."realised_savings_recorded_at", NEW."realised_savings_invoice_id")
           IS DISTINCT FROM
           (OLD."realised_savings_minor", OLD."realised_savings_currency",
            OLD."realised_savings_recorded_at", OLD."realised_savings_invoice_id") THEN
        RAISE EXCEPTION 'A recorded saving of a renewal never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_savings_is_final';
    END IF;

    IF OLD."late_flagged_at" IS NOT NULL AND NEW."late_flagged_at" IS DISTINCT FROM OLD."late_flagged_at" THEN
        RAISE EXCEPTION 'The late flag of a renewal is set once and kept'
            USING ERRCODE = '55000', CONSTRAINT = 'subscription_renewals_late_is_final';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.subscriptions_fit_plan()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    plan_type "ProvisioningType";
    plan_pricing "PricingModel";
BEGIN
    SELECT p."provisioning_type", p."pricing_model"
      INTO plan_type, plan_pricing
      FROM "plans" p
     WHERE p."id" = NEW."plan_id";
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    IF plan_type = 'K5' THEN
        RAISE EXCEPTION 'A K5 plan of an internal application has no subscription'
            USING ERRCODE = '23514', CONSTRAINT = 'subscriptions_plan_has_no_subscription';
    END IF;
    IF NEW."status" = 'ACTIVE' AND plan_pricing = 'PER_SEAT' AND plan_type <> 'K2' AND NEW."purchased_quantity" IS NULL THEN
        RAISE EXCEPTION 'An active subscription of a per-seat plan has its quantity'
            USING ERRCODE = '23514', CONSTRAINT = 'subscriptions_per_seat_quantity';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.subscriptions_renewal_chain()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    previous RECORD;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW."renewed_from_id" IS DISTINCT FROM OLD."renewed_from_id" THEN
            RAISE EXCEPTION 'The period a subscription continues is set when it is made and never moved'
                USING ERRCODE = '55000', CONSTRAINT = 'subscriptions_renewed_from_is_final';
        END IF;

        RETURN NEW;
    END IF;

    IF NEW."renewed_from_id" IS NULL THEN
        RETURN NEW;
    END IF;

    -- Locked, so two renewals of one period meet here one after the other (the unique index refuses the second).
    SELECT s."organization_id", s."plan_id", s."kind", s."start_date"
      INTO previous
      FROM "subscriptions" s
     WHERE s."id" = NEW."renewed_from_id"
       FOR UPDATE;
    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    IF previous."kind" <> 'TERM' OR NEW."kind" <> 'TERM'
       OR previous."organization_id" <> NEW."organization_id"
       OR previous."plan_id" <> NEW."plan_id" THEN
        RAISE EXCEPTION 'A renewed period is a term of the same plan'
            USING ERRCODE = '23514', CONSTRAINT = 'subscriptions_renewal_same_line';
    END IF;

    IF NEW."start_date" IS NULL OR previous."start_date" IS NULL OR NEW."start_date" <= previous."start_date" THEN
        RAISE EXCEPTION 'A renewed period starts after the period it continues'
            USING ERRCODE = '23514', CONSTRAINT = 'subscriptions_renewal_starts_later';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.workspace_emergency_seats_before_insert()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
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
$function$;

CREATE TRIGGER plans_kind_matches_application BEFORE INSERT OR UPDATE OF application_id, provisioning_type ON public.plans FOR EACH ROW EXECUTE FUNCTION plans_kind_matches_application();
CREATE TRIGGER plans_keep_workspace_kind BEFORE UPDATE OF provisioning_type ON public.plans FOR EACH ROW EXECUTE FUNCTION plans_keep_workspace_kind();
CREATE TRIGGER plans_keep_terms_kind BEFORE UPDATE OF provisioning_type ON public.plans FOR EACH ROW EXECUTE FUNCTION plans_keep_terms_kind();
CREATE TRIGGER plans_keep_children_valid BEFORE UPDATE OF pricing_model, provisioning_type, key_binding ON public.plans FOR EACH ROW EXECUTE FUNCTION plans_keep_children_valid();
CREATE TRIGGER subscriptions_fit_plan BEFORE INSERT OR UPDATE OF plan_id, kind, status, purchased_quantity ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION subscriptions_fit_plan();

ALTER TABLE plans ADD CONSTRAINT plans_control_level_required CHECK (((provisioning_type = 'K5'::"ProvisioningType") OR (control_level IS NOT NULL)));
ALTER TABLE plans ADD CONSTRAINT plans_admin_console_k4_only CHECK (((NOT has_admin_console) OR (provisioning_type = 'K4'::"ProvisioningType")));
ALTER TABLE plans ADD CONSTRAINT plans_reference_price_valid CHECK (((reference_price_minor IS NULL) OR ((reference_price_minor > 0) AND (reference_price_currency = 'VND'::bpchar) AND (provisioning_type = ANY (ARRAY['K1'::"ProvisioningType", 'K2'::"ProvisioningType", 'K4'::"ProvisioningType"])))));
ALTER TABLE plans ADD CONSTRAINT plans_key_binding_k4 CHECK (((provisioning_type = 'K4'::"ProvisioningType") = (key_binding IS NOT NULL)));
ALTER TABLE plans ADD CONSTRAINT plans_reference_commitment_kind CHECK (((reference_commitment_months IS NULL) OR (provisioning_type = ANY (ARRAY['K1'::"ProvisioningType", 'K2'::"ProvisioningType"]))));
ALTER TABLE plans ADD CONSTRAINT plans_tier_k2 CHECK ((((provisioning_type = 'K2'::"ProvisioningType") = (tier IS NOT NULL)) AND ((tier IS NULL) OR ((char_length(btrim((tier)::text)) >= 1) AND (char_length(btrim((tier)::text)) <= 100)))));
ALTER TABLE plans ADD CONSTRAINT plans_pricing_model_by_kind CHECK ((((provisioning_type = ANY (ARRAY['K1'::"ProvisioningType", 'K2'::"ProvisioningType"])) AND (pricing_model IS NOT NULL)) OR ((provisioning_type = 'K5'::"ProvisioningType") AND (pricing_model IS NULL)) OR (provisioning_type = 'K4'::"ProvisioningType")));
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_active_term_monthly_price CHECK (((status <> 'ACTIVE'::"SubscriptionStatus") OR (kind <> 'TERM'::"SubscriptionKind") OR (monthly_unit_price_minor IS NOT NULL)));
ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_active_complete CHECK (status <> 'ACTIVE' OR (start_date IS NOT NULL AND unit_price_minor IS NOT NULL AND price_rate IS NOT NULL AND billing_cycle IS NOT NULL));
ALTER TABLE subscription_renewals ADD CONSTRAINT subscription_renewals_decision_whole CHECK ((((state = 'PROPOSED'::"RenewalState") = (decided_choice IS NULL)) AND ((decided_choice IS NULL) = (decided_by_employee_id IS NULL)) AND ((decided_choice IS NULL) = (decided_by_app_user_id IS NULL)) AND ((decided_choice IS NULL) = (decider_role IS NULL)) AND ((decided_choice IS NULL) = (decided_at IS NULL)) AND ((decided_choice IS NULL) = (decided_on IS NULL)) AND ((decided_choice IS NULL) = (decided_after_deadline IS NULL)) AND ((decided_choice IS NULL) = (execution_point IS NULL)) AND ((decided_choice IS NULL) = (active_seats_at_decision IS NULL)) AND ((decided_choice IS NULL) = (decision_snapshot IS NULL)) AND ((decided_quantity IS NULL) OR (decided_choice IS NOT NULL)) AND ((decision_reason IS NULL) OR (decided_choice IS NOT NULL))));
ALTER TABLE subscription_renewals ADD CONSTRAINT subscription_renewals_outcome_whole CHECK ((((state = 'OUTCOME_RECORDED'::"RenewalState") = (outcome IS NOT NULL)) AND ((outcome IS NULL) = (outcome_recorded_by_employee_id IS NULL)) AND ((outcome IS NULL) = (outcome_recorded_by_app_user_id IS NULL)) AND ((outcome IS NULL) = (outcome_recorded_at IS NULL)) AND ((outcome_note IS NULL) OR (outcome IS NOT NULL)) AND ((next_subscription_id IS NULL) OR (outcome IS NOT NULL)) AND ((NOT vendor_follow_up_open) OR ((outcome IS NOT NULL) AND (outcome <> 'AS_DECIDED'::"RenewalOutcome")))));

CREATE UNIQUE INDEX subscription_renewals_one_live_per_period ON subscription_renewals (subscription_id, notice_base_date);

ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_billing_cycle_not_other CHECK (billing_cycle <> 'OTHER');
