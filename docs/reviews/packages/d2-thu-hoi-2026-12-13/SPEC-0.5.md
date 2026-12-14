> **Bản đóng băng 0.5 (14/12/2026)** — chỉ để tham chiếu từ SPEC 0.7; **SPEC/PLAN 0.7 thắng khi khác**. Không sửa tệp này.

# SPEC 0.5 — Đợt 2: thu hồi khi nghỉ việc / điều chuyển (`feat/d2-thu-hoi`)

> 13/12/2026. **0.5** = 0.4 + điều phối review (VD-34 tách hai tổ chức; tham chiếu SPEC Đợt 1 bản 1.7). **0.4** sau EGM đầy đủ 5 stage (`D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d2-0.3/consolidated_review_report.md`) và lựa chọn của Owner D13-63 → D13-67.
> Đối chiếu `origin/dev` `c9a875c00` (đã có dọn code A1) + DB VPS chỉ đọc 13/12. Quyết định: [DECISIONS 13/12](../../coordinator/2026-12-13/DECISIONS.md) — D13-1 → D13-6,
> D13-48 → D13-57, D13-61, D13-63 → D13-67. Bắt đầu code **sau** Đợt 1 merge; **merge sau Đợt 1b** (gate `migration-order`: `20261231004000` trước `20261231005000`).
> Đường dẫn `licensing/…`, `personnel/…`, `devices/…`, `dashboards/…` = `src/modules/…`. Dẫn **tên hàm**; số dòng chỉ để tìm nhanh (A1 đã làm lệch vài dòng).

## 0. Thuật ngữ

- **Tác vụ thu hồi**: dòng `provisioning_tasks` `kind = 'REVOKE'`; mỗi tác vụ có một hay nhiều **lý do** (`provisioning_task_reasons`), mỗi lý do có `source`, `due_on`.
  Hạn tác vụ = hạn sớm nhất của các lý do còn đứng (`effectiveTiming`, `markTiming`). Lý do **bất biến** trừ thao tác rút (trigger `provisioning_task_reasons_immutable`).
- **4 nguồn** (D13-1): `TRANSFER`, `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` — hôm nay không có hạn.
- **Ân hạn** điều chuyển: thời gian người chuyển còn giữ quyền cũ (`grace.endsOn`, `QĐ-110p`). **Hạn thu hồi**: ngày IT phải thu hồi xong.
- **Ngày mở** của một lý do = ngày tạo lý do theo múi giờ tổ chức. **Ngày làm việc** = T2–T6 không nằm trong `non_working_dates` của tổ chức.
- **Trạng thái còn mở** của tác vụ = khác `COMPLETED`, `CLOSED_FAILED`, `CANCELLED` (gồm `QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED`).
- `D-n` = mục bỏ của coder (§8); `D13-n` = quyết định Owner.

## 1. Vấn đề, mục tiêu, phạm vi

Hôm nay tác vụ của 4 nguồn không có hạn và không ai được nhắc (VPS 13/12: 5 `TRANSFER`, 2 `RETURN` nằm im từ 06–12/12, gồm ca NEW-02); hồ sơ nghỉ việc qua ngày cuối
vẫn `HANDING_OVER` tới khi Super Admin bấm (VPS: 2 hồ sơ); báo cáo SLA nói hạn điều chuyển 1 ngày trong khi luật là 5; điều chuyển không thu máy `PC`.

| Mã việc               | Nội dung                                                                   | Quyết định                       |
| --------------------- | -------------------------------------------------------------------------- | -------------------------------- |
| FB-15, BL-#47, NEW-02 | Hạn + nhắc quá hạn cho 4 nguồn                                             | D13-1, D13-6, D13-48, D13-49     |
| FB-21, FB-22          | Hai ngày tách bạch: ân hạn và hạn thu hồi                                  | D13-2                            |
| FB-12                 | Lý do + hạn thu hồi ở chi tiết quyền của người                             | D13-52                           |
| FB-16                 | Route ứng viên kế nhiệm                                                    | D13-3, D13-51                    |
| FB-23                 | Ngày cuối / ngày hiệu lực ≥ hôm nay — **đã có**, chỉ thêm test khóa        | —                                |
| BL-#56                | Job tự chuyển hồ sơ _đã nghỉ việc_                                         | D13-4, D13-54, D13-57, D13-64    |
| BL-#46                | Việc thu máy `PC` khi điều chuyển                                          | D13-5, D13-50, D13-56, D13-65/66 |
| BL-#99                | Tác vụ ghost seat mở lại từ bảng G2 có hạn — **đã có**, chỉ thêm test khóa | —                                |
| D13-53                | Báo cáo SLA thêm đơn vị `TASK`; hạn điều chuyển đọc `due_on` đã lưu        | D13-53, D13-67                   |

**Ngoài phạm vi:** đổi luật ân hạn `QĐ-110p`; hạn nghỉ việc (`DEPARTURE_REVOCATION_WORKING_DAYS`, giữ 1); chữ thông báo (đợt Đ4); ghi `QĐ` ở Docs (đợt Đ8, D13-55); FE.

## 2. Hiện trạng đã kiểm

| Nguồn                                   | Nơi mở (hàm)                                                       | Hạn hôm nay                   | Nhắc quá hạn hôm nay                    | Thuộc 4 nguồn |
| --------------------------------------- | ------------------------------------------------------------------ | ----------------------------- | --------------------------------------- | ------------- |
| `DEPARTURE`, `ABRUPT_DEPARTURE` (hồ sơ) | `OffboardingRevocationService` (`openRevocation` + `timing`)       | `revocation_due_on` của hồ sơ | Theo hồ sơ (`RevocationOverdueService`) | Không         |
| `ABRUPT_DEPARTURE` (bảng G2)            | `BoardReclaimService` đường thường                                 | Không (cố ý, US-10-07 AC-18)  | Không                                   | Không         |
| `GHOST_SEAT`                            | `DecisionReclaimService`, `BoardReclaimService` đường mở lại       | `decisionDueOn` (5 ngày)      | `GhostSeatRevocationOverdueService`     | Không         |
| `PLAN_SWITCH`                           | `PlanSwitchRevocationService`                                      | ngày cấp + 2 ngày làm việc    | **Không**                               | Không         |
| `TRANSFER`                              | `TransferRevocationService` (personnel/transfer-grace)             | **Không**                     | Không                                   | Có            |
| `RETURN`, `MANAGER_NOT_NEEDED`          | `ReturnSeatGateService.openRevocation` (requests/return-request)   | **Không**                     | Không                                   | Có            |
| `TIME_LIMITED_EXPIRY`                   | `ExpiryRevocationService`, `ExpiryQueueService` (licensing/expiry) | **Không**                     | Không                                   | Có            |

