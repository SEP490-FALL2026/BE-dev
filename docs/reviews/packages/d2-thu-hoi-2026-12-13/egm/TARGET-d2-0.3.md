<!-- EGM target 13/12/2026: D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d2-thu-hoi-2026-12-13 — SPEC, then PLAN + code PROMPT. Relative links resolve against that folder. -->

# SPEC 0.3 — Đợt 2: thu hồi khi nghỉ việc / điều chuyển (`feat/d2-thu-hoi`)

> Viết 13/12/2026 (chat điều phối); **0.2** cùng ngày sau khi Owner chốt O-1 → O-9; **0.3** sau review của điều phối (D13-61) — **đủ để giao code**. Đối chiếu `origin/dev` `f55bef9a2`
> (code = `751414312`) + DB VPS chỉ đọc 13/12. Quyết định Owner: [D13-1 → D13-6, D13-48 → D13-56](../../coordinator/2026-12-13/DECISIONS.md).
> Bắt đầu code **sau** Đợt 1 (`feat/d1-so-lieu`) merge — thứ tự D12-39: pha A ⟹ Đ1 ⟹ (Đ2, Đ3). **Merge sau Đợt 1b** (gate `migration-order`: `20261231004000` trước `…5000`).

## 1. Mục tiêu và phạm vi

Không tác vụ thu hồi nào nằm im không hạn; mọi màn nói cùng một ngày hạn; hội đồng hỏi "ân hạn" và "hạn" thì nhóm trả lời được bằng màn hình.

| Mã việc               | Nội dung                                                                                                                                      | Quyết định   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| FB-15, BL-#47, NEW-02 | Hạn + nhắc quá hạn cho 4 nguồn thu hồi chưa có hạn                                                                                            | D13-1, D13-6 |
| FB-21, FB-22          | Hai ngày tách bạch: ân hạn điều chuyển và hạn thu hồi                                                                                         | D13-2        |
| FB-12                 | Lý do thu hồi + hạn ở chi tiết người (hàng tác vụ đã có)                                                                                      | D13-52       |
| FB-16                 | Route ứng viên kế nhiệm                                                                                                                       | D13-3        |
| FB-23                 | Ngày cuối / ngày hiệu lực ≥ hôm nay — **đã có**, chỉ thêm test khóa                                                                           | —            |
| BL-#56                | Job tự chuyển hồ sơ _đã nghỉ việc_                                                                                                            | D13-4        |
| BL-#46                | Việc thu máy `PC` khi điều chuyển                                                                                                             | D13-5        |
| BL-#99                | Tác vụ ghost seat từ bảng G2 không hạn — **đã xong trong code** (`board-reclaim.service.ts` truyền `timing`); chỉ thêm test khóa, đóng BL-#99 | —            |

**Ngoài phạm vi:** đổi luật ân hạn `QĐ-110p`; hạn của nghỉ việc (`DEPARTURE_REVOCATION_WORKING_DAYS`, giữ 1); nhắc người chuyển trước khi hết ân hạn (đã có);
FE (team FE làm theo tài liệu API).

## 2. Hiện trạng đã kiểm

### 2.1. Hạn của tác vụ thu hồi theo nguồn

| Nguồn                                       | Nơi mở                                                           | Hạn hôm nay                                         | Nhắc quá hạn hôm nay                                                     |
| ------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------ |
| `DEPARTURE`, `ABRUPT_DEPARTURE` (hồ sơ)     | `offboarding-revocation.service.ts:139`                          | `revocation_due_on` của hồ sơ                       | Theo **hồ sơ**: `RevocationOverdueService` (đếm cả quyền chưa mở tác vụ) |
| `ABRUPT_DEPARTURE` (bảng G2, người đã nghỉ) | `board-reclaim.service.ts:59`                                    | Không (cố ý, US-10-07 AC-18)                        | Không                                                                    |
| `GHOST_SEAT` (MF-5, bảng G2)                | `decision-reclaim.service.ts:61`, `board-reclaim.service.ts:112` | `decisionDueOn(start, REVOCATION_DUE_WORKING_DAYS)` | `GhostSeatRevocationOverdueService` (`GHOST_SEAT_REVOCATION_OVERDUE`)    |
| `PLAN_SWITCH`                               | `plan-switch-revocation.service.ts:82`                           | ngày cấp + 2 ngày làm việc                          | **Không**                                                                |
| `TRANSFER`                                  | `transfer-revocation.service.ts:160`                             | **Không**                                           | Không (D-124)                                                            |
| `RETURN`, `MANAGER_NOT_NEEDED`              | `return-seat-gate.service.ts:64`                                 | **Không**                                           | Không                                                                    |
| `TIME_LIMITED_EXPIRY`                       | `expiry-revocation.service.ts:68`, `expiry-queue.service.ts:102` | **Không**                                           | Không                                                                    |

Một tác vụ có nhiều lý do: `effectiveTiming` (`revocation-open.policy.ts`) lấy **hạn sớm nhất** trong các lý do còn đứng; `markTiming` ghi lại `due_on`.
Người nhận nhắc: `overdueRecipientsOf` — người đã nhận việc ⟹ IT phụ trách ⟹ mọi IT dùng được.

VPS 13/12 trưa (lý do đang đứng của tác vụ `QUEUED`): `TRANSFER` 5 (lý do tạo từ 12/12 giờ VN, cả 5 không hạn) · `RETURN` 2 (từ 06/12, không hạn) ·
`ABRUPT_DEPARTURE` 3 (có hạn) · `GHOST_SEAT` 1 (có hạn) · `PLAN_SWITCH` 1 (có hạn). Hồ sơ nghỉ việc `HANDING_OVER` đã qua ngày cuối: 2.
`parameter_values` không có dòng `REVOCATION_DUE_WORKING_DAYS` (dùng mặc định 5); `non_working_dates` 0 dòng.

