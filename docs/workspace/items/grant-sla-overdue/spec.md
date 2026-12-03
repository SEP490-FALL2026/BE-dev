# Spec: grant-sla-overdue — nhắc khi việc cấp quyền quá SLA

- Phụ trách: Neon (code + test), Claude (spec, review).
- Thiết kế ban đầu bởi: Owner chốt hướng 02/12/2026 ("Thêm hạn + thông báo" cho TC-1007 của Test Report v1.4).
- Thiết kế: `ready` (r2, 02/12/2026, sau review độc lập: 1 blocker + 3 major đã sửa). Owner review: đã chọn hướng 02/12/2026.
- Nguồn: Docs `ff5165b` (BRD 4.19: "SLA cấp: từ quyết định duyệt cuối tới khi tác vụ cấp hoàn tất, mặc định 2 ngày làm việc" —
  `FR-8.2`, `FR-2.5`, `QĐ-94j`; `KPI-2` `QĐ-82k`; người phụ trách cấp `FR-2.3`, `QĐ-114p`, `QĐ-118e`), BE `65c46047e`.
- [Kế hoạch](plan.md).

## Business outcome

Request đã duyệt xong mà chưa cấp xong quá `GRANT_SLA_WORKING_DAYS` ngày làm việc (mặc định 2) ⟹ mỗi ngày làm việc trễ, hệ thống
nhắc IT Admin đang phụ trách phòng của Request (Super Admin khi phòng không có IT Admin dùng được); tác vụ cấp mang hạn để
`GET /provisioning-tasks?overdue=true` lọc được. Kiểm bằng: inbox, `step_sla_reminders` (`subject_kind = GRANT`), bộ lọc tác vụ.

## Sizing decision

- Container: yêu cầu trực tiếp của Owner (Test Report v1.4, TC-1007).
- Mode: `technical-enabler`.
- Outcome and owner: nhắc SLA cấp — capability SLA của module `requests` (đã có nhắc bước duyệt và hàng đợi trình lô).
- Boundaries: `ALTER TYPE "SlaSubjectKind" ADD VALUE 'GRANT'` (migration), 1 tham số, 1 mã thông báo, hạn tác vụ qua gate sẵn có.
  Không đổi trạng thái Request/tác vụ, không đổi KPI-2.
- Not larger: không nhắc lời mời nhà cung cấp (TC-1005 — Owner bỏ 02/12/2026), không escalation theo số ngày trễ.
- Not smaller: hạn trên tác vụ và lời nhắc phải là **một** con số (cùng policy, cùng giá trị tham số).
- Siblings: none.
- Scope map: n/a (yêu cầu trực tiếp, ngoài nhóm G).

## Primary Story/AC

| Story | AC                           | Coverage | Phần còn lại thuộc                                                       |
| ----- | ---------------------------- | -------- | ------------------------------------------------------------------------ |
| —     | `TC-1007` (Test Report v1.4) | n/a      | gỡ chặn `test-report-tc-1007` (nhắc SLA bước duyệt `US-05-09` đã có sẵn) |

## Supporting references

- `src/modules/requests/sla/` (`StepSlaService`, `SlaSubjectRepo`, `ReminderWriter`, `step-sla.policy.ts`) — cơ chế nhắc tái dùng.
- `src/modules/requests/timing/request-timing.policy.ts` (`approvedAtOf`) — mốc duyệt cuối như `KPI-2`.
- `src/modules/licensing/public/licensing.extension-points.ts` (`GrantRequestGate`) — đường trả hạn sang licensing.
- `src/modules/requests/status/request-status-recipients.service.ts` (`grantItAdminsOf`) — mẫu chọn IT Admin đang phụ trách.

## Explicit out of scope

- Nhắc lời mời nhà cung cấp chưa chấp nhận (`QĐ-62j`) — Owner bỏ 02/12/2026.
- Escalation theo số ngày trễ, mail, route mới, backfill `due_on` cho tác vụ cấp tạo trước bản này.
- Đổi trạng thái Request/tác vụ, tự chuyển người phụ trách, đổi cách tính `KPI-2`.

## Dependencies and blockers

- Không có blocker. Dựa trên `step_sla_reminders` (migration `20261024120100…`), cột `provisioning_tasks.due_on` (`20261109200200`).

## Ownership: module, data, API

- `requests`: policy hạn, quét `sweepGrants`, người nhận, audit; enum `SlaSubjectKind` thêm `GRANT`.
- `licensing`: nhận `grantDueOn` qua `GrantRequestAnswer` (nhánh `GRANTABLE`), ghi `provisioning_tasks.due_on`; **không** import `requests`.
- `operating-parameters`: tham số `GRANT_SLA_WORKING_DAYS`. `notifications`: mã `GRANT_SLA_REMINDER`. `audit`: `ACCESS_REQUEST.GRANT_SLA_REMINDED`.
- API: không route mới; `GET /provisioning-tasks?overdue=true` có thêm tác vụ cấp trễ.