Mọi đường mở đi qua `RevocationService.open` (`licensing/provisioning/revocation.service.ts`). Bộ nhắc hiện (`GhostSeatRevocationOverdueRepo`) chọn tác vụ trạng thái còn mở,
có lý do `GHOST_SEAT` quá hạn, **không** có lý do `DEPARTURE`/`ABRUPT_DEPARTURE` đang đứng; khóa trùng `GHOST_SEAT_REVOCATION_OVERDUE:<taskId>:<ngày>`; **không** ghi audit.
Báo cáo SLA: hạn đơn vị điều chuyển tính ở `personnel/dashboard-facts/dashboard-facts.service.ts` (`revocationWindows`) bằng `DEPARTURE_REVOCATION_WORKING_DAYS` (D-99).
VPS 13/12: `parameter_values` không có `REVOCATION_DUE_WORKING_DAYS` (mặc định 5); `non_working_dates` 0 dòng.

## 3. Thiết kế

### 3.1. Hạn cho 4 nguồn (D13-1, D13-61, D13-67)

1. **Luật duy nhất** trong `RevocationService.open`, áp cho cả mở tác vụ mới và thêm lý do vào tác vụ đang mở (cùng hàm): nguồn thuộc 4 nguồn **và** `input.timing?.dueOn`
   không có ⟹ `dueOn = nthWorkingDayFrom(ngày mở, n, ngày nghỉ)` (`src/core/working-days.ts`; ngày mở không làm việc ⟹ ngày làm việc kế là ngày 1). Bằng `decisionDueOn`
   của optimization với `n ≥ 1`; `licensing` (tầng 4) không import được `optimization` (tầng 7) nên dùng hàm `core`. Có `timing.dueOn` ⟹ dùng đúng giá trị đó (hôm nay
   không nơi gọi nào của 4 nguồn truyền). Nơi gọi **không** sửa.
2. **Đầu vào:** `n` = `OperatingParametersApi` `REVOCATION_DUE_WORKING_DAYS` đọc **lúc mở** (đổi tham số sau không đổi hạn đã gán); ngày mở = `OrganizationReadApi.businessToday`;
   ngày nghỉ = `getNonWorkingDates(ngày mở, ngày mở + 120)` (hằng số `REVOCATION_CALENDAR_LOOKAHEAD_DAYS = 120` trong licensing). Đọc tham số + lịch **một lần mỗi giao dịch**
   khi một nơi gọi mở nhiều quyền liên tiếp. `RevocationService` thêm hai phụ thuộc này vào constructor; spec dựng theo vị trí (`provisioning-revocation-open.service.spec.ts`)
   sửa theo.
3. **`notBefore`:** áp sau `assertTiming`; nơi gọi truyền `notBefore` muộn hơn hạn tự tính ⟹ hạn = `notBefore`.
4. Sửa mô tả tham số `REVOCATION_DUE_WORKING_DAYS` (`parameter-definitions.policy.ts`): "Hạn thu hồi thường: số ngày làm việc IT có để thu hồi một quyền ghost seat, hoàn
   trả, trưởng phòng báo không cần, hết thời hạn hay điều chuyển, tính từ ngày mở" (nhãn giữ "Hạn thu hồi thường").

**Migration `20261231005000_licensing_revocation_due_backfill` (D13-49)** — SQL tay, không `down`, một giao dịch:

1. `SET LOCAL lock_timeout = '5s';`
2. `ALTER TABLE "provisioning_task_reasons" DISABLE TRIGGER "provisioning_task_reasons_immutable";` (tiền lệ `20261023100000_service_account_owner_on_recorded_day/migration.sql`).
3. Với mỗi lý do đang đứng (`withdrawn_at IS NULL`, `due_on IS NULL`, nguồn thuộc 4 nguồn) của tác vụ `kind = 'REVOKE'` trạng thái còn mở: `due_on` = ngày làm việc thứ `n`
   đếm ngày mở của lý do là ngày 1 (ngày mở không làm việc ⟹ ngày làm việc kế là ngày 1). `n` = giá trị hiện hành của `REVOCATION_DUE_WORKING_DAYS` trong `parameter_values`
   của tổ chức, không có ⟹ 5. Ngày mở = `(created_at AT TIME ZONE organizations.time_zone)::date`. Cách đếm: `generate_series(ngày mở, ngày mở + 120, '1 day')` lọc
   `EXTRACT(ISODOW …) < 6` và không có trong `non_working_dates`, lấy phần tử thứ `n`.
4. `provisioning_tasks.due_on` của các tác vụ đó = `min(due_on)` các lý do đang đứng.
5. `ALTER TABLE "provisioning_task_reasons" ENABLE TRIGGER "provisioning_task_reasons_immutable";`
6. Không đụng tác vụ đã kết thúc, lý do đã rút, lý do đã có hạn. `RAISE NOTICE` số dòng.

Bản sao luật đếm ngày trong SQL là có chủ đích (chạy một lần). Sau deploy chạy kiểm: 0 lý do đang đứng của 4 nguồn có `due_on IS NULL` trên tác vụ còn mở.

### 3.2. Nhắc quá hạn chung (D13-48, D13-63, D13-67)

- **Giữ tên** `GhostSeatRevocationOverdueService`/`Repo`/job (thêm một dòng chú thích: nay nhắc mọi nguồn). Repo đổi đúng một điều kiện: bỏ lọc `source: 'GHOST_SEAT'`,
  thay bằng **tác vụ** có `due_on < hôm nay`. Giữ nguyên trạng thái còn mở và mệnh đề `none` (không có lý do `DEPARTURE`/`ABRUPT_DEPARTURE` đang đứng) — **D13-63**: tác vụ
  có bất kỳ lý do hồ sơ nghỉ việc nào chỉ được nhắc theo hồ sơ, không nhắc đôi. Tác vụ `due_on` null không nhắc.
