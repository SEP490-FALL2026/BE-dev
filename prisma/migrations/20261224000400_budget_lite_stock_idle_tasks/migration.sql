-- Stock idle tasks (budget-lite H5): a subscription or a license lot whose idle cost is over the threshold opens a task for the
-- IT Admin who answers for it. Expand only: one new table, nothing read by running code before it.
CREATE TABLE "stock_idle_tasks" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "subject_kind" TEXT NOT NULL,
    "subject_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "ratio_percent" DECIMAL(7,2) NOT NULL,
    "assignee_employee_id" UUID NOT NULL,
    "due_on" DATE NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'OPEN',
    "outcome" TEXT,
    "note" TEXT,
    "done_by_employee_id" UUID,
    "done_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_idle_tasks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "stock_idle_tasks_subject_kind_check" CHECK ("subject_kind" IN ('SUBSCRIPTION', 'LICENSE_LOT')),
    CONSTRAINT "stock_idle_tasks_month_check" CHECK (EXTRACT(DAY FROM "month") = 1),
    CONSTRAINT "stock_idle_tasks_state_check" CHECK ("state" IN ('OPEN', 'DONE')),
    CONSTRAINT "stock_idle_tasks_outcome_check" CHECK ("outcome" IN ('REASSIGN', 'REDUCE_AT_NEXT_ADJUSTMENT')),
    CONSTRAINT "stock_idle_tasks_note_check" CHECK (char_length("note") BETWEEN 1 AND 1000),
    -- What was done is written all together, with DONE, and not before.
    CONSTRAINT "stock_idle_tasks_done_check" CHECK (
        num_nonnulls("outcome", "note", "done_by_employee_id", "done_at") = CASE WHEN "state" = 'DONE' THEN 4 ELSE 0 END
    )
);

CREATE UNIQUE INDEX "stock_idle_tasks_subject_kind_subject_id_month_key" ON "stock_idle_tasks" ("subject_kind", "subject_id", "month");
-- One open task a subject, whatever the month.
CREATE UNIQUE INDEX "stock_idle_tasks_open_subject_key" ON "stock_idle_tasks" ("subject_kind", "subject_id") WHERE "state" = 'OPEN';
CREATE INDEX "stock_idle_tasks_assignee_employee_id_state_idx" ON "stock_idle_tasks" ("assignee_employee_id", "state");
