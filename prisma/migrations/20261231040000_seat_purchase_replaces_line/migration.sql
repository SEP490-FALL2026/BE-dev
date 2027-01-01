-- SPEC-D6-M6 §1: Track the replaced subscription line on a mid-term seat upgrade purchase (TOP_UP, quantity = 1).
ALTER TABLE "seat_purchases"
    ADD COLUMN "replaces_line_id" UUID;

ALTER TABLE "seat_purchases"
    ADD CONSTRAINT "seat_purchases_replaces_line_id_fkey"
        FOREIGN KEY ("replaces_line_id") REFERENCES "subscription_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "seat_purchases"
    ADD CONSTRAINT "seat_purchases_replaces_line_check"
        CHECK (
            "replaces_line_id" IS NULL
            OR ("kind" = 'TOP_UP' AND "quantity" = 1 AND "replaces_line_id" <> "subscription_line_id")
        );

CREATE INDEX "seat_purchases_replaces_line_id_idx" ON "seat_purchases"("replaces_line_id");
