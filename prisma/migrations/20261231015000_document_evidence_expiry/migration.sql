-- J3: Allow READY -> EXPIRED only for SAAS_ISSUE_EVIDENCE while preserving owner, attached_at and final_object_key.

ALTER TABLE "document_attachments"
  DROP CONSTRAINT IF EXISTS "document_attachments_final_key_when_kept",
  DROP CONSTRAINT IF EXISTS "document_attachments_owner_state";

ALTER TABLE "document_attachments"
  ADD CONSTRAINT "document_attachments_final_key_when_kept" CHECK (
    (
      "status" IN ('PENDING_ATTACH', 'READY')
      OR ("status" = 'EXPIRED' AND "purpose" = 'SAAS_ISSUE_EVIDENCE' AND "evidence_owner_id" IS NOT NULL)
    ) = ("final_object_key" IS NOT NULL)
  ),
  ADD CONSTRAINT "document_attachments_owner_state" CHECK (
    (
      "status" = 'READY'
      OR ("status" = 'EXPIRED' AND "purpose" = 'SAAS_ISSUE_EVIDENCE' AND "evidence_owner_id" IS NOT NULL)
    ) = (
      "contract_id" IS NOT NULL OR "signer_employee_id" IS NOT NULL OR "purchase_invoice_id" IS NOT NULL
      OR "out_of_process_case_id" IS NOT NULL OR "provisioning_task_id" IS NOT NULL OR "evidence_owner_id" IS NOT NULL
    )
    AND (
      "status" = 'READY'
      OR ("status" = 'EXPIRED' AND "purpose" = 'SAAS_ISSUE_EVIDENCE' AND "evidence_owner_id" IS NOT NULL)
    ) = ("attached_at" IS NOT NULL)
    AND num_nonnulls(
      "contract_id", "signer_employee_id", "purchase_invoice_id",
      "out_of_process_case_id", "provisioning_task_id", "evidence_owner_id"
    ) <= 1
  );

CREATE OR REPLACE FUNCTION "document_attachment_guard"() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A document is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'document_attachments_kept';
    END IF;

    IF (NEW."id", NEW."organization_id", NEW."purpose", NEW."file_name", NEW."content_type", NEW."size_bytes",
        NEW."object_key", NEW."uploaded_by_app_user_id", NEW."created_at")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."purpose", OLD."file_name", OLD."content_type", OLD."size_bytes",
        OLD."object_key", OLD."uploaded_by_app_user_id", OLD."created_at") THEN
        RAISE EXCEPTION 'What was declared of a document never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'document_attachments_declared';
    END IF;

    IF OLD."final_object_key" IS NOT NULL AND NEW."final_object_key" IS DISTINCT FROM OLD."final_object_key" THEN
        RAISE EXCEPTION 'Where a kept file is stored never changes'
            USING ERRCODE = '55000', CONSTRAINT = 'document_attachments_final_key_fixed';
    END IF;

    IF OLD."status"::text = 'READY' AND NEW."status"::text = 'EXPIRED' THEN
        IF OLD."purpose"::text <> 'SAAS_ISSUE_EVIDENCE' THEN
            RAISE EXCEPTION 'A document moves one way and an attached, quarantined or expired one stays as it is'
                USING ERRCODE = '55000', CONSTRAINT = 'document_attachments_one_way';
        END IF;
        IF (NEW."evidence_owner_kind", NEW."evidence_owner_id", NEW."attached_at", NEW."final_object_key")
           IS DISTINCT FROM
           (OLD."evidence_owner_kind", OLD."evidence_owner_id", OLD."attached_at", OLD."final_object_key") THEN
            RAISE EXCEPTION 'An expired SAAS_ISSUE_EVIDENCE document keeps its owner, attachment time and final key'
                USING ERRCODE = '55000', CONSTRAINT = 'document_attachments_one_way';
        END IF;
    ELSIF OLD."status"::text IN ('READY', 'QUARANTINED', 'EXPIRED') OR NOT (
           (OLD."status"::text = 'AWAITING_UPLOAD' AND NEW."status"::text IN ('AWAITING_UPLOAD', 'PENDING_ATTACH', 'QUARANTINED', 'EXPIRED'))
        OR (OLD."status"::text = 'PENDING_ATTACH' AND NEW."status"::text IN ('PENDING_ATTACH', 'READY'))
    ) THEN
        RAISE EXCEPTION 'A document moves one way and an attached, quarantined or expired one stays as it is'
            USING ERRCODE = '55000', CONSTRAINT = 'document_attachments_one_way';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
