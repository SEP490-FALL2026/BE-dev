BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "plans" ADD COLUMN "tier" VARCHAR(100);

UPDATE "plans"
SET "tier" = left(btrim("name"), 100)
WHERE "provisioning_type" = 'K2';

ALTER TABLE "plans" ADD CONSTRAINT "plans_tier_k2" CHECK (
  (("provisioning_type" = 'K2') = ("tier" IS NOT NULL))
  AND ("tier" IS NULL OR char_length(btrim("tier")) BETWEEN 1 AND 100)
);

COMMIT;
