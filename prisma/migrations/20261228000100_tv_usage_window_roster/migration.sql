-- AlterTable
ALTER TABLE "usage_activity_days" ADD COLUMN     "window_from" DATE;

ALTER TABLE "usage_activity_days" ADD CONSTRAINT "usage_activity_days_window_check"
    CHECK (("basis" = 'ACTIVE_IN_WINDOW') = ("window_from" IS NOT NULL)
       AND ("window_from" IS NULL OR "window_from" <= "activity_date"));

-- AlterTable
ALTER TABLE "usage_imports" ADD COLUMN     "roster_import_id" UUID;

-- AlterTable
ALTER TABLE "usage_no_assignment_findings" ADD COLUMN     "activity_seen" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "member_on" DATE;

-- AddForeignKey
ALTER TABLE "usage_imports" ADD CONSTRAINT "usage_imports_roster_import_id_fkey" FOREIGN KEY ("roster_import_id") REFERENCES "usage_imports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
