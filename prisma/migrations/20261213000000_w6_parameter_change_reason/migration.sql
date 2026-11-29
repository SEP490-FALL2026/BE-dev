-- Optional change reason on parameter_values (legacy rows remain NULL; API writes require 1..500 trimmed characters).
-- Reversal SQL:
--   ALTER TABLE "parameter_values" DROP CONSTRAINT IF EXISTS "parameter_values_reason_check";
--   ALTER TABLE "parameter_values" DROP COLUMN IF EXISTS "reason";

-- AlterTable
ALTER TABLE "parameter_values" ADD COLUMN "reason" TEXT;

ALTER TABLE "parameter_values"
  ADD CONSTRAINT "parameter_values_reason_check" CHECK (
    "reason" IS NULL OR char_length(regexp_replace("reason", '^[[:space:]]+|[[:space:]]+$', '', 'g')) BETWEEN 1 AND 500
  );
