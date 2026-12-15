BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE "offboarding_case_changes" DROP CONSTRAINT "offboarding_case_changes_changed_by_one";
ALTER TABLE "offboarding_case_changes" ADD CONSTRAINT "offboarding_case_changes_changed_by_one" CHECK (
    num_nonnulls("changed_by_app_user_id", "changed_by_ticket_id") = 1
    OR (
        "kind" IN ('ACCESS_BLOCKED', 'MAILBOX_LOCKED', 'CLOSED_BY_SYSTEM', 'MARKED_LEFT_BY_SYSTEM')
        AND "changed_by_app_user_id" IS NULL
        AND "changed_by_ticket_id" IS NULL
    )
);

ALTER TABLE "offboarding_cases" DROP CONSTRAINT "offboarding_cases_left_consistent_check";
ALTER TABLE "offboarding_cases" ADD CONSTRAINT "offboarding_cases_left_consistent_check" CHECK (
    (("state" = 'LEFT') = ("left_on" IS NOT NULL))
    AND (("left_on" IS NULL) = ("left_at" IS NULL))
    AND (("left_on" IS NOT NULL) OR ("left_by_app_user_id" IS NULL))
);

COMMIT;
