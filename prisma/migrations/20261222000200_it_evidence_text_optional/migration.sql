-- Read the installed CHECK, retain its other predicates and stop on schema drift.
DO $$
DECLARE
    item record;
    definition text;
BEGIN
    FOR item IN SELECT * FROM (VALUES
        ('provisioning_tasks', 'provisioning_tasks_status_columns',
         $old$(evidence IS NOT NULL) AND (length(btrim(evidence)) > 0)$old$,
         $new$((evidence IS NULL) OR (length(btrim(evidence)) > 0))$new$),
        ('provisioning_tasks', 'provisioning_tasks_revocation_columns',
         $old$(access_evidence IS NOT NULL) AND (length(btrim(access_evidence)) > 0)$old$,
         $new$((access_evidence IS NULL) OR (length(btrim(access_evidence)) > 0))$new$),
        ('provisioning_tasks', 'provisioning_tasks_revocation_columns',
         $old$ AND ((completion <> 'ALREADY_GONE'::"RevocationCompletion") OR ((completion_note IS NOT NULL) AND (length(btrim(completion_note)) > 0)))$old$,
         ''),
        ('offboarding_cases', 'offboarding_cases_account_lock_check',
         $old$(account_lock_at IS NULL) = (account_lock_note IS NULL)$old$,
         $new$(account_lock_at IS NOT NULL) OR (account_lock_note IS NULL)$new$),
        ('saas_issues', 'saas_issues_resolved_has_result',
         $old$(resolution IS NOT NULL) AND $old$,
         ''),
        ('saas_issues', 'saas_issues_closed_has_moment',
         $old$ AND (resolution IS NOT NULL)$old$,
         ''),
        ('saas_issues', 'saas_issues_duplicate_has_original',
         $old$(duplicate_reason IS NOT NULL) AND (length(btrim(duplicate_reason)) > 0)$old$,
         $new$((duplicate_reason IS NULL) OR (length(btrim(duplicate_reason)) > 0))$new$),
        ('managed_devices', 'managed_devices_void_complete',
         $old$(voided_at IS NULL) = (void_reason IS NULL)$old$,
         $new$(voided_at IS NOT NULL) OR (void_reason IS NULL)$new$),
        ('managed_devices', 'managed_devices_retired_complete',
         $old$(retired_at IS NULL) = (retirement_reason IS NULL)$old$,
         $new$(retired_at IS NOT NULL) OR (retirement_reason IS NULL)$new$),
        ('device_return_tasks', 'device_return_tasks_outcome',
         $old$(btrim(COALESCE(outcome_note, ''::text)) <> ''::text)$old$,
         $new$((outcome_note IS NULL) OR (btrim(outcome_note) <> ''::text))$new$),
        ('device_return_tasks', 'device_return_tasks_software_removal',
         $old$(btrim(COALESCE(software_removal_note, ''::text)) <> ''::text)$old$,
         $new$((software_removal_note IS NULL) OR (btrim(software_removal_note) <> ''::text))$new$),
        ('device_registrations', 'device_registrations_software_removal',
         $old$(btrim(COALESCE(software_removal_note, ''::text)) <> ''::text)$old$,
         $new$((software_removal_note IS NULL) OR (btrim(software_removal_note) <> ''::text))$new$),
        ('seat_changes', 'seat_changes_note_check',
         $old$ AND (((source <> 'VENDOR_RECORD'::text) AND (refunded_seat_change_id IS NULL)) OR (note IS NOT NULL))$old$,
         '')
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
