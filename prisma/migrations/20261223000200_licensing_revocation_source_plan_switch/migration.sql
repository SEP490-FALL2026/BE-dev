-- Plan switch (SPEC 2.2 §6): revocation source for retiring the old plan right after the new plan grant completes.
-- Separate migration because PostgreSQL cannot use a newly added enum value in the same transaction.

ALTER TYPE "RevocationSource" ADD VALUE IF NOT EXISTS 'PLAN_SWITCH';
