BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE "document_attachments"
    DROP CONSTRAINT "document_attachments_evidence_purpose",
    DROP CONSTRAINT "document_attachments_purpose_fits_owner",
    ADD CONSTRAINT "document_attachments_evidence_purpose" CHECK (
        "evidence_owner_kind" IS NULL OR "purpose" IN (
            'CANCELLATION_EVIDENCE', 'ACCOUNT_LOCK_EVIDENCE', 'MAILBOX_LOCK_EVIDENCE', 'RENEWAL_EVIDENCE',
            'DEVICE_EVIDENCE', 'SAAS_ISSUE_EVIDENCE', 'LICENSE_KEY_EVIDENCE', 'SEAT_CHANGE_EVIDENCE',
            'ROLE_RIGHT_EVIDENCE', 'INVOICE_DISCREPANCY_EVIDENCE'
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
            ('LICENSE_ASSIGNMENT'::"EvidenceOwnerKind", 'ROLE_RIGHT_EVIDENCE'::"DocumentPurpose"),
            ('INVOICE_DISCREPANCY'::"EvidenceOwnerKind", 'INVOICE_DISCREPANCY_EVIDENCE'::"DocumentPurpose")
        ))
    );

COMMIT;
