# Phụ lục DDL — đối tượng phụ thuộc kiểu enum và cột chết (Gói A, SPEC 3.0)

> Lấy từ DB VPS chỉ đọc 13/12/2026 (`pg_get_constraintdef`, `pg_get_indexdef`, `pg_get_triggerdef`) — bản đang chạy = toàn bộ migration tới
> `20261231000200_drop_otp_tables`. Coder **chép nguyên văn** các câu dưới; không tự viết lại biểu thức. Đổi kiểu xong, chuỗi `'X'::"KiểuCũ"` vẫn
> đúng vì kiểu mới **giữ tên cũ** (migration đổi tên kiểu cũ thành `…_old`, tạo kiểu mới mang tên gốc).

## A. `AccessRequestState` (A2, migration `…_requests_drop_retired_enum_values`)

Bỏ hẳn (không tạo lại — chính nó niêm phong 2 giá trị bị xóa):

```sql
ALTER TABLE access_requests DROP CONSTRAINT access_requests_state_not_retired_check;
```

Gỡ trước khi đổi kiểu (câu gỡ viết sẵn):

```sql
ALTER TABLE access_requests DROP CONSTRAINT access_requests_cancellation_columns;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_cost_center_unless_draft;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_grant_completed_at_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_group_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_monthly_price_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_pricing_check;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_submitted_unless_draft;
ALTER TABLE access_requests DROP CONSTRAINT access_requests_withdrawal_columns;
DROP INDEX access_requests_spend_queue_idx;
DROP TRIGGER access_requests_queue_clock ON access_requests;
ALTER TABLE approval_records DROP CONSTRAINT approval_records_current_role;
ALTER TABLE access_request_line_decisions DROP CONSTRAINT access_request_line_decisions_current_role;
```

rồi tạo lại **nguyên văn** sau khi đổi kiểu (8 CHECK):

