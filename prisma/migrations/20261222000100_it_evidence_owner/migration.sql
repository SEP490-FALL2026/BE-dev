ALTER TABLE document_attachments
    ADD COLUMN evidence_owner_kind "EvidenceOwnerKind",
    ADD COLUMN evidence_owner_id uuid,
    ADD CONSTRAINT document_attachments_evidence_owner_pair
        CHECK ((evidence_owner_kind IS NULL) = (evidence_owner_id IS NULL)),
    ADD CONSTRAINT document_attachments_evidence_purpose CHECK (
        evidence_owner_kind IS NULL OR purpose IN (
            'CANCELLATION_EVIDENCE',
            'ACCOUNT_LOCK_EVIDENCE',
            'MAILBOX_LOCK_EVIDENCE',
            'RENEWAL_EVIDENCE',
            'DEVICE_EVIDENCE',
            'SAAS_ISSUE_EVIDENCE',
            'LICENSE_KEY_EVIDENCE',
            'SEAT_CHANGE_EVIDENCE'
        ));

CREATE INDEX document_attachments_evidence_owner_idx
    ON document_attachments (evidence_owner_kind, evidence_owner_id, attached_at);

-- Read the installed CHECK, retain its other predicates and stop on schema drift.
DO $$
DECLARE
    item record;
    definition text;
BEGIN
    FOR item IN SELECT * FROM (VALUES
        ('document_attachments', 'document_attachments_owner_state',
         $old$(provisioning_task_id IS NOT NULL)$old$,
         $new$(provisioning_task_id IS NOT NULL) OR (evidence_owner_id IS NOT NULL)$new$),
        ('document_attachments', 'document_attachments_owner_state',
         $old$out_of_process_case_id, provisioning_task_id)$old$,
         $new$out_of_process_case_id, provisioning_task_id, evidence_owner_id)$new$),
        ('document_attachments', 'document_attachments_purpose_fits_owner',
         $old$((provisioning_task_id IS NULL) OR (purpose = ANY (ARRAY['PROVISIONING_EVIDENCE'::"DocumentPurpose", 'ACCESS_CUT_EVIDENCE'::"DocumentPurpose"])))$old$,
         $new$((provisioning_task_id IS NULL) OR (purpose IN ('PROVISIONING_EVIDENCE','ACCESS_CUT_EVIDENCE'))) AND (evidence_owner_kind IS NULL OR (evidence_owner_kind, purpose) IN (
              ('ACCESS_REQUEST'::"EvidenceOwnerKind", 'CANCELLATION_EVIDENCE'::"DocumentPurpose"),
              ('OFFBOARDING_CASE'::"EvidenceOwnerKind", 'ACCOUNT_LOCK_EVIDENCE'::"DocumentPurpose"),
              ('OFFBOARDING_CASE'::"EvidenceOwnerKind", 'MAILBOX_LOCK_EVIDENCE'::"DocumentPurpose"),
              ('SUBSCRIPTION_RENEWAL'::"EvidenceOwnerKind", 'RENEWAL_EVIDENCE'::"DocumentPurpose"),
              ('MANAGED_DEVICE'::"EvidenceOwnerKind", 'DEVICE_EVIDENCE'::"DocumentPurpose"),
              ('SAAS_ISSUE'::"EvidenceOwnerKind", 'SAAS_ISSUE_EVIDENCE'::"DocumentPurpose"),
              ('LICENSE_KEY'::"EvidenceOwnerKind", 'LICENSE_KEY_EVIDENCE'::"DocumentPurpose"),
              ('SUBSCRIPTION_LINE'::"EvidenceOwnerKind", 'SEAT_CHANGE_EVIDENCE'::"DocumentPurpose")
            ))$new$)
    ) AS edits(table_name, check_name, anchor, replacement) LOOP
        SELECT pg_get_constraintdef(c.oid) INTO STRICT definition
          FROM pg_constraint c WHERE c.conrelid = item.table_name::regclass AND c.conname = item.check_name;
        IF (length(definition) - length(replace(definition, item.anchor, ''))) / length(item.anchor) <> 1 THEN
            RAISE EXCEPTION 'Unexpected definition of %', item.check_name;
        END IF;
        EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', item.table_name, item.check_name);
        EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I %s', item.table_name, item.check_name,
                       replace(definition, item.anchor, item.replacement));
    END LOOP;
END
$$;