### 2.2. Lệch đã thấy (sửa trong gói)

- **Báo cáo SLA tính hạn điều chuyển = 1 ngày làm việc** sau ân hạn (`revocation-sla.policy.ts`, D-99), trong khi `QĐ-121e` và D13-1 cho tác vụ `TRANSFER`
  hạn **5 ngày làm việc**. Sau gói này báo cáo **đọc `due_on` đã lưu** của tác vụ — một nguồn cho mọi màn.
- Mô tả tham số `REVOCATION_DUE_WORKING_DAYS` chỉ nói ghost seat ⟹ sửa mô tả (nhãn giữ "Hạn thu hồi thường").

## 3. Thiết kế

### 3.1. Hạn cho 4 nguồn (D13-1)

- **Một chỗ tính (D13-61):** trong `RevocationService.open` (`licensing/provisioning/revocation.service.ts:52` — đường chung của `LicensingApi.openRevocation` và job hết hạn
  `expiry-revocation.service.ts:68`, `expiry-queue.service.ts:100`): nguồn thuộc 4 nguồn dưới **và** người gọi không truyền `timing.dueOn` ⟹ licensing tự gán hạn; người gọi truyền
  hạn ⟹ giữ hạn đó. **Không** sửa 4 nơi gọi (`transfer-revocation.service.ts:160`, `return-seat-gate.service.ts:64`, `plan-switch` không thuộc 4 nguồn, `expiry-*`).
- Khi mở tác vụ, và khi thêm lý do vào tác vụ đang mở, với nguồn `TRANSFER`, `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY`: lý do mang
  `dueOn = nthWorkingDayFrom(ngày mở, REVOCATION_DUE_WORKING_DAYS, ngày nghỉ)` (`src/core/working-days.ts:46` — ngày mở là ngày làm việc thì là ngày 1, không thì ngày làm việc kế
  là ngày 1). Hàm này cho cùng kết quả `decisionDueOn` (`optimization/decision/decision-routing.policy.ts:23`) với số ngày ≥ 1; `licensing` (tầng 4) **không** import được
  `optimization` (tầng 7, `scripts/arch/tiers.cjs`) ⟹ dùng hàm của `core`, **không** viết phép đếm ngày mới. `notBefore` giữ như hiện tại.
- Giá trị tham số đọc **lúc mở** và lưu vào lý do (đổi tham số sau chỉ áp tác vụ mới — như `maxAttempts`).
- **Tác vụ đã mở trước bản này (D13-49):** migration `20261231005000_licensing_revocation_due_backfill` (SQL tay, không `down`):
  1. `SET LOCAL lock_timeout = '5s';` Khối từ chối `P0001` nếu `parameter_values` có dòng `REVOCATION_DUE_WORKING_DAYS` (migration chỉ biết mặc định 5).
  2. Với mỗi lý do đang đứng (`withdrawn_at IS NULL`) của tác vụ `kind = 'REVOKE'`, `status IN ('QUEUED','IN_PROGRESS')`, nguồn thuộc 4 nguồn trên, `due_on IS NULL`:
     `due_on` = ngày làm việc thứ 5, đếm ngày tạo lý do là ngày 1 theo đúng luật `nthWorkingDayFrom`. Ngày tạo = `(created_at AT TIME ZONE organizations.time_zone)::date`
     (mẫu `20261023100000_service_account_owner_on_recorded_day`). Ngày làm việc = T2–T6 và không có trong `non_working_dates` của cùng tổ chức.
  3. `provisioning_tasks.due_on` của các tác vụ đó = ngày sớm nhất trong các `due_on` của lý do đang đứng (cùng luật `effectiveTiming`).
  4. Không đụng tác vụ `COMPLETED`, `CLOSED_FAILED`, lý do đã rút, lý do đã có hạn.
  - Test migration theo mẫu `deployMigrations(db, { through: migrationEndingWith('_…') })`: lý do `RETURN` tạo CN 06/12/2026 ⟹ `due_on` T6 11/12/2026; tác vụ có cả
    `GHOST_SEAT` hạn 10/12 và `RETURN` mới gán 11/12 ⟹ `due_on` tác vụ 10/12; tác vụ `COMPLETED` không đổi.

### 3.2. Nhắc quá hạn chung (D13-1, D13-6)

- Mở rộng `GhostSeatRevocationOverdueService` thành nhắc cho **mọi tác vụ thu hồi** có `due_on < hôm nay`, trạng thái `QUEUED`, `IN_PROGRESS`, **trừ** tác vụ
  chỉ có lý do của hồ sơ nghỉ việc (`DEPARTURE`, `ABRUPT_DEPARTURE`) — các tác vụ đó đã được nhắc theo hồ sơ, không nhắc hai lần (D13-48):
  - Phủ 4 nguồn mới và `PLAN_SWITCH` (đang có hạn mà không nhắc). Lọc hiện tại chỉ `source: 'GHOST_SEAT'` (`ghost-seat-revocation-overdue.repo.ts:10`).
  - Tác vụ có lý do đang đứng `GHOST_SEAT` ⟹ mã cũ `GHOST_SEAT_REVOCATION_OVERDUE` (thông báo cũ không đổi). Tác vụ còn lại ⟹ mã mới `REVOCATION_TASK_OVERDUE`,
    khóa trùng `REVOCATION_TASK_OVERDUE:<taskId>:<ngày>`; chữ vi/en ở `notification-texts-licensing.types.ts`; mã là kiểu TS (không phải enum DB) ⟹ không migration.
