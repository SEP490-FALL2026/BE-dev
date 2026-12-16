SET LOCAL lock_timeout = '5s';

-- Lock order: budget_cycles -> budget_versions -> budget_adjustment_requests -> budget_attachments
ALTER TABLE "budget_cycles"
    ADD COLUMN "ceiling_document_check" JSONB;

ALTER TABLE "budget_versions"
    ADD COLUMN "form_lines" JSONB,
    ADD COLUMN "form_warnings" JSONB,
    ADD COLUMN "form_attachment_id" UUID;

ALTER TABLE "budget_adjustment_requests"
    ADD COLUMN "form_lines" JSONB;

ALTER TABLE "budget_attachments"
    ADD COLUMN "adjustment_request_id" UUID,
    ADD COLUMN "cycle_id" UUID;

CREATE INDEX "budget_versions_form_attachment_id_idx" ON "budget_versions"("form_attachment_id");
CREATE INDEX "budget_attachments_adjustment_request_id_idx" ON "budget_attachments"("adjustment_request_id");
CREATE INDEX "budget_attachments_cycle_id_idx" ON "budget_attachments"("cycle_id");

ALTER TABLE "budget_versions" ADD CONSTRAINT "budget_versions_form_attachment_id_fkey"
    FOREIGN KEY ("form_attachment_id") REFERENCES "budget_attachments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_adjustment_request_id_fkey"
    FOREIGN KEY ("adjustment_request_id") REFERENCES "budget_adjustment_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_cycle_id_fkey"
    FOREIGN KEY ("cycle_id") REFERENCES "budget_cycles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_target_owner_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_target_owner_check" CHECK (
    num_nonnulls("proposal_id", "version_id", "adjustment_request_id", "cycle_id") <= 1
    AND (
        ("target"::text = 'PROPOSAL' AND "version_id" IS NULL AND "adjustment_request_id" IS NULL AND "cycle_id" IS NULL)
        OR ("target"::text = 'VERSION' AND "version_id" IS NOT NULL AND "proposal_id" IS NULL AND "adjustment_request_id" IS NULL AND "cycle_id" IS NULL)
        OR ("target"::text = 'ADJUSTMENT_REQUEST' AND "proposal_id" IS NULL AND "version_id" IS NULL AND "cycle_id" IS NULL)
        OR ("target"::text IN ('CYCLE', 'CYCLE_FORM') AND "cycle_id" IS NOT NULL AND "proposal_id" IS NULL AND "version_id" IS NULL AND "adjustment_request_id" IS NULL)
    )
);

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_proposal_status_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_proposal_status_check" CHECK (
    ("target"::text <> 'PROPOSAL' OR (("status"::text = 'ATTACHED') = ("proposal_id" IS NOT NULL)))
    AND ("target"::text <> 'ADJUSTMENT_REQUEST' OR (("status"::text = 'ATTACHED') = ("adjustment_request_id" IS NOT NULL)))
);

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_uploaded_target_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_uploaded_target_check" CHECK (
    "status"::text <> 'UPLOADED' OR "target"::text IN ('PROPOSAL', 'ADJUSTMENT_REQUEST')
);

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_removed_target_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_removed_target_check" CHECK (
    "status"::text <> 'REMOVED' OR "target"::text IN ('VERSION', 'CYCLE', 'CYCLE_FORM')
);