```sql
ALTER TABLE access_requests ADD CONSTRAINT access_requests_cancellation_columns CHECK (((((state = 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NOT NULL) AND (cancel_cause IS NOT NULL) AND ((cancelled_by_employee_id IS NOT NULL) OR (cancel_cause = ANY (ARRAY['SPENDING_APPROVER_PARTY'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"]))) AND ((cancel_cause <> ALL (ARRAY['SYSTEM_BENEFICIARY_LEFT'::"AccessRequestCancelCause", 'SYSTEM_BENEFICIARY_TRANSFERRED'::"AccessRequestCancelCause", 'SYSTEM_SCOPE_REMOVED'::"AccessRequestCancelCause"])) OR (cancelled_by_employee_id IS NULL))) OR ((state <> 'CANCELLED'::"AccessRequestState") AND (cancelled_at IS NULL) AND (cancelled_by_employee_id IS NULL) AND (cancel_cause IS NULL) AND (cancel_note IS NULL))) AND ((cancel_note IS NULL) OR (length(btrim(cancel_note)) > 0))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_cost_center_unless_draft CHECK (((state = 'DRAFT'::"AccessRequestState") OR (cost_center_id IS NOT NULL) OR ((branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (type <> 'SERVICE_ACCOUNT'::"AccessRequestType"))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_grant_completed_at_check CHECK (((grant_completed_at IS NULL) OR (state = 'COMPLETED'::"AccessRequestState")));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_group_check CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((type <> 'GROUP_GRANT'::"AccessRequestType") OR ((branch = 'PAID_IN_CATALOG'::"AccessRequestBranch") AND (plan_id IS NOT NULL)))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_monthly_price_check CHECK ((((monthly_price_minor IS NULL) OR (monthly_price_minor >= 0)) AND ((state = 'DRAFT'::"AccessRequestState") OR (pricing_status <> 'PRICED'::"AccessRequestPricingStatus") OR (price_kind IS DISTINCT FROM 'RECURRING'::"AccessRequestPriceKind") OR (monthly_price_minor IS NOT NULL))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_pricing_check CHECK (((state = 'DRAFT'::"AccessRequestState") OR ((pricing_status = 'NOT_APPLICABLE'::"AccessRequestPricingStatus") AND (branch = 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NULL)) OR ((pricing_status = 'PRICED'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NOT NULL) AND (amount_minor >= 0) AND (amount_currency IS NOT NULL) AND (unit_price_minor IS NOT NULL) AND (unit_price_minor >= 0) AND (billing_cycle IS NOT NULL) AND (price_missing_reason IS NULL) AND (budget_year IS NOT NULL)) OR ((pricing_status = 'MISSING'::"AccessRequestPricingStatus") AND (branch <> 'INTERNAL_FREE'::"AccessRequestBranch") AND (amount_minor IS NULL) AND (amount_currency IS NULL) AND (unit_price_minor IS NULL) AND (billing_cycle IS NULL) AND (price_missing_reason IS NOT NULL) AND (btrim(price_missing_reason) <> ''::text) AND (budget_year IS NOT NULL))));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_submitted_unless_draft CHECK (((state = 'DRAFT'::"AccessRequestState") = (submitted_at IS NULL)));
ALTER TABLE access_requests ADD CONSTRAINT access_requests_withdrawal_columns CHECK (((((state = 'AWAITING_IT_CLOSE'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NULL)) OR ((state = 'WITHDRAWN'::"AccessRequestState") AND (withdrawal_requested_at IS NOT NULL) AND (withdrawn_by_employee_id IS NOT NULL) AND (withdrawn_at IS NOT NULL) AND (withdrawn_at >= withdrawal_requested_at)) OR ((state <> ALL (ARRAY['AWAITING_IT_CLOSE'::"AccessRequestState", 'WITHDRAWN'::"AccessRequestState"])) AND (withdrawal_requested_at IS NULL) AND (withdrawn_by_employee_id IS NULL) AND (withdrawal_reason IS NULL) AND (withdrawn_at IS NULL))) AND ((withdrawal_reason IS NULL) OR (length(btrim(withdrawal_reason)) > 0))));
```

Partial index (gỡ rồi tạo lại) và trigger (PostgreSQL không đổi kiểu được cột nằm trong `UPDATE OF` của trigger — gỡ rồi tạo lại):

```sql
CREATE INDEX access_requests_spend_queue_idx ON public.access_requests USING btree (spend_queued_at, id) WHERE (state = 'AWAITING_SPEND_SUBMISSION'::"AccessRequestState");
CREATE TRIGGER access_requests_queue_clock BEFORE INSERT OR UPDATE OF state ON public.access_requests FOR EACH ROW EXECUTE FUNCTION access_requests_queue_clock();
```

Chỉ mục thường `access_requests_department_routing_state_idx`, `access_requests_state_submitted_at_idx` tự dựng lại khi `ALTER COLUMN … TYPE`.
Hàm trigger `access_requests_queue_clock()` giữ nguyên (so sánh chuỗi trạng thái còn tồn tại).

## B. `ApprovalDeciderRole` (A2, cùng migration A)

Hai CHECK `NOT VALID` — gỡ rồi tạo lại nguyên văn (giữ `NOT VALID`):

```sql
ALTER TABLE access_request_line_decisions ADD CONSTRAINT access_request_line_decisions_current_role CHECK ((decider_role = ANY (ARRAY['MANAGER'::"ApprovalDeciderRole", 'SPENDING_APPROVER'::"ApprovalDeciderRole"]))) NOT VALID;
ALTER TABLE approval_records ADD CONSTRAINT approval_records_current_role CHECK ((decider_role = ANY (ARRAY['MANAGER'::"ApprovalDeciderRole", 'SPENDING_APPROVER'::"ApprovalDeciderRole"]))) NOT VALID;
```