- Mỗi tác vụ **một lần mỗi ngày làm việc** (khóa trùng theo tác vụ + ngày), người nhận theo `overdueRecipientsOf`, audit hệ thống cùng giao dịch.
- Báo cáo SLA (`GET /reports/revocation-sla`, D13-53): bộ lọc `source` (`revocation-sla.dto.ts:22`, `:76`) thêm giá trị `TASK` = mọi tác vụ thu hồi có lý do đang đứng
  **không** thuộc hồ sơ nghỉ việc hay điều chuyển; **một tác vụ = một đơn vị**, hạn = `due_on` của tác vụ, dòng có thêm `revocationSource` (nguồn của lý do có hạn
  sớm nhất). Hạn của đơn vị `TRANSFER` đọc từ `due_on` đã lưu (§2.2). Đọc qua `LicensingDashboardApi` có sẵn.

### 3.3. Hai ngày của điều chuyển (D13-2)

- Chi tiết điều chuyển (`GET /department-transfers/{id}`, danh sách `GET /department-transfers`) thêm `revocationDueOn` (null tới khi hết ân hạn mở tác vụ; sau đó = hạn sớm nhất của các tác vụ
  `TRANSFER` còn mở, không còn tác vụ mở ⟹ hạn của tác vụ cuối) cạnh `grace.endsOn` đã có.
- Chi tiết nghỉ việc đã có `revocation.dueOn` — giữ.
- Tài liệu API cho FE ghi nhãn: `grace.endsOn` ⟹ "Giữ quyền cũ tới dd/mm"; `revocationDueOn` / `revocation.dueOn` / `dueOn` của tác vụ ⟹ "IT thu hồi xong trước dd/mm".
  BE **không** đổi chữ thông báo trong gói này (đợt chữ Đ4).

### 3.4. Lý do + hạn ở chi tiết người (FB-12)

Hàng tác vụ đã trả `revocation.source` + `dueOn`. Thêm vào dòng quyền của người (`GET /departments/:id/employees/:employeeId/software-rights`) khối
`revocation: { source, dueOn, overdue } | null` (null khi không có tác vụ thu hồi đang mở). Màn kho dùng chung **không** đổi (D13-52).

### 3.5. Route ứng viên kế nhiệm (D13-3)

Một route chỉ đọc, một việc (SOLID): trả các nhân viên **qua được** `successorCandidateRefusal` cho phòng + người rời đi + ngày; cùng một hàm luật với lúc lưu
(không chép luật). Trả thêm `required` (người rời đi có đang làm trưởng phòng ngày đó không) để FE ẩn ô khi không cần. Danh sách rỗng mà `required = true` ⟹
FE báo "phòng chưa ai giữ vai trưởng phòng — Super Admin đổi vai trước". Route (D13-51): `GET /departments/:id/successor-candidates?leavingEmployeeId=&on=`,
quyền `SUPER_ADMIN`; controller ở `personnel` (nơi có `personnel-successor.policy.ts`), không đặt trong `organization`.

### 3.6. Job tự chuyển _đã nghỉ việc_ (D13-4)

- Job hằng ngày: hồ sơ `HANDING_OVER`, chưa hủy, `last_working_day < hôm nay` ⟹ cùng luật `markLeftRefusal` và cùng hiệu ứng của
  `OffboardingLeftService.markLeft` (`personnel/offboarding/offboarding-left.service.ts`): `repo.markLeft` với `leftOn = last_working_day`, rồi `leaveInTx` (lịch sử nhân viên,
  `identity.markEmployeeLeft`, dòng thay đổi, audit, nhắc khóa tài khoản, `hooks.onLeft`). Không viết lại hiệu ứng; tách phần dùng chung thành hàm nhận tác nhân hệ thống.
  `markLeft` **không** khóa tài khoản công ty (bước của IT Admin) — job cũng không.
- **Ghi bởi hệ thống (D13-57)** — hiện DB chặn (VPS 13/12): `offboarding_cases_left_consistent_check` bắt `left_by_app_user_id` khi `LEFT`;
  `offboarding_case_changes_changed_by_one` chỉ cho dòng không người ghi với `ACCESS_BLOCKED`, `MAILBOX_LOCKED`, `CLOSED_BY_SYSTEM`; `PersonnelActor` không có loại hệ thống.
  Theo mẫu `CLOSED` / `CLOSED_BY_SYSTEM` (`departure-closure.service.ts:70-79`):
  1. Migration `20261231005200_personnel_marked_left_by_system_value`: `ALTER TYPE "OffboardingChangeKind" ADD VALUE IF NOT EXISTS 'MARKED_LEFT_BY_SYSTEM';` (tệp riêng,
     mẫu `20261113001000_devices_end_cause_values` — giá trị mới không dùng được trong cùng giao dịch).
  2. Migration `20261231005300_personnel_system_marks_left`: tạo lại `offboarding_case_changes_changed_by_one` với danh sách cho phép thêm `MARKED_LEFT_BY_SYSTEM`;
     tạo lại `offboarding_cases_left_consistent_check` thành `((state = 'LEFT') = (left_on IS NOT NULL)) AND ((left_on IS NULL) = (left_at IS NULL)) AND
((left_on IS NOT NULL) OR (left_by_app_user_id IS NULL))` (khi `LEFT`, `left_by_app_user_id` NULL được).
  3. Job ghi `left_by_app_user_id = NULL`, dòng thay đổi `MARKED_LEFT_BY_SYSTEM` (`detail: { leftOn, accessBlockMode, by: 'SYSTEM' }`, hai cột người ghi NULL),
     audit `audit.systemChanged(…, 'OFFBOARDING_CASE.LEFT', …)` (cùng hành động, tác nhân hệ thống).
  4. Chỗ đọc `leftByAppUserId` và kiểu dòng thay đổi (mapper, DTO lịch sử hồ sơ) nhận `null` / giá trị mới.
