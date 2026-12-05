CREATE TABLE "invoice_tasks" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "subject_kind" TEXT NOT NULL,
    "subject_id" UUID NOT NULL,
    "payment_date" DATE NOT NULL,
    "due_on" DATE NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'OPEN',
    "closed_reason" TEXT,
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "invoice_tasks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invoice_tasks_subject_kind_check" CHECK ("subject_kind" IN ('SUBSCRIPTION', 'REQUEST', 'LICENSE_LOT')),
    CONSTRAINT "invoice_tasks_state_check" CHECK ("state" IN ('OPEN', 'DONE')),
    CONSTRAINT "invoice_tasks_closed_reason_check" CHECK ("closed_reason" IN ('INVOICED', 'ENDED')),
    CONSTRAINT "invoice_tasks_closed_check" CHECK (num_nonnulls("closed_reason", "closed_at") = CASE WHEN "state" = 'DONE' THEN 2 ELSE 0 END)
);

CREATE UNIQUE INDEX "invoice_tasks_subject_payment_key" ON "invoice_tasks"("subject_kind", "subject_id", "payment_date");

CREATE INDEX "invoice_tasks_state_due_on_idx" ON "invoice_tasks"("state", "due_on");