Cột: `approval_records.decider_role`, `access_request_line_decisions.decider_role`. Giá trị bỏ: `FALLBACK_APPROVER`. Giữ `CONFLICT_SUBSTITUTE`
(ngoài phạm vi gói).

## C. `OffboardingRoleFlag` (A2, migration `…_personnel_drop_retired_role_flags`)

Cột mảng `offboarding_cases.role_flags` `DEFAULT ARRAY[]::"OffboardingRoleFlag"[]`, chỉ mục GIN `offboarding_cases_role_flags_idx` (tự dựng lại).
Thứ tự: `ALTER COLUMN role_flags DROP DEFAULT` ⟹ đổi kiểu `USING role_flags::text[]::"OffboardingRoleFlag"[]` ⟹ `SET DEFAULT ARRAY[]::"OffboardingRoleFlag"[]`.
Giá trị bỏ: `SUBSTITUTE_APPROVER`, `FALLBACK_APPROVER`.

## D. `RevocationSource` (A2, migration `…_licensing_drop_re_execution`)

Cột: `provisioning_tasks.revocation_source`, `provisioning_task_reasons.source` (cột thứ ba `handover_duties.source` mất cùng bảng — migration xóa
`handover_duties` phải chạy **trước**). Chỉ mục duy nhất `provisioning_task_reasons_one_per_source_reference` tự dựng lại. CHECK
`provisioning_tasks_revocation_columns` không có chuỗi `RevocationSource` ⟹ không phải gỡ. Giá trị bỏ: `RE_EXECUTION` (VPS 0 dòng ở cả hai cột).

## E. Pha B — CHECK nhiều cột bị `DROP COLUMN` tự xóa

PostgreSQL xóa **cả** CHECK nhắc tới cột bị xóa. Sau `DROP COLUMN`, tạo lại phần còn sống **nguyên văn** dưới đây; CHECK chỉ gồm cột chết thì để mất.

| CHECK | Sau pha B |
| --- | --- |
| `applications_communication_flag` | Mất (mọi cột của nó chết: `is_communication_service`, `comm_*`) |
| `applications_retired_state` | Tạo lại không có `retirement_confirmation_id` (câu 1 dưới) |
| `budget_cycles_published_check` | Mất (`published_at`, `published_by_employee_id`, `first_published_at` đều chết) |
| `approval_records_term_confirmation_check` | Mất |
| `spend_decisions_shape_check` | Tạo lại không có `override_*` (câu 2) |
| `spend_decisions_override_check`, `spend_decisions_override_retired_check` | Mất |
| `request_supplements_change_check` | **Mất, không tạo lại**: với `*_expected_spend_on` luôn NULL, biểu thức hiện tại luôn qua (NULL); tạo lại `before_amount_minor <> after_amount_minor` sẽ chặn bổ sung chỉ đổi thời hạn đang chạy |
| `request_supplements_retired_spend_day_check` | Mất |
| `access_requests_many_paid_software_pair`, `access_request_lines_many_paid_software_pair` | Mất |
| `subscription_renewals_texts_not_blank` | Tạo lại không có `business_owner_opinion` (câu 3) |
| `device_stop_requests_outcome` | Tạo lại: vế `(invalid_reason <> 'IT_ADMIN' OR invalid_note IS NOT NULL)` thành `invalid_reason <> 'IT_ADMIN'` (VPS 0 dòng `IT_ADMIN`; code không ghi lý do này) (câu 4) |