- Một hồ sơ một lần (idempotent: hồ sơ đã `LEFT` bỏ qua); khóa nhân viên rồi hồ sơ `FOR UPDATE` theo giao thức của `departure-closure.service.ts` (`sweep`); lỗi một hồ sơ
  không chặn hồ sơ khác; Super Admin ghi sớm vẫn được như cũ.
- Luật tự thao tác về chính mình (`QĐ-87c`) không áp cho tác nhân hệ thống. Audit: **cùng hành động** của `markLeft`, tác nhân hệ thống; **không** thêm thông báo
  cho Super Admin (D13-54).

### 3.7. Thu máy `PC` khi điều chuyển (D13-5, `QĐ-121a`)

- Ngày điều chuyển hiệu lực: trong `TransferSettlementService.record` (`personnel/transfer/transfer-settlement.service.ts`) — điểm chung của `settleByPlacement`,
  `settleOne`, `settleDueOf` — với mỗi máy loại `PC` người đó đang giữ ⟹ mở **việc thu máy** (bảng `device_return_tasks`) qua phương thức mới của `DevicesApi`
  `openReturnTasksForTransfer(tx, { employeeId, transferId, departmentId, dueOn })` (cùng mẫu `openForDeparture`, chỉ đăng ký của máy `DeviceType.PC`).
  `departmentId` = phòng **cũ**; hạn = `nthWorkingDayFrom(ngày hiệu lực, 1, ngày nghỉ)` (D13-56: ngày hiệu lực là ngày làm việc thì hạn chính ngày đó); nhắc quá hạn
  bằng bộ nhắc có sẵn của việc thu máy (`overdue_noticed_on`). Đăng ký đã có việc mở ⟹ bỏ qua (hành vi có sẵn `findExistingRegistrationIds`).
- `LAP`/`OTH` không sinh việc, chỉ liệt kê trong thông báo điều chuyển (`QĐ-121a`). Hủy/đổi ngày trước hiệu lực ⟹ chưa sinh gì (việc sinh đúng ngày hiệu lực).
- Kết quả _Đã nhận_ / _Không thu được_ như nghỉ việc; **không** chặn đóng điều chuyển. Quyền gắn máy ở lại trên máy, về kho cùng máy (`QĐ-115v`).
- Gắn với điều chuyển (D13-50), migration `20261231005100_devices_return_task_transfer`: `offboarding_case_id` bỏ `NOT NULL`; thêm `transfer_id uuid NULL` (giá trị,
  không khóa ngoại — như `offboarding_case_id`, `devices.prisma:164`) + chỉ mục; `CHECK ((offboarding_case_id IS NULL) <> (transfer_id IS NULL))`; giữ
  `device_return_tasks_one_open`. Mọi chỗ đọc `offboardingCaseId` (devices `return-task/*` dto, mapper, repo, service, types; personnel `it-handover.repo.ts`,
  `offboarding-audit.service.ts`, `role-duties/*`) nhận giá trị `null`; DTO trả thêm `transferId`.

## 4. Hành vi theo vai

| Vai                    | Thấy / làm                                                                                                                    |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| IT Admin               | Mọi tác vụ thu hồi có hạn; quá hạn được nhắc mỗi ngày làm việc; việc thu máy `PC` của người chuyển khỏi phòng mình            |
| Super Admin            | Hồ sơ tự sang _đã nghỉ việc_ sau ngày cuối; danh sách ứng viên kế nhiệm hợp lệ khi ghi nghỉ việc/điều chuyển của trưởng phòng |
| Trưởng phòng, Employee | Không đổi                                                                                                                     |

## 5. `VD-n` (mỗi dòng ≥ 1 test, ngày theo lịch làm việc T2–T6, không ngày lễ)

