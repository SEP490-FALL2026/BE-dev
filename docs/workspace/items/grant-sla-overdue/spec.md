# Spec: grant-sla-overdue — nhắc khi việc cấp quyền quá SLA

- Phụ trách: Neon (code + test), Claude (spec, review).
- Thiết kế ban đầu bởi: Owner chốt 02/12/2026 ("Thêm hạn + thông báo" cho TC-1007).
- Thiết kế: `r2` (sau review độc lập 02/12/2026: 1 blocker + 3 major đã sửa). Owner review: đã chọn hướng 02/12/2026.
- Nguồn: Docs `ff5165b` (BRD 4.19: "SLA cấp: từ quyết định duyệt cuối tới khi tác vụ cấp hoàn tất, mặc định 2 ngày làm việc" — `FR-8.2`, `FR-2.5`, `QĐ-94j`; `KPI-2` `QĐ-82k`; người phụ trách cấp `FR-2.3`, `QĐ-114p`, `QĐ-118e`), BE `main 65c46047e`.
- [Kế hoạch](plan.md).

## Business outcome

Request đã duyệt xong mà chưa cấp xong quá `GRANT_SLA_WORKING_DAYS` ngày làm việc (mặc định 2) ⟹ mỗi ngày làm việc trễ, hệ thống nhắc
IT Admin đang phụ trách phòng của Request (Super Admin khi phòng không có IT Admin dùng được); tác vụ cấp mang hạn để
`GET /provisioning-tasks?overdue=true` lọc được. Kiểm bằng: inbox, `step_sla_reminders` (`subject_kind = GRANT`), bộ lọc tác vụ.

## Sizing decision

- Container: yêu cầu trực tiếp của Owner (Test Report v1.4, TC-1007).
- Mode: `single-story`.
- Outcome and owner: nhắc SLA cấp — capability SLA của module `requests` (đã có nhắc bước duyệt và hàng đợi trình lô).
- Boundaries: `ALTER TYPE "SlaSubjectKind" ADD VALUE 'GRANT'` (migration), 1 tham số, 1 mã thông báo, hạn tác vụ qua gate sẵn có.
  Không đổi trạng thái Request/tác vụ, không đổi KPI-2.
- Not larger: không nhắc lời mời nhà cung cấp (TC-1005 — Owner bỏ 02/12/2026), không escalation theo số ngày trễ.
- Not smaller: hạn trên tác vụ và lời nhắc phải là **một** con số (cùng policy, cùng giá trị tham số).
- Siblings: none. Scope map: n/a.

## Hành vi đúng

1. **Tham số** `GRANT_SLA_WORKING_DAYS` (nhóm `WORKFLOW`, int 1–30, mặc định 2, working days, nguồn `FR-8.2, FR-2.5, QĐ-94j`).
   Giá trị dùng là giá trị **đang hiệu lực tại mốc** (`OperatingParametersApi.getValuesAt(key, [mốc], tx)`), giống hàng đợi trình lô
   (`step-sla.service.ts` ~136-139) — đổi tham số chỉ áp cho Request được duyệt sau đó; lời nhắc và hạn tác vụ luôn khớp nhau.
2. **Mốc** = `approvedAt` của `requests/timing/request-timing.policy.ts` (`approvedAtOf`, export ra để dùng chung — không viết lại):
   quyết định sau cùng của bước được duyệt / thẩm định hoàn tất. Khi `null` (Request ONE_STEP `INTERNAL_FREE`, chain chỉ `IT_EXECUTION`)
   ⟹ mốc = `submittedAt`.
3. **Hạn (theo ngày)**: `dueOn = addWorkingDays(ngày tổ chức của mốc, N, ngày nghỉ)` (`core/working-days.ts`). Ngày `dueOn` chưa trễ;
   trễ khi `today > dueOn`; `overdueWorkingDays = workingDaysBetween(dueOn, today)`. **Không** dùng `standingOf` (tính theo thời điểm).
   Cột `step_sla_reminders.due_at` (NOT NULL) = cuối ngày `dueOn` theo giờ tổ chức (`wallClockAt`), ghi rõ trong code.
4. **Đối tượng** (subject kind `GRANT`, subject id = id Request): Request `state IN ('AWAITING_EXECUTION','EXECUTING')` và `type <> 'RENEWAL'`.
   Gồm cả Request `planId` null (`NOT_IN_CATALOG`) và tài khoản dịch vụ (`BOUNDARY_NOT_CHECKED`). Request nhóm: một lời nhắc cho cả
   Request (nó giữ trạng thái này tới khi mọi dòng xong).
