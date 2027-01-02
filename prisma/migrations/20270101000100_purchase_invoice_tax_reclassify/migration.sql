-- S1 (SPEC 7D): allow Finance to reclassify deductible/non-deductible tax on a SUBMITTED invoice without changing total tax.
CREATE OR REPLACE FUNCTION purchase_invoices_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('DELETE', 'TRUNCATE') THEN
    RAISE EXCEPTION 'purchase_invoices is never deleted' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD."state" <> 'SUBMITTED' THEN
    RAISE EXCEPTION 'a signed or returned purchase invoice is never changed' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW."id", NEW."organization_id", NEW."link_kind", NEW."request_id", NEW."provisioning_task_id", NEW."subscription_id", NEW."vendor_id",
      NEW."number", NEW."issued_on", NEW."service_month", NEW."label", NEW."period_index", NEW."period_count", NEW."quantity",
      NEW."unit_price_original_minor", NEW."unit_price_original_currency", NEW."net_minor",
      NEW."match_result", NEW."payment_source", NEW."flags", NEW."charged_cost_center_id",
      NEW."submitted_by_employee_id", NEW."submitted_at", NEW."resubmission_of_id",
      NEW."expected_quantity", NEW."expected_unit_price_original_minor", NEW."expected_unit_price_original_currency",
      NEW."seat_purchase_id", NEW."subscription_line_ids", NEW."license_lot_id", NEW."seller_name")
     IS DISTINCT FROM
     (OLD."id", OLD."organization_id", OLD."link_kind", OLD."request_id", OLD."provisioning_task_id", OLD."subscription_id", OLD."vendor_id",
      OLD."number", OLD."issued_on", OLD."service_month", OLD."label", OLD."period_index", OLD."period_count", OLD."quantity",
      OLD."unit_price_original_minor", OLD."unit_price_original_currency", OLD."net_minor",
      OLD."match_result", OLD."payment_source", OLD."flags", OLD."charged_cost_center_id",
      OLD."submitted_by_employee_id", OLD."submitted_at", OLD."resubmission_of_id",
      OLD."expected_quantity", OLD."expected_unit_price_original_minor", OLD."expected_unit_price_original_currency",
      OLD."seat_purchase_id", OLD."subscription_line_ids", OLD."license_lot_id", OLD."seller_name") THEN
    RAISE EXCEPTION 'what a purchase invoice says never changes' USING ERRCODE = 'restrict_violation';
  END IF;
  IF (NEW."deductible_tax_minor", NEW."non_deductible_tax_minor")
     IS DISTINCT FROM
     (OLD."deductible_tax_minor", OLD."non_deductible_tax_minor") THEN
    IF NEW."state" <> 'SUBMITTED'
       OR (NEW."deductible_tax_minor" + NEW."non_deductible_tax_minor")
          <> (OLD."deductible_tax_minor" + OLD."non_deductible_tax_minor") THEN
      RAISE EXCEPTION 'purchase invoice tax split may change only while SUBMITTED with the same total tax'
        USING ERRCODE = 'restrict_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
