-- A2 #4 (SPEC 3.1 §4): drop retired transfer_review_items and transfer_reviews tables,
-- their orphaned trigger functions, and unused transfer review enums.
-- No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "transfer_review_items";
  IF n > 0 THEN
    RAISE EXCEPTION 'transfer_review_items: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "transfer_reviews";
  IF n > 0 THEN
    RAISE EXCEPTION 'transfer_reviews: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

DROP TABLE "transfer_review_items";
DROP TABLE "transfer_reviews";

DROP FUNCTION "transfer_review_guard"();
DROP FUNCTION "transfer_review_item_guard"();

DROP TYPE "TransferReviewDecision";
DROP TYPE "TransferReviewStatus";
