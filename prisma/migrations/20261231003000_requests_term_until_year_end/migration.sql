SET LOCAL lock_timeout = '5s';

ALTER TABLE access_requests
  ADD COLUMN IF NOT EXISTS term_until_year_end boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'access_requests_term_until_year_end_needs_months'
  ) THEN
    ALTER TABLE access_requests
      ADD CONSTRAINT access_requests_term_until_year_end_needs_months
      CHECK (NOT term_until_year_end OR term_months IS NOT NULL);
  END IF;
END $$;
