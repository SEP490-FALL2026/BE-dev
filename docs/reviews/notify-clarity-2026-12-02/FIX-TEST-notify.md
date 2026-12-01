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