CREATE OR REPLACE FUNCTION "budget_attachment_guard"() RETURNS trigger AS $$
DECLARE
    v_version_state "BudgetVersionState";
    v_version_detached_at TIMESTAMPTZ(3);
    v_proposal_state "BudgetProposalState";
    v_adjustment_request_state TEXT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A budget attachment is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_kept';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW."status"::text <> 'AWAITING_UPLOAD'
            OR NEW."proposal_id" IS NOT NULL
            OR NEW."adjustment_request_id" IS NOT NULL
            OR NEW."final_object_key" IS NOT NULL THEN
            RAISE EXCEPTION 'A budget attachment is born awaiting upload without proposal, adjustment request or final key'
                USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_born_awaiting';
        END IF;

        IF NEW."target"::text = 'VERSION' THEN
            SELECT "state", "detached_at" INTO v_version_state, v_version_detached_at
            FROM "budget_versions" WHERE "id" = NEW."version_id";

            IF v_version_state::text NOT IN ('DRAFT', 'CHANGES_REQUESTED') OR v_version_detached_at IS NOT NULL THEN
                RAISE EXCEPTION 'A version attachment can only be declared for an editable version'
                    USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_target_locked';
            END IF;
        END IF;

        RETURN NEW;
    END IF;

    -- UPDATE
    IF (NEW."id", NEW."organization_id", NEW."target", NEW."file_name", NEW."content_type", NEW."size_bytes",
        NEW."object_key", NEW."uploaded_by_employee_id", NEW."created_at", NEW."version_id", NEW."cycle_id")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."target", OLD."file_name", OLD."content_type", OLD."size_bytes",
        OLD."object_key", OLD."uploaded_by_employee_id", OLD."created_at", OLD."version_id", OLD."cycle_id") THEN
        RAISE EXCEPTION 'What was declared of a budget attachment never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_declared';
    END IF;

    IF OLD."final_object_key" IS NOT NULL AND NEW."final_object_key" IS DISTINCT FROM OLD."final_object_key" THEN
        RAISE EXCEPTION 'Where a kept budget attachment is stored never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_fixed';
    END IF;

    IF OLD."proposal_id" IS NOT NULL AND NEW."proposal_id" IS DISTINCT FROM OLD."proposal_id" THEN
        RAISE EXCEPTION 'The proposal of a budget attachment is set once'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_fixed';
    END IF;

    IF OLD."adjustment_request_id" IS NOT NULL AND NEW."adjustment_request_id" IS DISTINCT FROM OLD."adjustment_request_id" THEN
        RAISE EXCEPTION 'The adjustment request of a budget attachment is set once'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_fixed';
    END IF;

    IF OLD."status"::text IN ('REMOVED', 'QUARANTINED', 'EXPIRED', 'DISCARDED') OR NOT (
        (OLD."status"::text = 'AWAITING_UPLOAD' AND (
            (NEW."status"::text = 'AWAITING_UPLOAD')
            OR (NEW."status"::text = 'UPLOADED' AND OLD."target"::text IN ('PROPOSAL', 'ADJUSTMENT_REQUEST'))
            OR (NEW."status"::text = 'ATTACHED' AND OLD."target"::text IN ('VERSION', 'CYCLE', 'CYCLE_FORM'))
            OR (NEW."status"::text IN ('QUARANTINED', 'EXPIRED', 'DISCARDED'))
        ))
        OR (OLD."status"::text = 'UPLOADED' AND (
            NEW."status"::text IN ('UPLOADED', 'ATTACHED', 'EXPIRED', 'DISCARDED')
        ))
        OR (OLD."status"::text = 'ATTACHED' AND (
            NEW."status"::text = 'ATTACHED'
            OR (NEW."status"::text = 'REMOVED' AND OLD."target"::text IN ('VERSION', 'CYCLE', 'CYCLE_FORM'))
        ))
    ) THEN
        RAISE EXCEPTION 'A budget attachment moves one way and terminal states stay as they are'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_one_way';
    END IF;

    IF NEW."status"::text IN ('ATTACHED', 'REMOVED') AND NEW."status"::text IS DISTINCT FROM OLD."status"::text THEN
        IF NEW."target"::text = 'VERSION' THEN
            SELECT "state", "detached_at" INTO v_version_state, v_version_detached_at
            FROM "budget_versions" WHERE "id" = NEW."version_id";

            IF v_version_state::text NOT IN ('DRAFT', 'CHANGES_REQUESTED') OR v_version_detached_at IS NOT NULL THEN
                RAISE EXCEPTION 'A version attachment can only be attached or removed on an editable version'
                    USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_target_locked';
            END IF;
        ELSIF NEW."target"::text = 'PROPOSAL' THEN
            SELECT "state" INTO v_proposal_state
            FROM "budget_proposals" WHERE "id" = NEW."proposal_id";

            IF v_proposal_state::text <> 'SUBMITTED' THEN
                RAISE EXCEPTION 'A proposal attachment can only be attached to a submitted proposal'
                    USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_target_locked';
            END IF;
        ELSIF NEW."target"::text = 'ADJUSTMENT_REQUEST' THEN
            SELECT "state" INTO v_adjustment_request_state
            FROM "budget_adjustment_requests" WHERE "id" = NEW."adjustment_request_id";

            IF v_adjustment_request_state <> 'SUBMITTED' THEN
                RAISE EXCEPTION 'An adjustment request attachment can only be attached to a submitted adjustment request'
                    USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_target_locked';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
