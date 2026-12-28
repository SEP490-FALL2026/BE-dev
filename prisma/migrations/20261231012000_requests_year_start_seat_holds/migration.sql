-- F14: keep each beneficiary's recorded months in the same transaction as the year-start hold.
CREATE TABLE "year_start_seat_holds" (
    "request_id" UUID NOT NULL,
    "budget_year" INTEGER NOT NULL,
    "employee_id" UUID NOT NULL,
    "months" INTEGER NOT NULL,
    "monthly_minor" BIGINT NOT NULL,
    "extra_months" INTEGER NOT NULL,
    "granted_on" DATE,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "year_start_seat_holds_pkey" PRIMARY KEY ("request_id", "budget_year", "employee_id"),
    CONSTRAINT "year_start_seat_holds_months_ck" CHECK ("months" BETWEEN 0 AND 12),
    CONSTRAINT "year_start_seat_holds_monthly_minor_ck" CHECK ("monthly_minor" > 0),
    CONSTRAINT "year_start_seat_holds_extra_months_ck" CHECK ("extra_months" >= 0)
);

CREATE INDEX "year_start_seat_holds_budget_year_idx" ON "year_start_seat_holds"("budget_year");

-- The pass already holds the request. Referencing employees directly would add an employee lock in reverse order.
ALTER TABLE "year_start_seat_holds" ADD CONSTRAINT "year_start_seat_holds_request_id_employee_id_fkey"
    FOREIGN KEY ("request_id", "employee_id") REFERENCES "access_request_beneficiaries"("request_id", "employee_id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION year_start_seat_holds_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'A year-start seat hold is never changed or deleted'
    USING ERRCODE = '55000', CONSTRAINT = 'year_start_seat_holds_immutable';
END;
$$;

CREATE TRIGGER year_start_seat_holds_no_change
  BEFORE UPDATE OR DELETE ON year_start_seat_holds
  FOR EACH ROW EXECUTE FUNCTION year_start_seat_holds_guard();

CREATE TRIGGER year_start_seat_holds_no_truncate
  BEFORE TRUNCATE ON year_start_seat_holds
  FOR EACH STATEMENT EXECUTE FUNCTION year_start_seat_holds_guard();
