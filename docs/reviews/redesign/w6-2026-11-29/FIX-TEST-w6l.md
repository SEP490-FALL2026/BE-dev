# FIX-TEST — Phân loại CI Đợt 6 rút gọn (`feat/redesign-w6l`)

> Mốc nền: `dev` run [`46116992628`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628) (**637** test đỏ / **638** mục trong summary trên **108** file).
> Lượt 1 (Kiểm gộp): run [`46315045462`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46315045462) (**646** mục đỏ: **638** trùng nền + **8** đỏ mới).

## 1. Tám (8) đỏ mới ở lượt 1 (`46315045462`) — đã xác định nguyên nhân & sửa

| # | Phân loại (PLAN §6) | File / Test | Nguyên nhân thật | Sửa ở nhánh `feat/redesign-w6l` |
| --- | --- | --- | --- | --- |
| 1 | `(b)` Hồi quy C-AUD | `test/http/platform/openapi-presentation.http-spec.ts:136` (`uses OpenAPI 3.0 keywords only...`) | `audit-event.dto.ts` thêm regex `^[A-Z][A-Z0-9_]*\.$` cho `actionPrefix` (SPEC §7.1), chưa đăng ký vào `BUSINESS_PATTERNS` | Thêm `String.raw\`^[A-Z][A-Z0-9_]*\.$\`` kèm chú thích nghiệp vụ vào `test/support/openapi-inventory.ts` |
| 2 | `(a)` Test mới C-KPI2 | `test/http/requests/access-request-timing-summary.http-spec.ts:116` (`maps database outage to 503 SERVICE_UNAVAILABLE`) | Mock ném `new Error('ETIMEDOUT')` nên `toTransientError` không nhận dạng làm 503 (`TransactionRunner` khớp `'Query read timeout'` hoặc `error.code = 'ETIMEDOUT'`) | Đổi thành `new Error('Query read timeout')` (như `audit-events.http-spec.ts:171`) |
| 3 | `(b)` Hồi quy C-PAR | `test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:354` (`sets the retry count... AC-13`) | Test `W6-10 A/B/C/D` (dòng 284) dùng chung `PROVISIONING_RETRY_COUNT` trước AC-13 làm `auditFor('PROVISIONING_RETRY_COUNT')[0]` đổi sang `{ value: 4 }` | Đổi key của test `W6-10` sang `SAAS_ISSUE_RESPONSE_WORKING_DAYS` (không bị test sau đọc/ghi lại) |
| 4–7 | `(a)` Test mới C-KPI2 | `test/integration/requests/access-request-timing-summary.integration-spec.ts` (4 ca: `A/E/F/G`, `C/C2`, `C4/C5`, `D/D2/D3`) | `makeUnit()` gọi `h.departmentWithHead(...)` nhưng chưa gán `h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 })`, nên `h.grant`/`h.claim` bị 403 `PROVISIONING.NOT_IN_CHARGE` | Gọi `h.setItAdminInCharge(u.department, { employeeId: h.it1.employeeId, account: h.it1 })` trong `makeUnit()` |
| 8 | `(a)` Test mới C-PAR | `test/integration/operating-parameters/parameter-reason-schema.integration-spec.ts:43` (`F: rejects invalid reason (tabs and newlines only)`) | PostgreSQL `btrim(text)` 1 tham số chỉ cắt dấu cách ASCII `' '` (`0x20`), không cắt `\t`/`\n`/`\r` | Sửa `prisma/migrations/20261213000000_w6_parameter_change_reason/migration.sql` dùng `regexp_replace("reason", '^[[:space:]]+|[[:space:]]+$', '', 'g')` |

## 2. Kết quả kiểm lại trên CI #1b (`46317867374`)

