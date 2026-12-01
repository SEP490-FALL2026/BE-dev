ALTER TABLE "purchase_invoices"
  ADD COLUMN "reconciliation_snapshot" JSONB,
  ADD COLUMN "reconciliation_snapshot_at" TIMESTAMPTZ(3);

ALTER TABLE "purchase_invoices"
  ADD CONSTRAINT "purchase_invoices_reconciliation_snapshot_check" CHECK (
    ("reconciliation_snapshot" IS NULL AND "reconciliation_snapshot_at" IS NULL)
    OR ("state" = 'CONFIRMED' AND "reconciliation_snapshot" IS NOT NULL AND "reconciliation_snapshot_at" IS NOT NULL)
  );