| VD    | Cho                                                                                                                                    | Khi                                                               | Thì                                                                                                                     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| VD-1  | Tham số `REVOCATION_DUE_WORKING_DAYS` = 5                                                                                              | Hết ân hạn, mở tác vụ `TRANSFER` T6 11/12/2026                    | `due_on` = T5 17/12/2026                                                                                                |
| VD-2  | Như VD-1                                                                                                                               | Mở tác vụ `RETURN` CN 06/12/2026                                  | `due_on` = T6 11/12/2026 (ngày mở không làm việc ⟹ đếm từ T2)                                                           |
| VD-3  | Như VD-1                                                                                                                               | Trưởng phòng báo không cần (`MANAGER_NOT_NEEDED`) T2 14/12/2026   | `due_on` = T6 18/12/2026                                                                                                |
| VD-4  | Như VD-1                                                                                                                               | Quyền có thời hạn hết, job mở `TIME_LIMITED_EXPIRY` T2 14/12/2026 | `due_on` = T6 18/12/2026                                                                                                |
| VD-5  | Tác vụ có lý do `GHOST_SEAT` hạn 20/12                                                                                                 | Thêm lý do `RETURN` mở 14/12 (hạn 18/12)                          | `due_on` = 18/12 (sớm nhất)                                                                                             |
| VD-6  | Đổi tham số thành 3 sau khi mở VD-1                                                                                                    | Đọc lại tác vụ VD-1                                               | Vẫn 17/12; tác vụ mở sau dùng 3                                                                                         |
| VD-7  | Tác vụ `TRANSFER` hạn 17/12, `QUEUED`                                                                                                  | Job nhắc chạy T6 18/12                                            | 1 thông báo cho IT phụ trách + 1 audit; chạy lại cùng ngày ⟹ 0 mới                                                      |
| VD-8  | Như VD-7                                                                                                                               | Job chạy T7 19/12                                                 | Không nhắc (ngày nghỉ); T2 21/12 nhắc lại                                                                               |
| VD-9  | Tác vụ chỉ có lý do `DEPARTURE` của hồ sơ, quá hạn                                                                                     | Job nhắc tác vụ chạy                                              | Không nhắc theo tác vụ (hồ sơ đã nhắc)                                                                                  |
| VD-10 | Tác vụ `TRANSFER` hạn 17/12                                                                                                            | IT hoàn tất 17/12                                                 | Không nhắc; báo cáo SLA đếm _đúng hạn_                                                                                  |
| VD-11 | Điều chuyển ân hạn tới 10/12, tác vụ `TRANSFER` mở 11/12                                                                               | `GET /transfers/:id`                                              | `grace.endsOn` = 10/12, `revocationDueOn` = 17/12                                                                       |
| VD-12 | Như VD-11, báo cáo SLA                                                                                                                 | `GET /reports/revocation-sla`                                     | Hạn đơn vị điều chuyển = 17/12 (không còn 1 ngày làm việc)                                                              |
| VD-13 | Người có quyền Figma đang có tác vụ `RETURN` hạn 11/12, hôm nay 14/12                                                                  | `GET …/software-rights`                                           | Dòng Figma: `revocation = { source: RETURN, dueOn: 11/12, overdue: true }`; quyền không có tác vụ ⟹ `revocation = null` |
| VD-14 | Phòng ENG: trưởng phòng A rời đi; B (`MANAGER`, đang làm), C (`EMPLOYEE`), D (`MANAGER`, có điều chuyển chờ), Super Admin E cùng phòng | Gọi route ứng viên cho A                                          | Chỉ B; `required = true`                                                                                                |
| VD-15 | Người rời đi không làm trưởng phòng                                                                                                    | Gọi route ứng viên                                                | `required = false`, danh sách rỗng                                                                                      |
| VD-16 | Phòng không ai giữ `MANAGER` ngoài người rời đi                                                                                        | Gọi route ứng viên                                                | `required = true`, danh sách rỗng                                                                                       |
| VD-17 | Mọi ứng viên VD-14                                                                                                                     | Lưu nghỉ việc với từng người                                      | B được nhận; C, D, E bị từ chối đúng mã hiện tại (route và lúc lưu cùng kết quả)                                        |
| VD-18 | Hồ sơ `HANDING_OVER`, ngày cuối T6 11/12                                                                                               | Job chạy T7 12/12                                                 | Hồ sơ `LEFT`, nhân viên `TERMINATED`, tài khoản khóa, 1 audit hệ thống                                                  |
| VD-19 | Như VD-18                                                                                                                              | Job chạy lại                                                      | Không đổi gì, không audit mới                                                                                           |
| VD-20 | Hồ sơ ngày cuối 14/12                                                                                                                  | Job chạy 14/12                                                    | Không chuyển (chưa qua ngày cuối)                                                                                       |
| VD-21 | Hồ sơ đã hủy, ngày cuối đã qua                                                                                                         | Job chạy                                                          | Không chuyển                                                                                                            |
| VD-22 | Super Admin ghi _đã nghỉ việc_ sớm 10/12                                                                                               | Job chạy 12/12                                                    | Bỏ qua (đã `LEFT`)                                                                                                      |
| VD-23 | Người giữ 1 máy `PC` + 1 `LAP`, điều chuyển hiệu lực T2 14/12                                                                          | Điều chuyển hiệu lực                                              | 1 việc thu máy cho `PC`, phòng cũ, hạn 14/12; `LAP` không có việc                                                       |
| VD-24 | Như VD-23                                                                                                                              | Hủy điều chuyển trước 14/12                                       | Không có việc thu máy                                                                                                   |
| VD-25 | Việc thu máy VD-23 chưa xong                                                                                                           | 15/12                                                             | Nhắc IT phụ trách phòng cũ (bộ nhắc có sẵn)                                                                             |
| VD-26 | Việc thu máy VD-23 _Không thu được_                                                                                                    | Đóng điều chuyển                                                  | Điều chuyển đóng được                                                                                                   |
| VD-27 | Ngày cuối nghỉ việc / ngày hiệu lực điều chuyển là hôm qua                                                                             | Ghi                                                               | `LAST_WORKING_DAY_INVALID` (`IN_PAST`) / `EFFECTIVE_DATE_IN_PAST` (khóa FB-23, đã có)                                   |
| VD-28 | Khuyến nghị G2 trên bảng, IT mở thu hồi ghost seat                                                                                     | Mở                                                                | Tác vụ có `due_on` (khóa BL-#99, đã có)                                                                                 |
| VD-29 | Tác vụ có lý do `GHOST_SEAT` hạn 15/12 và `RETURN` hạn 18/12                                                                           | Job nhắc chạy T4 16/12                                            | 1 thông báo mã `GHOST_SEAT_REVOCATION_OVERDUE`, 0 thông báo `REVOCATION_TASK_OVERDUE`                                   |
| VD-30 | Tác vụ `PLAN_SWITCH` hạn 15/12, `QUEUED`                                                                                               | Job nhắc chạy T4 16/12                                            | 1 thông báo mã `REVOCATION_TASK_OVERDUE`                                                                                |
| VD-31 | Tác vụ `RETURN` hạn 11/12 hoàn tất 14/12; tác vụ `PLAN_SWITCH` hạn 15/12 hoàn tất 15/12                                                | `GET /reports/revocation-sla?source=TASK`                         | 2 đơn vị: `RETURN` trễ, `PLAN_SWITCH` đúng hạn; không có đơn vị hồ sơ nghỉ việc / điều chuyển                           |
| VD-32 | Như VD-18                                                                                                                              | Xem lịch sử hồ sơ                                                 | Dòng `MARKED_LEFT_BY_SYSTEM`, `leftByAppUserId = null`; audit `OFFBOARDING_CASE.LEFT` tác nhân hệ thống                 |
| VD-33 | Như VD-23                                                                                                                              | `GET` việc thu máy                                                | `transferId` = điều chuyển, `offboardingCaseId = null`                                                                  |

## 6. `MUT-n` (mutation có mục tiêu — test phải đỏ)

| MUT    | Đột biến                                           | Test bắt     |
| ------ | -------------------------------------------------- | ------------ |
| MUT-1  | Bỏ `dueOn` khi mở `TRANSFER`                       | VD-1, VD-11  |
| MUT-2  | Đếm hạn từ ngày sau ngày mở (không tính ngày 1)    | VD-1, VD-3   |
| MUT-3  | Lấy hạn **muộn nhất** thay sớm nhất                | VD-5         |
| MUT-4  | Đọc tham số lúc nhắc thay lúc mở                   | VD-6         |
| MUT-5  | Bỏ khóa trùng theo ngày                            | VD-7         |
| MUT-6  | Nhắc cả ngày nghỉ                                  | VD-8         |
| MUT-7  | Không loại tác vụ chỉ có lý do hồ sơ nghỉ việc     | VD-9         |
| MUT-8  | SLA giữ phép tính 1 ngày cho điều chuyển           | VD-12        |
| MUT-9  | Route ứng viên bỏ điều kiện `MANAGER`              | VD-14, VD-17 |
| MUT-10 | Job chuyển khi `last_working_day <= hôm nay`       | VD-20        |
| MUT-11 | Job không bỏ qua hồ sơ đã hủy                      | VD-21        |
| MUT-12 | Sinh việc thu máy cho mọi loại máy                 | VD-23        |
| MUT-13 | Giao việc thu máy cho phòng mới                    | VD-23        |
| MUT-14 | Tác vụ có `GHOST_SEAT` nhận mã mới                 | VD-29        |
| MUT-15 | Bỏ `PLAN_SWITCH` khỏi bộ nhắc                      | VD-30        |
| MUT-16 | Job ghi `MARKED_LEFT` thay `MARKED_LEFT_BY_SYSTEM` | VD-32        |

## 7. Kiểm

Kiểm nhanh trên máy (`be-quick-check`), CI đầy đủ trên GitHub sau commit cuối, nightly mutation với SHA đủ 40 ký tự. Migration viết SQL tay theo `create-migration`,
tự soát bằng `prisma-migration-reviewer`. Sinh lại `openapi.json`. Tài liệu API cho FE ở `Docs/Figma UI-UX/API-Integration/changes/` sau khi merge (điều phối).

## 8. Mục bỏ, dừng phiên, CI đỏ (D13-26)

- **Mục bỏ:** SPEC chưa nói ở một mục ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn phương án.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; phải đụng tệp ngoài phạm vi. Ghi lý do `PROGRESS.md` + `logs.txt`, push nhánh, dừng.
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi (hạn `TRANSFER` 1 ngày ở báo cáo SLA, lọc chỉ `GHOST_SEAT`, `offboarding_case_id` bắt buộc) ⟹ sửa kỳ vọng **đúng như
  SPEC**, ghi trong thân commit; (b) test dùng thứ đổi trong setup ⟹ sửa setup; (c) test hành vi không đổi đỏ ⟹ sửa code; (d) hạ tầng ⟹ chạy lại 1 lần.

## 9. Quyết định đã chốt (Owner 13/12)

| #   | Câu                                                     | Owner chọn                                                                                                                            | Mã     |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| O-1 | Bộ nhắc chung phủ nguồn nào, mã gì                      | Mọi nguồn có hạn kể cả `PLAN_SWITCH`, trừ tác vụ chỉ có lý do hồ sơ nghỉ việc; mã mới `REVOCATION_TASK_OVERDUE`, ghost seat giữ mã cũ | D13-48 |
| O-2 | Tác vụ đang mở không hạn                                | Migration gán hạn theo ngày tạo lý do (5 ngày làm việc) ⟹ ca cũ nhắc ngay                                                             | D13-49 |
| O-3 | Gắn việc thu máy với điều chuyển                        | Cột `transfer_id` + `CHECK` đúng một trong hai                                                                                        | D13-50 |
| O-4 | Route ứng viên kế nhiệm                                 | `GET /departments/:id/successor-candidates`, `SUPER_ADMIN`                                                                            | D13-51 |
| O-5 | Lý do thu hồi ở kho dùng chung                          | Không thêm                                                                                                                            | D13-52 |
| O-6 | Đơn vị SLA nguồn mới                                    | Một tác vụ = một đơn vị, `source=TASK`                                                                                                | D13-53 |
| O-7 | Audit job tự chuyển                                     | Cùng hành động audit, tác nhân hệ thống, không thông báo                                                                              | D13-54 |
| O-8 | Ghi `QĐ`                                                | `QĐ` mới ở đợt tài liệu Đ8 (thay phần (2) `QĐ-121l`; ghi chú `QĐ-121a`, `QĐ-121e`; đóng SD-17, SD-21)                                 | D13-55 |
| O-9 | Hạn việc thu máy khi điều chuyển                        | Ngày hiệu lực là ngày 1                                                                                                               | D13-56 |
| —   | Hệ thống ghi _đã nghỉ việc_ (DB chặn tác nhân hệ thống) | Loại thay đổi mới `MARKED_LEFT_BY_SYSTEM`, nới CHECK `left_by_app_user_id`                                                            | D13-57 |

## 10. Lịch sử

0.1 (13/12) — bản nháp, D13-1 → D13-6. **0.2 (13/12)** — chốt O-1 → O-9 (D13-48 → D13-56); dùng `nthWorkingDayFrom` của `core` thay `decisionDueOn` (ràng buộc tầng);
migration hạn cho tác vụ cũ; điểm móc việc thu máy ở `TransferSettlementService.record`; hệ thống ghi _đã nghỉ việc_ (D13-57, 2 migration); VD-29 → VD-33,
MUT-14 → MUT-16; số VPS cập nhật; thêm khối mục bỏ / dừng phiên / CI đỏ.
**0.3 (13/12)** — review điều phối: hạn 4 nguồn tính một chỗ ở `RevocationService.open` (D13-61); đường dẫn route điều chuyển đúng `/department-transfers/{id}`.

## Detailed Implementation Plan

(PLAN.md và PROMPT-NEON.md của gói, nguyên văn)

### PLAN 0.3 — Đợt 2 thu hồi (`feat/d2-thu-hoi`), theo [SPEC 0.3](SPEC.md)

> 0.3 (13/12/2026) sau khi Owner chốt O-1 → O-9, D13-57 và review điều phối (D13-61). **Đủ để giao code** ([PROMPT-NEON.md](PROMPT-NEON.md)). Nhánh tách từ `dev` **sau** khi
> Đợt 1 merge (D12-39). **Merge sau Đợt 1b**: gate `migration-order` chặn migration mới có tên xếp trước migration đã merge — Đợt 1b `20261231004000` phải merge trước
> Đợt 2 `20261231005000…`. Làm tuần tự T1 → T9; mỗi task: test `VD-n` trước (thấy đỏ ở unit) ⟹ code ⟹ xanh ⟹ kiểm nhanh (SPEC §7) ⟹ commit. Không agent con.

| Task | Việc                                                                                                                   | SPEC          | `VD-n`                     | `MUT-n`                       | Tệp chính (đọc trước)                                                                                                                                        | Migration                                                                                            |
| ---- | ---------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| T1   | Hạn cho 4 nguồn khi mở / thêm lý do (`nthWorkingDayFrom`); tham số đọc lúc mở; sửa mô tả `REVOCATION_DUE_WORKING_DAYS` | §3.1          | VD-1 → VD-6                | MUT-1 → MUT-4                 | `licensing/provisioning/revocation.service.ts` (`open`), `revocation-open.policy.ts`, `src/core/working-days.ts`, `parameter-definitions.policy.ts`          | Không                                                                                                |
| T2   | Gán hạn cho tác vụ đang mở không hạn                                                                                   | §3.1 (D13-49) | test migration §3.1        | —                             | `prisma/migrations/20261023100000_service_account_owner_on_recorded_day/` (mẫu ngày theo múi giờ tổ chức), `create-migration`                                | `20261231005000_licensing_revocation_due_backfill`                                                   |
| T3   | Bộ nhắc chung tác vụ thu hồi quá hạn; mã `REVOCATION_TASK_OVERDUE` + chữ vi/en + audit                                 | §3.2          | VD-7 → VD-10, VD-29, VD-30 | MUT-5 → MUT-7, MUT-14, MUT-15 | `revocation-due/ghost-seat-revocation-overdue.*`, `revocation-overdue-recipient.policy.ts`, `notifications/inbox/*`, `notification-texts-licensing.types.ts` | Không (mã thông báo là kiểu TS)                                                                      |
| T4   | Báo cáo SLA đọc `due_on` đã lưu cho điều chuyển; `source=TASK`                                                         | §2.2, §3.2    | VD-12, VD-31               | MUT-8                         | `dashboards/revocation-sla/*`, `licensing/public/licensing-dashboard.api.ts`                                                                                 | Không                                                                                                |
| T5   | `revocationDueOn` ở điều chuyển; khối `revocation` ở quyền của người                                                   | §3.3, §3.4    | VD-11, VD-13               | —                             | `transfer/transfer.dto.ts`, `transfer.mapper.ts`, `transfer-query.service.ts`, `department-member/*`                                                         | Không                                                                                                |
| T6   | Route `GET /departments/:id/successor-candidates` (controller ở `personnel`)                                           | §3.5          | VD-14 → VD-17              | MUT-9                         | `personnel-successor.policy.ts` và nơi dựng ứng viên khi lưu (dùng lại, không chép)                                                                          | Không                                                                                                |
| T7   | Job tự chuyển _đã nghỉ việc_, ghi bởi hệ thống                                                                         | §3.6          | VD-18 → VD-22, VD-32       | MUT-10, MUT-11, MUT-16        | `offboarding-left.service.ts`, `departure-closure.service.ts` (mẫu `CLOSED_BY_SYSTEM`, `sweep`), `offboarding-audit.service.ts` (`systemChanged`)            | `20261231005200_personnel_marked_left_by_system_value`, `20261231005300_personnel_system_marks_left` |
| T8   | Việc thu máy `PC` khi điều chuyển hiệu lực                                                                             | §3.7          | VD-23 → VD-26, VD-33       | MUT-12, MUT-13                | `transfer-settlement.service.ts` (`record`), `devices/return-task/*`, `devices/public/devices.api.ts`, `device-registration.listener.ts` (mẫu nghỉ việc)     | `20261231005100_devices_return_task_transfer`                                                        |
| T9   | Test khóa phần đã có: FB-23 ngày quá khứ, BL-#99 ghost seat bảng G2 có hạn                                             | §1            | VD-27, VD-28               | —                             | `offboarding.policy.ts`, `transfer.policy.ts`, `board-reclaim.service.ts`                                                                                    | Không                                                                                                |

Thứ tự số migration theo task (T2 `…5000`, T8 `…5100`, T7 `…5200`, `…5300`) là cố định; làm T7 trước T8 vẫn giữ tên.

## Kết thúc gói

1. `pnpm openapi:export` sinh lại `openapi.json`; mô tả route/trường mới đủ cho FE.
2. Mốc CI 1 sau T4; CI cuối `gh workflow run ci.yml --ref feat/d2-thu-hoi` và nightly `-f ref=<SHA 40 ký tự>` sau commit cuối; 16 `MUT-n` ghi máy/CI.
3. `PROGRESS.md` trong thư mục gói: mỗi task một dòng (commit, lệnh, kết quả), bảng `D-n`.
4. Sau merge (điều phối): tài liệu API cho FE (nhãn D13-2, route ứng viên, `revocation` ở quyền người, `source=TASK`, `transferId` việc thu máy, dòng
   `MARKED_LEFT_BY_SYSTEM`); `QĐ` mới ở Docs đợt Đ8 (D13-55); đóng BL-#46, #47, #56, #99, NEW-02; seed Đ7 thêm ca quá hạn của 4 nguồn và một điều chuyển có máy `PC`.

## Rủi ro

| Rủi ro                                                              | Giảm                                                                 |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Nhắc trùng giữa hồ sơ nghỉ việc và tác vụ                           | VD-9, MUT-7                                                          |
| Nhắc trùng giữa mã ghost seat và mã mới                             | VD-29, MUT-14                                                        |
| Job tự chuyển _đã nghỉ việc_ khóa nhầm người (ngày cuối bị dời)     | Khóa nhân viên rồi hồ sơ `FOR UPDATE` như `sweep`; VD-20, VD-21      |
| Migration hạn cho tác vụ cũ làm nổ loạt nhắc trên VPS               | Có chủ đích (D13-49); VPS 13/12: 7 lý do (5 `TRANSFER`, 2 `RETURN`)  |
| Nới CHECK `left_by_app_user_id` cho phép người dùng ghi thiếu người | Đường người dùng vẫn ghi `appUserId` (code); dòng thay đổi phân biệt |
| Đụng tệp Đợt 1 (điều chuyển: `transfer-impact`, `transfer-effects`) | Làm sau Đợt 1 merge; tách từ `dev` mới                               |

### PROMPT cho Neon — Đợt 2 `feat/d2-thu-hoi` (SPEC 0.3, PLAN 0.3)

Bạn code Đợt 2 cho BE SaaS-Sentry: mọi tác vụ thu hồi có hạn và được nhắc khi quá hạn, hai ngày "ân hạn" / "hạn thu hồi" tách bạch, route ứng viên kế nhiệm,
job tự chuyển hồ sơ sang _đã nghỉ việc_, việc thu máy `PC` khi điều chuyển.

**Chỉ bắt đầu khi** Owner ghi trong tin nhắn giao việc "Đợt 1 đã merge dev" **và** sau `git fetch origin`, lệnh `git grep -n "carriedOverRowsOf" origin/dev -- src`
có kết quả. Thiếu một trong hai ⟹ không làm gì, ghi `"D:/FPT/FALL2026/NOTE MD/logs.txt"` dòng `<dd/mm hh:mm> feat/d2-thu-hoi CHƯA-BẮT-ĐẦU <lý do>` rồi dừng.

## Đọc trước

1. SPEC 0.3 + PLAN 0.3: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d2-thu-hoi-2026-12-13/` (đọc trên đĩa, không sửa `coord-1204`).
2. SPEC Đợt 1 **1.5** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8 (lệnh kiểm mỗi task, test không chạy trên máy, MUT máy/CI —
   nhánh tạm `mut/d2-<MUT>`). SPEC Đợt 2 §8 (mục bỏ, dừng phiên, CI đỏ) thắng.
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md` (tầng module: `licensing` không import `optimization`).

## Nhánh

`git fetch origin && git switch -c feat/d2-thu-hoi origin/dev` trong checkout BE của bạn (không `coord-1204`). Tuần tự T1 → T9.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (mỗi task); T2, T7, T8 migration: `.claude/skills/create-migration/SKILL.md` — SPEC thắng skill
(SQL tay, không `db:migrate:dev`), agent `prisma-migration-reviewer` được gọi; lệnh kiểm SPEC Đợt 1 §8 thắng `be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Làm đúng SPEC 0.3; điều SPEC chưa nói ⟹ mục bỏ, `D-n`, làm tiếp; **không** tự chọn phương án. Không đổi hành vi nghiệp vụ ngoài SPEC.
2. Gộp/tách service: liệt kê mọi kiểm của code cũ (guard, đọc lại sau khóa, mã lỗi) trong thân commit và giữ đủ.
3. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng; test lỗi kiểm mã lỗi, không chỉ HTTP status; unit spec cạnh tệp được test.
4. 4 migration đúng tên SPEC (`20261231005000`, `…5100`, `…5200`, `…5300`); không sửa migration có sẵn, không sửa `merged-migrations.txt`; không `down`.
5. Không nới test/gate/manifest để xanh. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy.
6. Mốc CI 1 sau T4; cuối T9: `gh workflow run ci.yml --ref feat/d2-thu-hoi` và `gh workflow run nightly.yml --ref feat/d2-thu-hoi -f ref=$(git rev-parse HEAD)` (push trước).
7. Push chỉ `feat/d2-thu-hoi` và nhánh tạm `mut/d2-*` (xóa sau khi ghi). Không mở PR, không push/merge `dev`/`main`. Không secret. Commit không attribution AI.
8. Không dùng agent con, không chạy song song. Không `git stash` qua worktree.

## Báo cáo

`docs/reviews/packages/d2-thu-hoi-2026-12-13/PROGRESS.md` trên nhánh: mỗi task một dòng (commit, lệnh, kết quả), bảng 16 `MUT-n` (máy/CI), bảng `D-n`, link CI +
nightly. Một dòng `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d2-thu-hoi <SHA 7> <CI xanh|đỏ> <số D-n>`.
