-- AlterTable
ALTER TABLE "ai_usage_days" ADD COLUMN     "attributed_responses" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ghost_seat_recommendations" ADD COLUMN     "other_account_days" INTEGER;

-- AlterTable
ALTER TABLE "monitoring_notice_versions" ADD COLUMN     "includes_account_identity" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ai_usage_account_days" (
    "registration_id" UUID NOT NULL,
    "tool" "AiToolKey" NOT NULL,
    "usage_date" DATE NOT NULL,
    "account_ref" TEXT NOT NULL,
    "email" TEXT,
    "email_conflicted" BOOLEAN NOT NULL DEFAULT false,
    "responses" INTEGER NOT NULL,
    "total_tokens" BIGINT NOT NULL,
    "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_usage_account_days_pkey" PRIMARY KEY ("registration_id","tool","usage_date","account_ref")
);

-- CreateIndex
CREATE INDEX "ai_usage_account_days_email_usage_date_idx" ON "ai_usage_account_days"("email", "usage_date");

-- AddForeignKey
ALTER TABLE "ai_usage_account_days" ADD CONSTRAINT "ai_usage_account_days_registration_id_tool_usage_date_fkey" FOREIGN KEY ("registration_id", "tool", "usage_date") REFERENCES "ai_usage_days"("registration_id", "tool", "usage_date") ON DELETE CASCADE ON UPDATE CASCADE;

-- Account usage invariants (ADR-0005).
ALTER TABLE "ai_usage_days"
    ADD CONSTRAINT "ai_usage_days_attributed_responses" CHECK ("attributed_responses" BETWEEN 0 AND "responses");

ALTER TABLE "ghost_seat_recommendations"
    ADD CONSTRAINT "ghost_seat_recommendations_other_account_days" CHECK (
        "other_account_days" IS NULL OR ("other_account_days" >= 0 AND "group" IN ('G3', 'G4'))
    );

ALTER TABLE "ai_usage_account_days"
    ADD CONSTRAINT "ai_usage_account_days_counts" CHECK ("responses" >= 0 AND "total_tokens" >= 0),
    ADD CONSTRAINT "ai_usage_account_days_account_ref" CHECK ("account_ref" ~ '^[0-9a-f]{64}$'),
    ADD CONSTRAINT "ai_usage_account_days_email_conflict" CHECK (NOT "email_conflicted" OR "email" IS NULL);
