-- CreateTable
CREATE TABLE "request_analyses" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "subject_kind" TEXT NOT NULL,
    "subject_id" UUID NOT NULL,
    "step_id" UUID NOT NULL,
    "step_kind" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "provider_mode" "AiProviderMode" NOT NULL,
    "attempt" SMALLINT NOT NULL DEFAULT 1,
    "not_before" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "invocation_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error_code" TEXT,
    "readings" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "request_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_invoice_readings" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "requested_by_app_user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "provider_mode" "AiProviderMode" NOT NULL,
    "invocation_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "fields" JSONB,
    "attempt" SMALLINT NOT NULL DEFAULT 1,
    "not_before" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "error_code" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ(3),
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "purchase_invoice_readings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "decision_analysis_feedback" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "actor_app_user_id" UUID NOT NULL,
    "finding_code" TEXT,
    "fact_code" TEXT,
    "verdict" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decision_analysis_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "request_analyses_claim" ON "request_analyses"("status", "not_before", "created_at", "id");

-- CreateIndex
CREATE INDEX "request_analyses_subject_history" ON "request_analyses"("organization_id", "subject_kind", "subject_id", "fingerprint", "provider_mode", "created_at");

-- CreateIndex
CREATE INDEX "purchase_invoice_readings_claim" ON "purchase_invoice_readings"("status", "not_before", "created_at", "id");

CREATE INDEX "request_analyses_progress" ON "request_analyses"("started_at");
CREATE INDEX "request_analyses_subject_lookup" ON "request_analyses"("subject_kind", "subject_id");
CREATE INDEX "purchase_invoice_readings_progress" ON "purchase_invoice_readings"("started_at");

-- CreateIndex
CREATE INDEX "decision_analysis_feedback_request" ON "decision_analysis_feedback"("organization_id", "request_id", "created_at", "id");

-- AddForeignKey
ALTER TABLE "request_analyses" ADD CONSTRAINT "request_analyses_invocation_id_fkey" FOREIGN KEY ("invocation_id") REFERENCES "ai_invocations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_invoice_readings" ADD CONSTRAINT "purchase_invoice_readings_invocation_id_fkey" FOREIGN KEY ("invocation_id") REFERENCES "ai_invocations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Work statuses and attempts are closed, while source identifiers remain values without cross-module foreign keys.
ALTER TABLE "request_analyses"
  ADD CONSTRAINT "request_analyses_status_check" CHECK ("status" IN ('PENDING','RUNNING','DONE','FAILED')),
  ADD CONSTRAINT "request_analyses_attempt_check" CHECK ("attempt" IN (1,2)),
  ADD CONSTRAINT "request_analyses_subject_kind_check" CHECK ("subject_kind" IN ('REQUEST','TICKET','GROUP')),
  ADD CONSTRAINT "request_analyses_step_kind_check" CHECK ("step_kind" IN ('NEED','SPEND'));
CREATE UNIQUE INDEX "request_analyses_active_subject" ON "request_analyses"
  ("organization_id","subject_kind","subject_id","fingerprint","provider_mode")
  WHERE "status" IN ('PENDING','RUNNING','DONE');

ALTER TABLE "purchase_invoice_readings"
  ADD CONSTRAINT "purchase_invoice_readings_status_check" CHECK ("status" IN ('PENDING','RUNNING','COMPLETED','NOT_READABLE','FAILED')),
  ADD CONSTRAINT "purchase_invoice_readings_attempt_check" CHECK ("attempt" IN (1,2)),
  ADD CONSTRAINT "purchase_invoice_readings_kind_check" CHECK ("kind" IN ('REQUEST','SUBSCRIPTION','LICENSE_LOT'));
CREATE UNIQUE INDEX "purchase_invoice_readings_active_document" ON "purchase_invoice_readings"
  ("organization_id","document_id","provider_mode")
  WHERE "status" IN ('PENDING','RUNNING','COMPLETED','NOT_READABLE');

ALTER TABLE "decision_analysis_feedback"
  ADD CONSTRAINT "decision_analysis_feedback_verdict_check" CHECK ("verdict" IN ('USEFUL','WRONG')),
  ADD CONSTRAINT "decision_analysis_feedback_target_check" CHECK (("finding_code" IS NULL) <> ("fact_code" IS NULL));