- `http-contract` (`131/131` suites), `quality`, `integration-inband`, `e2e-smoke`, `integration (1)` (`36` file nền), `integration (3)` (`41` file nền): **PASS / 0 đỏ mới** (các mục #1, #2, #3, #8 và 3/4 test #4–7 của `access-request-timing-summary.integration-spec.ts` đều xanh).
- Còn đúng **1** ca đỏ mới tại `access-request-timing-summary.integration-spec.ts` (`computes A median...`): test dùng cùng 1 nhân viên (`u.member`) xin cùng `plan` 4 lần sau khi đã được cấp seat → lần 2 gặp `409 ACCESS_REQUEST.ALREADY_HOLDS_ACCESS`. Đã sửa fixture tạo 3 nhân viên khác trong cùng phòng ban (`m2`, `m3`, `m4`), kiểm chứng cùng CI #2 sau M-MSG.

## 2b. Kết quả CI #2 (`46321838578` — M-MSG `21786943` + fix C-KPI2 `cbf7fd4e`)

- `select`, `quality`, `integration-inband`, `e2e-smoke`: **PASS**; `integration (2)`: **180/180 trùng nền** (**0** đỏ mới — xác nhận `access-request-timing-summary.integration-spec.ts` trọn bộ **XANH**).
- Các file sửa cho M-MSG (`employee-imports.http-spec.ts`, `seat-baseline.http-spec.ts`, `employee-import-wire-http.integration-spec.ts`, `account-roles-http.integration-spec.ts`, `password-*.integration-spec.ts`, `super-admin-recovery-*.integration-spec.ts`, `invocation-content-http.integration-spec.ts`, ...): **XANH**.
- **10 mục đỏ mới trên summary CI #2** (so với nền `46116992628`, phân loại xong toàn bộ):
  1–6. `(b)` `test/http/platform/security-upgrade-regression.http-spec.ts:427` (6 ca `expectRefusedEncoding`): helper `send()` trong khối `body-parser 2.4.0` chưa gửi `'accept-language': 'en'` nên `HTTP_UNSUPPORTED_MEDIA_TYPE` trả tiếng Việt `'Định dạng nội dung không được hỗ trợ.'` → đã thêm `'accept-language': 'en'` trong `send()`.
  7. `(b)` `test/http/platform/app.http-spec.ts:622`: `schemas.HealthResponseDto` kiểm `required: ['success', 'message', 'data']`, thiếu `'messageText'` vừa thêm ở `SuccessEnvelopeDto` → đã cập nhật `required` + `properties.messageText`.
  8. `(a)` `test/http/platform/user-messages.http-spec.ts:193`: Ca E gọi `/api/v1/contract-probe/raw` (controller cục bộ của `app.http-spec.ts`, không có trong `createHttpContractApp`) → đã đổi sang route `@RawResponse()` thật `GET /api/v1/policies/POL-MF1/document` dùng mock `policyQueryService.detail`.
  9. `(b)` `test/integration/requests/spending-approver-party.integration-spec.ts:81`: `REQUEST_PARTY.INELIGIBLE.en` rút gọn câu khác với `RequestPartyIneligibleError` gốc (`"...an unplaced employee..."` vs `"...an employee who is not placed in a department cannot ask for or be given access through a request."`) → đã sửa `src/app/messages/requests-need.messages.ts:275` khớp đúng câu tiếng Anh gốc của domain.
  10. `(c)` Ngoài phạm vi / flake có sẵn từ nền `dev`: `test/integration/requests/beneficiary-gone-cancellation.integration-spec.ts:383` (`MF-3: ... touches nothing sent from another department...`) đảo đúng thứ tự 2 UUID (`a1e9854c-...` vs `97ffb21b-...`) cùng `REQUEST_CANCELLED_BENEFICIARY_GONE` do `test/support/status-harness.ts:100` (`noticesAbout`) `ORDER BY created_at, code, recipient_employee_id` khi hai thông báo tạo cùng thời điểm nên sắp theo UUID ngẫu nhiên của từng lượt chạy. M-MSG không đụng tới thông báo/requests; xác nhận lại trên CI #3.

## 2c. Kết quả CI #3 (`46328871802` — fix M-MSG `f845e13c`)

- `select`, `quality`, `integration-inband`, `e2e-smoke`: **PASS**; toàn bộ 3 shard `integration (1)` (`257`), `integration (2)` (`180`), `integration (3)` (`201`) **trùng khít 638/638 mục nền `46116992628` (0 đỏ mới)** — xác nhận `spending-approver-party` đã xanh và `beneficiary-gone-cancellation` ở CI #2 đúng là flake ngẫu nhiên.
- `http-contract`: `2947/2948` PASS (`131/132` suites), còn duy nhất:
  - `(a)` `test/http/platform/user-messages.http-spec.ts:221` (`Ca E`): chuỗi render markdown bắt đầu bằng `# POL-MF1 (v1) — Chính sách cấp phát` thay vì `# Chính sách cấp phát` → đã sửa đúng tiêu đề đầy đủ, đẩy kiểm xác nhận CI #4.

## 2d. Kết quả CI #4 (`46340005291` — fix cuối & review `cb7460c59`)

- `select`, **`http-contract` (`132/132` suites, `2948/2948` tests)**, **`quality` (`957/957` unit `10704/10704`, `19/19` gates `364/364`, `rules:check` `0 errors`, `arch:check` `3320`/`17982`, Prisma/Compose/OpenAPI)**, **`integration-inband` (`8/8` `31/31` + `14/14` `100/100`)**, **`e2e-smoke` (`10/10` `48/48`)**: **ALL PASS**.
- `integration (1)` (`257` mục) và `integration (2)` (`180` mục): **0 đỏ mới**, trùng khít mốc nền `46116992628`.
- `integration (3)`: `201` mục trùng khít nền `46116992628` + đúng `1` ca dao động thứ tự UUID ngẫu nhiên sẵn có ở `beneficiary-gone-cancellation.integration-spec.ts:397` (`e06419f9-...` vs `e91ca875-...` do `status-harness.ts:100` `ORDER BY created_at, code, recipient_employee_id`; đã xanh ở CI #1, #1b và #3). **0 hồi quy mới trên toàn nhánh.**

## 2e. Kết quả CI #5 (`46352649513` — `FIX-W6L-R1` `41b96712d`) & CI #6 (`46356131725` — fix 2 fixture `f2035b73f`)

- **CI #5 (`46352649513`):** `select`, `quality`, `integration-inband`, `e2e-smoke` **ALL PASS**; `integration (1)` & `(3)` trùng nền `46116992628`; chỉ có 2 lỗi fixture test mới:
  1. `(a)` `test/http/platform/user-messages.http-spec.ts:234`: assert `rawOk.headers['vary']` là `undefined`, trong khi `app.enableCors` đặt `Vary: Origin` trên mọi response (route `@RawResponse()` giữ nguyên `Vary: Origin` và không chèn `Accept-Language`) → sửa thành `not.toContain('Accept-Language')`.
  2. `(a)` `test/integration/requests/access-request-timing-summary.integration-spec.ts:322`: gọi cả `makeUnit()` lẫn `h.roomFor(uG)` tạo 2 proposal ngân sách cùng năm trên cùng Cost Center → sửa khởi tạo trực tiếp `h.departmentWithHead` + `h.setItAdminInCharge` + `h.roomFor(uG)`.
- **CI #6 (`46356131725`, `f2035b73f`):** `select` (`16s`), **`http-contract` (`132/132` suites, `2949/2949` tests)**, **`quality` (`957/957` unit `10709/10709`, `19/19` gates `368/368`, `rules:check` `0 errors`, `arch:check` `3320`/`17982`, Prettier/ESLint/Prisma/Compose/OpenAPI)**, **`integration-inband` (`8/8` `31/31` + `14/14` `100/100`)**, **`e2e-smoke` (`10/10` `48/48`)**: **ALL PASS**.
- Toàn bộ 3 shard `integration (1)` (`256` đỏ), `integration (2)` (`180` đỏ — **`access-request-timing-summary.integration-spec.ts` PASS `19.47s`**), `integration (3)` (`201` đỏ): **trùng khít 637/637 mục nền `46116992628` (`EXTRA=0`, `MISSING=0`) — 0 hồi quy mới trên toàn nhánh**.

## 2f. Kết quả CI #7 (`46363615005` — `FIX-W6L-R2` `74b36b87d`) & CI #8 (`46372327156` — fix trigger TX `85953e4f8`)

- **CI #7 ([`46363615005`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46363615005) trên `74b36b87d`):** `select`, `quality` (`957/957` `10709/10709`, `19/19` `368/368`), `http-contract` (**`132/132` `2950/2950`**), `integration-inband` (`8/8` `31/31` + `14/14` `100/100`), `e2e-smoke` (`10/10` `48/48`) **ALL PASS**; `integration (1)` & `(3)` trùng nền `46116992628`; chỉ phát sinh lỗi trong `access-request-timing-summary.integration-spec.ts` (`C/C2` và `GROUP_GRANT`) tại `setAuditOccurredAt` do trigger `audit_events` từ chối `UPDATE` (`audit_events is append-only (UPDATE rejected)`). Đã sửa ở `85953e4f8` bằng transaction `ALTER TABLE audit_events DISABLE/ENABLE TRIGGER USER`.
- **CI #8 ([`46372327156`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46372327156) trên `85953e4f8`):** `select` (`17s`), **`http-contract` (`132/132` suites, `2950/2950` tests)**, **`quality` (`957/957` unit `10709/10709`, `19/19` gates `368/368`, `BE: 565 files, 4243 links, 0 errors`, `3320 modules / 17982 deps`, Prettier/ESLint/Prisma/Compose/OpenAPI)**, **`integration-inband` (`8/8` `31/31` + `14/14` `100/100`)**, **`e2e-smoke` (`10/10` `48/48`)**: **ALL PASS**.
- Toàn bộ 3 shard `integration (1)` (`256` đỏ / `1930` pass), `integration (2)` (`180` đỏ / `1954` pass — **`access-request-timing-summary.integration-spec.ts` PASS `16.139 s`**), `integration (3)` (`201` đỏ / `1845` pass): **trùng khít 637/637 mục nền `46116992628` (`EXTRA=0`, `MISSING=0`) — 0 hồi quy mới trên toàn nhánh**.

## 3. Spec mới / sửa của đợt đã XANH trên lượt 1 (`46315045462`) & lượt 1b (`46317867374`) & CI #2 (`46321838578`) & CI #3 (`46328871802`) & CI #4 (`46340005291`)

- `quality` (`11m0s`), `integration-inband` (`5m59s`), `e2e-smoke` (`1m33s`): **PASS 100%**.
- `http-contract` mới/sửa của đợt: `user-messages.http-spec.ts`, `audit-actions.http-spec.ts`, `audit-events.http-spec.ts`, `policies-document.http-spec.ts`, `access-request-timing-summary.http-spec.ts`, `plan-declaration.http-spec.ts`, `openapi-input-enums.http-spec.ts`, `openapi-response-examples.http-spec.ts`, `openapi-presentation.http-spec.ts`, `security-upgrade-regression.http-spec.ts`, `app.http-spec.ts` **PASS (`132/132` trên CI #4)**.
- `integration` mới/sửa của đợt: `policy-document-published-only.integration-spec.ts`, `plan-http.integration-spec.ts`, `application-intake-http.integration-spec.ts` **PASS** (`contract-link-integrity.integration-spec.ts` giữ nguyên 4 đỏ có sẵn từ nền `46116992628`).

## 4. Nợ cũ trên `dev` (`46116992628` — giữ nguyên **0** thay đổi ở lượt 1)

Ghi nhận đủ **108 file / 638 mục** đều đã đỏ cùng test & nguyên nhân trên run nền `46116992628` (`0` test nền nào bị tăng số test đỏ; riêng `seat-guards-http.integration-spec.ts` ca `US-04-03 AC-5` dao động lock timing giữa 409 trên nền và lock timeout trên lượt 1):

| File | Job | Số mục | Thông điệp đầu tiên trên `46116992628` |
| --- | --- | ---: | --- |
| `test/integration/budgets/commitment-release-by-day.integration-spec.ts` | integration (3) | 9 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/budgets/commitment-release-ledger-rule.integration-spec.ts` | integration (3) | 6 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/budgets/commitment-release-on-transfer.integration-spec.ts` | integration (2) | 6 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/budgets/spend-commitment-lifecycle.integration-spec.ts` | integration (3) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/budgets/spend-commitments.integration-spec.ts` | integration (3) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts` | integration (3) | 5 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/catalog/application-responsibility-http.integration-spec.ts` | integration (1) | 6 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/catalog/application-retirement-http.integration-spec.ts` | integration (1) | 4 | `expected 201 "Created", got 409 "Conflict"` |
| `test/integration/catalog/contract-link-integrity.integration-spec.ts` | integration (3) | 4 | `expect(received).toEqual(expected) // deep equality` |
| `test/integration/catalog/plan-constraints.integration-spec.ts` | integration (3) | 2 | `expect(received).toBeNull()` |
| `test/integration/catalog/plan-key-binding.integration-spec.ts` | integration (2) | 2 | `expected 201 "Created", got 422 "Unprocessable Entity"` |
| `test/integration/catalog/plan-terms-constraints.integration-spec.ts` | integration (3) | 2 | `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"` |
| `test/integration/catalog/seat-baseline-contracts.integration-spec.ts` | integration (3) | 5 | `expect(received).toEqual(expected) // deep equality` |
| `test/integration/catalog/seat-guards-http.integration-spec.ts` | integration (1) | 11 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` (và lock timeout ở `US-04-03 AC-5`) |
| `test/integration/catalog/shared-pool-subscription-http.integration-spec.ts` | integration (2) | 10 | `expected 201 "Created", got 409 "Conflict"` |
| `test/integration/catalog/subscription-constraints.integration-spec.ts` | integration (1) | 13 | `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"` |
| `test/integration/catalog/subscription-expiry-http.integration-spec.ts` | integration (3) | 17 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/catalog/subscription-owner-and-milestone-http.integration-spec.ts` | integration (2) | 3 | `expected 201 "Created", got 422 "Unprocessable Entity"` |
| `test/integration/catalog/subscription-vendor-admins-http.integration-spec.ts` | integration (3) | 7 | `expected 422 "Unprocessable Entity", got 201 "Created"` |
| `test/integration/dashboards/revocation-sla.integration-spec.ts` | integration (1) | 11 | `expected 200 "OK", got 404 "Not Found"` |
| `test/integration/devices/devices-acknowledgement.integration-spec.ts` | integration (1) | 1 | `violates check constraint "employees_work_state_matches_status"` |
| `test/integration/devices/devices-register.integration-spec.ts` | integration (3) | 1 | `violates exclusion constraint "employee_placements_no_overlap"` |
| `test/integration/devices/devices-stop-request.integration-spec.ts` | integration (3) | 4 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/department-software-list-http.integration-spec.ts` | integration (1) | 3 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/department-software-proposals-http.integration-spec.ts` | integration (2) | 2 | `expect(received).toEqual(expected) // deep equality` |
| `test/integration/licensing/department-tools-http.integration-spec.ts` | integration (2) | 9 | `TypeError: Cannot read properties of undefined (reading 'id')` |
| `test/integration/licensing/handover-removed.integration-spec.ts` | integration (3) | 7 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/k4-key-pool-grant.integration-spec.ts` | integration (1) | 8 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/license-assignment-revocation.integration-spec.ts` | integration (1) | 19 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/licensing-provisioning-task-read-contracts.integration-spec.ts` | integration (2) | 3 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/my-software-http.integration-spec.ts` | integration (2) | 11 | `no seat of MS-E1` |
| `test/integration/licensing/pool-grant-avoided-cost.integration-spec.ts` | integration (3) | 5 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-decision-http.integration-spec.ts` | integration (3) | 15 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-department-and-role.integration-spec.ts` | integration (2) | 10 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/licensing/provisioning-failure-http.integration-spec.ts` | integration (3) | 11 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-grant-cancellation-transfer.integration-spec.ts` | integration (1) | 7 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-grant-http.integration-spec.ts` | integration (2) | 26 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/licensing/provisioning-k1-checklist.integration-spec.ts` | integration (1) | 31 | `no seat of E-K1CL-1` |
| `test/integration/licensing/provisioning-k1-grant-checklist.integration-spec.ts` | integration (1) | 20 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-lock-order.integration-spec.ts` | integration (1) | 1 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-pool-purchase.integration-spec.ts` | integration (1) | 14 | `SubscriptionDuplicatePlanError` |
| `test/integration/licensing/provisioning-queue-http.integration-spec.ts` | integration (2) | 15 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/licensing/provisioning-revocation-complete.integration-spec.ts` | integration (1) | 18 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/provisioning-revocation-open.integration-spec.ts` | integration (2) | 13 | `expected 200 "OK", got 404 "Not Found"` |
| `test/integration/licensing/provisioning-revocation-read-contracts.integration-spec.ts` | integration (1) | 10 | `TypeError: Cannot read properties of undefined (reading 'id')` |
| `test/integration/licensing/provisioning-revocation-withdraw.integration-spec.ts` | integration (1) | 4 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/renewal-request.integration-spec.ts` | integration (1) | 6 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/renewal-window-extension.integration-spec.ts` | integration (2) | 3 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/return-request-conditions.integration-spec.ts` | integration (3) | 4 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/rule-seats.integration-spec.ts` | integration (1) | 1 | `no seat of E-RS-2` |
| `test/integration/licensing/saas-issue-department.integration-spec.ts` | integration (3) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/licensing/saas-issue-integrity.integration-spec.ts` | integration (1) | 1 | `expect(received).toEqual(expected)` |
| `test/integration/licensing/saas-issue-notifications.integration-spec.ts` | integration (2) | 3 | `null value in column "organization_id" of relation "department_it_substitutes"` |
| `test/integration/licensing/shared-pool-next-period.integration-spec.ts` | integration (2) | 17 | `expected 409 "Conflict", got 403 "Forbidden"` |
| `test/integration/licensing/stock-summary.integration-spec.ts` | integration (3) | 13 | `expected 200 "OK", got 422 "Unprocessable Entity"` |
| `test/integration/optimization/ghost-seat-g2-reclaim.integration-spec.ts` | integration (1) | 4 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/optimization/ghost-seat-g2.integration-spec.ts` | integration (2) | 6 | `expect(received).toHaveLength(expected)` |
| `test/integration/optimization/ghost-seat-return.integration-spec.ts` | integration (1) | 6 | `expected 200 "OK", got 404 "Not Found"` |
| `test/integration/organization/department-contract-http.integration-spec.ts` | integration (2) | 2 | `expect(received).toEqual(expected)` |
| `test/integration/organization/department-use-open-work.integration-spec.ts` | integration (1) | 6 | `grant: 403 PROVISIONING.NOT_IN_CHARGE` |
| `test/integration/personnel/departure-block-moment.integration-spec.ts` | integration (3) | 2 | `device: 422 VALIDATION_ERROR` |
| `test/integration/personnel/departure-impact.integration-spec.ts` | integration (3) | 6 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/personnel/departure-vendor-admins.integration-spec.ts` | integration (3) | 3 | `violates foreign key constraint "plan_workspace_admin..."` |
| `test/integration/personnel/it-handover-http.integration-spec.ts` | integration (1) | 11 | `expect(received).toBe(expected)` |
| `test/integration/personnel/offboarding-access-block.integration-spec.ts` | integration (1) | 2 | `expect(received).toEqual(expected)` |
| `test/integration/personnel/offboarding-block-lifecycle.integration-spec.ts` | integration (3) | 5 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/personnel/offboarding-cancel-after-last-day.integration-spec.ts` | integration (1) | 9 | `device: 422 VALIDATION_ERROR` |
| `test/integration/personnel/offboarding-departure.integration-spec.ts` | integration (2) | 4 | `expect(received).toEqual(expected)` |
| `test/integration/personnel/offboarding-grounds-and-reasons.integration-spec.ts` | integration (2) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/personnel/offboarding-revocation-existing-task.integration-spec.ts` | integration (2) | 2 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/personnel/offboarding-unplaced.integration-spec.ts` | integration (3) | 2 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/personnel/role-duties.integration-spec.ts` | integration (1) | 2 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/personnel/transfer-effective-grace.integration-spec.ts` | integration (1) | 2 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/personnel/transfer-grace-closure.integration-spec.ts` | integration (1) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/personnel/transfer-grace-regrant.integration-spec.ts` | integration (3) | 12 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/personnel/transfer-impact.integration-spec.ts` | integration (3) | 7 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/personnel/transfer-read-grace.integration-spec.ts` | integration (2) | 4 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/access-request-internal-path.integration-spec.ts` | integration (3) | 5 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/access-request-new-software.integration-spec.ts` | integration (1) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/access-request-withdrawal.integration-spec.ts` | integration (3) | 8 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/assessment-queue.integration-spec.ts` | integration (2) | 2 | `expect(received).toMatchObject(expected)` |
| `test/integration/requests/beneficiary-transferred-closure.integration-spec.ts` | integration (2) | 4 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/grant-self-claim.integration-spec.ts` | integration (1) | 8 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/group-line-closure.integration-spec.ts` | integration (1) | 6 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/group-request-edge.integration-spec.ts` | integration (1) | 2 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/group-request-grant.integration-spec.ts` | integration (1) | 6 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/group-request-notifications.integration-spec.ts` | integration (3) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/group-request-withdrawal.integration-spec.ts` | integration (3) | 5 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/leaver-request-closure.integration-spec.ts` | integration (3) | 9 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/mobile-employee-requests.integration-spec.ts` | integration (3) | 4 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/my-requests.integration-spec.ts` | integration (3) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/offboarding-integrity.integration-spec.ts` | integration (1) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/offboarding-self.integration-spec.ts` | integration (3) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/request-outcome-listeners.integration-spec.ts` | integration (3) | 2 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/request-timings.integration-spec.ts` | integration (2) | 4 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/requests-dashboard-facts.integration-spec.ts` | integration (2) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/return-renewal-constraints.integration-spec.ts` | integration (2) | 2 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/return-request.integration-spec.ts` | integration (3) | 3 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/saas-issue-handling.integration-spec.ts` | integration (2) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/saas-issue-submit.integration-spec.ts` | integration (3) | 1 | `null value in column "organization_id" of relation "department_it_substitutes"` |
| `test/integration/requests/self-service-every-role.integration-spec.ts` | integration (3) | 1 | `expect(received).toBeGreaterThan(expected)` |
| `test/integration/requests/step-reassignment.integration-spec.ts` | integration (3) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/withdrawal-before-first-decision.integration-spec.ts` | integration (1) | 1 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/requests/year-start-commitments-renewal.integration-spec.ts` | integration (2) | 1 | `expected 200 "OK", got 403 "Forbidden"` |
| `test/integration/requests/year-start-commitments.integration-spec.ts` | integration (2) | 5 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/usage/contract-usage-sources.integration-spec.ts` | integration (3) | 2 | `expected 201 "Created", got 422 "Unprocessable Entity"` |
| `test/integration/usage/usage-device-scope.integration-spec.ts` | integration (2) | 5 | `expected 201 "Created", got 403 "Forbidden"` |
| `test/integration/usage/vendor-account-review-notices.integration-spec.ts` | integration (2) | 3 | `expect(received).toEqual(expected)` |