- **Mã:** tác vụ có lý do `GHOST_SEAT` đang đứng **và** quá hạn ⟹ `GHOST_SEAT_REVOCATION_OVERDUE` (thông báo cũ); còn lại ⟹ `REVOCATION_TASK_OVERDUE`. **Một khóa trùng** cho
  cả hai mã: `GHOST_SEAT_REVOCATION_OVERDUE:<taskId>:<ngày chạy>` (giữ chuỗi cũ để ngày deploy không nhắc đôi). Tham số thông báo giữ khung `{ taskId, assignmentId,
employeeId, applicationId, dueOn }`. Đăng ký mã mới: `notifications/public/notifications.types.ts` (`IN_APP_NOTIFICATION_CODES`), `inbox/inbox.policy.ts`
  (`PARAM_KEYS_BY_CODE`), `inbox/notification-target.policy.ts`, `inbox/notification-text/notification-texts-licensing.types.ts` — chữ vi "Tác vụ thu hồi quá hạn" / "Quyền
  của {employee} ở {application} quá hạn thu hồi từ {dueOn}."; en "Revocation task overdue" / "The right of {employee} on {application} was due to be revoked on {dueOn}.".
  Mã là kiểu TS, không migration.
- **Audit:** mỗi tác vụ đã tạo được ít nhất một thông báo trong lượt ⟹ một sự kiện `PROVISIONING_TASK.REVOCATION_OVERDUE` (mục mới ở
  `audit/action-catalog/audit-action-catalog-licensing.types.ts`, nhãn "Nhắc tác vụ thu hồi quá hạn"), tác nhân hệ thống, cùng giao dịch với thông báo. Không tạo được thông
  báo nào (đã nhắc hôm nay) ⟹ không audit. Mẫu: `personnel/departure-deadline/revocation-overdue.service.ts`.
- Lịch: bộ hẹn giờ mỗi giờ có sẵn; ngày không làm việc không nhắc (có sẵn).

### 3.3. Hai ngày của điều chuyển (D13-2)

- `licensing` thêm `LicensingApi.revocationDueOnOfTransfers(transferIds)` — một câu SQL theo lô: với mỗi điều chuyển, các tác vụ có lý do `TRANSFER` đang đứng với
  `reference_id` = id điều chuyển: còn tác vụ còn mở ⟹ `min(due_on)` của chúng; hết tác vụ còn mở ⟹ `max(due_on)` của tác vụ đã có; chưa có tác vụ ⟹ không có trong kết quả.
  Mẫu: `listTransferIdsWithFailedRevocation`.
- `GET /department-transfers/:id` và `GET /department-transfers` thêm `revocationDueOn` (null khi chưa có tác vụ) cạnh `grace.endsOn`; sửa `transfer.dto.ts`, `transfer.mapper.ts`,
  `transfer-query.service.ts`. Chi tiết nghỉ việc đã có `revocation.dueOn` — giữ.
- Tài liệu API cho FE: `grace.endsOn` ⟹ "Giữ quyền cũ tới dd/mm"; `revocationDueOn` / `revocation.dueOn` / `dueOn` của tác vụ ⟹ "IT thu hồi xong trước dd/mm".

### 3.4. Lý do + hạn ở chi tiết quyền của người (FB-12, D13-52)

- `HeldSoftware` (`licensing/public/licensing.types.ts`) thêm `revocation: { source, dueOn } | null` — tác vụ thu hồi còn mở của quyền đó; `source` = nguồn của lý do có hạn sớm
  nhất (hòa ⟹ lý do tạo trước). Cấp ở `RevocationViewService.heldSoftwareOf` + repo đọc của nó. Màn kích hoạt máy (`devices/activation/*`) dùng `HeldSoftware` **không** đưa
  trường này ra DTO của nó.
- `GET /departments/:id/employees/:employeeId/software-rights` (personnel/department-member) thêm `revocation: { source, dueOn, overdue } | null`; `overdue` = `dueOn < hôm nay`
  theo múi giờ tổ chức, tính ở personnel, không lưu. Sửa mô tả route (hiện "no … reason of the grant": thêm "and, while a revocation is open, its source and due day") và
  `department-member.dto.ts`, mapper, service. Màn kho dùng chung **không** đổi.

### 3.5. Route ứng viên kế nhiệm (D13-3, D13-51, D13-67)

- `GET /departments/:id/successor-candidates?leavingEmployeeId=<uuid>&on=<YYYY-MM-DD>` (cả hai bắt buộc), `@RequireRoles('SUPER_ADMIN')`, thư mục mới
  `personnel/successor-candidates/` (controller, dto, service, spec). Phản hồi `{ required: boolean, candidates: [{ employeeId, employeeCode, fullName }] }` sắp theo `employeeCode`.
- Đọc **không khóa**, chỉ đọc: thành viên phòng ngày `on` qua `OrganizationReadApi.getDepartmentMemberIds` (null ⟹ 404 lỗi phòng có sẵn); với mỗi thành viên khác người rời
  đi, dựng `SuccessorCandidate` rồi gọi `successorCandidateRefusal` (cùng hàm luật đường lưu dùng); ứng viên = người không bị từ chối. Dựng sự kiện ứng viên bằng phiên bản
  **không khóa** của `TransferGuardService.successorFacts` (tách phần đọc thành hàm nhận cờ `lock: false`; đường lưu giữ khóa như cũ). `required` = người rời đi là trưởng phòng
  ngày `on` (cùng cách `offboarding-change-judge.service.ts` / `offboarding-preconditions.service.ts` tính). Kết quả có thể cũ — đường lưu kiểm lại.
- Registry: `test/support/api-coverage-manifest-organization.ts`, `openapi-example-manifest.ts`, `openapi-example-route-codes-organization.ts`, `api-collection-registry-*`
  (mảng `candidates`), http spec.

### 3.6. Job tự chuyển _đã nghỉ việc_ (D13-4, D13-54, D13-57, D13-64, D13-67)

- **Nơi đặt:** `personnel/departure-closure/` (`personnel/offboarding/` đã 25/25 tệp). Thêm bước vào bộ quét mỗi giờ có sẵn `DepartureClosureSweeper`
  (`departure-closure.job.ts`): `DepartureLeftSweepService.sweep()` + repo trang hồ sơ `HANDING_OVER`, chưa hủy, `last_working_day < hôm nay`. Mỗi hồ sơ một giao dịch: khóa
  nhân viên rồi hồ sơ `FOR UPDATE` (giao thức `DepartureClosureService.closeOne`), đọc lại, kiểm `markLeftRefusal`; bị từ chối (`NOT_HANDING_OVER`, `LAST_WORKING_DAY_AHEAD`) ⟹
  bỏ qua, không tính lỗi; lỗi một hồ sơ ghi log, không chặn hồ sơ khác.
