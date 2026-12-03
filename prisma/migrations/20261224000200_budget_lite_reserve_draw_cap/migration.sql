-- Owner 03/12 (budget-lite H2, Q-9 = B): on its first check a request, with the earlier items of its ticket that passed, never takes more than 20 % of the reserve.
-- The part it takes is kept on that first check only; a check made again never judges the cap.
ALTER TABLE "request_budget_checks" ADD COLUMN IF NOT EXISTS "reserve_draw_minor" BIGINT;
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_reserve_draw_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_reserve_draw_check"
    CHECK ("reserve_draw_minor" IS NULL OR "reserve_draw_minor" > 0);
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_block_reasons_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_block_reasons_check"
    CHECK ("block_reasons" <@ ARRAY['OVER_RESERVE', 'NO_APPROVED_BUDGET', 'PRICE_EXPIRED', 'RESERVE_DRAW_OVER_CAP']::TEXT[]);
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_reserve_draw_cap_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_reserve_draw_cap_check" CHECK (
    NOT ('RESERVE_DRAW_OVER_CAP' = ANY ("block_reasons"))
    OR ("reserve_draw_minor" IS NOT NULL AND NOT ('OVER_RESERVE' = ANY ("block_reasons"))));
ALTER TABLE "request_budget_checks" DROP CONSTRAINT IF EXISTS "request_budget_checks_reserve_draw_first_check";
ALTER TABLE "request_budget_checks" ADD CONSTRAINT "request_budget_checks_reserve_draw_first_check" CHECK (
    ("reserve_draw_minor" IS NULL AND NOT ('RESERVE_DRAW_OVER_CAP' = ANY ("block_reasons"))) OR "trigger" = 'SUBMISSION');
ALTER TABLE "spend_batch_items" DROP CONSTRAINT IF EXISTS "spend_batch_items_stop_check";
ALTER TABLE "spend_batch_items" ADD CONSTRAINT "spend_batch_items_stop_check" CHECK (
    ("outcome" = 'STOPPED' AND "stop_reason" IS NOT NULL
        AND "stop_reason" IN ('PLAN_LINE_REQUIRED', 'STALE_COST_EVIDENCE', 'CLOSED_OR_EXPIRED_BUDGET_PERIOD', 'PRICE_MISSING', 'RATE_MISSING',
                              'OVER_RESERVE', 'NO_APPROVED_BUDGET', 'PRICE_EXPIRED', 'REPLY_NOTE_REQUIRED', 'RESERVE_DRAW_OVER_CAP'))
    OR ("outcome" IN ('SENT_TO_APPROVER', 'SENT_TO_FINANCE', 'AWAITING_RESERVE_CONFIRMATION') AND "stop_reason" IS NULL));
