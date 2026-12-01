# FIX-TEST — Kỳ vọng test có sẵn đổi theo SPEC `notify-clarity`

Mỗi kỳ vọng test có sẵn thay đổi (hoặc chuyển file, không xóa) đều ghi một dòng ở bảng dưới.

| Task | File:dòng | Ca test | Trước → Sau | Nguồn SPEC / R2 |
| ---- | --------- | ------- | ----------- | --------------- |
| T2 | `src/modules/notifications/inbox/notification-text/notification-text.domains.spec.ts:95-100` | `uses ':name' for every variable that is an id` | Chỉ chấp nhận `format === 'name'` → chấp nhận `'name'` hoặc `'person'` + thêm ca `:person` chỉ dùng cho khóa `EMPLOYEE` | SPEC §3.1 |
| T2 | `src/modules/notifications/inbox/notification-text/inbox-notification-text.policy.spec.ts:367` | `exposes exactly the formatters the renderer implements` | Thêm `'person'` vào danh sách `TEMPLATE_FORMATS` kỳ vọng | SPEC §3.1 |
| T3 | `src/modules/organization/employee-directory/employee-notification-names.listener.spec.ts:50-52` | `names the employee kind only` | Đổi thành `['EMPLOYEE', 'EMPLOYEE_DETAIL']` | SPEC §3.1 |
| T3 | `test/integration/notifications/name-sources.integration-spec.ts:49-66` | `is registered once for each of the nine kinds in the API graph` | Đổi thành `ten kinds`, thêm `'EMPLOYEE_DETAIL'` + ca mới `EMPLOYEE_DETAIL` | SPEC §3.1, I-4 |
| T4 | `src/modules/requests/status/rules/request-status-rules.policy.spec.ts:192-230` | 3 ca `REQUEST_READY_FOR_GRANT` | Chuyển nguyên sang `request-status-rules-people.policy.spec.ts` (không xóa), cập nhật `params` đủ 7 khóa | SPEC §4.1, R2-2 |
| T4 | `src/modules/notifications/inbox/notification-text/notification-text.table.spec.ts:387` | `names every id the table can print, with a kind known to the lookup` | Kiểm tra `ref.kind` thuộc `Object.keys(NAME_FALLBACK)` (đủ 10 `NameKind`, gồm `EMPLOYEE_DETAIL` chọn bởi `:person`) thay vì chỉ `Object.values(NAME_KIND_BY_KEY)` | SPEC §3.1, D-1 |
| T5 | `src/modules/requests/status/rules/request-status-rules.policy.spec.ts:29,83` | `STEP_ASSIGNED` `toEqual` | Thêm `...SELF_REQUEST_PEOPLE` vào `params` kỳ vọng | SPEC §4.2, R2-2 |
| T5 | `src/modules/requests/status/rules/request-status-rules-budget-check.policy.spec.ts:64,205,256` | `STEP_ASSIGNED` `toEqual` | Thêm `...SELF_REQUEST_PEOPLE` vào `params` kỳ vọng | SPEC §4.2, I-4 |
| T5 | `src/modules/requests/status/rules/request-status-rules-resubmission.policy.spec.ts:29,59,89` | `STEP_ASSIGNED` `toEqual` | Thêm khóa người (`...SELF_REQUEST_PEOPLE` / head→requester) vào `params` kỳ vọng | SPEC §4.2, I-4 |
| T5 | `src/modules/requests/status/rules/request-status-rules-related.policy.spec.ts:41,183` | `STEP_CLOSED_BY_WITHDRAWAL`, `STEP_ASSIGNED` `toEqual` | Thêm `requesterEmployeeId` / `...SELF_REQUEST_PEOPLE` vào `params` kỳ vọng | SPEC §4.2, §4.3, I-4 |
| T5 | `test/integration/requests/request-status-notifications.integration-spec.ts:78,365,460,477` | `STEP_ASSIGNED`, `STEP_CLOSED_BY_WITHDRAWAL` `toEqual` | Thêm các khóa người/phòng vào `params` kỳ vọng | SPEC §4.2, §4.3, I-4 |
| T5 | `test/integration/requests/spend-batch-notifications.integration-spec.ts:146` | `STEP_ASSIGNED` `toEqual` | Thêm các khóa người/phòng vào `params` kỳ vọng | SPEC §4.2, I-4 |
| T6 | `src/modules/requests/status/rules/request-status-rules-related.policy.spec.ts:103` | `WITHDRAWAL_AWAITING_IT_CLOSE` `toEqual` | Thêm `...SELF_REQUEST_PEOPLE`, `audience: 'IT_ADMIN'` | SPEC §4.4, I-4 |
| T6 | `src/modules/requests/status/rules/request-status-rules-related.policy.spec.ts:168` | `has nobody to tell when no IT Admin is in charge (rows 10 to 12)` | Đổi tên ca thành `… when neither an IT Admin nor a usable Super Admin is there (rows 10 to 12)` | R2-8 |
| T6 | `test/integration/requests/request-status-notifications.integration-spec.ts:498-499,515-517` | `GRANT_TASK_CANCELLED`, `WITHDRAWAL_AWAITING_IT_CLOSE` `toEqual` | Thêm các khóa người/phòng và `audience: 'IT_ADMIN'` | SPEC §4.4, §4.5, I-4 |
| T7 | `src/modules/requests/cancellation/beneficiary-gone-it-notice.service.spec.ts:56` | `notifies usable in-charge IT Admin` | Thêm `departmentId`, `requesterEmployeeId` vào `params` kỳ vọng | SPEC §4.6, I-4 |
| T7 | `test/integration/requests/beneficiary-gone-cancellation.integration-spec.ts:215` | `REQUEST_BENEFICIARY_GONE_IT_CHECK` `toEqual` | Thêm `departmentId`, `requesterEmployeeId: null` | SPEC §4.6, I-4 |
| T7 | `test/integration/licensing/provisioning-department-and-role.integration-spec.ts:249` | `IT_ADMIN_SELF_EXECUTED` `toEqual` | Thêm `taskKind: 'GRANT'`, `planId: foreignSubscription.planId` | SPEC §4.7, R2-5 |
| T8 | `test/integration/personnel/departure-block-moment.integration-spec.ts:397` | `ACCOUNT_LOCK_OVERDUE` `toEqual` | Thêm `departmentId: u.department.id` | SPEC §4.8, R2-5 |
| T8 | `test/integration/personnel/departure-revocation-deadline.integration-spec.ts:249` | `REVOCATION_OVERDUE` `toEqual` | Thêm `departmentId: des.id` | SPEC §4.8, R2-5 |
| T8 | `src/modules/notifications/inbox/inbox-view.service.spec.ts:220` | `people()` mock `NotificationNameSource` | Thêm `'EMPLOYEE_DETAIL'` vào `sourceOf` vì `TRANSFER_RIGHTS_REVOKING` nhánh IT dùng `:person` | SPEC §3.1, §4.8 |
| T9 | `src/modules/licensing/licensing-alerts.service.spec.ts:99` | `itAdminOfPerson` | Đổi sang `placementOf`, kỳ vọng `{ departmentId, itAdminEmployeeId }` | SPEC §4.9, I-4 |
| T9 | `src/modules/licensing/licensing-alerts.policy.spec.ts:65-72,84` | `leaverAccessAlert` | Thêm `departmentId` vào input và `params` kỳ vọng | SPEC §4.9, I-4 |
| T9 | `src/modules/licensing/provisioning/revocation-open/provisioning-revocation-open.service.spec.ts:150` | `UNPLACED_WORK_WAITING` | Thêm `planId: 'plan-1'` vào `params` kỳ vọng | SPEC §4.9, I-4 |
| T11 | `test/integration/optimization/ghost-seat-g3-g4.integration-spec.ts:5,368-378` | `USAGE_SOURCE_STALE` recipient count | Xóa import `IdentityAccessApi` thừa + đổi `toHaveLength(itAdmins.length)` thành `toHaveLength(1)` theo F4 (`QĐ-118g`) | SPEC §8 F4, M-8, R2-7 |
