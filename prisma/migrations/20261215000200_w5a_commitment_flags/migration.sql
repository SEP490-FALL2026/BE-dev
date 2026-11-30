-- AlterTable
ALTER TABLE "budget_commitments" ADD COLUMN     "flags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
