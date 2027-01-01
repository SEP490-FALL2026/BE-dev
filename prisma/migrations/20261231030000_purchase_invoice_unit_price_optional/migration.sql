-- Allow empty unit price on mixed-price subscription period invoices (SPEC M1).
ALTER TABLE "purchase_invoices"
  ALTER COLUMN "unit_price_original_minor" DROP NOT NULL;

ALTER TABLE "purchase_invoices"
  ADD CONSTRAINT "purchase_invoices_unit_price_optional_check" CHECK (
    "unit_price_original_minor" IS NOT NULL
    OR ("link_kind" = 'SUBSCRIPTION' AND "seat_purchase_id" IS NULL)
  );
