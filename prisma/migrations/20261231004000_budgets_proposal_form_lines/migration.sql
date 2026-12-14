SET LOCAL lock_timeout = '5s';

ALTER TABLE "budget_proposals"
  ADD COLUMN "form_lines" JSONB,
  ADD COLUMN "form_total_minor" BIGINT,
  ADD COLUMN "form_line_count" INTEGER;
