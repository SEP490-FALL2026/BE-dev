-- SPEC-D6-I I4 (D24-20): add VALUE_OUT_OF_RANGE rejection reason for oversized collector days.
ALTER TYPE "IntakeRejectionReason" ADD VALUE 'VALUE_OUT_OF_RANGE';
