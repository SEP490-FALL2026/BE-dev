BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "license_assignments"
    ADD COLUMN "role_right" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "role_right_origin_id" UUID,
    ADD COLUMN "role_right_lot_id" UUID,
    ADD CONSTRAINT "license_assignments_role_right_origin_id_fkey"
        FOREIGN KEY ("role_right_origin_id") REFERENCES "license_assignments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "license_assignments_role_right_lot_id_fkey"
        FOREIGN KEY ("role_right_lot_id") REFERENCES "license_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    DROP CONSTRAINT "license_assignments_handover_names_predecessor",
    ADD CONSTRAINT "license_assignments_handover_names_predecessor" CHECK (
        ("source" = 'HANDOVER' AND "predecessor_id" IS NOT NULL)
        OR ("source" = 'REQUEST')
        OR ("source" = 'BASELINE' AND "predecessor_id" IS NULL)
        OR ("source" = 'RENEWAL_CARRY' AND "predecessor_id" IS NOT NULL)
        OR ("source" = 'MACHINE_ACCOUNT_CONVERSION' AND "predecessor_id" IS NOT NULL)
        OR ("source" = 'ROLE_RIGHT' AND "predecessor_id" IS NULL)
    ),
    ADD CONSTRAINT "license_assignments_role_right_shape" CHECK (
        (CASE WHEN "role_right" THEN
            "kind" = 'PERSONAL'
            AND "source" IN ('ROLE_RIGHT', 'RENEWAL_CARRY')
            AND "role_right_origin_id" IS NOT NULL
            AND (("subscription_id" IS NOT NULL AND "role_right_lot_id" IS NULL)
                 OR ("subscription_id" IS NULL AND "role_right_lot_id" IS NOT NULL))
        ELSE
            "role_right_origin_id" IS NULL AND "role_right_lot_id" IS NULL
        END)
        AND ("source" <> 'ROLE_RIGHT' OR ("role_right" AND "role_right_origin_id" = "id"))
    );

CREATE OR REPLACE FUNCTION "license_assignment_reject_change"() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'A license assignment is never deleted'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_immutable';
    END IF;

    IF (NEW."id", NEW."organization_id", NEW."kind", NEW."source", NEW."plan_id", NEW."subscription_id",
        NEW."employee_id", NEW."account_identifier", NEW."normalized_account_identifier", NEW."reason",
        NEW."cost_center_id", NEW."owning_department_id", NEW."valid_from", NEW."valid_from_basis", NEW."predecessor_id",
        NEW."baseline_import_id", NEW."created_by_app_user_id", NEW."created_at",
        NEW."personal_commitment_months", NEW."billing_anchor_on",
        NEW."role_right", NEW."role_right_origin_id", NEW."role_right_lot_id")
       IS DISTINCT FROM
       (OLD."id", OLD."organization_id", OLD."kind", OLD."source", OLD."plan_id", OLD."subscription_id",
        OLD."employee_id", OLD."account_identifier", OLD."normalized_account_identifier", OLD."reason",
        OLD."cost_center_id", OLD."owning_department_id", OLD."valid_from", OLD."valid_from_basis", OLD."predecessor_id",
        OLD."baseline_import_id", OLD."created_by_app_user_id", OLD."created_at",
        OLD."personal_commitment_months", OLD."billing_anchor_on",
        OLD."role_right", OLD."role_right_origin_id", OLD."role_right_lot_id") THEN
        RAISE EXCEPTION 'Only when a license assignment ends and when it is expected to end may change'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_immutable';
    END IF;

    IF OLD."failed_at" IS NOT NULL
       AND (NEW."failed_at", NEW."cancelled_at", NEW."valid_until", NEW."expected_end_date")
           IS DISTINCT FROM (OLD."failed_at", OLD."cancelled_at", OLD."valid_until", OLD."expected_end_date") THEN
        RAISE EXCEPTION 'A license assignment that failed never changes again'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_failed_is_final';
    END IF;

    IF OLD."cancelled_at" IS NOT NULL
       AND (NEW."failed_at", NEW."cancelled_at", NEW."valid_until", NEW."expected_end_date")
           IS DISTINCT FROM (OLD."failed_at", OLD."cancelled_at", OLD."valid_until", OLD."expected_end_date") THEN
        RAISE EXCEPTION 'A license assignment that was cancelled never changes again'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_cancelled_is_final';
    END IF;

    IF OLD."failed_at" IS NULL AND NEW."failed_at" IS NOT NULL AND OLD."valid_until" IS NOT NULL THEN
        RAISE EXCEPTION 'Only an assignment that is still open can fail'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_failed_needs_open';
    END IF;

    IF OLD."cancelled_at" IS NULL AND NEW."cancelled_at" IS NOT NULL AND OLD."valid_until" IS NOT NULL THEN
        RAISE EXCEPTION 'Only an assignment that is still open can be cancelled'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_cancelled_needs_open';
    END IF;

    IF OLD."granted_on" IS NOT NULL AND NEW."granted_on" IS DISTINCT FROM OLD."granted_on" THEN
        RAISE EXCEPTION 'The day the task of the grant was completed is written once'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_granted_on_is_final';
    END IF;

    IF OLD."expected_end_date" IS NOT NULL AND NEW."expected_end_date" IS DISTINCT FROM OLD."expected_end_date"
       AND NOT (OLD."granted_on" IS NULL AND NEW."granted_on" IS NOT NULL AND NEW."expected_end_date" < OLD."expected_end_date") THEN
        RAISE EXCEPTION 'The day a license assignment is expected to end is not edited: a renewal is a new record'
            USING ERRCODE = '55000', CONSTRAINT = 'license_assignments_expected_end_is_final';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