- **Tác nhân hệ thống:** `PersonnelActor` thêm `{ kind: 'SYSTEM' }` (`personnel/public/personnel.types.ts`); `actorColumns(SYSTEM)` trả cả hai cột null; `OffboardingAuditService`
  với `SYSTEM` gọi `systemChanged`. `repo.markLeft` nhận `appUserId: string | null`. Job gọi `repo.markLeft(…, { appUserId: null, leftOn: last_working_day })` rồi
  `leaveInTx(tx, SYSTEM, …)` — không viết lại hiệu ứng. `leaveInTx` với `SYSTEM` ghi dòng thay đổi `MARKED_LEFT_BY_SYSTEM` (`detail: { leftOn, accessBlockMode, from:
'HANDING_OVER', by: 'SYSTEM' }`), audit `OFFBOARDING_CASE.LEFT` qua `systemChanged`, **giữ** `accountLockReminder` (D13-64), `hooks.onLeft`. Job **không** khóa tài khoản
  công ty (bước IT), không gửi thông báo mới (D13-54).
- **Bỏ thông báo "mời Super Admin ghi đã nghỉ việc" (D13-64):** `BlockMomentEffectsService` truyền `markLeft: false`; xóa `superAdminToMarkLeft` + test của nó. IT Admin vẫn
  nhận thông báo chặn quyền như cũ. Sửa chú thích `offboarding-left.service.ts` (đầu tệp), `transfer-guard.service.ts` (đoạn nói `left_by_app_user_id` NOT NULL), `personnel/README.md`.
- **Migration `20261231005200_personnel_marked_left_by_system_value`:** `ALTER TYPE "OffboardingChangeKind" ADD VALUE IF NOT EXISTS 'MARKED_LEFT_BY_SYSTEM';` (tệp riêng; mẫu
  `20261113001000_devices_end_cause_values`). Prisma `prisma/models/personnel.prisma` enum thêm giá trị.
- **Migration `20261231005300_personnel_system_marks_left`:** `SET LOCAL lock_timeout = '5s';` tạo lại hai CHECK:

```sql
ALTER TABLE "offboarding_case_changes" DROP CONSTRAINT "offboarding_case_changes_changed_by_one";
ALTER TABLE "offboarding_case_changes" ADD CONSTRAINT "offboarding_case_changes_changed_by_one" CHECK (
    num_nonnulls("changed_by_app_user_id", "changed_by_ticket_id") = 1
    OR ("kind" IN ('ACCESS_BLOCKED', 'MAILBOX_LOCKED', 'CLOSED_BY_SYSTEM', 'MARKED_LEFT_BY_SYSTEM')
        AND "changed_by_app_user_id" IS NULL AND "changed_by_ticket_id" IS NULL));
ALTER TABLE "offboarding_cases" DROP CONSTRAINT "offboarding_cases_left_consistent_check";
ALTER TABLE "offboarding_cases" ADD CONSTRAINT "offboarding_cases_left_consistent_check" CHECK (
    (("state" = 'LEFT') = ("left_on" IS NOT NULL))
    AND (("left_on" IS NULL) = ("left_at" IS NULL))
    AND (("left_on" IS NOT NULL) OR ("left_by_app_user_id" IS NULL)));
```

- **Chỗ đọc phải nhận giá trị mới:** `offboarding.types.ts` (kiểu thay đổi), `offboarding.dto.ts` (enum kiểu thay đổi, `leftByAppUserId` nullable), `offboarding.repo.ts`,
  `offboarding.mapper.ts` (`leftOf`: `leftByAppUserId = null` + dòng `MARKED_LEFT_BY_SYSTEM` ⟹ thêm `leftBySystem: true` vào khối `left` của DTO).
- Luật tự thao tác về chính mình (`QĐ-87c`) không áp cho `SYSTEM`.

### 3.7. Thu máy `PC` khi điều chuyển (D13-5, D13-50, D13-56, D13-65, D13-66)

- **Điểm móc:** `TransferSettlementService.record` (personnel/transfer) — điểm chung của `settleByPlacement`, `settleOne`, `settleDueOf` (ba đường ghi hiệu lực). Gọi
  `DevicesApi.openReturnTasksForTransfer(tx, { employeeId, transferId, departmentId: phòng cũ, dueOn })`, `dueOn = nthWorkingDayFrom(ngày hiệu lực, 1, ngày nghỉ)` (ngày
  hiệu lực là ngày làm việc thì hạn chính ngày đó; hiệu lực được ghi nhận trễ ⟹ việc sinh ra đã quá hạn — đúng D13-56).
- **devices:** `DeviceReturnTaskService` tách vòng lặp của `openForDeparture` thành hàm riêng tư nhận `{ owner: { caseId } | { transferId }, deviceTypes?: DeviceType[] }`;
  `openForDeparture` giữ hành vi; `openForTransfer` truyền `deviceTypes: ['PC']`. Lọc loại máy bằng repo mới khóa đăng ký đang mở của người giữ **kèm** `managed_devices.device_type`
  (cùng thứ tự khóa máy ⟹ đăng ký của `lockOpenRegistrationsOfHolder`). Audit `DEVICE_RETURN_TASK.OPENED` `correlationId` = id điều chuyển. Kiểu input mới ở
  `devices/public/devices.types.ts`, `device-return-task.types.ts`. Thứ tự khóa trong giao dịch hiệu lực: người ⟹ máy ⟹ đăng ký ⟹ việc thu máy.
- **Lỗi (D13-65):** lỗi mở việc thu máy **lan ra**, cả giao dịch hiệu lực hoàn tác, lần quét sau thử lại. Đăng ký đã có việc mở ⟹ bỏ qua (`findExistingRegistrationIds`).
- **Điều chuyển rồi nghỉ việc (D13-66):** việc thu máy do điều chuyển mở **ở lại với điều chuyển**; nghỉ việc sau đó không mở việc thứ hai cho máy đó (hành vi có sẵn);
  `moveDue`/`cancelOfCase` theo hồ sơ không chạm việc này. Tài liệu API ghi: màn bàn giao nghỉ việc không liệt kê máy đang có việc thu máy của điều chuyển.
