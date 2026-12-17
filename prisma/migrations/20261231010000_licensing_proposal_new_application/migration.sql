-- Đ3 R2 (SPEC §3 R2, §4 M3, §11.2): allow department heads to propose NEW_APPLICATION for IT review.
-- Adds kind, optional application_id, intake columns, IT review columns, CHECK constraints, and split open-proposal indexes.
SET LOCAL lock_timeout = '5s';

ALTER TABLE "department_software_proposals"
    ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'CATALOG',
    ALTER COLUMN "application_id" DROP NOT NULL,
    ADD COLUMN "software_name" VARCHAR(200),
    ADD COLUMN "normalized_software_name" VARCHAR(200),
    ADD COLUMN "homepage_url" VARCHAR(500),
    ADD COLUMN "vendor_name" VARCHAR(200),
    ADD COLUMN "purpose" TEXT,
    ADD COLUMN "expected_users" INTEGER,
    ADD COLUMN "data_class" TEXT,
    ADD COLUMN "needs_sso" BOOLEAN,
    ADD COLUMN "integration_note" TEXT,
    ADD COLUMN "alternatives_considered" TEXT,
    ADD COLUMN "internal_software" BOOLEAN,
    ADD COLUMN "expected_plan_note" TEXT,
    ADD COLUMN "reference_url" VARCHAR(500),
    ADD COLUMN "review_admin_console" BOOLEAN,
    ADD COLUMN "review_sso" BOOLEAN,
    ADD COLUMN "review_member_export" BOOLEAN,
    ADD COLUMN "review_control_level" TEXT,
    ADD COLUMN "review_security_evidence" TEXT,
    ADD COLUMN "review_data_location" VARCHAR(200),
    ADD COLUMN "review_security_opinion" TEXT;

ALTER TABLE "department_software_proposals"
    ADD CONSTRAINT "department_software_proposals_kind_check"
        CHECK ("kind" IN ('CATALOG', 'NEW_APPLICATION')),
    ADD CONSTRAINT "department_software_proposals_data_class_check"
        CHECK ("data_class" IS NULL OR "data_class" IN ('NONE', 'INTERNAL', 'PERSONAL', 'SENSITIVE')),
    ADD CONSTRAINT "department_software_proposals_expected_users_check"
        CHECK ("expected_users" IS NULL OR ("expected_users" >= 1 AND "expected_users" <= 10000)),
    ADD CONSTRAINT "department_software_proposals_review_control_level_check"
        CHECK ("review_control_level" IS NULL OR "review_control_level" IN ('FULL', 'PARTIAL', 'UNCONTROLLABLE')),
    ADD CONSTRAINT "department_software_proposals_review_security_evidence_check"
        CHECK ("review_security_evidence" IS NULL OR "review_security_evidence" IN ('SOC2', 'ISO27001', 'OTHER', 'NONE')),
    ADD CONSTRAINT "department_software_proposals_catalog_columns_check"
        CHECK (
            ("kind" <> 'CATALOG')
            OR (
                "application_id" IS NOT NULL
                AND "software_name" IS NULL
                AND "normalized_software_name" IS NULL
                AND "homepage_url" IS NULL
                AND "vendor_name" IS NULL
                AND "purpose" IS NULL
                AND "expected_users" IS NULL
                AND "data_class" IS NULL
                AND "needs_sso" IS NULL
                AND "integration_note" IS NULL
                AND "alternatives_considered" IS NULL
                AND "internal_software" IS NULL
                AND "expected_plan_note" IS NULL
                AND "reference_url" IS NULL
                AND "review_admin_console" IS NULL
                AND "review_sso" IS NULL
                AND "review_member_export" IS NULL
                AND "review_control_level" IS NULL
                AND "review_security_evidence" IS NULL
                AND "review_data_location" IS NULL
                AND "review_security_opinion" IS NULL
            )
        ),
    ADD CONSTRAINT "department_software_proposals_new_application_intake_check"
        CHECK (
            ("kind" <> 'NEW_APPLICATION')
            OR (
                "software_name" IS NOT NULL AND btrim("software_name") <> ''
                AND "normalized_software_name" IS NOT NULL AND btrim("normalized_software_name") <> ''
                AND "homepage_url" IS NOT NULL AND btrim("homepage_url") <> ''
                AND "vendor_name" IS NOT NULL AND btrim("vendor_name") <> ''
                AND "purpose" IS NOT NULL AND btrim("purpose") <> ''
                AND "expected_users" IS NOT NULL
                AND "data_class" IS NOT NULL
                AND "needs_sso" IS NOT NULL
                AND "alternatives_considered" IS NOT NULL AND btrim("alternatives_considered") <> ''
                AND "internal_software" IS NOT NULL
            )
        ),
    ADD CONSTRAINT "department_software_proposals_accepted_application_check"
        CHECK ("state" <> 'ACCEPTED' OR "application_id" IS NOT NULL),
    ADD CONSTRAINT "department_software_proposals_new_application_accepted_review_check"
        CHECK (
            ("kind" <> 'NEW_APPLICATION' OR "state" <> 'ACCEPTED')
            OR (
                "application_id" IS NOT NULL
                AND "plan_id" IS NOT NULL
                AND "review_admin_console" IS NOT NULL
                AND "review_sso" IS NOT NULL
                AND "review_member_export" IS NOT NULL
                AND "review_control_level" IS NOT NULL
                AND "review_security_evidence" IS NOT NULL
                AND "review_data_location" IS NOT NULL AND btrim("review_data_location") <> ''
                AND ("data_class" <> 'SENSITIVE' OR ("review_security_opinion" IS NOT NULL AND btrim("review_security_opinion") <> ''))
            )
        );

DROP INDEX "department_software_proposals_one_open_key";

CREATE UNIQUE INDEX "department_software_proposals_open_catalog"
    ON "department_software_proposals"("department_id", "application_id", "plan_id") NULLS NOT DISTINCT
    WHERE "state" = 'PENDING' AND "kind" = 'CATALOG';

CREATE UNIQUE INDEX "department_software_proposals_open_new"
    ON "department_software_proposals"("department_id", "normalized_software_name")
    WHERE "state" = 'PENDING' AND "kind" = 'NEW_APPLICATION';
