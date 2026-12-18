BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "budget_attachments" ADD COLUMN "review_line_id" UUID;
ALTER TABLE "budget_review_lines"
    ADD COLUMN "explanation_needs_form_lines" JSONB,
    ADD COLUMN "explanation_needs_form_attachment_id" UUID;

CREATE INDEX "budget_attachments_review_line_id_idx" ON "budget_attachments"("review_line_id");
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_review_line_id_fkey"
    FOREIGN KEY ("review_line_id") REFERENCES "budget_review_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_review_lines" ADD CONSTRAINT "budget_review_lines_explanation_needs_form_attachment_id_fkey"
    FOREIGN KEY ("explanation_needs_form_attachment_id") REFERENCES "budget_attachments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_target_owner_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_target_owner_check" CHECK (
    num_nonnulls("proposal_id", "version_id", "adjustment_request_id", "cycle_id", "review_line_id") <= 1
    AND ("target"::text = 'REVIEW_EXPLANATION' OR "review_line_id" IS NULL)
    AND (
        ("target"::text = 'PROPOSAL' AND "version_id" IS NULL AND "adjustment_request_id" IS NULL AND "cycle_id" IS NULL)
        OR ("target"::text = 'VERSION' AND "version_id" IS NOT NULL AND "proposal_id" IS NULL AND "adjustment_request_id" IS NULL AND "cycle_id" IS NULL)
        OR ("target"::text = 'ADJUSTMENT_REQUEST' AND "proposal_id" IS NULL AND "version_id" IS NULL AND "cycle_id" IS NULL)
        OR ("target"::text = 'REVIEW_EXPLANATION' AND num_nonnulls("proposal_id", "version_id", "adjustment_request_id", "cycle_id") = 0)
        OR ("target"::text IN ('CYCLE', 'CYCLE_FORM') AND "cycle_id" IS NOT NULL AND "proposal_id" IS NULL AND "version_id" IS NULL AND "adjustment_request_id" IS NULL)
    )
);

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_proposal_status_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_proposal_status_check" CHECK (
    ("target"::text <> 'PROPOSAL' OR (("status"::text = 'ATTACHED') = ("proposal_id" IS NOT NULL)))
    AND ("target"::text <> 'ADJUSTMENT_REQUEST' OR (("status"::text = 'ATTACHED') = ("adjustment_request_id" IS NOT NULL)))
    AND ("target"::text <> 'REVIEW_EXPLANATION' OR (("status"::text IN ('ATTACHED', 'REMOVED')) = ("review_line_id" IS NOT NULL)))
);

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_uploaded_target_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_uploaded_target_check" CHECK (
    "status"::text <> 'UPLOADED' OR "target"::text IN ('PROPOSAL', 'ADJUSTMENT_REQUEST', 'REVIEW_EXPLANATION')
);

ALTER TABLE "budget_attachments" DROP CONSTRAINT "budget_attachments_removed_target_check";
ALTER TABLE "budget_attachments" ADD CONSTRAINT "budget_attachments_removed_target_check" CHECK (
    "status"::text <> 'REMOVED' OR "target"::text IN ('VERSION', 'CYCLE', 'CYCLE_FORM', 'REVIEW_EXPLANATION')
);

CREATE OR REPLACE FUNCTION "budget_attachment_guard"() RETURNS trigger AS $$
DECLARE
    v_version_state "BudgetVersionState";
    v_version_detached_at TIMESTAMPTZ(3);
    v_proposal_state "BudgetProposalState";
    v_adjustment_request_state TEXT;
    v_review_period_state TEXT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A budget attachment is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_kept';
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW."status"::text <> 'AWAITING_UPLOAD'
            OR NEW."proposal_id" IS NOT NULL
            OR NEW."adjustment_request_id" IS NOT NULL
            OR NEW."review_line_id" IS NOT NULL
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

    IF OLD."review_line_id" IS NOT NULL AND NEW."review_line_id" IS DISTINCT FROM OLD."review_line_id" THEN
        RAISE EXCEPTION 'The review line of a budget attachment is set once'
            USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_fixed';
    END IF;

    IF OLD."status"::text IN ('REMOVED', 'QUARANTINED', 'EXPIRED', 'DISCARDED') OR NOT (
        (OLD."status"::text = 'AWAITING_UPLOAD' AND (
            (NEW."status"::text = 'AWAITING_UPLOAD')
            OR (NEW."status"::text = 'UPLOADED' AND OLD."target"::text IN ('PROPOSAL', 'ADJUSTMENT_REQUEST', 'REVIEW_EXPLANATION'))
            OR (NEW."status"::text = 'ATTACHED' AND OLD."target"::text IN ('VERSION', 'CYCLE', 'CYCLE_FORM'))
            OR (NEW."status"::text IN ('QUARANTINED', 'EXPIRED', 'DISCARDED'))
        ))
        OR (OLD."status"::text = 'UPLOADED' AND (
            NEW."status"::text IN ('UPLOADED', 'ATTACHED', 'EXPIRED', 'DISCARDED')
        ))
        OR (OLD."status"::text = 'ATTACHED' AND (
            NEW."status"::text = 'ATTACHED'
            OR (NEW."status"::text = 'REMOVED' AND OLD."target"::text IN ('VERSION', 'CYCLE', 'CYCLE_FORM', 'REVIEW_EXPLANATION'))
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
        ELSIF NEW."target"::text = 'REVIEW_EXPLANATION' THEN
            SELECT p."state" INTO v_review_period_state
            FROM "budget_review_lines" l JOIN "budget_review_periods" p ON p."id" = l."period_id"
            WHERE l."id" = NEW."review_line_id" AND p."organization_id" = NEW."organization_id";

            IF v_review_period_state IS DISTINCT FROM 'AWAITING_EXPLANATIONS' THEN
                RAISE EXCEPTION 'A review explanation attachment can only change while the period awaits explanations'
                    USING ERRCODE = '55000', CONSTRAINT = 'budget_attachments_target_locked';
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION budget_review_lines_explanation_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  period_state text;
BEGIN
  IF NEW.explanation_status IS DISTINCT FROM OLD.explanation_status
     OR NEW.explanation_cause IS DISTINCT FROM OLD.explanation_cause
     OR NEW.explanation_persistence IS DISTINCT FROM OLD.explanation_persistence
     OR NEW.explanation_action IS DISTINCT FROM OLD.explanation_action
     OR NEW.explanation_needs_amount_minor IS DISTINCT FROM OLD.explanation_needs_amount_minor
     OR NEW.explanation_needs_form_lines IS DISTINCT FROM OLD.explanation_needs_form_lines
     OR NEW.explanation_needs_form_attachment_id IS DISTINCT FROM OLD.explanation_needs_form_attachment_id
     OR NEW.explanation_needs_note IS DISTINCT FROM OLD.explanation_needs_note
     OR NEW.explained_by_employee_id IS DISTINCT FROM OLD.explained_by_employee_id
     OR NEW.explained_at IS DISTINCT FROM OLD.explained_at THEN
    SELECT state INTO period_state FROM budget_review_periods WHERE id = NEW.period_id;
    IF period_state IS DISTINCT FROM 'AWAITING_EXPLANATIONS' THEN
      RAISE EXCEPTION 'the explanation of a line moves only while its period waits for explanations (UPDATE rejected)' USING ERRCODE = 'restrict_violation';
    END IF;
    IF OLD.explanation_status NOT IN ('PENDING', 'EXPLAINED') THEN
      RAISE EXCEPTION 'a line that was not asked, or was closed unexplained, takes no explanation (UPDATE rejected)' USING ERRCODE = 'restrict_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