- `LAP`/`OTH` không sinh việc. Hủy/đổi ngày trước hiệu lực ⟹ chưa sinh gì. Kết quả `RECEIVED` / `NOT_RECOVERED` như nghỉ việc; **không** chặn đóng điều chuyển. Quyền gắn
  máy ở lại trên máy (`QĐ-115v`).
- **Migration `20261231005100_devices_return_task_transfer`:** `SET LOCAL lock_timeout = '5s';` `ALTER COLUMN "offboarding_case_id" DROP NOT NULL`; `ADD COLUMN "transfer_id" UUID`
  (giá trị, không khóa ngoại); `CREATE INDEX "device_return_tasks_transfer_id_idx"`; `ADD CONSTRAINT "device_return_tasks_one_owner" CHECK (("offboarding_case_id" IS NULL) <>
("transfer_id" IS NULL))`; tạo lại hàm `device_return_tasks_guard()` từ định nghĩa hiện hành (`20261124134500_device_return_tasks_guard_open_columns`) thêm `transfer_id` vào
  bộ cột bất biến. Giữ `device_return_tasks_one_open`. Prisma `prisma/models/devices.prisma`: `offboardingCaseId String?`, `transferId String? @map("transfer_id") @db.Uuid`, chỉ mục.
- **Chỗ đọc `offboardingCaseId` của việc thu máy** chỉ ở `devices/return-task/*` (dto, mapper, repo, service, types): nhận `null`; DTO thêm `transferId` (breaking nhẹ cho FE:
  `offboardingCaseId` thành nullable — ghi tài liệu API). Các tệp personnel có trường cùng tên đọc bảng khác — **không** sửa.

### 3.8. Báo cáo SLA (D13-53, D13-67)

- **Đơn vị `TRANSFER`:** hạn = `due_on` sớm nhất của các tác vụ của điều chuyển (`revocationTasksOf` của `LicensingDashboardApi` trả thêm `dueOn`); điều chuyển chưa có tác vụ ⟹
  giữ cách tính hiện có ở `revocationWindows` nhưng dùng `REVOCATION_DUE_WORKING_DAYS` thay `DEPARTURE_REVOCATION_WORKING_DAYS`.
- **Đơn vị `TASK`:** mỗi tác vụ thu hồi có `due_on` mà **không** có lý do đang đứng `DEPARTURE`, `ABRUPT_DEPARTURE`, `TRANSFER` (tác vụ có lý do `TRANSFER` thuộc đơn vị điều chuyển).
  `id` = id tác vụ; `startOn` = ngày tạo tác vụ (múi giờ tổ chức); `dueOn` = `due_on`; `rightsLeft` = false; tác vụ = chính nó; người phụ trách, phòng như tác vụ của đơn vị khác.
  Đúng hạn ⟺ hoàn tất ≤ `dueOn`. Đọc qua hàm mới `LicensingDashboardApi.revocationTaskUnitsOf(from, to)` (tác vụ có `startOn` trong khoảng).
- `SlaSource` = `'OFFBOARDING' | 'TRANSFER' | 'TASK'` (`revocation-sla.policy.ts`, DTO query + phản hồi); không lọc `source` ⟹ gồm cả ba (sửa mô tả "both" ⟹ "all three").
  **Không** thêm `revocationSource` (dòng báo cáo là tổng hợp theo IT/phòng).
- Tệp: `dashboards/revocation-sla/*`, `licensing/public/licensing-dashboard.{api,types}.ts`, repo dashboard-facts của licensing, `personnel/dashboard-facts/dashboard-facts.service.ts`,
  `personnel/public/personnel-dashboard.types.ts`.

## 4. Hành vi theo vai

| Vai          | Thấy / làm                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| IT Admin     | Mọi tác vụ thu hồi có hạn; quá hạn được nhắc mỗi ngày làm việc; việc thu máy `PC` của người chuyển khỏi phòng mình                   |
| Super Admin  | Hồ sơ tự sang _đã nghỉ việc_ sau ngày cuối, không còn thông báo "mời ghi"; danh sách ứng viên kế nhiệm; vẫn được nhắc khóa tài khoản |
| Trưởng phòng | Chi tiết quyền người trong phòng có nguồn + hạn thu hồi đang mở                                                                      |
| Employee     | Không đổi                                                                                                                            |

## 5. `VD-n` (ngày theo lịch 2026, T2–T6, không ngày lễ; mức test: U = unit, I = integration, H = http, M = migration — I/H/M chỉ chạy CI)