ALTER TABLE "document_attachments"
    DROP CONSTRAINT "document_attachments_evidence_purpose",
    DROP CONSTRAINT "document_attachments_purpose_fits_owner",
    ADD CONSTRAINT "document_attachments_evidence_purpose" CHECK (
        "evidence_owner_kind" IS NULL OR "purpose" IN (
            'CANCELLATION_EVIDENCE', 'ACCOUNT_LOCK_EVIDENCE', 'MAILBOX_LOCK_EVIDENCE', 'RENEWAL_EVIDENCE',
            'DEVICE_EVIDENCE', 'SAAS_ISSUE_EVIDENCE', 'LICENSE_KEY_EVIDENCE', 'SEAT_CHANGE_EVIDENCE',
            'ROLE_RIGHT_EVIDENCE'
        )
    ),
    ADD CONSTRAINT "document_attachments_purpose_fits_owner" CHECK (
        ("contract_id" IS NULL OR "purpose" IN ('CONTRACT_ATTACHMENT', 'PURCHASE_DOCUMENT'))
        AND ("signer_employee_id" IS NULL OR "purpose" = 'SIGNATURE_RECORD')
        AND ("purchase_invoice_id" IS NULL OR "purpose" = 'PURCHASE_DOCUMENT')
        AND ("out_of_process_case_id" IS NULL OR "purpose" = 'PURCHASE_DOCUMENT')
        AND ("provisioning_task_id" IS NULL OR "purpose" IN ('PROVISIONING_EVIDENCE', 'ACCESS_CUT_EVIDENCE'))
        AND ("evidence_owner_kind" IS NULL OR ("evidence_owner_kind", "purpose") IN (
            ('ACCESS_REQUEST'::"EvidenceOwnerKind", 'CANCELLATION_EVIDENCE'::"DocumentPurpose"),
            ('OFFBOARDING_CASE'::"EvidenceOwnerKind", 'ACCOUNT_LOCK_EVIDENCE'::"DocumentPurpose"),
            ('OFFBOARDING_CASE'::"EvidenceOwnerKind", 'MAILBOX_LOCK_EVIDENCE'::"DocumentPurpose"),
            ('SUBSCRIPTION_RENEWAL'::"EvidenceOwnerKind", 'RENEWAL_EVIDENCE'::"DocumentPurpose"),
            ('MANAGED_DEVICE'::"EvidenceOwnerKind", 'DEVICE_EVIDENCE'::"DocumentPurpose"),
            ('SAAS_ISSUE'::"EvidenceOwnerKind", 'SAAS_ISSUE_EVIDENCE'::"DocumentPurpose"),
            ('LICENSE_KEY'::"EvidenceOwnerKind", 'LICENSE_KEY_EVIDENCE'::"DocumentPurpose"),
            ('SUBSCRIPTION_LINE'::"EvidenceOwnerKind", 'SEAT_CHANGE_EVIDENCE'::"DocumentPurpose"),
            ('LICENSE_ASSIGNMENT'::"EvidenceOwnerKind", 'ROLE_RIGHT_EVIDENCE'::"DocumentPurpose")
        ))
    );

COMMIT;