## Behavior and design

1. **Tham số** `GRANT_SLA_WORKING_DAYS` (nhóm `WORKFLOW`, int 1–30, mặc định 2, working days, nguồn `FR-8.2, FR-2.5, QĐ-94j`).
   Dùng giá trị **đang hiệu lực tại mốc** (`OperatingParametersApi.getValuesAt(key, [mốc], tx)`), như hàng đợi trình lô — lời nhắc và
   hạn tác vụ luôn khớp nhau.
2. **Mốc** = `approvedAtOf` (export, không viết lại); `null` (Request ONE_STEP `INTERNAL_FREE`) ⟹ `submittedAt`.
3. **Hạn theo ngày**: `dueOn = addWorkingDays(ngày tổ chức của mốc, N, ngày nghỉ)`. Ngày `dueOn` chưa trễ; trễ khi `today > dueOn`;
   `overdueWorkingDays = workingDaysBetween(dueOn, today)`. Không dùng `standingOf`. `step_sla_reminders.due_at` = cuối ngày `dueOn`
   theo giờ tổ chức (`wallClockAt`).
4. **Đối tượng** (`GRANT`, subject id = id Request): `state IN ('AWAITING_EXECUTION','EXECUTING')` và `type <> 'RENEWAL'`; gồm cả
   `planId` null và tài khoản dịch vụ. Request nhóm: một lời nhắc cho cả Request.
5. **Nhắc** mỗi ngày làm việc trễ, tối đa một lần/Request/ngày (unique sẵn có). Người nhận theo `grantItAdminsOf` trên
   `request.departmentId`: IT Admin đang phụ trách `role = 'HOLDER'`; rỗng ⟹ Super Admin `role = 'SUPER_ADMIN'`, `cause = 'NO_HOLDER'`;
   `holderEmployeeId = null`. Không nhắc người yêu cầu/trưởng phòng. Chỉ inbox.
6. **Thông báo** `GRANT_SLA_REMINDER`, params: `requestId`, `dueOn`, `overdueWorkingDays`, `reminderNumber`, `departmentId`,
   `beneficiaryCount`, `cause`.
7. **Audit** `ACCESS_REQUEST.GRANT_SLA_REMINDED`.
8. **Hạn tác vụ**: `requests` tính hạn và trả `grantDueOn` qua `claimForGrant`; `ProvisioningTaskRepo.insert` ghi `dueOn` chỉ cho `GRANT`.
9. Lỗi khi nhắc một Request ⟹ log operator, lần quét sau thử lại. Không có lỗi mới cho người dùng.

Quyết định mặc định (Owner đổi được): D-1 nhắc **mỗi ngày làm việc** khi còn trễ; D-2 không backfill `due_on` tác vụ cũ.

## Test matrix

| #   | Mức         | Ca                                                  | Kỳ vọng                                                                                  |
| --- | ----------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| T1  | unit        | mốc Thứ Hai, N = 2                                  | `dueOn` Thứ Tư; Thứ Tư chưa trễ; Thứ Năm trễ 1 ngày                                      |
| T2  | unit        | mốc Thứ Sáu, Thứ Hai nghỉ                           | `dueOn` Thứ Tư tuần sau                                                                  |
| T3  | unit        | `approvedAt` null                                   | mốc = `submittedAt`                                                                      |
| T4  | unit        | `COMPLETED`/`FAILED`/`AWAITING_IT_CLOSE`, `RENEWAL` | không là đối tượng                                                                       |
| T5  | integration | đã duyệt, chưa cấp, ngày trễ đầu                    | 1 nhắc `GRANT`; `GRANT_SLA_REMINDER` cho IT Admin (`HOLDER`); audit `GRANT_SLA_REMINDED` |
| T6  | integration | quét 2 lần cùng ngày                                | vẫn 1 nhắc                                                                               |
| T7  | integration | phòng không có IT Admin dùng được                   | Super Admin, `SUPER_ADMIN`, `cause = NO_HOLDER`                                          |
| T8  | integration | ngày `dueOn` / ngày không làm việc                  | không nhắc                                                                               |
| T9  | integration | tác vụ cấp hoàn tất trước quét                      | không nhắc                                                                               |
| T10 | integration | đổi tham số sau mốc                                 | hạn theo giá trị tại mốc                                                                 |
| T11 | integration | IT bấm cấp                                          | `due_on` = `dueOn`; `GET /provisioning-tasks?overdue=true` có tác vụ khi quá hạn         |
| T12 | unit        | danh sách tham số                                   | `GRANT_SLA_WORKING_DAYS` có trong `EXPECTED_KEYS`, mặc định 2                            |

## Definition of Done

- T1–T12 có test, assert mã/giá trị; CI của PR xanh toàn bộ job.
- `pnpm arch:check` không vi phạm; migration mới theo quy trình repo, không sửa migration cũ.
- Mô tả PR có bảng T-n → test, D-n nếu lệch, output lệnh đã chạy; review của Claude trước khi Owner merge.
