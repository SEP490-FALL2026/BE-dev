-- Allow SYSTEM to cancel a QUEUED grant/extend task when a department transfer takes effect
-- (close_reason = 'TRANSFER_EFFECTIVE', closed_by_app_user_id IS NULL), while keeping the
-- CLOSED_FAILED branch and every other CANCELLED close_reason requiring closed_by_app_user_id.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
    old_definition TEXT;
    new_definition TEXT;
    anchor CONSTANT TEXT := '(status = ''CANCELLED''::"ProvisioningTaskStatus") AND (closed_by_app_user_id IS NOT NULL)';
    replacement CONSTANT TEXT := '(status = ''CANCELLED''::"ProvisioningTaskStatus") AND ((closed_by_app_user_id IS NOT NULL) OR (close_reason = ''TRANSFER_EFFECTIVE''::text))';
    closed_failed_anchor CONSTANT TEXT := '(status = ''CLOSED_FAILED''::"ProvisioningTaskStatus") AND (closed_by_app_user_id IS NOT NULL)';
    anchor_matches INT;
    closed_failed_matches INT;
BEGIN
    SELECT pg_get_constraintdef(c."oid") INTO old_definition
      FROM pg_constraint c
     WHERE c."conrelid" = 'provisioning_tasks'::regclass
       AND c."conname" = 'provisioning_tasks_status_columns';

    IF old_definition IS NULL THEN
        RAISE EXCEPTION 'provisioning_tasks_status_columns constraint was not found';
    END IF;

    anchor_matches := (length(old_definition) - length(replace(old_definition, anchor, ''))) / length(anchor);
    IF anchor_matches <> 1 THEN
        RAISE EXCEPTION 'provisioning_tasks_status_columns CANCELLED anchor matched % times (expected 1): %', anchor_matches, old_definition;
    END IF;

    new_definition := replace(old_definition, anchor, replacement);

    closed_failed_matches := (length(new_definition) - length(replace(new_definition, closed_failed_anchor, ''))) / length(closed_failed_anchor);
    IF closed_failed_matches <> 1 THEN
        RAISE EXCEPTION 'provisioning_tasks_status_columns CLOSED_FAILED guard matched % times (expected 1): %', closed_failed_matches, new_definition;
    END IF;

    ALTER TABLE "provisioning_tasks" DROP CONSTRAINT "provisioning_tasks_status_columns";
    EXECUTE 'ALTER TABLE "provisioning_tasks" ADD CONSTRAINT "provisioning_tasks_status_columns" ' || new_definition;
END
$$;