| VD     | Cho                                                                                                                                                                                                     | Khi                                             | Thì                                                                                                                                            | Mức |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| VD-1   | Tham số 5                                                                                                                                                                                               | Mở tác vụ `TRANSFER` T6 11/12                   | `due_on` T5 17/12                                                                                                                              | U   |
| VD-2   | Như VD-1                                                                                                                                                                                                | Mở `RETURN` CN 06/12                            | `due_on` T6 11/12                                                                                                                              | U   |
| VD-3   | Như VD-1                                                                                                                                                                                                | `MANAGER_NOT_NEEDED` T2 14/12                   | `due_on` T6 18/12                                                                                                                              | U   |
| VD-4   | Như VD-1                                                                                                                                                                                                | Job hết hạn mở `TIME_LIMITED_EXPIRY` T2 14/12   | `due_on` T6 18/12                                                                                                                              | I   |
| VD-5   | Tác vụ có lý do `GHOST_SEAT` hạn T2 21/12                                                                                                                                                               | Thêm lý do `RETURN` mở T2 14/12 (hạn 18/12)     | `due_on` tác vụ 18/12                                                                                                                          | I   |
| VD-6   | Đổi tham số thành 3 sau VD-1                                                                                                                                                                            | Đọc lại tác vụ VD-1; mở tác vụ mới T2 14/12     | VD-1 vẫn 17/12; tác vụ mới 16/12                                                                                                               | I   |
| VD-6b  | Nơi gọi truyền `timing.dueOn` 30/12 cho `RETURN`                                                                                                                                                        | Mở                                              | `due_on` 30/12                                                                                                                                 | U   |
| VD-7   | Tác vụ `TRANSFER` hạn 17/12, `QUEUED`                                                                                                                                                                   | Job nhắc T6 18/12; chạy lại cùng ngày           | 1 thông báo `REVOCATION_TASK_OVERDUE` cho IT phụ trách + 1 audit `PROVISIONING_TASK.REVOCATION_OVERDUE`; lần 2: 0 thông báo, 0 audit           | I   |
| VD-7b  | Như VD-7 nhưng trạng thái `RETRY_SCHEDULED`                                                                                                                                                             | Job nhắc T6 18/12                               | 1 thông báo                                                                                                                                    | I   |
| VD-8   | Như VD-7                                                                                                                                                                                                | Job chạy T7 19/12; T2 21/12                     | T7 không nhắc; T2 nhắc                                                                                                                         | I   |
| VD-9   | Tác vụ có lý do `DEPARTURE` của hồ sơ + lý do `RETURN` hạn 11/12                                                                                                                                        | Job nhắc 14/12                                  | 0 thông báo theo tác vụ (D13-63)                                                                                                               | I   |
| VD-10  | Tác vụ `TRANSFER` hạn 17/12                                                                                                                                                                             | IT hoàn tất 17/12; job 18/12                    | Không nhắc                                                                                                                                     | I   |
| VD-11  | Điều chuyển ân hạn tới 10/12, tác vụ `TRANSFER` mở 11/12                                                                                                                                                | `GET /department-transfers/:id`, danh sách      | `grace.endsOn` 10/12, `revocationDueOn` 17/12; điều chuyển chưa có tác vụ ⟹ `revocationDueOn` null                                             | I   |
| VD-12  | Như VD-11                                                                                                                                                                                               | `GET /reports/revocation-sla?source=TRANSFER`   | Hạn đơn vị = 17/12                                                                                                                             | I   |
| VD-13  | Người có Figma với tác vụ `RETURN` hạn 11/12, hôm nay 14/12; quyền khác không có tác vụ                                                                                                                 | `GET …/software-rights`                         | Figma `revocation = { source: RETURN, dueOn: 11/12, overdue: true }`; quyền khác `null`                                                        | H   |
| VD-14  | Phòng ENG: trưởng phòng A rời đi; B (`MANAGER`), C (`EMPLOYEE`), D (`MANAGER` có điều chuyển chờ), Super Admin E                                                                                        | Gọi route ứng viên cho A                        | `candidates` = [B]; `required = true`                                                                                                          | I   |
| VD-15  | Người rời đi không làm trưởng phòng                                                                                                                                                                     | Gọi route                                       | `required = false`, `candidates` rỗng                                                                                                          | I   |
| VD-16  | Phòng không ai giữ `MANAGER` ngoài người rời đi                                                                                                                                                         | Gọi route                                       | `required = true`, `candidates` rỗng                                                                                                           | I   |
| VD-16b | `IT_ADMIN` gọi route; thiếu `on`                                                                                                                                                                        | Gọi route                                       | 403; 422 `VALIDATION_ERROR`                                                                                                                    | H   |
| VD-17  | Mọi ứng viên VD-14                                                                                                                                                                                      | Ghi nghỉ việc của A chọn từng người             | B được nhận; C, D, E bị từ chối với mã hiện có — khớp route                                                                                    | I   |
| VD-18  | Hồ sơ `HANDING_OVER`, ngày cuối T6 11/12                                                                                                                                                                | Job chạy T7 12/12                               | Hồ sơ `LEFT`, `leftOn` 11/12, nhân viên `TERMINATED`; audit `OFFBOARDING_CASE.LEFT` (hệ thống) + nhắc khóa tài khoản; `accountLockAt` vẫn null | I   |
| VD-19  | Như VD-18                                                                                                                                                                                               | Job chạy lại                                    | Không đổi, không audit mới                                                                                                                     | I   |
| VD-20  | Hồ sơ ngày cuối 14/12                                                                                                                                                                                   | Job chạy 14/12                                  | Không chuyển                                                                                                                                   | I   |
| VD-21  | Hồ sơ đã hủy, ngày cuối đã qua                                                                                                                                                                          | Job chạy                                        | Không chuyển                                                                                                                                   | I   |
| VD-22  | Super Admin ghi _đã nghỉ việc_ 10/12                                                                                                                                                                    | Job chạy 12/12                                  | Bỏ qua                                                                                                                                         | I   |
| VD-22b | Hồ sơ `HANDING_OVER` tới lúc chặn quyền                                                                                                                                                                 | Chặn quyền chạy                                 | Super Admin **không** nhận thông báo "mời ghi đã nghỉ việc"; IT Admin vẫn nhận thông báo chặn quyền                                            | I   |
| VD-23  | Người giữ 1 `PC` + 1 `LAP`, điều chuyển hiệu lực T2 14/12                                                                                                                                               | Hiệu lực                                        | 1 việc thu máy `PC`, phòng cũ, hạn 14/12, `transferId` có, `offboardingCaseId` null; `LAP` không có việc                                       | I   |
| VD-23b | Như VD-23, hiệu lực được ghi nhận lúc quét T5 17/12                                                                                                                                                     | Hiệu lực                                        | Việc thu máy hạn 14/12 (đã quá hạn)                                                                                                            | I   |
| VD-24  | Như VD-23                                                                                                                                                                                               | Hủy điều chuyển trước 14/12                     | Không có việc thu máy                                                                                                                          | I   |
| VD-25  | Việc thu máy VD-23 chưa xong                                                                                                                                                                            | 15/12                                           | Nhắc IT phụ trách phòng cũ (bộ nhắc có sẵn — test có sẵn chạy với việc của điều chuyển)                                                        | I   |
| VD-26  | Việc thu máy VD-23 `NOT_RECOVERED`                                                                                                                                                                      | Đóng điều chuyển                                | Đóng được                                                                                                                                      | I   |
| VD-26b | Việc thu máy VD-23 đang mở; người đó ghi nghỉ việc                                                                                                                                                      | Mở việc thu máy theo hồ sơ                      | Không mở việc thứ hai cho `PC`; việc của điều chuyển giữ nguyên (D13-66)                                                                       | I   |
| VD-27  | Ngày cuối nghỉ việc / ngày hiệu lực điều chuyển là hôm qua                                                                                                                                              | Ghi                                             | `LAST_WORKING_DAY_INVALID` / `EFFECTIVE_DATE_IN_PAST` (test có sẵn — chỉ kiểm còn đủ)                                                          | U   |
| VD-28  | Khuyến nghị G2, IT mở lại thu hồi ghost seat (`BoardReclaimService` đường mở lại)                                                                                                                       | Mở                                              | Tác vụ có `due_on`                                                                                                                             | U   |
| VD-29  | Tác vụ có `GHOST_SEAT` hạn 15/12 và `RETURN` hạn 18/12                                                                                                                                                  | Job nhắc T4 16/12                               | 1 thông báo `GHOST_SEAT_REVOCATION_OVERDUE`                                                                                                    | I   |
| VD-29b | Tác vụ có `GHOST_SEAT` hạn 21/12 và `RETURN` hạn 11/12                                                                                                                                                  | Job nhắc T2 14/12                               | 1 thông báo `REVOCATION_TASK_OVERDUE`                                                                                                          | I   |
| VD-30  | Tác vụ `PLAN_SWITCH` hạn 15/12                                                                                                                                                                          | Job nhắc T4 16/12                               | 1 thông báo `REVOCATION_TASK_OVERDUE`                                                                                                          | I   |
| VD-31  | Tác vụ `RETURN` hạn 11/12 xong 14/12; `PLAN_SWITCH` hạn 15/12 xong 15/12; tác vụ `TRANSFER` + `RETURN`                                                                                                  | `GET /reports/revocation-sla?source=TASK`       | 2 đơn vị (`RETURN` trễ, `PLAN_SWITCH` đúng hạn); tác vụ có `TRANSFER` không thuộc `TASK`                                                       | I   |
| VD-32  | Như VD-18                                                                                                                                                                                               | `GET` chi tiết hồ sơ                            | Dòng thay đổi `MARKED_LEFT_BY_SYSTEM`; `left.leftByAppUserId = null`, `left.leftBySystem = true`                                               | I   |
| VD-34  | Migration `…5000`, tổ chức không đặt tham số (mặc định 5): lý do `RETURN` tạo CN 06/12; tác vụ có `GHOST_SEAT` hạn 10/12 + `RETURN` không hạn tạo 07/12; tác vụ `COMPLETED` có lý do `RETURN` không hạn | Chạy migration                                  | 11/12; tác vụ 10/12 (lý do `RETURN` 11/12); `COMPLETED` không đổi                                                                              | M   |
| VD-34b | Cùng lần chạy VD-34: **tổ chức thứ hai** (chèn thêm dòng `organizations`) có `REVOCATION_DUE_WORKING_DAYS` = 3, lý do `TRANSFER` không hạn tạo T2 07/12                                                 | Chạy migration                                  | Lý do và tác vụ `due_on` T4 09/12 (đếm 3 ngày theo tham số của chính tổ chức đó)                                                               | M   |
| VD-35  | Sau VD-34                                                                                                                                                                                               | `UPDATE` `due_on` một lý do                     | `55000` `provisioning_task_reasons_immutable` (trigger đã bật lại)                                                                             | M   |
| VD-36  | Sau migration `…5100`                                                                                                                                                                                   | `UPDATE` `transfer_id` của việc thu máy đang mở | Bị từ chối bởi `device_return_tasks_guard`                                                                                                     | M   |