5. **Nhắc**: mỗi ngày làm việc trễ tối đa một lời nhắc cho một Request (unique `(subject_kind, subject_id, business_date)` sẵn có).
   Người nhận theo mẫu `grantItAdminsOf` (`requests/status/request-status-recipients.service.ts` ~91-104) trên `request.departmentId`:
   `organizationReads.itAdminsActingFor([dept], …findUsableItAdminEmployeeIds…)` ⟹ `actors` với `role = 'HOLDER'`; rỗng ⟹
   `findUsableSuperAdminEmployeeId` với `role = 'SUPER_ADMIN'`, `cause = 'NO_HOLDER'`. `holderEmployeeId = null`. Không thêm giá trị
   `SlaReminderRole`. Người yêu cầu và trưởng phòng không được nhắc. Chỉ inbox, không mail.
6. **Thông báo** `GRANT_SLA_REMINDER`, params: `requestId`, `dueOn`, `overdueWorkingDays`, `reminderNumber`, `departmentId`,
   `beneficiaryCount`, `cause` (null hoặc `NO_HOLDER`). Câu Việt/Anh trong bảng text như các mã SLA khác.
7. **Audit**: action mới `ACCESS_REQUEST.GRANT_SLA_REMINDED` (label "nhắc cấp quyền quá hạn") thay vì dùng lại `STEP_REMINDED`.
8. **Hạn trên tác vụ cấp**: phía `requests` tính hạn (mục 1–3) và trả qua hook `GrantRequestGate.claimForGrant`
   (`licensing/public/licensing.extension-points.ts`): thêm `grantDueOn: BusinessDate` vào nhánh `GRANTABLE` của `GrantRequestAnswer`
   (`licensing/public/licensing.types.ts`). Licensing **không** import requests (dependency-cruiser `no-circular`). `ProvisioningTaskRepo.insert`
   nhận `dueOn` tùy chọn, chỉ tác vụ `GRANT` ghi; `EXTEND` và thu hồi không đổi. Bộ lọc `overdue` sẵn có tự bắt tác vụ trễ.
9. **Không** làm: không đổi trạng thái, không tự chuyển người, không backfill `due_on` tác vụ cũ, không route mới.

## Lỗi và mã

Không có lỗi mới cho người dùng. Một Request lỗi khi nhắc ⟹ log operator, lần quét sau thử lại (giống `StepSlaService`).

## Kiểm thử bắt buộc (assert mã/giá trị, không chỉ status)

| # | Mức | Ca | Kỳ vọng |
| --- | --- | --- | --- |
| T1 | unit (cạnh policy) | mốc Thứ Hai, N = 2 | `dueOn` = Thứ Tư; Thứ Tư chưa trễ; Thứ Năm trễ, `overdueWorkingDays` = 1 |
| T2 | unit | mốc Thứ Sáu, Thứ Hai nghỉ | `dueOn` = Thứ Tư tuần sau |
| T3 | unit | `approvedAt` null | mốc = `submittedAt` |
| T4 | unit | state `COMPLETED`/`FAILED`/`AWAITING_IT_CLOSE`, type `RENEWAL` | không là đối tượng |
| T5 | integration | Request đã duyệt, chưa cấp, ngày trễ đầu | 1 dòng `step_sla_reminders` `GRANT`; `GRANT_SLA_REMINDER` cho IT Admin phụ trách (`role HOLDER`); audit `ACCESS_REQUEST.GRANT_SLA_REMINDED` |
| T6 | integration | quét 2 lần cùng ngày | vẫn 1 lời nhắc |
| T7 | integration | phòng không có IT Admin dùng được | Super Admin nhận, `role SUPER_ADMIN`, params `cause = NO_HOLDER` |
| T8 | integration | ngày `dueOn` / ngày không làm việc | không nhắc |
| T9 | integration | tác vụ cấp hoàn tất trước quét | không nhắc |
| T10 | integration | Super Admin đổi tham số sau mốc | hạn vẫn theo giá trị tại mốc |
| T11 | integration | IT bấm cấp (`claimForGrant`) | `provisioning_tasks.due_on` = `dueOn`; `GET /provisioning-tasks?overdue=true` có tác vụ khi quá hạn |
| T12 | unit | danh sách tham số | `GRANT_SLA_WORKING_DAYS` có trong `EXPECTED_KEYS`, mặc định 2 |

## Quyết định (ghi D-n nếu lệch)

- D-1 (Owner đổi được): nhắc **mỗi ngày làm việc** khi còn trễ, như nhắc bước duyệt.
- D-2: không backfill `due_on` tác vụ cấp đã tạo; lời nhắc vẫn áp cho Request cũ (tính từ `approvedAt`).
