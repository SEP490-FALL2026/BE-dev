-- CreateTable
CREATE TABLE "subscription_line_prices" (
    "id" UUID NOT NULL,
    "line_id" UUID NOT NULL,
    "effective_month" DATE NOT NULL,
    "monthly_unit_price_minor" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_line_prices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "subscription_line_prices_month_check" CHECK (EXTRACT(DAY FROM "effective_month") = 1),
    CONSTRAINT "subscription_line_prices_price_check" CHECK ("monthly_unit_price_minor" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_line_prices_line_id_effective_month_key" ON "subscription_line_prices"("line_id", "effective_month");