```sql
-- 1
ALTER TABLE applications ADD CONSTRAINT applications_retired_state CHECK ((((catalog_status = 'RETIRED'::"CatalogStatus") = (retired_at IS NOT NULL)) AND ((retired_at IS NOT NULL) OR (retired_by_app_user_id IS NULL))));
-- 2
ALTER TABLE spend_decisions ADD CONSTRAINT spend_decisions_shape_check CHECK ((((decision = 'APPROVED'::"ApprovalDecision") AND (check_id IS NOT NULL)) OR (decision = 'REJECTED'::"ApprovalDecision")));
-- 3
ALTER TABLE subscription_renewals ADD CONSTRAINT subscription_renewals_texts_not_blank CHECK ((((proposal_note IS NULL) OR (length(btrim(proposal_note)) > 0)) AND ((decision_reason IS NULL) OR (length(btrim(decision_reason)) > 0)) AND ((outcome_note IS NULL) OR (length(btrim(outcome_note)) > 0))));
-- 4
ALTER TABLE device_stop_requests ADD CONSTRAINT device_stop_requests_outcome CHECK ((((state = 'OPEN'::"DeviceStopRequestState") AND (handled_at IS NULL) AND (invalid_reason IS NULL) AND (due_at IS NOT NULL)) OR ((state = 'COMPLETED'::"DeviceStopRequestState") AND (handled_at IS NOT NULL) AND (handled_by_app_user_id IS NOT NULL) AND (invalid_reason IS NULL)) OR ((state = 'INVALID'::"DeviceStopRequestState") AND (handled_at IS NOT NULL) AND (invalid_reason IS NOT NULL) AND (invalid_reason <> 'IT_ADMIN'::"DeviceStopInvalidReason"))));
```

Khóa ngoại (`*_employee_id_fkey`, `applications_retirement_confirmation_id_fkey` nếu A2 chưa gỡ) và chỉ mục `access_requests_delegated_batch_id_idx` mất cùng cột.

## F. Pha B — hàm trigger đọc thẳng cột chết (viết lại **trước** `DROP COLUMN`)

Sau `DROP COLUMN`, PostgreSQL không kiểm thân hàm plpgsql ⟹ mọi lần ghi bảng sẽ lỗi `record "new" has no field …`. Viết lại bằng `CREATE OR REPLACE FUNCTION`:

1. `access_request_steps_retired_flags()` — bản gốc `prisma/migrations/20261109180100_request_one_step/migration.sql:7-15`; bỏ `no_independent_review`, giữ `same_person_as_spend`:

```sql
CREATE OR REPLACE FUNCTION access_request_steps_retired_flags() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.same_person_as_spend AND
     (TG_OP = 'INSERT' OR NEW.same_person_as_spend IS DISTINCT FROM OLD.same_person_as_spend) THEN
    RAISE EXCEPTION 'Retired approval flags cannot be written' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
```

2. `application_retirement_is_final()` — bản gốc `prisma/migrations/20261020240000_catalog_application_retirement/migration.sql:65-78`; bỏ `retirement_confirmation_id` khỏi hai bộ so sánh:

```sql
CREATE OR REPLACE FUNCTION "application_retirement_is_final"() RETURNS trigger AS $$
BEGIN
    IF OLD."catalog_status" = 'RETIRED'
       AND (NEW."catalog_status", NEW."retired_at", NEW."retired_by_app_user_id")
           IS DISTINCT FROM
           (OLD."catalog_status", OLD."retired_at", OLD."retired_by_app_user_id") THEN
        RAISE EXCEPTION 'A retired application is never brought back or changed in how it was retired'
            USING ERRCODE = '55000', CONSTRAINT = 'applications_retirement_final';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

3. `subscription_renewals_guard()` — chép **nguyên văn** bản mới nhất `prisma/migrations/20261201000100_w3_commitment_months_pool_figures/migration.sql` (từ dòng 229
   `CREATE OR REPLACE FUNCTION "subscription_renewals_guard"()` tới hết hàm), chỉ xóa `NEW."business_owner_opinion", ` và `OLD."business_owner_opinion", ` ở hai bộ
   so sánh "The proposal of a renewal never changes". Không đổi gì khác.

`history_job_title_name_frozen()` đọc cột qua `to_jsonb(NEW) ->> '…'` ⟹ an toàn sau `DROP COLUMN`, **không** sửa.
