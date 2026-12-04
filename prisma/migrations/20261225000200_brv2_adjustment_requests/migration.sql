-- budget-review-v2 R2: a head proposes a transfer of the budget to Finance, in either direction: GIVE moves what is left of their Cost Center to another one (named), ASK asks to
-- receive (Finance picks the source). The request changes no figure: Finance makes a transfer from it (`adjustment_id`), or declines it with a reason. One request waits for each
-- Cost Center and year. Expand only: one new table. The ids of the Cost Centers and of the employees are values of another context, not foreign keys. Safe to run twice.
CREATE TABLE IF NOT EXISTS "budget_adjustment_requests" (
    "id" uuid NOT NULL,
    "organization_id" uuid NOT NULL,
    "year" integer NOT NULL,
    "cost_center_id" uuid NOT NULL,
    "direction" text NOT NULL,
    "counterpart_cost_center_id" uuid,
    "amount_minor" bigint NOT NULL,
    "currency" char(3) NOT NULL,
    "reason" text NOT NULL,
    "state" text NOT NULL DEFAULT 'SUBMITTED',
    "requested_by_employee_id" uuid NOT NULL,
    "requested_at" timestamptz(3) NOT NULL,
    "answered_by_employee_id" uuid,
    "answered_at" timestamptz(3),
    "decline_reason" text,
    "adjustment_id" uuid,
    CONSTRAINT "budget_adjustment_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "budget_adjustment_requests_year_check" CHECK ("year" BETWEEN 2000 AND 9999),
    CONSTRAINT "budget_adjustment_requests_amount_check" CHECK ("amount_minor" > 0),
    CONSTRAINT "budget_adjustment_requests_direction_check" CHECK ("direction" IN ('GIVE', 'ASK')),
    CONSTRAINT "budget_adjustment_requests_counterpart_check" CHECK (("direction" = 'GIVE') = ("counterpart_cost_center_id" IS NOT NULL)),
    CONSTRAINT "budget_adjustment_requests_other_center_check" CHECK ("counterpart_cost_center_id" <> "cost_center_id"),
    CONSTRAINT "budget_adjustment_requests_reason_check" CHECK (btrim("reason") <> '' AND char_length("reason") <= 1000),
    CONSTRAINT "budget_adjustment_requests_decline_reason_check" CHECK (
        "decline_reason" IS NULL OR (btrim("decline_reason") <> '' AND char_length("decline_reason") <= 1000)
    ),
    CONSTRAINT "budget_adjustment_requests_state_check" CHECK (
        ("state" = 'SUBMITTED' AND "answered_by_employee_id" IS NULL AND "answered_at" IS NULL AND "decline_reason" IS NULL AND "adjustment_id" IS NULL)
        OR ("state" = 'TRANSFERRED' AND "answered_by_employee_id" IS NOT NULL AND "answered_at" IS NOT NULL AND "decline_reason" IS NULL AND "adjustment_id" IS NOT NULL)
        OR ("state" = 'DECLINED' AND "answered_by_employee_id" IS NOT NULL AND "answered_at" IS NOT NULL AND "decline_reason" IS NOT NULL AND "adjustment_id" IS NULL)
    )
);

ALTER TABLE "budget_adjustment_requests" DROP CONSTRAINT IF EXISTS "budget_adjustment_requests_adjustment_id_fkey";
ALTER TABLE "budget_adjustment_requests" ADD CONSTRAINT "budget_adjustment_requests_adjustment_id_fkey"
    FOREIGN KEY ("adjustment_id") REFERENCES "budget_adjustments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX IF NOT EXISTS "budget_adjustment_requests_one_submitted" ON "budget_adjustment_requests" ("cost_center_id", "year") WHERE "state" = 'SUBMITTED';
CREATE UNIQUE INDEX IF NOT EXISTS "budget_adjustment_requests_adjustment_id_key" ON "budget_adjustment_requests" ("adjustment_id");
CREATE INDEX IF NOT EXISTS "budget_adjustment_requests_organization_id_year_state_idx" ON "budget_adjustment_requests" ("organization_id", "year", "state");