## 6. `MUT-n` (máy = unit chạy trên máy; CI = nhánh tạm `mut/d2-<MUT>`)

| MUT    | Đột biến                                                    | Test bắt     | Chạy |
| ------ | ----------------------------------------------------------- | ------------ | ---- |
| MUT-1  | Bỏ gán hạn cho `TRANSFER`                                   | VD-1         | máy  |
| MUT-2  | Đếm từ ngày sau ngày mở                                     | VD-1, VD-3   | máy  |
| MUT-3  | Lấy hạn muộn nhất                                           | VD-5         | CI   |
| MUT-4  | Đọc tham số lúc nhắc thay lúc mở                            | VD-6         | CI   |
| MUT-5  | Bỏ khóa trùng theo ngày                                     | VD-7         | CI   |
| MUT-6  | Nhắc cả ngày nghỉ                                           | VD-8         | CI   |
| MUT-7  | Bỏ mệnh đề `none` lý do nghỉ việc                           | VD-9         | CI   |
| MUT-8  | SLA giữ `DEPARTURE_REVOCATION_WORKING_DAYS` cho điều chuyển | VD-12        | CI   |
| MUT-9  | Route ứng viên bỏ điều kiện `MANAGER`                       | VD-14, VD-17 | CI   |
| MUT-10 | Job chuyển khi `last_working_day <= hôm nay`                | VD-20        | CI   |
| MUT-11 | Job không bỏ qua hồ sơ đã hủy                               | VD-21        | CI   |
| MUT-12 | Sinh việc thu máy cho mọi loại máy                          | VD-23        | CI   |
| MUT-13 | Giao việc thu máy cho phòng mới                             | VD-23        | CI   |
| MUT-14 | Chọn mã theo "có `GHOST_SEAT`" thay "`GHOST_SEAT` quá hạn"  | VD-29b       | CI   |
| MUT-15 | Bỏ `PLAN_SWITCH` khỏi bộ nhắc                               | VD-30        | CI   |
| MUT-16 | Job ghi `MARKED_LEFT` thay `MARKED_LEFT_BY_SYSTEM`          | VD-32        | CI   |
| MUT-17 | Bỏ `revocation` khỏi dòng quyền                             | VD-13        | CI   |
| MUT-18 | Job ghi audit dù hồ sơ đã `LEFT`                            | VD-19        | CI   |
| MUT-19 | `transferId` không ghi                                      | VD-23        | CI   |

## 7. Kiểm

Theo SPEC Đợt 1 bản 1.7 §8 (lệnh mỗi task, test không chạy trên máy, MUT máy/CI). Thêm: task đổi Prisma chạy `pnpm prisma:validate` + `pnpm prisma:generate`; cuối gói
`pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`. Migration SQL tay theo `create-migration`, soát bằng agent `prisma-migration-reviewer` (ngoại lệ duy nhất của luật
"không agent con"). Mẫu test migration: `test/integration/requests/finance-review-retired-migration.integration-spec.ts` (`deployMigrations`, `migrationEndingWith`).

