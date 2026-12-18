BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "plans"
  DROP CONSTRAINT "plans_data_loss_needs_note",
  DROP COLUMN "data_loss_on_removal";

COMMIT;
