BEGIN;
ALTER TABLE "budget_adjustments" DROP CONSTRAINT "budget_adjustments_kind_check";
ALTER TABLE "budget_adjustments" ADD CONSTRAINT "budget_adjustments_kind_check" CHECK (
    ("kind" = 'SUPPLEMENT' AND "from_cost_center_id" IS NULL AND "to_cost_center_id" IS NOT NULL)
    OR ("kind" = 'TRANSFER' AND "from_cost_center_id" IS NOT NULL AND "to_cost_center_id" IS NOT NULL AND "from_cost_center_id" <> "to_cost_center_id")
    OR ("kind" = 'RETURN' AND "from_cost_center_id" IS NOT NULL AND "to_cost_center_id" IS NULL)
    OR ("kind" = 'CEILING_REDUCTION' AND "from_cost_center_id" IS NULL AND "to_cost_center_id" IS NULL)
    OR ("kind" = 'TO_SHARED_POOL' AND "from_cost_center_id" IS NOT NULL AND "to_cost_center_id" IS NULL)
    OR ("kind" = 'FROM_SHARED_POOL' AND "from_cost_center_id" IS NULL AND "to_cost_center_id" IS NOT NULL)
);
COMMIT;
