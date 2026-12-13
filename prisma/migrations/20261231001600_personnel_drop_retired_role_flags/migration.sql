-- A2 #7 (SPEC 3.1 §4, DDL-APPENDIX §C): drop retired OffboardingRoleFlag values
-- SUBSTITUTE_APPROVER and FALLBACK_APPROVER. GIN index offboarding_cases_role_flags_idx
-- rebuilds automatically on ALTER COLUMN TYPE. No data is deleted; raises P0001 if any row remains.
SET LOCAL lock_timeout = '5s';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM "offboarding_cases" WHERE 'SUBSTITUTE_APPROVER'::"OffboardingRoleFlag" = ANY("role_flags");
  IF n > 0 THEN
    RAISE EXCEPTION 'offboarding_cases.role_flags = SUBSTITUTE_APPROVER: % dòng', n USING ERRCODE = 'P0001';
  END IF;
  SELECT count(*) INTO n FROM "offboarding_cases" WHERE 'FALLBACK_APPROVER'::"OffboardingRoleFlag" = ANY("role_flags");
  IF n > 0 THEN
    RAISE EXCEPTION 'offboarding_cases.role_flags = FALLBACK_APPROVER: % dòng', n USING ERRCODE = 'P0001';
  END IF;
END $$;

ALTER TABLE "offboarding_cases" ALTER COLUMN "role_flags" DROP DEFAULT;
ALTER TYPE "OffboardingRoleFlag" RENAME TO "OffboardingRoleFlag_old";
CREATE TYPE "OffboardingRoleFlag" AS ENUM (
  'SUPER_ADMIN_HOLDER',
  'FINANCE',
  'SPENDING_APPROVER',
  'IT_ADMIN_IN_CHARGE',
  'DEPARTMENT_HEAD',
  'WORKSPACE_OWNER'
);
ALTER TABLE "offboarding_cases"
  ALTER COLUMN "role_flags" TYPE "OffboardingRoleFlag"[] USING ("role_flags"::text[]::"OffboardingRoleFlag"[]);
ALTER TABLE "offboarding_cases" ALTER COLUMN "role_flags" SET DEFAULT ARRAY[]::"OffboardingRoleFlag"[];
DROP TYPE "OffboardingRoleFlag_old";