## 8. Mục bỏ, dừng phiên, CI đỏ (D13-26)

- **Mục bỏ:** SPEC chưa nói ở một mục ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn phương án.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; phải sửa tệp ngoài danh sách sửa của PLAN. Ghi lý do `PROGRESS.md` + `logs.txt`, push, dừng.
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi (hạn điều chuyển 1 ngày ở SLA, lọc chỉ `GHOST_SEAT`, `offboarding_case_id` bắt buộc, `superAdminToMarkLeft`, `source` hai giá trị)
  ⟹ sửa kỳ vọng **đúng như SPEC**, ghi thân commit; (b) test dùng thứ đổi trong setup ⟹ sửa setup; (c) test hành vi không đổi đỏ ⟹ sửa code; (d) hạ tầng ⟹ chạy lại 1 lần.

## 9. Quyết định đã chốt (Owner 13/12)

| #   | Câu                                          | Owner chọn                                                                                                                                                                                                                                                                                                               | Mã     |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| O-1 | Bộ nhắc chung phủ nguồn nào, mã gì           | Mọi nguồn có hạn kể cả `PLAN_SWITCH`; mã mới `REVOCATION_TASK_OVERDUE`, ghost seat giữ mã cũ                                                                                                                                                                                                                             | D13-48 |
| O-2 | Tác vụ đang mở không hạn                     | Migration gán hạn theo ngày tạo lý do ⟹ ca cũ nhắc ngay                                                                                                                                                                                                                                                                  | D13-49 |
| O-3 | Gắn việc thu máy với điều chuyển             | Cột `transfer_id` + `CHECK` đúng một trong hai                                                                                                                                                                                                                                                                           | D13-50 |
| O-4 | Route ứng viên kế nhiệm                      | `GET /departments/:id/successor-candidates`, `SUPER_ADMIN`                                                                                                                                                                                                                                                               | D13-51 |
| O-5 | Lý do thu hồi ở kho dùng chung               | Không thêm                                                                                                                                                                                                                                                                                                               | D13-52 |
| O-6 | Đơn vị SLA nguồn mới                         | Một tác vụ = một đơn vị, `source=TASK`                                                                                                                                                                                                                                                                                   | D13-53 |
| O-7 | Audit job tự chuyển                          | Cùng hành động audit, tác nhân hệ thống, không thông báo mới                                                                                                                                                                                                                                                             | D13-54 |
| O-8 | Ghi `QĐ`                                     | Đợt tài liệu Đ8                                                                                                                                                                                                                                                                                                          | D13-55 |
| O-9 | Hạn việc thu máy khi điều chuyển             | Ngày hiệu lực là ngày 1                                                                                                                                                                                                                                                                                                  | D13-56 |
| —   | Hệ thống ghi _đã nghỉ việc_                  | `MARKED_LEFT_BY_SYSTEM`, nới CHECK `left_by_app_user_id`                                                                                                                                                                                                                                                                 | D13-57 |
| —   | Hạn 4 nguồn tính ở đâu                       | Một chỗ trong `RevocationService.open`                                                                                                                                                                                                                                                                                   | D13-61 |
| Q1  | Tác vụ có lý do nghỉ việc + lý do khác       | Chỉ nhắc theo hồ sơ (giữ mệnh đề `none` của code)                                                                                                                                                                                                                                                                        | D13-63 |
| Q2  | Nhắc khóa tài khoản và thông báo "mời ghi"   | Giữ nhắc khóa; bỏ thông báo "mời Super Admin ghi đã nghỉ việc"                                                                                                                                                                                                                                                           | D13-64 |
| Q3  | Lỗi mở việc thu máy trong giao dịch hiệu lực | Lỗi lan, lần quét sau thử lại                                                                                                                                                                                                                                                                                            | D13-65 |
| Q4  | Điều chuyển rồi nghỉ việc cùng máy `PC`      | Việc ở lại với điều chuyển                                                                                                                                                                                                                                                                                               | D13-66 |
| Q5  | Bộ mặc định kỹ thuật                         | Duyệt cả bộ (tắt/bật trigger, đọc tham số; giữ tên service, một khóa trùng, audit khi có thông báo; SLA bỏ `revocationSource`, đơn vị `TASK`, hạn điều chuyển sớm nhất; job ở `departure-closure/` theo bộ quét mỗi giờ, `SYSTEM` actor; route đọc không khóa; lọc `PC` qua `device_type`, cửa sổ 120 ngày, `notBefore`) | D13-67 |

**Phương án đã cân nhắc (không làm):** tính hạn lúc đọc thay vì lưu (trái D13-1/D13-49); tài khoản đứng thay Super Admin cho job (trái D13-57); bảng riêng cho việc thu máy của
điều chuyển (trái D13-50); cột `left_by_system` (thừa — dòng thay đổi đã phân biệt); sửa 4 nơi gọi (trái D13-61).

## 10. Lịch sử

0.1, 0.2, 0.3 (13/12) — nháp, chốt O-1 → O-9, review điều phối. **0.4 (13/12)** — sau EGM đầy đủ 5 stage (10 reviewer): migration tắt/bật trigger bất biến + đọc tham số;
trạng thái còn mở; mệnh đề `none`; mã theo lý do quá hạn, một khóa trùng, audit khi có thông báo; licensing đọc cho §3.3, §3.4; route ứng viên đọc không khóa; job ở
`departure-closure/` với `SYSTEM` actor, bỏ thông báo "mời ghi"; việc thu máy: guard `transfer_id`, lọc `PC`, lỗi lan, ở lại với điều chuyển; SLA mục §3.8; VD-5 đổi ngày;
VD-11 route; VD-18 đúng hiệu ứng; thêm VD-6b, 7b, 16b, 22b, 23b, 26b, 29b, 34–36, MUT-17 → MUT-19, cột mức test và Máy/CI; D13-63 → D13-67.
**0.5 (13/12 khuya)** — điều phối review 0.4 (đọc code `origin/dev` `e6f13e9cb`, sau A2): mọi hàm/tệp/migration mẫu/CHECK dẫn trong SPEC có thật; lịch VD-1 → VD-6, VD-23b, VD-29b tính lại đúng; VD-34 gộp hai tham số vào một tổ chức (mâu thuẫn) ⟹ tách VD-34b tổ chức thứ hai; không bảng/cột nào SPEC dùng bị A2/pha B xóa.
