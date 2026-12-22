# SPEC Đợt 4 — Chữ hiển thị phía BE và đổi gói tại chỗ trong cùng thuê bao — bản 1.4 — 18/12/2026

> **21/12/2026 — làn S thay bằng `SPEC-S-2.0.md`.** Mọi mục làn S của tệp này (§0–§2.2, §4–§24 phần làn S) là lịch sử, không dùng để code. Làn T đã merge (#281).


> - **Trạng thái:** bản 0.5 — 0.4 sửa theo EGM 7 vòng của 0.3 (`egm/08` → `egm/14`, `D16-AY`, `D16-AZ`); 0.5 thêm §15 theo readiness `egm/15`; 0.6 thêm §16 theo `egm/16`; 0.7 thêm §17 theo `egm/17`; 0.8 thêm §18 theo `egm/18` — §18.1 Owner chọn A (`D16-BA`); 0.9 thêm §19 theo `egm/19`; readiness 0.9 đạt (`egm/20`); 1.0 thêm §20 theo readiness prompt `egm/21`–`egm/22`; 1.1 thêm §21 theo `egm/23` (`D17-C`); 1.2 thêm §21.6 theo `egm/24` (**mục số lớn hơn thắng mục số nhỏ hơn; §15–§21 thắng §0–§14**). Prompt: `PROMPT-BAO.md`, `PROMPT-NEON.md`.
> - **Nền đã kiểm:** `origin/dev` `ff441d1aa`. Làn T bắt đầu sau khi Đợt 3 làn B merge; làn S bắt đầu sau khi Đợt 3b merge (cùng vùng `licensing/provisioning` và `license_assignments`). Điều phối điền SHA bắt đầu và tên migration ở PLAN §"Bắt đầu" trước khi giao.
> - **Thẩm quyền:** `QĐ` → BRD → SPEC này → PLAN. Phạm vi `D16-AS`; R1–R5 theo `D16-AU`, `D16-AV`; R9 theo `D16-AN`, `D16-AT`, `D16-AW` (đổi lúc hoàn tất, được dùng migration), `D16-AY` (D4-11 → D4-19), `D16-AZ` (E1–E5).
> - **Luật cứng của coder:** khối `../../templates/PROMPT-CODER-LUAT-CUNG.md`. Làn S thuộc **vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB, migration, hợp đồng lỗi): SPEC đọc được hai nghĩa ⟹ ghi GAP và dừng task đó.
> - **Số dòng (`tệp:dòng`)** chỉ để tra trên `ff441d1aa`. Khóa khớp là **tệp + chuỗi / tên hàm**; coder đối chiếu bằng `git grep` trên SHA bắt đầu, lệch ⟹ GAP (d).

## 0. Thuật ngữ và ký hiệu

| Từ / ký hiệu                 | Nghĩa                                                                                                                                                                                                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K1 / K2 / K4                 | Loại cấp phát (`provisioning_type`). **K2** = seat lấy từ một dòng của kỳ thuê bao có kho. Chỉ K2 dùng đổi tại chỗ.                                                                                                                                                                                 |
| Kỳ thuê bao `S`              | Một hàng `subscriptions` (một kỳ). Gia hạn tạo kỳ sau và chép quyền sang (`RENEWAL_CARRY`). Khác **kỳ ngân sách** (năm tài chính của cam kết).                                                                                                                                                      |
| Dòng                         | Một hàng `subscription_lines`: một gói (`plan`) trong kỳ `S`, có số seat riêng. Ví dụ dùng `D-Collab`, `D-Full`.                                                                                                                                                                                    |
| Hàng                         | Một bản ghi DB (row). "Hàng Assignment" = một quyền.                                                                                                                                                                                                                                                |
| `FIXED` / `MEMBERS`          | Cách đếm seat của **kỳ** (`subscriptions.seat_counting`): số seat mua cố định / đếm theo thành viên.                                                                                                                                                                                                |
| Request, tác vụ cấp          | Request = phiếu xin (module Requests). Tác vụ cấp = việc IT làm trên hãng (`provisioning_tasks` `kind = GRANT`, module Licensing). Một Request `GRANT` cá nhân có một tác vụ cấp.                                                                                                                   |
| Đổi gói                      | Request `GRANT` cá nhân khai "thay cho" một quyền đang giữ (`switchFromAssignmentId`, `QĐ-127b`).                                                                                                                                                                                                   |
| **`L`** (quyền cũ)           | Lúc **mở** tác vụ: hàng có id = `AssignmentChainRepo.liveSuccessorOf(tx, switchFromAssignmentId, employeeId)` (hàm trả **id** hàng sâu nhất có `valid_until IS NULL` của chuỗi, hoặc `null`). Id này được **ghim** vào cột `switch_source_assignment_id` của `N`; lúc hoàn tất `L` = hàng có id đó. |
| **`N`** (quyền mới)          | Assignment mà tác vụ cấp ghi lúc **mở** (như mọi lần cấp), `granted_on` rỗng tới khi hoàn tất. Ở đổi tại chỗ, `N.switch_source_assignment_id = L.id`. "`N` đang chờ" = `switch_source_assignment_id IS NOT NULL AND granted_on IS NULL AND valid_until IS NULL` (§4.7).                             |
| Đổi tại chỗ                  | Đổi gói mà gói mới nằm trên **cùng kỳ `S`** với `L` (hai dòng khác nhau). Đổi xảy ra **lúc hoàn tất** tác vụ cấp.                                                                                                                                                                                   |
| Đổi khác thuê bao            | Gói mới ở một kỳ khác kỳ của `L`: cấp xong mở thu hồi `L`, hạn ngày cấp + 2 ngày làm việc (`QĐ-127d`, giữ nguyên).                                                                                                                                                                                  |
| Ngày bắt đầu hiệu lực        | `granted_on ?? valid_from` của một hàng (giống `seatHeldRange`, `core/seat-month-cost.ts`).                                                                                                                                                                                                         |
| Tác vụ `REVOKE` sống của `L` | `provisioning_tasks` `kind = 'REVOKE'`, `assignment_id = L.id`, `status NOT IN ('CLOSED_FAILED','CANCELLED')` — đúng tập của `ProvisioningTaskRepo.lockLiveRevocation` (gồm cả `COMPLETED`; với `L` còn mở thì không thể có `COMPLETED`).                                                           |
| `completedOn`                | Ngày nghiệp vụ `organizationReads.businessToday(now)` của giao dịch hoàn tất, tính **một lần ở đầu** bước ghi, dùng cho kết thúc `L`, `markCompleted`, `recordGranted`.                                                                                                                             |
| Cam kết                      | `budget_commitments`: tiền ngân sách một Request giữ cho quyền theo năm; "hoàn cam kết" = ghi khoản trả lại (`budget_commitment_releases`).                                                                                                                                                         |
| Quyền theo vai               | Quyền IT ghi thẳng cho Người duyệt chi (Đợt 3b), cờ `AssignmentRecord.roleRight` (đi theo cả hàng gia hạn).                                                                                                                                                                                         |
| GH-1                         | Giới hạn Request: một người không có hai Request cấp mới đang mở cho cùng gói (`BR-MF1-01e`, `requests/request-limits/`).                                                                                                                                                                           |
| Làn T / làn S                | Làn T = chữ phía BE (Bảo, task T1–T5). Làn S = đổi tại chỗ (Neon, task S1–S4).                                                                                                                                                                                                                      |
| Mức test                     | `U` unit · `I` integration (DB thật, route thật) · `2C` integration 2 connection (§8.2) · `D` integration mức DB (SQL trực tiếp, kiểm ràng buộc).                                                                                                                                                   |
| Mã SQLSTATE                  | `23P01` vi phạm EXCLUDE · `23505` trùng unique · `23514` CHECK / sức chứa · `55000` guard bất biến (`license_assignments_immutable`).                                                                                                                                                               |

## 1. Phạm vi

| Mã  | Việc                                                                                                                                     | Nguồn                            | Làn |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | --- |
| R1  | Nhãn audit "Mở …" ⟹ "Tạo …" (6 nhãn)                                                                                                     | FB-17                            | T   |
| R2  | Chuẩn hóa chữ tiếng Việt dịch máy trong chữ thông báo, nhãn audit, một message lỗi; "seat" thay "ghế" / "chỗ" trong chữ thông báo (D4-3) | FB-18                            | T   |
| R3  | Nhãn và mô tả tham số vận hành viết tiếng Việt (bảng đủ từng khóa); bỏ chữ "Ân hạn" ở nhãn tham số                                       | FB-18, FB-22                     | T   |
| R4  | Mô tả OpenAPI: `groundsNote`, `available`, `submissionDeadline`, `openedAt`                                                              | FB-18, FB-09, FB-08              | T   |
| R5  | Khoảng ngày màn xem mức sử dụng: tối đa 1 năm theo lịch thay 366 ngày cố định                                                            | FB-14, `D16-AV`                  | T   |
| R9  | Đổi gói tại chỗ trong cùng thuê bao: giữ seat đích lúc mở, đổi lúc hoàn tất                                                              | BACKLOG 108, `QĐ-127e`, `D16-AW` | S   |

Mã R6–R8 thuộc các đợt trước, không dùng ở gói này.

**Phần FE (không có việc BE; ghi vào tài liệu API cho FE §11):**

| FB    | Việc FE                                                                                                           |
| ----- | ----------------------------------------------------------------------------------------------------------------- |
| FB-08 | Màn kỳ ngân sách ghi "Hạn chót nộp đề xuất" + "Mở nhận đề xuất lúc {openedAt}" (D4-1)                             |
| FB-09 | Nhãn số `available`: "Ngân sách được chia cho các phòng (sau dự phòng)"                                           |
| FB-14 | Câu "Chọn ngày bắt đầu và ngày kết thúc, tối đa 1 năm"; chặn chọn theo R5                                         |
| FB-17 | Chữ nút "Tạo tác vụ thu hồi"                                                                                      |
| FB-18 | "Xem trước tác động", "Căn cứ có thẩm quyền"                                                                      |
| FB-23 | Nút "Xem chi tiết" điều chuyển — route `GET /department-transfers/{id}` đã có (`transfers.controller.ts:154-172`) |

**Ngoài phạm vi:** BUG-09 (Đợt 6, D4-6); seed usage Claude (Đợt 7, D4-5); trường "ngày bắt đầu nhận đề xuất" (D4-1 không chọn B); giới hạn 366 ngày của nhập báo cáo hãng và các màn báo cáo khác (`vendor-import.types.ts:18`, `revocation-sla.dto.ts:8`, `board.policy.ts:64`, `request-timing.dto.ts:8`) giữ nguyên; "giữ chỗ" nghĩa ngân sách (`notification-texts-mf1.types.ts:187,189`) giữ nguyên; nhãn audit giữ chữ "ghế" (D4-3 chỉ áp chữ thông báo và nhãn tham số mới của R3); ngày cấp hiển thị của cấp **thường** (E4 chỉ áp hàng đổi tại chỗ).

## 2. Hiện trạng đã kiểm (`ff441d1aa`)

### 2.1. R1–R5

- Nhãn audit trong `src/modules/audit/action-catalog/audit-action-catalog-*.types.ts`; gate `test/gates/audit-action-catalog.gate-spec.ts` kiểm mọi action được ghi có trong catalog; `audit-action-catalog.policy.spec.ts:12-13` chỉ kiểm nhãn không rỗng, ≤ 120 ký tự.
- Chữ thông báo ở `src/modules/notifications/inbox/notification-text/notification-texts-*.types.ts` và `notification-labels.types.ts`.
- Tham số: **33 khóa** = 25 trong `operating-parameters/parameter-definitions.policy.ts` + 5 `BUDGET_PARAMETER_DEFINITIONS` (`parameter-definitions-budget.types.ts`) + 3 `AI_SWITCHES` (`parameter-ai-switches.policy.ts`). Phần lớn `description` tiếng Anh; `REVOCATION_DUE_WORKING_DAYS`, `AI_ENABLED`, `AI_PROVIDER_MODE`, `AI_SWITCHES` đã tiếng Việt.
- Hạn thu hồi: `REVOCATION_DUE_WORKING_DAYS` áp `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` qua `hasStandardDeadline` (`revocation-open.policy.ts:6-8`), đếm bằng `nthWorkingDayFrom(openedOn, n)` (ngày mở là ngày 1 nếu là ngày làm việc, không thì ngày làm việc kế tiếp — `core/working-days.ts:41-46`); thu hồi seat ít dùng đếm từ `notBefore` = ngày quyết + số ngày báo trước (`decision-reclaim.service.ts:61-64`). Nghỉ việc: ngày làm việc cuối (`departure-deadline.policy.ts:8-10`); điều chuyển: `max(effectiveOn, ngày mở)` (`transfer-effect.policy.ts:23-34`).
- `groundsNoteBodySchema` (`personnel/personnel-grounds.dto.ts:22`, dùng chung cho nghỉ dài, nghỉ việc, điều chuyển) chưa có `.meta({ description })`. `cycle.dto.ts`: `submissionDeadline` (`:41`) là hạn chót; `available` (`:61-63`) = Trần − dự phòng hiệu lực, sàn 0; `openedAt` (`:68-71`) là giờ Finance mở kỳ, `null` khi kỳ còn nháp.
- R5: `MAX_RANGE_DAYS = 366` (`usage/usage-overview/usage-overview.types.ts:19`) dùng ở `usage-overview.policy.ts:30` (kiểm query; `resolveRange` phục vụ cả overview lẫn chi tiết nhân viên) và hai `.max()` response `usage-employee.dto.ts:48,69`. Mô tả "366 days" ở `usage-overview.controller.ts:57`, `usage-employee.controller.ts:44`; query `from`/`to` ở `usage-overview.dto.ts:8-9`, `usage-employee.dto.ts:14`; căn cứ "366" ở `test/support/api-collection-registry-nested-us1.ts:5,45-57`, `api-collection-registry-events-us1.ts:19`. Unit `usage-overview.policy.spec.ts:32-38` và integration `usage-overview.integration-spec.ts:285-294` ghim `2025-11-15 → 2026-11-15` hợp lệ. `core/fiscal-year.ts` `addMonths(date, 12)` kẹp 29/02 về 28/02 — không dùng được cho mốc "1 năm" của R5 (cần 01/03 rồi trừ 1 ngày).

### 2.2. R9

**Vì sao hiện bị chặn.** Hai ràng buộc EXCLUDE trên `license_assignments` (bản mới nhất `20261113000600_licensing_machine_account_flag/migration.sql:34-54`) cấm một người có hai quyền cá nhân trùng ngày trên cùng kỳ (`license_assignments_personal_no_overlap`, điều kiện `kind = 'PERSONAL' AND NOT is_machine_account`) và cấm một tài khoản (`normalized_account_identifier`) có hai quyền trùng ngày trên cùng kỳ (`license_assignments_identifier_no_overlap`, không điều kiện). Khoảng ngày của cả hai là `daterange(valid_from, valid_until, '[)')`, khóa theo `COALESCE(subscription_id, plan_id)`. Đổi khác thuê bao không đụng hai ràng buộc này (khác kỳ), còn đổi cùng kỳ thì quyền mới và quyền cũ trùng ngày ⟹ hiện bị chặn ở `ProvisioningReplacementService.assertNotSameSwitchSubscription` (`provisioning-replacement.service.ts:38-56`, gọi ở `provisioning-grant-writer.service.ts:108-109`) bằng 409 `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (`details.subscriptionId`, `details.switchFromAssignmentId`).

**Các cơ chế hiện có mà thiết kế dựa vào:**

- Guard bất biến `license_assignment_reject_change()` (bản mới nhất `20261231005200_personnel_drop_transfer_grace/migration.sql:52-111`; Đợt 3b sửa tiếp): `valid_from` **không đổi được**, `granted_on` ghi một lần.
- Sức chứa: trigger gọi `license_assignment_check_capacity` (`20261203000200_w3_license_lots/migration.sql:376-412`) đếm mọi hàng cùng `(subscription_id, plan_id)` có `valid_from ≤ ngày < valid_until` (không xét `granted_on`) ⟹ hàng `N` **giữ một seat của dòng đích từ ngày mở**. Hàng thất bại / hủy có `valid_until = valid_from` (`assignment.repo.ts:155-165`) ⟹ không chiếm ngày nào.
- Tiền seat-tháng: `seatHeldRange` tính từ `granted_on ?? valid_from`; hàng của Request chưa cấp bị loại (`assignment-seat-month.repo.ts:145-154`) ⟹ `N` chỉ tốn tiền từ `completedOn`.
- Mở tác vụ cấp: `ProvisioningGrantWriter.write` (`provisioning-grant-writer.service.ts:50-96`): nhân viên `FOR SHARE` → claim Request (khóa Request rồi chèn tác vụ, tác vụ vào `IN_PROGRESS` qua `insertAndClaim`) → khóa đích (kỳ → dòng → plan) → `reserveSeat` → `createGrantAssignment` (`effectiveFrom: today`, `valid_from_basis = ACTUAL`, `predecessorId: null`) → tác vụ.
- Hoàn tất: `ProvisioningService.complete` (`provisioning.service.ts:166-200`) → `ProvisioningTaskFrame.work`: `beforeLock = lockPlanSwitchSource` (nhân viên `FOR SHARE` → khóa `REVOKE` sống của `liveSuccessorOf(switchSource)`) → khóa tác vụ cấp → `ProvisioningGrantCompletion.write` (`provisioning-grant-completion.service.ts:62-114`: `markCompleted` → `completedOn` → khóa key K4 → `recordGranted` → `notifyGrantedOutcome` → `AccessRequestGrantListener.reportOutcome`, nơi `repo.lockById` khóa Request). Requests: `GrantSettlementService.settleOutcomeEffects` (`grant-settlement.service.ts:78-110`) → `PlanSwitchRevocationService.afterGrantCompleted` (`plan-switch-revocation.service.ts:48-85`) ghi `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` với `after.mode` ∈ `REVOKE_AFTER_GRANT | NOTHING_TO_REVOKE | NOT_REVOKED`; view đọc `after.mode` thành `planSwitch.outcome` (`access-request-view-facts.service.ts:14,32`, enum DTO `access-request.dto.ts:215`).
- Luật rút Request (`requests/access-request/withdrawal.policy.ts`): Request đã `COMPLETED` ⟹ `GRANT_COMPLETED`; người gửi rút sau khi đã có quyết định ⟹ `WITHDRAWAL_AFTER_DECISION`; tác vụ đang `IN_PROGRESS` ⟹ `GRANT_RUNNING` (`grant-cancellation.policy.ts:58-74`).
- Thất bại / hủy: `reportFailure` chỉ đưa tác vụ sang `FAILED` (giữ `N` để thử lại); `closeFailed` (`provisioning-decision.service.ts:91-114`) và các đường hủy (`provisioning-cancellation.service.ts:138-156`, `provisioning-decision.service.ts:149-168`, `beneficiary-gone-cancellation.service.ts`, `departure-cancellation.service.ts`) gọi `AssignmentService.closeFailed` / `cancel`.
- Gia hạn kỳ: `RenewalOutcomeService.continueInto` (`renewal-outcome.service.ts:301-315`) lọc seat cần chép theo ngày kết thúc (`seatsToCarry`, `carriedPast`), kiểm sức chứa (`EXCESS_NOT_REVOKED`) **rồi** mới chặn `SEATS_HAVE_OPEN_TASKS` ⟹ không chặn chắc chắn mọi `N` đang chờ. Cấp trên kỳ đã có kỳ sau ghi trước thì `N` được chép ngay lúc mở (`AssignmentService.carryToNextPeriod`, `assignment.service.ts:372-418`).
- Danh sách "quyền đang giữ": `RevocationReadRepo.personalSeatsOf` (`revocation-read.repo.ts:53-70`) **không lọc `granted_on`** ⟹ hàng chờ vào danh sách thu hồi nghỉ việc (`offboarding-revocation.service.ts:59-91`) và chụp quyền điều chuyển (`transfer-effects.service.ts:31-45`); `RevocationService.open` chỉ kiểm hàng còn mở (`revocation.service.ts:69-95`).
- Kết thúc quyền: `AssignmentEndService.end(tx, actor, { organizationId, assignment, until, taskId })` (`assignment/assignment-end.service.ts:12-80`), audit `LICENSE_ASSIGNMENT.ENDED` `after: { validUntil, revocationTaskId }`; gọi từ thu hồi (`revocation-completion.service.ts:87`).
- Hoàn cam kết khi thu hồi: `SeatReleaseService.afterRevocation` (`requests/grant/seat-release.service.ts:57-86`): `coverageOf` → `give` với `revocationBreakdown`, bỏ cam kết đã trả lúc điều chuyển (`givenAtTransfer`), tham chiếu `revocationTask:<id>` (budgets ghi mỗi tham chiếu một lần). Dữ kiện chuỗi quyền: `LicensingApi.rightChainsOf(tx, [assignmentId])` → `RightChain` (`licensing.types.ts:505-520`).
- Hiển thị ngày cấp: `toAssignmentView` (`assignment.policy.ts:37-42`) và My Software (`my-software.service.ts:88`) suy `grantedOn` = `effectiveFrom` khi basis `ACTUAL` ⟹ với `N` sẽ báo ngày mở thay ngày cấp. `toAssignmentView` trải toàn bộ `AssignmentRecord`; DTO dùng `z.strictObject` (`assignment.dto.ts:10-48`).

## 3. Luật nghiệp vụ — làn T

### 3.1. R1 — Nhãn audit "Mở …" ⟹ "Tạo …"

Chỉ đổi `label`, không đổi `action`. Đúng 6 nhãn:

| #   | Tệp (dưới `src/modules/audit/action-catalog/`)  | Action                                  | Cũ                                                         | Mới                                                         |
| --- | ----------------------------------------------- | --------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | `audit-action-catalog-licensing.types.ts:229`   | `PROVISIONING_TASK.REVOCATION_OPENED`   | `Mở tác vụ thu hồi bản quyền`                              | `Tạo tác vụ thu hồi bản quyền`                              |
| 2   | `audit-action-catalog-personnel.types.ts:56`    | `DEPARTMENT_TRANSFER.REVOCATION_OPENED` | `Mở tác vụ thu hồi bản quyền khi nhân sự chuyển phòng ban` | `Tạo tác vụ thu hồi bản quyền khi nhân sự chuyển phòng ban` |
| 3   | `audit-action-catalog-personnel.types.ts:177`   | `OFFBOARDING_CASE.REVOCATIONS_OPENED`   | `Mở loạt tác vụ thu hồi bản quyền khi nhân sự nghỉ việc`   | `Tạo loạt tác vụ thu hồi bản quyền khi nhân sự nghỉ việc`   |
| 4   | `audit-action-catalog-devices.types.ts:120`     | `DEVICE_RETURN_TASK.OPENED`             | `Mở tác vụ thu hồi thiết bị`                               | `Tạo tác vụ thu hồi thiết bị`                               |
| 5   | `audit-action-catalog-devices.types.ts:138`     | `DEVICE_STOP_REQUEST.CREATED`           | `Mở yêu cầu ngừng sử dụng phần mềm trên thiết bị`          | `Tạo yêu cầu ngừng sử dụng phần mềm trên thiết bị`          |
| 6   | `audit-action-catalog-optimization.types.ts:78` | `GHOST_SEAT.RECLAIM_OPENED`             | `Mở luồng thu hồi ghế phần mềm nhàn rỗi`                   | `Tạo luồng thu hồi ghế phần mềm nhàn rỗi`                   |

### 3.2. R2 — Chữ dịch máy và "seat"

Thay **đúng chuỗi con** ở cột "Cũ" bằng cột "Mới", ở đúng các vị trí ghi; số chỗ thay ở cột "Số". Không đổi mã thông báo, mã audit, khóa tham số, mã lỗi, biến `{…}`. N = `src/modules/notifications/inbox/notification-text/`, A = `src/modules/audit/action-catalog/`.

| #   | Vị trí                                                                                                                                                          | Cũ (chuỗi con)                                              | Mới                                                                      | Số  |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------ | --- |
| 1   | N `notification-texts-subscription.types.ts:35` (title)                                                                                                         | `Thuê bao tới điểm điều chỉnh`                              | `Thuê bao đến mốc điều chỉnh số seat`                                    | 1   |
| 2   | N `notification-texts-subscription.types.ts:8,11`                                                                                                               | `đã tới điểm điều chỉnh của kỳ`                             | `đã đến mốc điều chỉnh của kỳ`                                           | 2   |
| 3a  | N `notification-texts-subscription.types.ts:59` (title)                                                                                                         | `Cảnh báo đỏ:`                                              | `Cảnh báo khẩn:`                                                         | 1   |
| 3b  | N `notification-texts-subscription.types.ts:64`                                                                                                                 | `Cảnh báo đỏ (để biết):`                                    | `Cảnh báo khẩn (để theo dõi):`                                           | 1   |
| 4   | N `notification-texts-mf1-it.types.ts:19,105,135,229`; `notification-texts-licensing.types.ts:159`; `notification-texts-subscription.types.ts:8,66,378,380,383` | `IT Admin phụ trách dùng được`                              | `IT Admin phụ trách đang làm việc`                                       | 10  |
| 5   | N `notification-texts-licensing.types.ts:216,219`                                                                                                               | `cửa sổ gửi yêu cầu gia hạn mở từ`                          | `có thể gửi yêu cầu gia hạn từ ngày`                                     | 2   |
| 6   | N `notification-texts-org.types.ts:52,54,56,58`                                                                                                                 | `bị từ chối truy cập từ`                                    | `bị chặn truy cập từ`                                                    | 4   |
| 7   | N `notification-texts-mf1-sla.types.ts:149` (title)                                                                                                             | `Có người đang tồn nhiều bước`                              | `Có người đang tồn đọng nhiều bước duyệt`                                | 1   |
| 8   | N `notification-texts-ops.types.ts:67`                                                                                                                          | `Phiếu tự đóng vì hết thời gian mở lại.`                    | `Phiếu tự đóng vì đã quá hạn mở lại.`                                    | 1   |
| 9   | N `notification-texts-subscription.types.ts:250` (title)                                                                                                        | `Việc kho mới: chi phí trống vượt 10 %`                     | `Cần xử lý kho: chi phí seat trống vượt 10%`                             | 1   |
| 10  | A `audit-action-catalog-licensing.types.ts:48` (`DEVICE_ACTIVATION.OPENED`)                                                                                     | `Mở đầu việc kích hoạt trên thiết bị`                       | `Tạo việc kích hoạt trên thiết bị`                                       | 1   |
| 11  | A `audit-action-catalog-licensing.types.ts:109` (`LICENSE_ASSIGNMENT.RENEWAL_WINDOW_OPENED`)                                                                    | `Mở cửa sổ gia hạn phân bổ bản quyền`                       | `Bắt đầu thời gian được gửi yêu cầu gia hạn`                             | 1   |
| 12  | A `audit-action-catalog-requests-steps.types.ts:144` (`INVOICE_DISCREPANCY.OPENED`)                                                                             | `Mở sai lệch đối soát hóa đơn mua bản quyền`                | `Ghi nhận sai lệch đối soát hóa đơn mua bản quyền`                       | 1   |
| 13  | A `audit-action-catalog-optimization.types.ts:114` (`GHOST_SEAT.SUPERSEDED`)                                                                                    | `Thay thế đề xuất ghế nhàn rỗi bởi hồ sơ mới hơn`           | `Đề xuất ghế nhàn rỗi được thay bằng hồ sơ mới hơn`                      | 1   |
| 14  | A `audit-action-catalog-optimization.types.ts:30` (`GHOST_SEAT.ESCALATED`)                                                                                      | `Leo thang đề xuất ghế nhàn rỗi`                            | `Chuyển cấp trên xử lý đề xuất ghế nhàn rỗi`                             | 1   |
| 15  | A `audit-action-catalog-optimization.types.ts:120` (`GHOST_SEAT.TIER_RAISED`)                                                                                   | `Nâng cấp mức cảnh báo`                                     | `Nâng mức cảnh báo`                                                      | 1   |
| 16  | A `audit-action-catalog-devices.types.ts:78` (`DEVICE_CREDENTIAL.ROTATED`)                                                                                      | `Xoay vòng credential collector`                            | `Đổi khóa truy cập định kỳ của collector`                                | 1   |
| 17  | A `audit-action-catalog-requests.types.ts:108` (`ACCESS_REQUEST.LINES_ROUTED`)                                                                                  | `Định tuyến các dòng chi tiết của yêu cầu nhóm`             | `Phân luồng duyệt các dòng của yêu cầu nhóm`                             | 1   |
| 18  | A `audit-action-catalog-personnel.types.ts:24` (`DEPARTMENT_TRANSFER.GRACE_OPENED`)                                                                             | `Mở thời gian ân hạn sử dụng phần mềm sau chuyển phòng ban` | `Mở thời gian ân hạn sử dụng phần mềm sau chuyển phòng ban (dữ liệu cũ)` | 1   |
| 19  | `src/app/messages/requests-spend.messages.ts:221` (`RENEWAL_REQUEST.WINDOW_NOT_OPEN`, `vi`)                                                                     | `Chưa đến cửa sổ thời gian cho phép gửi yêu cầu gia hạn.`   | `Chưa đến thời gian được gửi yêu cầu gia hạn.`                           | 1   |

**#20 — "seat" trong chữ thông báo (D4-3).** Ở đúng các dòng sau, chữ `chỗ` (nghĩa seat) ⟹ `seat`, `Ghế` ⟹ `Seat`; giữ nguyên phần còn lại của câu:

- N `notification-labels.types.ts:53` (`giảm số chỗ` ⟹ `giảm số seat`), `:54` (`tăng số chỗ` ⟹ `tăng số seat`), `:84` (`chỗ ít được sử dụng` ⟹ `seat ít được sử dụng`), `:382` (`thu hồi chỗ ít được sử dụng` ⟹ `thu hồi seat ít được sử dụng`).
- N `notification-texts-licensing.types.ts:12,14,24,26,36,38,48,50,62,72,74,86,162,336,338` (`chỗ` ⟹ `seat`); `:326,327` (`Ghế` ⟹ `Seat`).
- N `notification-texts-subscription.types.ts:191,193,203,205,215,216,226,228` (`chỗ` ⟹ `seat`).
- **Không** đổi `notification-texts-mf1.types.ts:187,189` ("ngân sách giữ chỗ" là thuật ngữ ngân sách).

Sau khi thay, `git grep -n -i "chỗ\|ghế" -- 'src/modules/notifications/inbox/notification-text/*.types.ts'` (không tính `*.spec.ts`) chỉ còn hai dòng `notification-texts-mf1.types.ts:187,189`. Tổng #20: 4 + 17 + 8 = 29 dòng (30 lần thay; dòng `:86` có hai chữ). Thấy chỗ khác ngoài danh sách ⟹ GAP (vùng thường).

### 3.3. R3 — Tham số vận hành

Không đổi khóa, `default`, `shape`, `unit`, `unitLabel`, `source`, `owner`. Chỉ thay `label` (cột "Nhãn mới", "—" = giữ) và `description` (chép **nguyên văn**):

| Khóa                                     | Nhãn mới                                                 | Mô tả mới                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APPROVAL_SLA_WORKING_DAYS`              | —                                                        | Số ngày làm việc một bước phê duyệt được chờ trước khi bị đánh dấu chậm.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `GRANT_SLA_WORKING_DAYS`                 | —                                                        | Số ngày làm việc một Request đã duyệt được chờ cấp quyền xong trước khi IT Admin phụ trách được nhắc.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `BACKLOG_ALERT_THRESHOLD`                | —                                                        | Số bước phê duyệt một người được giữ cùng lúc trước khi Super Admin được báo tồn đọng.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `SPEND_SUBMISSION_WAIT_WORKING_DAYS`     | —                                                        | Số ngày làm việc một Request có chi phí được chờ trình duyệt chi trước khi được nhắc.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `REQUEST_OPEN_NEW_LIMIT`                 | —                                                        | Số Request cấp mới tối đa một người được đứng tên trong một tuần lịch (thứ Hai đến Chủ nhật, theo múi giờ của tổ chức; Request đã rút hoặc bị từ chối vẫn tính). Đủ số này thì phải chờ tới thứ Hai tuần sau.                                                                                                                                                                                                                                                                                                              |
| `RENEWAL_WINDOW_DAYS`                    | `Số ngày trước ngày kết thúc được gửi yêu cầu gia hạn`   | Số ngày trước ngày kết thúc đã duyệt của một quyền có thời hạn mà người giữ được gửi Request tiếp tục sử dụng. Quyền đã đến lúc được gửi thì giữ giá trị của lúc đó.                                                                                                                                                                                                                                                                                                                                                       |
| `PERSONNEL_NOTICE_REVIEW_WORKING_DAYS`   | —                                                        | Số ngày làm việc Super Admin có để xác minh và ghi nhận, hoặc từ chối, thông báo biến động nhân sự do trưởng phòng gửi.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `PROVISIONING_RETRY_COUNT`               | —                                                        | Số lần một lần cấp hoặc thu hồi thất bại được thử lại trước khi chuyển cho IT Admin.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `SAAS_ISSUE_RESPONSE_WORKING_DAYS`       | —                                                        | Số ngày làm việc IT Admin phụ trách có để tiếp nhận một báo lỗi SaaS mới trước khi được nhắc. Lời nhắc không chuyển người xử lý và không đóng phiếu.                                                                                                                                                                                                                                                                                                                                                                       |
| `SAAS_ISSUE_REOPEN_WORKING_DAYS`         | —                                                        | Số ngày làm việc sau khi báo lỗi SaaS được giải quyết mà người báo còn được mở lại. Quá hạn thì phiếu đóng, chỉ gửi được báo lỗi mới.                                                                                                                                                                                                                                                                                                                                                                                      |
| `REVOCATION_DUE_WORKING_DAYS`            | `Hạn thu hồi quyền (ngày làm việc)`                      | Số ngày làm việc IT Admin có để thu hồi xong một quyền khi người dùng trả lại, trưởng phòng báo không cần hoặc quyền hết thời hạn, đếm từ ngày tạo tác vụ (ngày tạo là ngày 1 nếu là ngày làm việc, không thì ngày làm việc kế tiếp). Với thu hồi seat ít dùng do trưởng phòng quyết, đếm từ ngày được bắt đầu thu hồi (sau số ngày báo trước). Nghỉ việc và điều chuyển không dùng tham số này: hạn khi nghỉ việc là ngày làm việc cuối; khi điều chuyển là ngày hiệu lực điều chuyển, hoặc ngày tạo tác vụ nếu muộn hơn. |
| `DOCUMENT_MAX_SIZE_MB`                   | —                                                        | Dung lượng lớn nhất của một tệp hệ thống nhận: hợp đồng, chứng từ mua hàng, tài liệu đề xuất hoặc phiên bản ngân sách năm. Tệp lớn hơn bị từ chối.                                                                                                                                                                                                                                                                                                                                                                         |
| `SUBSCRIPTION_ADJUSTMENT_DAYS_MONTHLY`   | `Nhắc điều chỉnh gói tháng trước ngày thanh toán`        | Số ngày trước ngày thanh toán kế tiếp của thuê bao trả theo tháng mà IT Admin được nhắc điều chỉnh số seat. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.                                                                                                                                                                                                                                                                                                                                                                       |
| `SUBSCRIPTION_ADJUSTMENT_DAYS_ANNUAL`    | `Nhắc điều chỉnh gói năm trước hạn báo hủy`              | Số ngày trước hạn báo hủy của thuê bao trả theo năm mà IT Admin được nhắc điều chỉnh số seat. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.                                                                                                                                                                                                                                                                                                                                                                                     |
| `SUBSCRIPTION_RED_ALERT_DAYS_ANNUAL`     | `Cảnh báo khẩn gói năm trước hạn báo hủy`                | Số ngày trước hạn báo hủy của thuê bao trả theo năm mà cảnh báo chuyển sang mức khẩn. Kỳ đang chạy giữ giá trị lúc bắt đầu kỳ.                                                                                                                                                                                                                                                                                                                                                                                             |
| `SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS` | —                                                        | Số ngày làm việc, tính từ đầu tháng hoặc từ ngày duyệt mua, để IT Admin nộp hóa đơn mua thêm seat.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `SEAT_PURCHASE_LATE_INVOICE_DAYS`        | —                                                        | Số ngày lịch sau khi tháng mua kết thúc mà hóa đơn mua thêm seat xuất muộn vẫn được nhận vào hạn mức kho chung của tháng.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `DETECTION_THRESHOLD_DAYS`               | `Ngưỡng ngày không dùng của seat`                        | Ba mốc số ngày không dùng, tăng dần, để đánh dấu một seat: theo dõi, xem xét, thu hồi.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `GHOST_SEAT_NEW_ASSIGNMENT_GRACE_DAYS`   | `Số ngày chưa xét seat mới cấp`                          | Số ngày tính từ ngày seat bắt đầu dùng được mà quy tắc phát hiện seat ít dùng bỏ qua seat đó, để người dùng có thời gian bắt đầu.                                                                                                                                                                                                                                                                                                                                                                                          |
| `GHOST_SEAT_DECISION_WORKING_DAYS`       | `Hạn trưởng phòng quyết định seat ít dùng`               | Số ngày làm việc trưởng phòng có để giữ, thu hồi hoặc miễn trừ một seat hệ thống khuyến nghị, tính từ ngày khuyến nghị vào hàng chờ. Quá hạn chỉ có nhắc và cảnh báo cho IT Admin.                                                                                                                                                                                                                                                                                                                                         |
| `GHOST_SEAT_REVOCATION_GRACE_DAYS`       | `Số ngày báo trước khi thu hồi seat ít dùng`             | Số ngày lịch sau khi trưởng phòng quyết thu hồi mà người giữ được báo trước khi IT Admin được thu hồi seat.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `RULE_SCHEDULE_G1_G2`                    | `Lịch chạy quy tắc phát hiện lãng phí (dữ liệu nội bộ)`  | Tần suất chạy các quy tắc phát hiện lãng phí chỉ dùng dữ liệu trong hệ thống (G1, G2).                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `RULE_SCHEDULE_G3_G4`                    | `Lịch chạy quy tắc phát hiện lãng phí (dữ liệu sử dụng)` | Tần suất chạy các quy tắc phát hiện lãng phí dùng dữ liệu sử dụng (G3, G4).                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `K2_INVOICE_VARIANCE_THRESHOLD_PERCENT`  | —                                                        | Mức lệch tối đa (%) giữa số tiền hóa đơn mua thêm seat theo hạn mức kho chung của tháng và số tiền kho dự kiến; lệch hơn thì mở hồ sơ sai lệch.                                                                                                                                                                                                                                                                                                                                                                            |
| `PURCHASE_INVOICE_CONFIRM_WORKING_DAYS`  | —                                                        | Số ngày làm việc sau ngày nộp (không tính ngày nộp) Finance có để ký hoặc trả lại hóa đơn mua hàng trước khi có nhắc quá hạn.                                                                                                                                                                                                                                                                                                                                                                                              |
| `FX_CARD_FEE_BP`                         | —                                                        | Phí giao dịch ngoại tệ của thẻ công ty, tính bằng điểm cơ bản (0–500; 250 = 2,5%), cộng vào số VND quy đổi gợi ý của hóa đơn ngoại tệ.                                                                                                                                                                                                                                                                                                                                                                                     |
| `SHARED_POOL_RESERVE_WARN_PERCENT`       | —                                                        | Cảnh báo khi dự phòng kho dùng chung nhập vào vượt tỉ lệ này của trần ngân sách năm.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `SHARED_POOL_RESERVE_CAP_PERCENT`        | —                                                        | Từ chối dự phòng kho dùng chung nhập vào vượt tỉ lệ này của trần ngân sách năm.                                                                                                                                                                                                                                                                                                                                                                                                                                            |

- `AI_ENABLED`, `AI_PROVIDER_MODE` và 3 khóa `AI_SWITCHES` giữ nguyên (đã tiếng Việt).
- `REVOCATION_DUE_WORKING_DAYS`: nếu trên SHA bắt đầu `hasStandardDeadline` có thêm `ROLE_ENDED` (Đợt 3b) ⟹ câu đầu đổi thành "… khi người dùng trả lại, trưởng phòng báo không cần, quyền hết thời hạn hoặc người giữ thôi giữ vai được cấp quyền theo vai, đếm từ …" (phần còn lại giữ nguyên). Có nguồn khác ngoài các nguồn này ⟹ GAP (d).
- Nhãn `#18` của R2 giữ chữ "ân hạn" vì đó là action dữ liệu cũ; "bỏ chữ Ân hạn" chỉ áp nhãn tham số.
- Sau khi sửa, mọi nhãn vẫn khác nhau (test hiện có kiểm nhãn duy nhất).

### 3.4. R4 — Mô tả OpenAPI

- `personnel/personnel-grounds.dto.ts` `groundsNoteBodySchema.meta({ description: 'Số hoặc mã quyết định / văn bản làm căn cứ (vd. "QĐ nghỉ việc số 12/2026"); không tải văn bản gốc.' })`.
- `budgets/cycle/cycle.dto.ts`: `submissionDeadline` "Hạn chót nộp đề xuất (ngày cuối được nộp; kỳ khóa nhận từ ngày hôm sau)."; `openedAt` "Thời điểm Finance mở kỳ — từ đây các phòng bắt đầu nộp đề xuất."; `available` "Tổng ngân sách được chia cho các phòng ban cộng lại: Trần trừ dự phòng hiệu lực, không nhỏ hơn 0; không chia sẵn cho từng phòng.".
- `pnpm openapi:export` cùng commit.

### 3.5. R5 — Khoảng ngày tối đa 1 năm theo lịch (`D16-AV`)

1. Hàm thuần mới trong `usage/usage-overview/usage-overview.policy.ts`: `lastDayOfYearSpan(from)` = `addDays(oneYearLater(from), -1)`, với `oneYearLater(from)` = cùng tháng–ngày của năm sau; riêng `from` là 29/02 thì `oneYearLater` = 01/03 năm sau. Dùng `addDays` của `core/business-date.ts`; không sửa `core`.
2. `resolveRange`: thay phép so `daysBetween(from, to) + 1 > MAX_RANGE_DAYS` bằng `to > lastDayOfYearSpan(from)`. Vi phạm ⟹ vẫn `RANGE_TOO_LONG` ⟹ 422 `USAGE_OVERVIEW.RANGE_INVALID` (mã không đổi). Áp cho cả overview và chi tiết nhân viên (cùng `resolveRange`).
3. `MAX_RANGE_DAYS = 366` giữ, chỉ còn làm trần số phần tử mảng trong `usage-employee.dto.ts:48,69` (1 năm theo lịch không quá 366 ngày). Không dùng nó trong phép kiểm query nữa.
4. Mô tả dùng chung cho query `from`/`to` (`usage-overview.dto.ts:8-9`, `usage-employee.dto.ts:14`) và lỗi 422 (`usage-overview.controller.ts:57`, `usage-employee.controller.ts:44`): "Khoảng tối đa 1 năm theo lịch: ngày kết thúc không quá ngày bắt đầu cộng 1 năm trừ 1 ngày (bắt đầu 29/02 thì ngày cuối là 28/02 năm sau).". JSDoc `resolveRange` cập nhật theo luật mới.
5. `pnpm openapi:export`; cập nhật căn cứ "366" trong `test/support/api-collection-registry-nested-us1.ts:5,45-57` và `test/support/api-collection-registry-events-us1.ts:19`. Mô tả 422 giữ phần về `VALIDATION_ERROR` và khoảng đảo đầu/cuối hiện có.

## 4. Luật nghiệp vụ — làn S (R9)

**Bối cảnh.** (1) Đổi gói cùng kỳ hiện bị chặn vì hai EXCLUDE (§2.2). (2) Nghiệp vụ cần cho người dùng đổi loại seat trong cùng thuê bao (BACKLOG 108). (3) Không kết thúc `L` lúc mở: IT có thể mất vài ngày mới đổi xong trên hãng; kết thúc sớm làm hụt tiền và sót `L` khỏi danh sách thu hồi (EGM 0.2). (4) Vì vậy trong lúc chờ có hai hàng `L` và `N` cùng người, cùng kỳ, cùng tài khoản ⟹ cần cột mới để EXCLUDE bỏ qua `N` khi chờ, và mọi đường đọc "quyền đang giữ" phải bỏ qua `N` (§4.7).

**Ví dụ một câu:** E giữ "Figma Org – Collab" từ 01/12; ngày 17/12 IT mở tác vụ đổi sang "Org – Full" (cùng kỳ) ⟹ dòng Full bớt 1 seat trống từ 17/12, E vẫn dùng Collab. Ngày 20/12 IT đổi xong trên Figma và bấm hoàn tất ⟹ Collab của E kết thúc 20/12 (tính tiền 01–19/12), Full tính từ 20/12, dòng Collab có thêm 1 seat trống từ 20/12, ngân sách gói Collab còn giữ cho 20–31/12 được trả lại.

### 4.1. Cơ chế giữ seat đích — cột `switch_source_assignment_id` (migration §6)

- `N` của đổi tại chỗ mang `switch_source_assignment_id = L.id`. Hàng khác: `NULL`. Cột **nội bộ**, không ra API (§4.8).
- Hai EXCLUDE **bỏ qua** hàng có `switch_source_assignment_id` khi `granted_on IS NULL` (đang chờ, thất bại hoặc hủy); khi đã cấp, khoảng ngày của hàng đó tính **từ `granted_on`**. Hàng khác giữ nguyên định nghĩa.
- Sức chứa vẫn đếm `N` từ `valid_from` (ngày mở) ⟹ seat đích được giữ.
- Mỗi `L` có tối đa một `N` đang chờ: chỉ mục duy nhất có điều kiện (§6 bước 3).

### 4.2. Mở tác vụ cấp — khi nào là đổi tại chỗ

Áp khi: Request `GRANT`, ghế `PERSONAL`, có `switchFromAssignmentId`, và kỳ đích `target.subscriptionId` thuộc `forwardSubscriptionsHeldFrom(tx, switchFrom, employeeId, today)` (đúng chỗ hiện ném `SWITCH_SAME_SUBSCRIPTION`). Mọi ca khác giữ nguyên luồng hiện có (gồm đổi khác thuê bao — VD-12).

Trong giao dịch mở (sau khóa đích kỳ → dòng → plan, trước `reserveSeat`): `lId = liveSuccessorOf(tx, switchFrom, employeeId)`; `L = AssignmentService.findRecord(lId, tx)` (đọc, không khóa). Kiểm **theo thứ tự 1 → 9**, điều đầu tiên sai quyết định mã; sai ⟹ 409, không ghi gì:

| #   | Phải đúng để tiếp tục                                                                                                               | Nếu sai thì                                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | `plan.provisioningType = 'K2'`                                                                                                      | `SWITCH_SAME_SUBSCRIPTION` `reason = NOT_K2`                                            |
| 2   | `lId` khác `null` và `L.subscriptionId = target.subscriptionId`                                                                     | `SWITCH_SAME_SUBSCRIPTION` `reason = SOURCE_ON_OTHER_PERIOD`                            |
| 3   | Kỳ `S` chưa có kỳ sau ghi trước: `SubscriptionPeriodApi.getPeriods([S], tx)[0].renewedById` rỗng (đọc dưới khóa kỳ đã giữ)          | `SWITCH_SAME_SUBSCRIPTION` `reason = NEXT_PERIOD_RECORDED`                              |
| 4   | Ngày bắt đầu hiệu lực của `L` (`L.grantedOn ?? L.effectiveFrom`) `< today`                                                          | `SWITCH_SAME_SUBSCRIPTION` `reason = SOURCE_NOT_STARTED`                                |
| 5   | `L.roleRight = false` (cờ Đợt 3b; không có trên SHA bắt đầu ⟹ GAP (d), dừng)                                                        | `SWITCH_SAME_SUBSCRIPTION` `reason = ROLE_RIGHT`                                        |
| 6   | `L.isMachineAccount = false`                                                                                                        | `SWITCH_SAME_SUBSCRIPTION` `reason = MACHINE_ACCOUNT`                                   |
| 7   | Kỳ đích đếm `FIXED` (`target.seatCounting = 'FIXED'`)                                                                               | `SWITCH_SAME_SUBSCRIPTION` `reason = MEMBERS_COUNTING`                                  |
| 8   | Body `accountIdentifier` vắng, hoặc `normalizeAccountIdentifier(body) = normalizeAccountIdentifier(L.accountIdentifier)`            | `SWITCH_SAME_SUBSCRIPTION` `reason = ACCOUNT_DIFFERS`                                   |
| 9   | `ProvisioningTaskRepo.findLiveRevocationId(tx, L.id)` (hàm mới, đọc **không khóa**, cùng predicate `lockLiveRevocation`) trả `null` | `SWITCH_SOURCE_BUSY` `reason = REVOCATION_OPEN`, `details.revocationTaskId` = id trả về |

- Kiểm 9 lúc mở để IT khỏi mở tác vụ vô ích; kiểm có hiệu lực là lúc hoàn tất (§4.4).
- Dòng đích khác dòng của `L` luôn đúng vì GH-1 và luật đổi gói đã bảo đảm gói mới khác gói cũ.

### 4.3. Ghi lúc mở

- Như hiện có (`reserveSeat` nhánh `FIXED`: lấy seat trống hoặc mua `TOP_UP` theo `purchase`), khác ba điểm:
  1. Holder dùng `accountIdentifier` của `L`.
  2. `createFromRequest` ghi `switchSourceAssignmentId = L.id` vào `N`.
  3. **Trước khi chèn `N`** (E3): đọc hàng sống khác `L` trên kỳ `S` (`failed_at`, `cancelled_at` rỗng, `valid_until IS NULL OR valid_until > today`) cùng `employee_id` (`kind PERSONAL`, không cờ máy) hoặc cùng `normalized_account_identifier`. Có ⟹ `AssignmentConflictError('OVERLAP' | 'IDENTIFIER_IN_USE', …, conflictingAssignmentId)` (mã sẵn có `LICENSE_ASSIGNMENT.OVERLAP` / `IDENTIFIER_IN_USE`, 422).
- Lỗi trùng chỉ mục `license_assignments_one_pending_switch` (Prisma `P2002`, nhận bằng `isUniqueViolation` theo tên chỉ mục) ⟹ 409 `SWITCH_SOURCE_BUSY` `reason = SWITCH_PENDING`, `details.revocationTaskId: null`; giao dịch rollback.
- Không khóa, không đổi `L`. Không thêm action audit.

### 4.4. Hoàn tất tác vụ cấp có `N.switch_source_assignment_id`

Chèn vào `ProvisioningService.complete`, trong cùng `frame.work`:

1. **`beforeLock`**: với tác vụ mà `task.assignment.switchSourceAssignmentId` khác `null`, `lockPlanSwitchSource` **chỉ** khóa nhân viên `FOR SHARE`, **không** khóa tác vụ `REVOKE` (tránh vòng chờ với lô thu hồi seat ít dùng — `egm/08` Blocker 2). Đổi khác thuê bao giữ nguyên hành vi hiện có.
2. **Đầu bước ghi** (trong `ProvisioningGrantCompletion.write`, trước `markCompleted`): `completedOn = organizationReads.businessToday(now, tx)` một lần; rồi helper mới `InPlaceSwitchCompletion.apply(tx, actor, { task, completedOn })` (tệp `licensing/provisioning/tasks/in-place-switch-completion.service.ts`, provider khai trong `licensing.module.ts`; `ProvisioningGrantCompletion` giữ ≤ 8 dependency bằng cách nhận helper này thay một dependency khác hoặc tách — coder ghi cách chọn vào GAP vùng thường). Helper:
   - **Khóa** (§8.1): `L = AssignmentService.findRecord(N.switchSourceAssignmentId)`; dòng của `L` và `N` qua `SeatLedgerApi.findLineWithPeriodByPlan`; `SeatLedgerApi.lockPeriodsAndLines(tx, [S], [lineL, lineN])` (kỳ rồi hai dòng theo id, một câu); `CatalogApi.lockSeatTarget(tx, { planId })` cho hai plan theo id tăng; `AssignmentRepo.lock(tx, id)` cho `L` và `N` theo id tăng. Không tìm thấy dòng ⟹ lỗi nội bộ (không xảy ra với K2 hợp lệ; ghi GAP nếu gặp).
   - **Kiểm dưới khóa**, với `successorId = liveSuccessorOf(tx, L.id, N.employeeId)`:

     | Ca    | Điều kiện                                                                                              | Xử lý                                                                                                               |
     | ----- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
     | (i)   | `L.validUntil IS NULL`, `successorId = L.id`, `renewedById` của `S` rỗng, `L.isMachineAccount = false` | Đổi tại chỗ (bước 3), sau khi kiểm `REVOKE`                                                                         |
     | (ii)  | `L.validUntil ≤ completedOn` và `successorId IS NULL`                                                  | Cấp thường: bỏ bước 3; kết quả đổi gói hiện có `NOTHING_TO_REVOKE` (vì `L` đã kết thúc hẳn)                         |
     | (iii) | `renewedById` của `S` khác rỗng                                                                        | 409 `SWITCH_SOURCE_CHANGED` `reason = NEXT_PERIOD_RECORDED` (E2)                                                    |
     | (iv)  | `L.isMachineAccount = true` (cờ đổi sau khi mở)                                                        | 409 `SWITCH_SOURCE_CHANGED` `reason = MACHINE_ACCOUNT`                                                              |
     | (v)   | Mọi ca còn lại (`successorId` khác `null` và khác `L.id`; hoặc `L.validUntil > completedOn`)           | 409 `SWITCH_SOURCE_CHANGED` `reason = CARRIED` nếu `successorId` khác `null` và khác `L.id`, không thì `ENDS_LATER` |

     Kiểm theo thứ tự (iii) → (iv) → (i) → (ii) → (v). Ở ca (i): `findLiveRevocationId(tx, L.id)` khác `null` ⟹ 409 `SWITCH_SOURCE_BUSY` `reason = REVOCATION_OPEN` (D4-7, D4-18). Luồng mở `REVOKE` khóa `L` rồi đọc lại (`revocation-opening-query.service.ts:29-33`), nên tác vụ mở sau thấy `L` đã kết thúc.
3. **Đổi tại chỗ (ca i):** `AssignmentEndService.end(tx, actor, { organizationId, assignment: L, until: completedOn, cause: { kind: 'IN_PLACE_SWITCH', grantTaskId: task.id, requestId: task.requestId, newAssignmentId: N.id } })`; audit `LICENSE_ASSIGNMENT.ENDED` `after: { validUntil: completedOn, inPlaceSwitch: { grantTaskId, requestId, newAssignmentId } }` (không có `revocationTaskId`). Rồi phần hoàn tất hiện có: `markCompleted`, `recordGranted(N, completedOn)`. Seat: `FIXED` không ghi sổ seat; seat của `L` ở dòng cũ trống từ `completedOn` theo ngày. Hóa đơn chênh của hãng (`REDUCE` / `TOP_UP`) giữ `QĐ-115j`.
4. **Lưới an toàn (E3):** lỗi `23P01` của `recordGranted(N)` ⟹ 409 `SWITCH_SOURCE_CHANGED` `reason = SUPERSEDED`; giao dịch rollback.
5. **Báo Requests:** `GrantOutcomeFacts` thêm trường tùy chọn `inPlaceSwitch` (§4.5). Có ở ca (i), không có ở ca (ii).

Chữ ký mới (TypeScript, đặt ở tệp đã có):

```ts
// licensing/assignment/assignment-end.service.ts — giữ taskId cho caller thu hồi hiện có
type EndCause =
  | { kind: 'REVOCATION'; taskId: string }
  | { kind: 'IN_PLACE_SWITCH'; grantTaskId: string; requestId: string; newAssignmentId: string };
interface EndInput { organizationId: string; assignment: AssignmentRecord; until: BusinessDate; taskId?: string; cause?: EndCause }
// Có `cause` thì dùng `cause`; không có thì `{ kind: 'REVOCATION', taskId }` như hiện có (caller thu hồi không đổi).

// licensing/public/licensing.types.ts
interface GrantOutcomeFacts { /* … hiện có … */ inPlaceSwitch?: { grantTaskId: string; source: RightChain; endedOn: BusinessDate } }
// `source` = (await LicensingApi.rightChainsOf(tx, [L.id]))[0]

// licensing/provisioning/provisioning-task.repo.ts
findLiveRevocationId(tx: DbTx, assignmentId: string): Promise<string | null>
```

### 4.5. Requests — kết quả và hoàn cam kết gói cũ

`GrantSettlementService.settleOutcomeEffects` → `PlanSwitchRevocationService.afterGrantCompleted(tx, request, grantedOn, now, facts.inPlaceSwitch)`. Có `inPlaceSwitch` ⟹ **trước** nhánh `liveSuccessorOf`:

1. Ghi `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` với trường hiện có `after.mode = 'IN_PLACE'`, `revokedAssignmentId = source.assignmentId`, `revocationTaskId: null`, `addedToExisting: null`, `reason: null`.
2. `SeatReleaseService.afterInPlaceSwitch(tx, { source, endedOn, grantTaskId }, now)`: dùng chung với `afterRevocation` phần `coverageOf({ requestIds: [source.grantRequestId], assignmentIds: source.chainAssignmentIds, grant: { requestId, startDate: grantedStartDate, endDate: grantedEndDate } })` → `give` với `revocationBreakdown({ commitment, coverage, endsOn: endedOn, currentYear })`, bỏ cam kết đã trả lúc điều chuyển (`givenAtTransfer`); `reason: 'REVOKED'`, `reference: 'planSwitchInPlace:<grantTaskId>'` (D4-16) ⟹ chạy lại không trả hai lần. Nhánh K1 của `afterRevocation` không áp (chỉ K2).
3. Trả `{ mode: 'IN_PLACE', revocationTaskId: null, reason: null }`; không mở tác vụ thu hồi; không gửi `PLAN_SWITCH_OLD_PLAN_REVOKING` (thông báo hiện chỉ gửi khi mở / gộp tác vụ thu hồi đổi gói — D4-15).

Ngân sách của Request mới: như hiện có (`releaseOnLateGrant`, `QĐ-127c`).

### 4.6. Thất bại, hủy, nghỉ việc, điều chuyển trong lúc chờ

- `reportFailure`: không đổi (tác vụ `FAILED`, `N` còn giữ seat để thử lại).
- `closeFailed` và mọi đường hủy hiện có: không đổi code — `N` bị `failed_at` / `cancelled_at`, `valid_until = valid_from`, nhả seat dòng đích; `L` không bị chạm.
- Nghỉ việc / điều chuyển: `L` vào danh sách thu hồi như mọi quyền; `N` **không** vào (§4.7); tác vụ cấp đi theo luồng hiện có của Request đang `EXECUTING` (IT kiểm rồi hủy có bằng chứng).
- Gia hạn kỳ `S`: luồng gia hạn không đổi; nếu kỳ sau được ghi trong lúc chờ, hoàn tất trả ca (iii) (E2).

### 4.7. `N` đang chờ trong các đường đọc (E1)

Định nghĩa dùng chung (một chỗ, tệp `licensing/assignment/pending-in-place-switch.ts`): Prisma `where` fragment `NOT_PENDING_IN_PLACE = { NOT: { switchSourceAssignmentId: { not: null }, grantedOn: null, validUntil: null } }` và SQL fragment tương ứng `NOT (a.switch_source_assignment_id IS NOT NULL AND a.granted_on IS NULL AND a.valid_until IS NULL)`.

| Đường đọc (`ff441d1aa`)                                                                                                                              | Xử lý `N` đang chờ                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `revocation-read.repo.ts` `personalSeatsOf` (nghỉ việc, chụp quyền điều chuyển) và các truy vấn `:108-146,176-241`                                   | **Loại**                                                            |
| `RevocationService.open` (`revocation.service.ts:69-95`) — cổng mở thu hồi                                                                           | **Từ chối** như hàng không mở (`AssignmentNotOpenError`)            |
| `rule-seats.repo.ts:43-72` (xét seat ít dùng)                                                                                                        | **Loại**                                                            |
| `assignment.repo.ts` `countHoldingByHolder` (`:256-281`, dự toán baseline `baseline.service.ts:339-359`)                                             | **Loại**                                                            |
| `expiry-queue.repo.ts:37-69`, `expiry-reminder.repo.ts:67-75`, `expiry-renewal-window.repo.ts:35-44`, `expiry-revocation.repo.ts:31-42`              | **Loại**                                                            |
| `subscription-renewal-seat.repo.ts` `countHeldOn`, `seatsNeededFacts`, `seatsNeededFactsByPlan` (`:69-144`), `renewal-seats-needed.service.ts`       | **Loại** (số seat cần cho kỳ sau tính theo quyền thật)              |
| `subscription-renewal-seat.repo.ts` `notEndedBy` (`:37-53`, chặn `SEATS_HAVE_OPEN_TASKS`)                                                            | **Giữ** (để `N` còn tác vụ mở chặn gia hạn khi lọt vào tập chép)    |
| Trigger sức chứa; `assignment.repo.ts:198-253`; `shared-pool-capacity.repo.ts:78-122,130-189,212-241` (chọn dòng còn trống)                          | **Giữ** (giữ seat đích)                                             |
| `my-software.repo.ts`, `dashboard-facts.repo.ts:48-88`, `assignment-department.repo.ts:21-46,71-106`, `revocation-view.service.ts:74-104` (hiển thị) | **Giữ** như mọi cấp đang chờ (đã có cờ chờ cấp)                     |
| `usage-facts.repo.ts`, `assignment-chain.repo.ts` (khớp tài khoản theo cặp người–tài khoản; chuỗi theo `predecessor_id`)                             | Không đổi (kết quả giữ nguyên — `egm/09` M7)                        |
| `assignment.repo.ts:167-194` + `seat-baseline-rows.policy.ts:249-281` (nhập baseline)                                                                | Không đổi; nhập baseline chỉ chạy ở pha khởi tạo, trước mọi Request |

Đường đọc khác lọc `license_assignments` theo người–kỳ hoặc tài khoản mà coder thấy trên SHA bắt đầu ⟹ GAP vùng nhạy cảm, dừng.

### 4.8. Hiển thị (E4)

- `switchSourceAssignmentId` không ra API: `toAssignmentView` / `toAssignmentWire` (`assignment.policy.ts`, `assignment.mapper.ts`) bỏ trường này.
- Ngày cấp: với hàng có `switchSourceAssignmentId`, `grantedOn` của Assignment view và My Software = cột `granted_on` (rỗng khi chờ, `completedOn` sau cấp) thay `effectiveFrom`. Hàng khác giữ nguyên.
- `PlanSwitchOutcome` và enum `planSwitch.outcome` thêm `IN_PLACE`; `access-request-view-facts.service.ts:32` đọc `after.mode = 'IN_PLACE'`. Mô tả OpenAPI của `outcome`: "IN_PLACE: gói mới thay gói cũ ngay trong cùng kỳ thuê bao lúc hoàn tất cấp; không có tác vụ thu hồi.". `pnpm openapi:export`.

## 5. Bảng mã lỗi (làn S)

| Mã                                                 | HTTP | Route (operationId)                                                        | `details`                                                                                                                                                                                                                               | Mới / cũ          |
| -------------------------------------------------- | ---- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`            | 409  | `provisioningTaskGrant`                                                    | `subscriptionId`, `switchFromAssignmentId` (giữ) + **`reason`**: `NOT_K2` \| `SOURCE_ON_OTHER_PERIOD` \| `NEXT_PERIOD_RECORDED` \| `SOURCE_NOT_STARTED` \| `ROLE_RIGHT` \| `MACHINE_ACCOUNT` \| `MEMBERS_COUNTING` \| `ACCOUNT_DIFFERS` | cũ, thêm `reason` |
| `PROVISIONING.SWITCH_SOURCE_BUSY`                  | 409  | `provisioningTaskGrant`, `provisioningTaskComplete`                        | `sourceAssignmentId`, `reason`: `REVOCATION_OPEN` (kèm `revocationTaskId`) \| `SWITCH_PENDING` (`revocationTaskId: null`, chỉ lúc mở)                                                                                                   | mới               |
| `PROVISIONING.SWITCH_SOURCE_CHANGED`               | 409  | `provisioningTaskComplete`                                                 | `sourceAssignmentId`, `reason`: `NEXT_PERIOD_RECORDED` \| `MACHINE_ACCOUNT` \| `CARRIED` \| `ENDS_LATER` \| `SUPERSEDED`                                                                                                                | mới               |
| `LICENSE_ASSIGNMENT.OVERLAP` / `IDENTIFIER_IN_USE` | 422  | `provisioningTaskGrant` (mọi cấp cá nhân K2 gặp `N` đang chờ, §4.3 điểm 3) | `conflictingAssignmentId` = id `N`                                                                                                                                                                                                      | cũ                |

- Khác `ACCESS_REQUEST.SWITCH_SOURCE_BUSY` (Requests) — không gộp.
- **S2 thêm cả ba mã** (dù `SWITCH_SOURCE_CHANGED` chỉ phát ở hoàn tất) cùng: `licensing/public/licensing.errors.ts`, `provisioning.http-errors.ts`, `ApiErrorResponses` + ví dụ ở `provisioning-tasks.controller.ts` (grant `:69-110`, complete `:198-254`), `test/support/openapi-example-route-codes-licensing.ts` (grant), `test/support/openapi-example-route-codes-provisioning-evidence.ts` (complete), bản dịch `src/app/messages/requests-spend.messages.ts` (câu `SWITCH_SAME_SUBSCRIPTION` mới: "Chưa đổi gói tại chỗ được trong cùng thuê bao cho trường hợp này; xem lý do trong chi tiết lỗi." và hai mã mới), `openapi.json`.
- Không route Requests nào trả mã mới.

## 6. Migration (làn S, một migration)

Tên do điều phối ghi ở PLAN "Bắt đầu" (timestamp sau migration cuối trên SHA bắt đầu). Một giao dịch: `BEGIN` → `SET LOCAL lock_timeout = '5s'` → toàn bộ DDL → `COMMIT`:

1. `ALTER TABLE license_assignments ADD COLUMN switch_source_assignment_id uuid NULL`; FK `license_assignments_switch_source_assignment_id_fkey` `REFERENCES license_assignments(id) ON DELETE RESTRICT ON UPDATE CASCADE` (như `predecessor_id`); chỉ mục thường `license_assignments_switch_source_assignment_id_idx`.
2. `CHECK license_assignments_switch_source_check`: `switch_source_assignment_id IS NULL OR (kind = 'PERSONAL' AND source = 'REQUEST' AND subscription_id IS NOT NULL AND switch_source_assignment_id <> id AND (granted_on IS NULL OR granted_on >= valid_from) AND (granted_on IS NULL OR valid_until IS NULL OR valid_until >= granted_on))`. Vế cuối bảo đảm khoảng ngày `[granted_on, valid_until)` của EXCLUDE luôn hợp lệ; hàng thất bại / hủy có `granted_on` rỗng nên không vướng.
3. Chỉ mục duy nhất `license_assignments_one_pending_switch` trên `(switch_source_assignment_id)` `WHERE switch_source_assignment_id IS NOT NULL AND granted_on IS NULL AND valid_until IS NULL`.
4. `CREATE OR REPLACE FUNCTION license_assignment_reject_change()` chép **định nghĩa mới nhất trên SHA bắt đầu** (sau Đợt 3b), chỉ thêm `switch_source_assignment_id` vào bộ cột bất biến; mọi nhánh khác giữ nguyên (diff định nghĩa hàm trong mô tả PR).
5. Dựng lại `license_assignments_personal_no_overlap` **rồi** `license_assignments_identifier_no_overlap` (giữ thứ tự tạo để mã lỗi trả về không đổi), cùng tên, chép định nghĩa mới nhất trên SHA bắt đầu và chỉ đổi hai chỗ:
   - khoảng ngày: `daterange(CASE WHEN switch_source_assignment_id IS NULL THEN valid_from ELSE granted_on END, valid_until, '[)')` — hàng có `switch_source_assignment_id` mà `granted_on` rỗng không bao giờ vào chỉ mục vì điều kiện dưới, nên không có cận dưới rỗng;
   - điều kiện: thêm `AND (switch_source_assignment_id IS NULL OR granted_on IS NOT NULL)` (`identifier_no_overlap` chưa có điều kiện ⟹ `WHERE (switch_source_assignment_id IS NULL OR granted_on IS NOT NULL)`).
6. `prisma/models/licensing.prisma` model `LicenseAssignment`: `switchSourceAssignmentId String? @map("switch_source_assignment_id") @db.Uuid`, quan hệ tự trỏ hai đầu (`onDelete: Restrict, onUpdate: Cascade`), `@@index([switchSourceAssignmentId])`. `AssignmentRecord.switchSourceAssignmentId: string | null`, `grantedOn` đọc từ cột (mapper `assignment-record.mapper.ts`).
7. `AssignmentCarryRepo.carry` không đổi: hàng chép có cột `NULL`.

Không backfill. `create-migration` + `prisma-migration-reviewer`; CI deploy trên DB sạch và `prisma migrate diff` không lệch. Sau merge: thêm vào `scripts/verify/merged-migrations.txt` bằng PR riêng.

## 7. Ví dụ nghiệp vụ (`VD-n`)

**Mặc định R9** (mỗi VD dựng dữ liệu mới, `pretendBusinessToday`): thuê bao Figma kỳ `S` (01/01–31/12/2026, `FIXED`), dòng `D-Collab` (gói "Org – Collab") và `D-Full` (gói "Org – Full"), đều K2, giá 310 000 VND/seat/tháng, IT X phụ trách. E giữ `L` trên `D-Collab` do Request `RQ-A` cấp (tác vụ cấp `COMPLETED`, `granted_on = 01/12/2026`); `RQ-A` có cam kết VND năm 2026 phủ 01/12–31/12, chưa có khoản trả. Request đổi gói `RQ-B` sang "Org – Full" thay cho `L`, đã duyệt (dựng ngay tại biên cấp như AC-11 `plan-switch-provisioning.integration-spec.ts:169-244`). Hôm nay 17/12/2026. Seat trống đọc **theo từng dòng** (`freeToday` của dòng), không dùng tổng thuê bao.

| VD    | Cho                                                                                                                                                                                                                                                                            | Khi                                                                                                                                                                                                                                                                                                                                                              | Thì                                                                                                                                                                                                                                                                                                                        | Mức |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| VD-1  | `D-Full` còn 1 seat trống                                                                                                                                                                                                                                                      | X mở tác vụ cấp `RQ-B`                                                                                                                                                                                                                                                                                                                                           | 201; `N` trên `D-Full`, `valid_from = 17/12`, `granted_on` rỗng, `switch_source_assignment_id = L.id`, tài khoản = của `L`; `L.valid_until` rỗng; `D-Full` trống −1, `D-Collab` không đổi; không tác vụ `REVOKE`; `GET` Assignment của `N`: `grantedOn = null`, không có `switchSourceAssignmentId`                        | I   |
| VD-2  | sau VD-1, hôm nay 20/12                                                                                                                                                                                                                                                        | X hoàn tất tác vụ                                                                                                                                                                                                                                                                                                                                                | 200; `L.valid_until = 20/12`; `N.granted_on = 20/12`; `D-Collab` trống +1 từ 20/12; audit `LICENSE_ASSIGNMENT.ENDED` của `L` có `inPlaceSwitch.grantTaskId`; `PLAN_SWITCH_APPLIED.after.mode = IN_PLACE`; `GET` Request: `planSwitch.outcome = IN_PLACE`; `GET` Assignment `N`: `grantedOn = 20/12`; không tác vụ `REVOKE` | I   |
| VD-3  | `D-Full` hết seat, body có `purchase`                                                                                                                                                                                                                                          | X mở tác vụ                                                                                                                                                                                                                                                                                                                                                      | 201 như VD-1; `task.purchase.kind = POOL_TOP_UP`; `seat_changes` của `D-Full` có `TOP_UP`                                                                                                                                                                                                                                  | I   |
| VD-4  | `RETURN` của `L` mở sau khi `RQ-B` được duyệt                                                                                                                                                                                                                                  | X mở tác vụ                                                                                                                                                                                                                                                                                                                                                      | 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`, `details.revocationTaskId` = id tác vụ đó; không `N`                                                                                                                                                                                                                           | I   |
| VD-5  | (a) `L.valid_from = granted_on = 17/12`; (b) `L` là quyền theo vai (fixture Đợt 3b); (c) kỳ `S` đếm `MEMBERS` (dựng cả kỳ `MEMBERS`, cam kết tháng, ngày thanh toán); (d) body `accountIdentifier` khác tài khoản `L`; (e) gói `RQ-B` là K4                                    | X mở tác vụ                                                                                                                                                                                                                                                                                                                                                      | 409 `SWITCH_SAME_SUBSCRIPTION`, `reason` lần lượt `SOURCE_NOT_STARTED`, `ROLE_RIGHT`, `MEMBERS_COUNTING`, `ACCOUNT_DIFFERS`, `NOT_K2`; không `N`                                                                                                                                                                           | I   |
| VD-6  | sau VD-1, `RETURN` của `L` mở ngày 19/12                                                                                                                                                                                                                                       | 19/12 X hoàn tất tác vụ cấp                                                                                                                                                                                                                                                                                                                                      | 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`; `L`, `N`, tác vụ cấp không đổi                                                                                                                                                                                                                                                 | I   |
| VD-7  | sau VD-1, `RETURN` của `L` mở rồi **hoàn tất** 18/12 (`L.valid_until = 18/12`)                                                                                                                                                                                                 | 19/12 X hoàn tất tác vụ cấp                                                                                                                                                                                                                                                                                                                                      | 200 ca (ii): `N.granted_on = 19/12`, `outcome = NOTHING_TO_REVOKE`; cam kết `RQ-A` chỉ có khoản trả của thu hồi (`revocationTask:<id>`), không có `planSwitchInPlace:*`                                                                                                                                                    | I   |
| VD-8  | sau VD-1                                                                                                                                                                                                                                                                       | X `report-failure` → `close-failed`                                                                                                                                                                                                                                                                                                                              | `N.failed_at` có, `N.valid_until = N.valid_from`; `L` không đổi; `D-Full` trống về như trước VD-1                                                                                                                                                                                                                          | I   |
| VD-10 | sau VD-2                                                                                                                                                                                                                                                                       | `LicensingSeatMonthApi.getSeatsOfMonth` tháng 12/2026 (ngày đọc 02/01/2027)                                                                                                                                                                                                                                                                                      | raw: `L` `heldFrom = 01/12`, `heldUntil = 20/12`; `N` `heldFrom = 20/12`, `heldUntil = null`; sau cắt theo tháng: `L` 19 ngày trên `D-Collab`, `N` 12 ngày trên `D-Full`; tổng 31, không ngày trùng                                                                                                                        | I   |
| VD-11 | sau VD-2                                                                                                                                                                                                                                                                       | đọc `budget_commitment_releases` theo id cam kết `RQ-A`                                                                                                                                                                                                                                                                                                          | đúng một khoản `reason = REVOKED`, `reference = planSwitchInPlace:<id tác vụ cấp>`, `120000` (12 ngày 20–31/12 của 310 000 / 31); gọi lại `SeatReleaseService.afterInPlaceSwitch` cùng dữ kiện không thêm khoản                                                                                                            | I   |
| VD-12 | đổi gói sang gói ở thuê bao khác `S-khác`                                                                                                                                                                                                                                      | X mở rồi hoàn tất                                                                                                                                                                                                                                                                                                                                                | như hiện có: tác vụ `REVOKE` `PLAN_SWITCH` hạn ngày cấp + 2 ngày làm việc; `N.switch_source_assignment_id` rỗng (hồi quy)                                                                                                                                                                                                  | I   |
| VD-13 | `L` đã được chép sang kỳ sau `S′` (gia hạn ghi trước), đích là `S`                                                                                                                                                                                                             | X mở tác vụ                                                                                                                                                                                                                                                                                                                                                      | 409 `SWITCH_SAME_SUBSCRIPTION` `SOURCE_ON_OTHER_PERIOD`                                                                                                                                                                                                                                                                    | I   |
| VD-14 | (a) `S` đã có kỳ sau ghi trước, `L` không được chép (`L.expected_end_date` trước ngày đầu kỳ sau); (b) sau VD-1, kỳ sau của `S` được ghi (`L`, `N` có `expected_end_date` trước ngày đầu kỳ sau nên không vào tập chép); (c) sau VD-1, `L.valid_until` đặt 31/12/2026 bằng SQL | (a) X mở tác vụ; (b), (c) 20/12 X hoàn tất                                                                                                                                                                                                                                                                                                                       | (a) 409 `SWITCH_SAME_SUBSCRIPTION` `NEXT_PERIOD_RECORDED`, không `N`; (b) 409 `SWITCH_SOURCE_CHANGED` `NEXT_PERIOD_RECORDED`; (c) 409 `SWITCH_SOURCE_CHANGED` `ENDS_LATER`; `L`, `N` không đổi                                                                                                                             | I   |
| VD-15 | sau VD-1 (tác vụ `IN_PROGRESS`), E nghỉ việc, chặn từ 18/12 (đường ghi nghỉ việc + bằng chứng khóa tài khoản theo AC-17)                                                                                                                                                       | đợt quét nghỉ việc; rồi IT hủy tác vụ cấp có bằng chứng (`POST /access-requests/{id}/cancellation`)                                                                                                                                                                                                                                                              | sau quét: `L` có đúng một tác vụ `REVOKE` nguồn nghỉ việc; `N` không có tác vụ `REVOKE` và không có trong danh sách thu hồi; `RQ-B` còn `EXECUTING`; sau IT hủy: `N.cancelled_at` có, `D-Full` trống về như trước                                                                                                          | I   |
| VD-16 | bảng sạch                                                                                                                                                                                                                                                                      | SQL trực tiếp: (a) chèn `N` chờ trùng ngày `L` (cùng người, cùng tài khoản); (b) thay `L` bằng hàng `K` cùng người, cùng kỳ, **khác** tài khoản: đặt `granted_on` cho `N` khi `K` còn mở; (c) với hàng cùng tài khoản, **khác** người: đặt `granted_on` cho `N`; (d) chèn `N2` chờ thứ hai cùng `L` (kỳ đủ seat); (e) `UPDATE` đổi `switch_source_assignment_id` | (a) được; (b) `23P01` constraint `license_assignments_personal_no_overlap`; (c) `23P01` constraint `license_assignments_identifier_no_overlap`; (d) `23505` index `license_assignments_one_pending_switch`; (e) `55000` `license_assignments_immutable`                                                                    | D   |
| VD-17 | hai giao dịch                                                                                                                                                                                                                                                                  | lịch §8.2                                                                                                                                                                                                                                                                                                                                                        | không `40P01`; kết quả từng lượt ghi ở §8.2                                                                                                                                                                                                                                                                                | 2C  |
| VD-18 | R5, hôm nay 17/12/2026                                                                                                                                                                                                                                                         | (a) `2026-01-01 → 2026-12-31`; (b) `2026-01-01 → 2027-01-01`; (c) `2027-03-01 → 2028-02-29`; (d) `2028-02-29 → 2029-02-28`; (e) `2028-02-29 → 2029-03-01`; (f) `2025-11-15 → 2026-11-14`; (g) `2025-11-15 → 2026-11-15`                                                                                                                                          | (a) hợp lệ; (b) `RANGE_TOO_LONG`; (c) hợp lệ (366 ngày, có 29/02); (d) hợp lệ; (e) `RANGE_TOO_LONG`; (f) hợp lệ; (g) `RANGE_TOO_LONG` (luật cũ cho qua)                                                                                                                                                                    | U   |
| VD-19 | R5                                                                                                                                                                                                                                                                             | `GET` overview với (b)                                                                                                                                                                                                                                                                                                                                           | 422 `USAGE_OVERVIEW.RANGE_INVALID`, `details.reason = RANGE_TOO_LONG`                                                                                                                                                                                                                                                      | I   |
| VD-20 | R1–R3                                                                                                                                                                                                                                                                          | đọc catalog audit, chữ thông báo, định nghĩa tham số                                                                                                                                                                                                                                                                                                             | đúng chuỗi mới ở §3.1–§3.3; `action`, mã thông báo, khóa tham số không đổi; đủ 33 khóa                                                                                                                                                                                                                                     | U   |
| VD-21 | R4, R9 §4.8                                                                                                                                                                                                                                                                    | đọc `openapi.json`                                                                                                                                                                                                                                                                                                                                               | description mới có ở: schema body chung `groundsNote` (operation nghỉ dài / nghỉ việc / điều chuyển); `budgetCycle*` response `submissionDeadline`, `openedAt`, `available`; `planSwitch.outcome` có enum `IN_PLACE` và mô tả                                                                                              | U   |
| VD-22 | sau VD-1; E có Request cấp thường `RQ-C` đã duyệt cho gói thứ ba trên `S` sau khi `L` thu hồi xong                                                                                                                                                                             | X mở tác vụ cấp `RQ-C`                                                                                                                                                                                                                                                                                                                                           | 422 `LICENSE_ASSIGNMENT.OVERLAP`, `details.conflictingAssignmentId = N.id`; không hàng mới (E3)                                                                                                                                                                                                                            | I   |
| VD-23 | sau VD-1; `RQ-B2` đổi gói khác cũng thay cho `L`, đã duyệt (dựng tại biên cấp), `D-Full` còn seat                                                                                                                                                                              | X mở tác vụ cấp `RQ-B2`                                                                                                                                                                                                                                                                                                                                          | 409 `SWITCH_SOURCE_BUSY` `SWITCH_PENDING`, `revocationTaskId: null`; đúng một `N`; `RQ-B2` không đổi trạng thái                                                                                                                                                                                                            | I   |
| VD-24 | sau VD-1; IT bật cờ tài khoản máy cho `L` (`MachineAccountService.change`)                                                                                                                                                                                                     | 20/12 X hoàn tất                                                                                                                                                                                                                                                                                                                                                 | 409 `SWITCH_SOURCE_CHANGED` `MACHINE_ACCOUNT`; `L`, `N` không đổi                                                                                                                                                                                                                                                          | I   |
| VD-25 | sau VD-1 (`N` đang chờ trên kỳ `S`)                                                                                                                                                                                                                                            | đọc `countHoldingByHolder` / `seatsNeededFacts` của `S`                                                                                                                                                                                                                                                                                                          | chỉ tính `L` (gói Collab), không tính `N`; sức chứa `D-Full` vẫn trừ 1                                                                                                                                                                                                                                                     | I   |

VD-9 của 0.3 bỏ (đường rút của người gửi không hủy được tác vụ đang `IN_PROGRESS`; hủy được kiểm ở VD-15).

## 8. Thứ tự khóa và lịch test 2 connection

### 8.1. Lịch khóa

Tầng dùng (chép từ `docs/rules/database-business.md`): `1` `employees` · `3a` tác vụ cấp · `3b` tác vụ thu hồi · `4` `access_requests` · `6` `subscriptions` (kỳ) · `6c` `subscription_lines` · `7` `plans` · `8` `license_assignments` · `9` `budget_commitments`. Quy tắc chung: khóa từ trên xuống; cần cả 3a và 3b thì 3a trước 3b; chèn hàng mới không chờ khóa.

| Đường                              | Thứ tự                                                                                                                                                                                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mở tác vụ cấp (tại chỗ)            | Như hiện có: nhân viên `FOR SHARE` (1) → claim Request (4) → chèn tác vụ (3a, chèn) → kỳ `S` (6) → dòng đích (6c) → plan đích (7) → chèn `N` (8; FK lấy `FOR KEY SHARE` ngầm trên `L`). `L` chỉ đọc.                                                                   |
| Hoàn tất tác vụ cấp có `N` tại chỗ | Nhân viên `FOR SHARE` (1) → tác vụ cấp (3a) → kỳ `S` (6) → hai dòng một câu theo id (6c) → hai plan `FOR SHARE` theo id (7) → `L`, `N` theo id (8) → kiểm §4.4 bước 2 (đọc `REVOKE` không khóa) → ghi → `reportOutcome`: Request (4) → cam kết (9). **Không** khóa 3b. |
| Hoàn tất đổi khác thuê bao         | Không đổi (`lockPlanSwitchSource` khóa 3b trước 3a như hiện có — giữ nguyên, ngoài phạm vi gói).                                                                                                                                                                       |
| Thất bại / hủy                     | Không đổi.                                                                                                                                                                                                                                                             |

Request (4) bị khóa sau tầng 8 ở `reportOutcome` — cách hoàn tất hiện có. Các caller đã kiểm cùng khóa Request của một Request `GRANT` đang có tác vụ cấp đều khóa tác vụ cấp (3a) trước: rút (`withdrawal-preconditions.service.ts:67-70`), IT hủy do nghỉ việc / điều chuyển (`departure-cancellation.service.ts:79-82`, `beneficiary-gone-cancellation.service.ts`). VD-17 (b) kiểm đường rút; VD-17 (c) kiểm đường thu hồi theo lô.

### 8.2. Lịch 2 connection (VD-17)

Dùng helper chờ khóa của Đợt 3b (`readLockWaits` / `waitForLockShape`, D3b SPEC §12.2, §13.1, §15 — có sau khi Đợt 3b merge): `holder` giữ khóa hàng thật trên session riêng; observer riêng; mỗi request HTTP khởi động trước khi poll; xác nhận **cạnh chờ theo PID** (`pg_blocking_pids`); một deadline 2 500 ms; `ROLLBACK` `holder` trong `finally`; đợi cả hai HTTP xong rồi mới kiểm hàng. Không thêm điểm móc vào mã sản phẩm.

- **(a) hoàn tất ‖ mở `RETURN` trên `L`.** `holder` khóa hàng kỳ `S` `FOR UPDATE`. Lượt 1: gửi hoàn tất (cạnh chờ: hoàn tất → `holder` ở kỳ `S`); gửi mở `RETURN` (cạnh chờ: `RETURN` → `holder` ở kỳ `S`); nhả ⟹ hoàn tất 200, `RETURN` 409 `RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE` `details.reason = NOT_OPEN`. Lượt 2 (dữ liệu mới): đảo thứ tự gửi ⟹ `RETURN` 201, hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`.
- **(b) hoàn tất ‖ người gửi rút `RQ-B`.** `holder` khóa hàng tác vụ cấp `FOR UPDATE`. Lượt 1: gửi rút trước, rồi hoàn tất ⟹ rút 409 `ACCESS_REQUEST.WITHDRAWAL_AFTER_DECISION`, hoàn tất 200. Lượt 2: hoàn tất trước, rồi rút ⟹ hoàn tất 200, rút 409 `ACCESS_REQUEST.GRANT_COMPLETED`. Cả hai lượt: đúng một lần đổi (`L.valid_until = completedOn`).
- **(c) hoàn tất ‖ lô thu hồi seat ít dùng có `L`.** Lô gồm một seat khác đứng trước `L` theo `compareSeatLockOrder` trên cùng kỳ `S`, và `L`. `holder` khóa hàng kỳ `S`. Lượt 1: gửi lô (cạnh chờ: lô → `holder` ở `S`), rồi gửi hoàn tất (cạnh chờ: hoàn tất → `holder` ở `S`); nhả ⟹ lô xong (có tác vụ `REVOKE` cho `L`), hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`. Lượt 2 (dữ liệu mới): đảo thứ tự gửi ⟹ hoàn tất 200; lô gặp `L` đã kết thúc và xử lý theo luật hiện có của lô — coder ghi kết quả quan sát được vào GAP (c) để điều phối duyệt. Cả hai lượt: không `40P01`.

## 9. Đột biến bắt buộc (`MUT-n`, CI; nhánh `mut/d4-<n>` từ SHA xanh cuối, xóa sau khi ghi link)

| MUT    | Đột biến                                                                                 | VD phải đỏ (assertion)                                 |
| ------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| MUT-1  | Hoàn tất bỏ kiểm `REVOKE` sống                                                           | VD-6 (200 thay 409)                                    |
| MUT-2  | Hoàn tất không kết thúc `L`                                                              | VD-2 (409 `SUPERSEDED` hoặc lỗi thay 200)              |
| MUT-3  | Kết thúc `L` ở ngày mở tác vụ thay `completedOn`                                         | VD-10 (`L` 16 ngày thay 19)                            |
| MUT-5  | `afterInPlaceSwitch` không được gọi                                                      | VD-11 (không có khoản trả)                             |
| MUT-6  | Hoàn tất coi ca (v) như ca (i)                                                           | VD-14 (c) (khác 409 `ENDS_LATER`)                      |
| MUT-8  | Migration bỏ vế `granted_on IS NOT NULL` khỏi điều kiện `personal_no_overlap` (miễn mãi) | VD-16 (b) (không lỗi thay `23P01` đúng tên constraint) |
| MUT-12 | `personalSeatsOf` bỏ lọc `N` đang chờ                                                    | VD-15 (`N` có tác vụ `REVOKE` / trong danh sách)       |
| MUT-13 | Bỏ kiểm E3 (§4.3 điểm 3)                                                                 | VD-22 (201 thay 422)                                   |
| MUT-10 | R5 quay lại `daysBetween(from, to) + 1 > 366`                                            | VD-18 (b), (g) (`ok: true`)                            |
| MUT-11 | R5 lấy mốc 28/02 cho `from` = 29/02 rồi trừ 1 ngày                                       | VD-18 (d) (`RANGE_TOO_LONG` thay hợp lệ)               |

MUT-4, MUT-7, MUT-9 của 0.3 bỏ (E5: VD-2, VD-5 (b), VD-14 (a) đã bắt). Giữ số cũ để đối chiếu.

## 10. Kiểm, dừng

- Mỗi VD ≥ 1 test, tên bắt đầu bằng mã VD; không sửa kỳ vọng VD. Luật GAP: `PROMPT-CODER-LUAT-CUNG.md`.
- Test cũ đổi kỳ vọng chỉ khi SPEC đổi đúng hành vi; thân commit ghi `SPEC <mục>: <cũ> ⟹ <mới>`. Đã biết: AC-11 (`plan-switch-provisioning.integration-spec.ts:169-244`, 409 ⟹ 201 theo VD-1) và `provisioning-switch-same-sub.service.spec.ts` (thêm `reason`) — sửa **cùng mốc CI** S2; hai kỳ vọng `2025-11-15 → 2026-11-15` (R5, T5).
- Đường đọc ngoài bảng §4.7 ⟹ GAP vùng nhạy cảm, dừng.
- Migration: `create-migration` + `prisma-migration-reviewer`; mô tả PR có diff định nghĩa `license_assignment_reject_change()` và hai EXCLUDE cũ / mới.

## 11. Sau merge (điều phối)

- Tài liệu API cho FE (`Docs/Figma UI-UX/API-Integration/changes/`): R4 description; R5 "tối đa 1 năm theo lịch"; việc FE ở §1; R9: đổi gói cùng thuê bao nay được (đổi lúc hoàn tất), `details.reason` mới của `SWITCH_SAME_SUBSCRIPTION`, mã `SWITCH_SOURCE_BUSY`, `SWITCH_SOURCE_CHANGED`, `planSwitch.outcome = IN_PLACE`, `grantedOn` rỗng khi quyền mới đang chờ.
- Docs: QĐ mới thay `QĐ-127e` (đổi tại chỗ lúc hoàn tất), sửa câu "chưa hỗ trợ" ở `QĐ-115j`.

## 12. Quyết định

| D     | Nội dung                                                                                | Trạng thái                                                                 |
| ----- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| D4-1  | BE chỉ sửa mô tả; FE ghi "Hạn chót nộp đề xuất" + "Mở nhận đề xuất lúc …"               | Owner `D16-AU`                                                             |
| D4-2  | Dịch toàn bộ mô tả tham số sang tiếng Việt                                              | Owner `D16-AU` (bảng §3.3)                                                 |
| D4-3  | "seat" mọi nơi trong chữ thông báo                                                      | Owner `D16-AU` (§3.2 #20; nhãn tham số mới cũng dùng "seat")               |
| D4-4  | Khoảng ngày tối đa 1 năm theo lịch                                                      | Owner `D16-AV`                                                             |
| D4-5  | Seed usage Claude ở Đợt 7                                                               | Owner `D16-AU`                                                             |
| D4-6  | BUG-09 dời Đợt 6                                                                        | Owner `D16-AU`                                                             |
| D4-7  | `L` có tác vụ thu hồi khác (mọi nguồn) ⟹ chặn 409                                       | Owner `D16-AU`; áp ở mở (báo sớm) và hoàn tất (có hiệu lực)                |
| D4-8  | Thất bại / hủy ⟹ mở lại `L`                                                             | Bỏ theo `D16-AW`                                                           |
| D4-9  | Gỡ `SWITCH_SAME_SUBSCRIPTION`                                                           | Thay bằng D4-13                                                            |
| D4-10 | Làn T Bảo (sau Đợt 3 làn B), làn S Neon (sau Đợt 3b)                                    | Owner `D16-AU`                                                             |
| D4-11 | Giữ seat đích bằng hàng chờ `N` + cột `switch_source_assignment_id`                     | Owner A (`D16-AY`)                                                         |
| D4-12 | Chỉ kỳ `FIXED`; `MEMBERS` từ chối                                                       | Owner A (`D16-AY`)                                                         |
| D4-13 | Giữ mã `SWITCH_SAME_SUBSCRIPTION` + `details.reason`                                    | Owner A (`D16-AY`)                                                         |
| D4-14 | Hoàn tất khi `L` đã đổi ⟹ 409 `SWITCH_SOURCE_CHANGED`, IT đóng tác vụ                   | Owner A (`D16-AY`)                                                         |
| D4-15 | Không thêm thông báo                                                                    | Owner A (`D16-AY`)                                                         |
| D4-16 | Hoàn cam kết lý do `REVOKED`, tham chiếu `planSwitchInPlace:<task>`                     | Owner A (`D16-AY`)                                                         |
| D4-17 | `L` bắt đầu hôm nay / chưa bắt đầu ⟹ từ chối lúc mở (ngày = `granted_on ?? valid_from`) | Owner A (`D16-AY`); gộp hai lý do thành `SOURCE_NOT_STARTED` (`D16-AZ` E5) |
| D4-18 | `REVOKE` sống lúc hoàn tất ⟹ 409                                                        | Owner A (`D16-AY`)                                                         |
| D4-19 | Tài khoản = của `L`                                                                     | Owner A (`D16-AY`)                                                         |
| E1    | `N` đang chờ không tính là quyền đang giữ (§4.7)                                        | Owner A (`D16-AZ`)                                                         |
| E2    | Hoàn tất kiểm lại kỳ sau ⟹ 409                                                          | Owner A (`D16-AZ`)                                                         |
| E3    | Từ chối cấp khác cùng người–kỳ / tài khoản khi `N` chờ + lưới an toàn                   | Owner A (`D16-AZ`)                                                         |
| E4    | Ngày cấp hiển thị của hàng đổi tại chỗ = `granted_on`                                   | Owner A (`D16-AZ`)                                                         |
| E5    | Gộp lý do "chưa bắt đầu"; bỏ MUT-4, MUT-7, MUT-9                                        | Owner A (`D16-AZ`)                                                         |

## 13. Đối chiếu EGM

| Điểm EGM 0.3                                                                           | Xử lý ở 0.4                                                             |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 08-B1, 09-B1, 09-B2, 09-M7, 11-M1, 12-M1: `N` chờ lọt vào tập quyền đang giữ / dự toán | §4.7 (E1), VD-15, VD-25, MUT-12                                         |
| 08-B2, 09-M6: vòng chờ với lô thu hồi; 13-B3, 14-M5: ghi chú 3b→3a chưa quyết          | §4.4 bước 1 (không khóa 3b khi tại chỗ), §8.1, VD-17 (c)                |
| 08-B3, 09-B3: gia hạn không chặn hết                                                   | §4.2 #3, §4.4 ca (iii) (E2), VD-14                                      |
| 12-B1, 08-M1: grant thường chen vào ⟹ `23P01`                                          | §4.3 điểm 3, §4.4 bước 4 (E3), VD-22, MUT-13                            |
| 10-B1: S2 mở mà chưa hoàn tất được                                                     | PLAN: S2 gộp mở + hoàn tất + mã lỗi một mốc CI                          |
| 14-B1, 10-B2, 08-M3, 09-M4: cột lọt ra wire, fixture                                   | §4.8, PLAN S1 allowlist                                                 |
| 10-B3, 09-B4, 08-M4: VD-9 / VD-17 trái luật rút, mã `RETURN`                           | VD-9 bỏ; §8.2 mã thật                                                   |
| 10-B4: ngày cấp hiển thị                                                               | §4.8 (E4), VD-1, VD-2                                                   |
| 10-B5, 14-M4: lịch 2 connection không chứng minh cạnh chờ                              | §8.2 helper D3b, cạnh PID                                               |
| 10-B6, 09-M4: migration tệp model, giao dịch, FK                                       | §6                                                                      |
| 08-M2, 09-M3: cờ máy đổi trong lúc chờ, ngày bắt đầu                                   | §4.2 #4, §4.4 ca (iv), VD-24                                            |
| 13-B1, 13-B2, 09-M1, 09-M2, 14-M2, 14-M3: chữ ký, `L` hai nghĩa, `completedOn`, helper | §0, §4.4 khối chữ ký, §4.5                                              |
| 10-M1, 14-M6: `SWITCH_PENDING` thiếu VD HTTP, lý do thiếu VD                           | VD-23, VD-5 (e)                                                         |
| 10-M2, 14-M7: allowlist S2–S3, mã lỗi cùng mốc                                         | §5 "S2 thêm cả ba mã", PLAN                                             |
| 14-M8: `mode` / `outcome`                                                              | §2.2, §4.5 bước 1, §4.8                                                 |
| 13-M2, 14-M1: ký hiệu trùng                                                            | `R` ⟹ `N`, `L1/L2` ⟹ `D-Collab/D-Full`, `S2` ⟹ `S-khác`, Mức `R` ⟹ `2C` |
| 10-M3, 10-M4, 10-M5, 10-M6, 08-Minor 1: fixture VD-5 / 10 / 11 / 15 / 16               | §7                                                                      |
| 11-M2, 11-M3: bớt lý do và MUT                                                         | E5                                                                      |
| 09-Minor 2, 10-Minor 1, 08-Minor 2: R3 mô tả điều chuyển, R4 `available`, 33 khóa      | §2.1, §3.3, §3.4                                                        |

Điểm EGM 0.2: §13 của bản 0.3 (lịch sử git).

## 14. Lịch sử

| Bản | Ngày  | Thay đổi                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | 17/12 | Bản đầu (R1–R5, R9 đóng `L` lúc mở, không migration)                                                                                                                                                                                                                                                                                                                                                           |
| 0.2 | 17/12 | Owner chốt D4-1 → D4-10 (`D16-AU`, `D16-AV`); EGM 7 vòng ⟹ chưa giao code; Owner chọn hướng C (`D16-AW`)                                                                                                                                                                                                                                                                                                       |
| 0.3 | 17/12 | R9 theo hướng C: giữ seat bằng hàng chờ, đổi lúc hoàn tất, migration cột `switch_source_assignment_id`; R1–R5 sửa theo EGM; Owner chọn A cho D4-11 → D4-19 (`D16-AY`); EGM 7 vòng (`egm/08` → `egm/14`) ⟹ chưa giao code                                                                                                                                                                                       |
| 0.4 | 17/12 | Sửa theo EGM 0.3 và `D16-AZ` (E1–E5): `N` chờ không tính là quyền đang giữ, kiểm kỳ sau lúc hoàn tất, chặn cấp chen, ngày cấp hiển thị; hoàn tất không khóa 3b; chữ ký hàm; migration đủ chỉ dẫn; VD/MUT viết lại; ký hiệu mới                                                                                                                                                                                 |
| 0.5 | 17/12 | §15 sửa theo readiness `egm/15`: E3 tách hai phép kiểm; một mốc CI cho mọi hành vi R9; helper hoàn tất thay `OrganizationReadApi`, dùng `RevocationViewService`; ca dòng đích không phục vụ (`TARGET_NOT_SERVING`); VD-17 thứ tự waiter + lượt lô có `REVOKE(L)`; E4 kiểu và allowlist; hoàn cam kết nguồn không Request; fixture VD-5 (e), VD-14, VD-15, VD-16 (b), VD-24; thêm VD-26 → VD-28, MUT-14, MUT-15 |
| 0.6 | 17/12 | §16 sửa theo readiness `egm/16`: luồng ghi lúc mở (holder một lần, E3 trước `reserveSeat`), dữ kiện tác vụ có `switchSourceAssignmentId`, chữ ký `prepare`, lịch VD-17 (c) ba lượt bắt khóa 3b, VD-26 gọi thẳng cổng, thứ tự `lockSeatTarget`, VD-14/15/16/27/28 ghim fixture                                                                                                                                  |
| 0.7 | 17/12 | §17 theo readiness `egm/17`: thứ tự phân loại → kiểm §4.2 → holder bằng tài khoản `L`; helper dùng `AssignmentRepo`; barrier VD-17 loại `PID₁`; VD-14 (b) gia hạn hợp lệ; `completedOn` giữ mọi chỗ dùng ngày nghiệp vụ; PLAN S2–S4                                                                                                                                                                            |
| 0.8 | 17/12 | §18 theo readiness `egm/18`: D4-20 (miền tài khoản `L`, chờ Owner), fixture gia hạn VD-14 (b), fixture unit `MEMBERS`, hai mốc thời gian VD-17                                                                                                                                                                                                                                                                 |
| 0.9 | 17/12 | §19 theo readiness `egm/19` (không Blocker): fixture VD-29, fixture unit cấp có mua seat, `accountIdentifier` rỗng khi đổi tại chỗ                                                                                                                                                                                                                                                                             |
| 1.5 | 21/12 | §24 giao làn S trên `8e28d5dc8` theo readiness `egm/28`: bộ giao, fixture vai VD-32, cổng khóa Request qua `GrantRequestGate` (không thêm dependency/mã lỗi), lịch VD-30(c)/MUT-19, hai đồng hồ VD-34, allowlist một bản, giữ hành vi #282, migration/recovery, hợp đồng lỗi + wire, roster MUT                                                                                                                |

## 15. Sửa 0.5 sau readiness 0.4 (`egm/15`; mục này thắng mọi mục trên)

### 15.1. E3 — hai phép kiểm tách biệt (Blocker 1; thay §4.3 điểm 3 và lỗi trùng chỉ mục)

Cả hai chạy **dưới khóa kỳ `S` đã giữ, trước `reserveSeat`** (lỗi sức chứa / mua seat không che mã):

1. **Mở đổi tại chỗ** (sau 9 kiểm §4.2): tìm `N` đang chờ có `switch_source_assignment_id = L.id` ⟹ có ⟹ 409 `SWITCH_SOURCE_BUSY` `reason = SWITCH_PENDING`, `revocationTaskId: null`. Rồi tìm hàng sống khác `L` trên `S` cùng `employee_id` (`PERSONAL`, không cờ máy) hoặc cùng tài khoản chuẩn hóa của `L` ⟹ có ⟹ như điểm 2. Chỉ mục duy nhất giữ làm lưới an toàn: `P2002` nhận bằng `isUniqueViolation` khi `meta.target` chứa tên `license_assignments_one_pending_switch` **hoặc** cột `switch_source_assignment_id` ⟹ cùng 409 `SWITCH_PENDING`.
2. **Mở cấp cá nhân K2 thường** (không phải đổi tại chỗ): tìm `N` đang chờ trên `S` cùng `employee_id` của holder sẽ ghi ⟹ `AssignmentConflictError('OVERLAP', …, conflictingAssignmentId = N.id)`; không có thì tìm `N` đang chờ trên `S` cùng tài khoản chuẩn hóa của holder sẽ ghi ⟹ `IDENTIFIER_IN_USE`. Kiểm `OVERLAP` trước `IDENTIFIER_IN_USE`; nhiều hàng khớp ⟹ lấy `id` nhỏ nhất. Hàng sống thường khác đã do EXCLUDE chặn như hiện có.

MUT-13 = bỏ phép kiểm điểm 2 (đường cấp thường) ⟹ VD-22 đỏ.

### 15.2. Một mốc CI cho mọi hành vi R9 (Blocker 2; thay PLAN S2/S3)

- E1 (§4.7) và cổng mở thu hồi trực tiếp trên `N` vào **cùng mốc CI** với mở / hoàn tất. Không chạy CI giữa S2 và S3; mốc xanh chung sau S3 (PLAN 0.5).
- Bảng §4.7 thêm dòng: `assignment.repo.ts` `personalHoldingsIn` (`:442-458`, dữ kiện quyền đang giữ cho `PolicyCrossCheckService`, `policy-cross-check.service.ts:132`) ⟹ **Loại**.
- VD-26 (I): sau VD-1, IT gọi mở thu hồi trực tiếp trên `N` (`LicensingApi.openRevocation` qua route trả lại / đường thu hồi bất kỳ có sẵn tới `RevocationService.open`) ⟹ từ chối như hàng không mở (`LICENSE_ASSIGNMENT.NOT_OPEN` hoặc mã route tương ứng `RETURN_REQUEST.ASSIGNMENT_NOT_RETURNABLE` `NOT_OPEN` nếu đi route trả lại); `N` không có tác vụ `REVOKE`.

### 15.3. Đường gọi helper hoàn tất (Blocker 3; thay §4.4 bước 2 phần gọi và khối chữ ký `source`)

- `InPlaceSwitchCompletion` (`licensing/provisioning/tasks/in-place-switch-completion.service.ts`) **thay `OrganizationReadApi`** trong constructor `ProvisioningGrantCompletion` (giữ 8 dependency). Helper tự nhận `OrganizationReadApi`.
- Chữ ký: `prepare(tx, actor, { task, now }): Promise<{ completedOn: BusinessDate; inPlaceSwitch: InPlaceSwitchFacts | null }>`. Mọi tác vụ cấp đều gọi `prepare`; tác vụ không có `switchSourceAssignmentId` chỉ nhận `{ completedOn, inPlaceSwitch: null }` (thay lời gọi `businessToday` hiện có, `provisioning-grant-completion.service.ts:94`).
- Helper dùng `RevocationViewService.liveSuccessorOf(tx, L.id, N.employeeId)` và `RevocationViewService.rightChainsOf(tx, [L.id])` (nội bộ Licensing; **không** gọi facade `LicensingApi`).
- Đọc dưới khóa: giá trị trả về của `AssignmentRepo.lock(tx, id)` cho `L` và `N` là bản dùng để kiểm; `null` (không tìm thấy) ⟹ `AssignmentNotFoundError`. `task.requestId` khác `null` (tác vụ cấp đổi gói luôn có Request; `null` ⟹ lỗi nội bộ) và được thu hẹp thành `string` trước khi ghi `cause`.
- `markCompleted(tx, id, appUserId, evidence, now)` giữ timestamp `now` như hiện có; `completedOn` chỉ dùng cho `until` của `L` và `recordGranted(N, completedOn)`.

### 15.4. Dòng đích không còn phục vụ lúc hoàn tất (Major 1; bổ sung §4.4 bước 2)

- Khóa: sau `SeatLedgerApi.lockPeriodsAndLines(tx, [S], [lineL, lineN])` (kỳ rồi hai dòng theo id), gọi `CatalogApi.lockSeatTarget(tx, { subscriptionId: S, planId: N.planId, servingOn: completedOn })` rồi `lockSeatTarget(tx, { subscriptionId: S, planId: L.planId, servingOn: completedOn })` theo thứ tự `planId` tăng (khóa lại kỳ / dòng trong cùng giao dịch là an toàn).
- Ca mới (vi), kiểm **sau** (iii) và **trước** (iv): `lockSeatTarget` cho plan của `N` trả `subscriptionLineId = null` (dòng không phục vụ ngày `completedOn` theo `isLineServingOn`: kỳ không `ACTIVE`, ngoài khoảng kỳ, sổ chưa mở, dòng đã đóng) ⟹ 409 `SWITCH_SOURCE_CHANGED` `reason = TARGET_NOT_SERVING` (cùng cách xử lý D4-14: IT đóng tác vụ, người dùng gửi Request mới). Thêm `TARGET_NOT_SERVING` vào §5.
- VD-27 (I): sau VD-1, đặt `D-Full.closed_on = 18/12` bằng SQL (kỳ chưa có kỳ sau); 20/12 X hoàn tất ⟹ 409 `SWITCH_SOURCE_CHANGED` `TARGET_NOT_SERVING`; `L`, `N` không đổi.

### 15.5. VD-17 — thứ tự waiter và lượt lô (Major 2; thay §8.2)

Quy trình chung mỗi lượt: `holder` giữ khóa; gửi request thứ nhất; chờ tới khi thấy **cạnh** `PID₁ → holder` (`readLockWaits`/`waitForLockShape`); rồi mới gửi request thứ hai; chờ cạnh `PID₂ → holder` **hoặc** `PID₂ → PID₁` (cả hai đều xác nhận thứ hai xếp sau thứ nhất trên cùng khóa); nhả `holder`; deadline chung 2 500 ms; `finally` rollback và đợi hai HTTP. Nếu helper Đợt 3b chưa đo được cạnh `PID₂ → PID₁`, được mở rộng `test/support/lock-wait.ts` (thêm vào allowlist S4).

- (a), (b): như §8.2 (khóa kỳ `S` / khóa tác vụ cấp), kết quả như §8.2.
- (c) lượt 1 — **lô thắng, dựng tình huống deadlock cũ:** fixture: `L` có khuyến nghị seat ít dùng đã quyết thu hồi nhưng **chưa** mở tác vụ; lô gồm seat `A` (đứng trước `L` theo `compareSeatLockOrder`) và `L`. `holder` khóa kỳ `S`. Gửi lô (cạnh lô → holder), rồi gửi hoàn tất (cạnh hoàn tất → holder hoặc → lô). Nhả ⟹ lô 200 (tạo `REVOKE(A)`, `REVOKE(L)`), hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`. Không `40P01`. (Với hoàn tất **cũ** khóa 3b trước, lượt này không tạo được deadlock vì `REVOKE(L)` chưa có trước barrier; lượt 2 dưới đây là lượt bắt lỗi khóa 3b.)
- (c) lượt 2 — **có `REVOKE(L)` sống trước barrier:** fixture: `L` có tác vụ `REVOKE` nguồn `RETURN` `QUEUED` (mở sau khi mở `N`); lô gồm `A` và `L` (lô thêm lý do vào tác vụ có sẵn của `L`, phải khóa lại tác vụ đó sau khi giữ kỳ). `holder` khóa kỳ `S`. Gửi hoàn tất trước (với code mới: chờ ở `S`; nếu code còn khóa `REVOKE(L)` trước ⟹ đang giữ tác vụ đó khi chờ `S`), rồi gửi lô. Nhả ⟹ không `40P01`; hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`; lô theo luật hiện có (thêm lý do vào `REVOKE(L)`). Đây là ca bắt việc khóa 3b (MUT-14).
- (c) lượt 3 — **hoàn tất thắng:** fixture không có `REVOKE(L)`; gửi hoàn tất trước, rồi lô. Nhả ⟹ hoàn tất 200; lô 409 `GHOST_SEAT.SEAT_NOT_REVOCABLE` (cổng thấy `L` đã kết thúc) và **rollback cả lô** (không có `REVOKE(A)`).
- MUT-14 (2C): giữ khóa `REVOKE(L)` trong `beforeLock` cho tác vụ tại chỗ (hành vi cũ) ⟹ VD-17 (c) lượt 2 đỏ (`40P01` hoặc quá deadline).

### 15.6. E4 — kiểu và allowlist (Major 3; bổ sung §4.8, PLAN S2)

- `AssignmentRecord.grantedOn: BusinessDate | null` đọc từ cột `granted_on` (mapper); `AssignmentView = Omit<AssignmentRecord, 'switchSourceAssignmentId'> & { … }` (`licensing.types.ts:12-46`); `toAssignmentView` bỏ trường một lần.
- My Software: `my-software.repo.ts` select thêm `grantedOn`, `switchSourceAssignmentId`; `my-software.service.ts` áp E4. Allowlist S2 thêm `my-software.repo.ts`, `my-software.service.spec.ts`, `assignment.policy.spec.ts`.
- VD-1 và VD-2 assert thêm My Software của E theo `N.id`: `grantedOn = null` (VD-1), `= 20/12` (VD-2).

### 15.7. Hoàn cam kết (Major 4; thay §4.5 bước 2 phần đầu vào, VD-11)

- `coverageOf(tx, { requestIds: source.grantRequestId === null ? [] : [source.grantRequestId], assignmentIds: source.chainAssignmentIds, grant: { requestId: source.grantRequestId, startDate: source.grantedStartDate, endDate: source.grantedEndDate } })` — như `afterRevocation`.
- VD-11 viết lại: cam kết 2026 của `RQ-A` (gói Collab, 310 000/tháng) và của `RQ-B` (gói Full, 620 000/tháng), id khác nhau. Sau VD-2: cam kết `RQ-A` có đúng một khoản `REVOKED`, `planSwitchInPlace:<id tác vụ cấp>`, `120000`; cam kết `RQ-B` không có khoản `REVOKED` (chỉ khoản trả của cấp muộn theo luật hiện có). Gọi lại `afterInPlaceSwitch` cùng dữ kiện không thêm khoản.
- VD-28 (I): như VD-11 nhưng trước khi mở `N`, E đã điều chuyển phòng và cam kết `RQ-A` đã được trả lúc điều chuyển (`TRANSFER_EFFECTIVE` cho `L`) ⟹ sau hoàn tất **không** có khoản `planSwitchInPlace:*` cho `RQ-A` (`givenAtTransfer`). MUT-15: bỏ `givenAtTransfer` trong `afterInPlaceSwitch` ⟹ VD-28 đỏ.

### 15.8. Fixture VD (Major 5)

- **VD-5 (e)** chuyển thành unit (U): `ProvisioningReplacementService` với `SeatTarget` tổng hợp `provisioningType = 'K4'` ⟹ `NOT_K2`. Không dựng HTTP (Catalog không cho dòng K4 trong kỳ K2).
- **VD-14 (b):** dựng trước khi mở `N`: kỳ `S` (01/01–31/12/2026), kỳ sau `S′` bắt đầu 01/01/2027 với hai dòng Collab, Full đủ seat; `L.expected_end_date = 31/12/2026`, `RQ-B` có hạn tới 31/12/2026 ⟹ `N.expected_end_date = 31/12/2026`; sau VD-1, ghi kết quả gia hạn `S` (không chép `L`, `N`) ⟹ thành công; 20/12 hoàn tất ⟹ 409 `NEXT_PERIOD_RECORDED`.
- **`CARRIED`** (VD-14 (d), I, SQL): sau VD-1, chèn hàng `L′` `RENEWAL_CARRY` `predecessor_id = L.id` trên kỳ khác, `valid_until` rỗng, và giữ `renewedById` của `S` rỗng ⟹ hoàn tất 409 `SWITCH_SOURCE_CHANGED` `CARRIED`.
- **VD-24:** E là IT Admin (vai IT, đủ điều kiện bật cờ máy theo `machine-account.policy.ts:29-40`); X là IT Admin khác phụ trách thuê bao. Bật cờ cho `L` bằng route của `MachineAccountService` (assert 2xx) rồi mới hoàn tất.

### 15.9. VD-15, MUT-12 (Major 6; thay VD-15)

- Đường thao tác: ghi nghỉ việc E (chặn từ 18/12); `GET` chi tiết hồ sơ nghỉ việc ⟹ danh sách quyền cần thu hồi có `L`, **không** có `N`; `POST /offboarding-cases/{id}/revocations` với tập chọn = `[L]` và `ACCOUNT_LOCK_EVIDENCE` (AC-17) ⟹ 200, đúng một `REVOKE` trên `L`; rồi IT hủy tác vụ cấp có bằng chứng (`POST /access-requests/{id}/cancellation`) ⟹ `N.cancelled_at` có.
- MUT-12 (bỏ lọc `N` ở `personalSeatsOf`) đỏ ở assertion danh sách chi tiết (có `N`).

### 15.10. VD-16 (b) (Major 7; thay VD-16 (b) và MUT-8)

- Fixture riêng: `L` (người E, tài khoản `a@`) kết thúc 10/12; `N` chờ (`switch_source = L.id`, tài khoản `a@`, `valid_from = 05/12`); `K` cùng E, cùng kỳ, tài khoản `b@`, `valid_from = 11/12`, đang mở. SQL: `UPDATE N SET granted_on = 12/12` ⟹ `23P01`, constraint `license_assignments_personal_no_overlap`.
- MUT-8: thay cụm `(switch_source_assignment_id IS NULL OR granted_on IS NOT NULL)` của `personal_no_overlap` bằng `switch_source_assignment_id IS NULL` ⟹ VD-16 (b) cập nhật thành công (assert cả SQLSTATE và tên constraint ⟹ đỏ).

### 15.11. Chỉnh chữ (Minor)

- §2.2: mở cấp ghi Assignment **trước** `insertAndClaim` (tác vụ chèn sau, `provisioning-grant-writer.service.ts:57-95`); `markCompleted(tx, id, appUserId, evidence, now)` (`provisioning-task.repo.ts:221`); `SeatReleaseRepo.coverageOf(tx, …)`.
- §5 bảng: `SWITCH_SOURCE_CHANGED` thêm `reason = TARGET_NOT_SERVING`.
- §9: thêm MUT-14, MUT-15 (trên).

## 16. Sửa 0.6 sau readiness 0.5 (`egm/16`; mục này thắng §15 và mọi mục trên)

### 16.1. Luồng ghi lúc mở và E3 (Blocker 1; thay §4.3 và §15.1 phần vị trí)

- Thứ tự trong `ProvisioningGrantWriter.write` khi có đổi tại chỗ hoặc cấp cá nhân K2: khóa đích (kỳ → dòng → plan) → **dựng holder một lần** (`holderOf`, tách khỏi `createGrantAssignment`) → kiểm §4.2 (nếu đổi tại chỗ) → kiểm E3 (§15.1, dùng holder vừa dựng) → `reserveSeat` → `createGrantAssignment` **với chính holder đó** → `insertAndClaim`.
- Predicate "hàng sống" của E3 = predicate §4.3 điểm 3: `failed_at`, `cancelled_at` rỗng, `valid_until IS NULL OR valid_until > today`, trên kỳ `S`.
- `conflictingAssignmentId` (§5 dòng `OVERLAP` / `IDENTIFIER_IN_USE`) = id của hàng **thực sự chặn** (`N` đang chờ ở cấp thường; ở đổi tại chỗ có thể là hàng sống khác `L`); nhiều hàng ⟹ id nhỏ nhất.
- Matcher lưới an toàn: `isUniqueViolation(error, 'license_assignments_one_pending_switch', 'switch_source_assignment_id')` (`unique-violation.ts:4-9`, dò cả metadata lồng).
- Allowlist S2 thêm `licensing/assignment/assignment.repo.ts` (`NewAssignment`, `insert` ghi cột mới; hai truy vấn E3).

### 16.2. Dữ kiện hoàn tất (Blocker 2; bổ sung §15.3)

- `ProvisioningTaskRecord.assignment` thêm `switchSourceAssignmentId: string | null`: sửa `provisioning-task.types.ts` (kiểu), `ASSIGNMENT_SELECT` và `toRecord` (`provisioning-task.repo.ts` / mapper tương ứng). Allowlist S2 thêm `provisioning/provisioning-task.types.ts` và tệp mapper tác vụ.
- Chữ ký chốt: `InPlaceSwitchCompletion.prepare(tx, actor, { task, now, organizationId }): Promise<{ completedOn: BusinessDate; inPlaceSwitch: InPlaceSwitchFacts | null }>`; `organizationId` lấy từ context của `ProvisioningGrantCompletion.write`. Helper kết thúc `L` **đúng một lần** (ca i) rồi trả `inPlaceSwitch`; ca (ii) trả `null`; ca từ chối ném lỗi. `write` chuyển `inPlaceSwitch` vào `reportOutcome` chỉ khi khác `null`.

### 16.3. VD-17 (c) — lịch chốt (Blocker 3; thay §15.5 phần (c) và §8.2)

Helper chờ khóa Đợt 3b, gọi với `excludePids` = PID `holder` và observer, `testKey = null`; `test/support/lock-wait.ts` thuộc allowlist S4.

- **(a), (b):** như §8.2, mỗi lượt gửi request thứ hai chỉ sau khi thấy cạnh `PID₁ → holder`; chấp nhận cạnh `PID₂ → holder` hoặc `PID₂ → PID₁`.
- **(c) lượt 1 — lô thắng, không có `REVOKE(L)` trước:** khuyến nghị seat ít dùng của `A` và `L` ở trạng thái `AWAITING_DECISION` (hoặc `RETURNED_TO_HEAD`), trưởng phòng quyết thu hồi cả lô. `holder` khóa kỳ `S`. Gửi lô, chờ cạnh lô → `holder`; gửi hoàn tất, chờ cạnh hoàn tất → `holder` hoặc → lô. Nhả ⟹ lô 2xx (có `REVOKE(A)`, `REVOKE(L)`), hoàn tất 409 `SWITCH_SOURCE_BUSY` `REVOCATION_OPEN`.
- **(c) lượt 2 — bắt khóa 3b (MUT-14):** fixture: `L` có `REVOKE` nguồn `RETURN` `QUEUED` mở sau `N`; khuyến nghị `A`, `L` như lượt 1. `holder` khóa kỳ `S`. **Gửi lô trước** (lô tới khóa `S` qua seat `A`; cạnh lô → `holder`), rồi gửi hoàn tất (code đúng: cạnh hoàn tất → `holder`/lô ở `S`, không giữ 3b). Nhả ⟹ lô lấy `S`, xử lý `A`, rồi khóa `REVOKE(L)` để thêm lý do — không bị chặn ⟹ lô 2xx; hoàn tất 409 `SWITCH_SOURCE_BUSY`; không `40P01`, xong trong deadline. MUT-14 (hoàn tất giữ `REVOKE(L)` trước khi chờ `S`) ⟹ lô chờ 3b do hoàn tất giữ, hoàn tất chờ `S` do lô giữ ⟹ `40P01` hoặc quá deadline ⟹ đỏ.
- **(c) lượt 3 — hoàn tất thắng:** không có `REVOKE(L)`; gửi hoàn tất trước, rồi lô. Nhả ⟹ hoàn tất 200; lô 409 `GHOST_SEAT.SEAT_NOT_REVOCABLE` và rollback cả lô (không có `REVOKE(A)`).

### 16.4. VD-26 — gọi thẳng cổng (Major 1; thay §15.2 VD-26)

Integration test gọi trực tiếp `LicensingApi.openRevocation` trong `TransactionRunner` (mẫu `commitment-release-ledger-rule.integration-spec.ts:101-109`) trên `N` đang chờ ⟹ `AssignmentNotOpenError`; không có `REVOKE(N)`. VD-26 thuộc S3.

### 16.5. Khóa và kiểm dòng đích (Major 2; thay §15.4 câu thứ tự, §4.4 bước 2 lời gọi `lockSeatTarget`, §8.1)

- Sau `lockPeriodsAndLines(tx, [S], [lineL, lineN])`: gọi `CatalogApi.lockSeatTarget(tx, { subscriptionId: S, planId, servingOn: completedOn })` cho hai plan **theo `planId` tăng**; giữ kết quả theo plan.
- Kết quả cho plan của `N`: `null`, hoặc `planId` khác plan hỏi (fallback plan chính khi thiếu dòng) ⟹ lỗi nội bộ (không xảy ra với K2 hợp lệ). Đúng plan nhưng `subscriptionLineId = null` ⟹ 409 `TARGET_NOT_SERVING`.
- §8.1 dòng hoàn tất: … kỳ `S` (6) → hai dòng một câu (6c) → `lockSeatTarget` hai plan theo `planId` tăng (6/6c khóa lại, 7) → `L`, `N` theo id (8) → …
- VD-27: SQL `UPDATE subscription_lines SET closed_on = '2026-12-18', closed_reason = 'ENDED'` cho `D-Full`.

### 16.6. VD-15 (Major 3; thay §15.9)

- Ghi nghỉ việc E với `BLOCK_NOW` ở ngày nghiệp vụ 18/12 (AC-17); xác nhận E `TERMINATED`.
- `GET /api/v1/offboarding-cases/{id}/rights` ⟹ tập `assignmentId` = `[L.id]` (MUT-12 đỏ tại đây).
- `POST /api/v1/offboarding-cases/{id}/revocations` với `[L.id]` và `ACCOUNT_LOCK_EVIDENCE` ⟹ 200, đúng một `REVOKE` trên `L`.
- Trước khi hủy: `RQ-B` còn `EXECUTING`, `N` còn giữ seat. `POST /api/v1/access-requests/{id}/cancellation` với `cause: 'BENEFICIARY_LEFT'` và tệp `CANCELLATION_EVIDENCE` riêng ⟹ `N.cancelled_at` có, `D-Full` trống về như trước.

### 16.7. VD-28 (Major 4; thay §15.7 VD-28)

- Chuyển phòng E có hiệu lực **15/12/2026**, ghi **trước khi dựng `RQ-B`**. Cam kết 2026 của `RQ-A` tháng 12 = 310 000, chưa có khoản áp dụng trước đó.
- Sau hiệu lực: đúng một khoản `TRANSFER_EFFECTIVE` `170000` (17 ngày 15–31/12), `reason_text = transfer:<transferId>:assignment:<L.id>`; tháng 12 còn giữ `140000`.
- Dựng `RQ-B`, mở (17/12) và hoàn tất (20/12) ⟹ cam kết `RQ-A` **không** thêm khoản nào. MUT-15 (bỏ `givenAtTransfer`) ⟹ thêm khoản `REVOKED` `120000` trên cam kết đó ⟹ đỏ.

### 16.8. Fixture gia hạn và SQL (Major 5)

- **VD-14 (b):** trước khi mở `N` chỉ chuẩn bị **dữ liệu đầu vào** của kỳ sau (chưa ghi kỳ sau — kỳ sau đã ghi sẽ chặn mở theo §4.2 #3). Sau VD-1: đặt ngày nghiệp vụ tới `adjustment.point` của `S`; gọi route ghi kết quả gia hạn hiện có (`renewal-record.service.ts` / `renewal-outcome.service.ts`) với `nextPeriod.lines` gồm hai mục theo **id dòng kỳ cũ** (`D-Collab`, `D-Full`), số lượng hợp lệ; assert 2xx, `S.renewedById` có, không có hàng chép của `L`, `N`; rồi 20/12 hoàn tất ⟹ 409 `NEXT_PERIOD_RECORDED`.
- **VD-16 (c):** fixture riêng như §15.10: `L` (E, `a@`) kết thúc 10/12; `N` chờ (`switch_source = L.id`, `a@`, `valid_from = 05/12`); `K` **người khác**, cùng kỳ, cùng tài khoản chuẩn hóa `a@`, `valid_from = 11/12`, đang mở (assert chèn `K` thành công). `UPDATE N SET granted_on = 12/12` ⟹ `23P01` constraint `license_assignments_identifier_no_overlap`.

### 16.9. Minor

- §8.1 dòng mở tác vụ cấp: nhân viên `FOR SHARE` (1) → claim Request (4) → kỳ `S` (6) → dòng đích (6c) → plan đích (7) → chèn `N` (8; FK `FOR KEY SHARE` trên `L`) → chèn tác vụ cấp (`insertAndClaim`, 3a chèn, không chờ khóa).
- `markCompleted` dùng `now`; `completedOn` chỉ cho `until` của `L` và `recordGranted`.

## 17. Sửa 0.7 sau readiness 0.6 (`egm/17`; mục này thắng §16, §15 và mọi mục trên)

### 17.1. Thứ tự ghi lúc mở (Blocker; thay §16.1 gạch đầu)

Trong `ProvisioningGrantWriter.write`: khóa đích (kỳ → dòng → plan) → **phân loại** (đổi tại chỗ hay không, §4.2 điều kiện áp) → nếu đổi tại chỗ: chạy 9 kiểm §4.2 **trên body gốc** (kiểm 8 so `body.accountIdentifier` với tài khoản `L`) → **dựng holder một lần**: đổi tại chỗ ⟹ `accountIdentifier = L.accountIdentifier` (D4-19, bỏ qua mặc định email công việc); cấp thường ⟹ như hiện có (`holderOf`) → E3 (§15.1) → `reserveSeat` → `createGrantAssignment` với chính holder đó → `insertAndClaim`. Quy tắc tài khoản của `L` ở §4.3 điểm 1 giữ nguyên.

VD-1 bổ sung: email công việc của E (`e.work@`) **khác** tài khoản của `L` (`e.figma@`) ⟹ `N` ghi `e.figma@`.

### 17.2. Dependency của helper hoàn tất (Major 1; thay §15.3 câu `AssignmentService.findRecord`)

`InPlaceSwitchCompletion` dùng `AssignmentRepo` cho cả đọc trước khóa (`find(L.id, tx)`) lẫn khóa và đọc lại (`lock(tx, id)`); không dùng `AssignmentService.findRecord`. Dependency: `AssignmentRepo`, `AssignmentEndService`, `RevocationViewService`, `ProvisioningTaskRepo`, `SeatLedgerApi`, `CatalogApi`, `SubscriptionPeriodApi`, `OrganizationReadApi` (≤ 8).

### 17.3. Barrier thứ hai của VD-17 (Major 2; bổ sung §16.3)

- Lần poll thứ hai gọi helper với `excludePids = [observer, holder, PID₁]`, chấp nhận cạnh có `blockedBy` chứa `holder` hoặc `PID₁`.
- (c): `A` đứng trước `L` theo `compareSeatLockOrder` (kiểm trong test trước barrier); `expectedEndDate` của `A` và `L` là `null` (để lô tới cổng thu hồi, không rẽ `LEFT_TO_EXPIRE`).

### 17.4. VD-14 (b) — gia hạn hợp lệ (Major 3; thay §16.8 VD-14 (b), §15.8 VD-14 (b))

- Thêm hai quyền còn hiệu lực qua ngày gia hạn: `P` (người F) trên `D-Collab`, `Q` (người G) trên `D-Full`, `expected_end_date` rỗng.
- Ngày ghi gia hạn: 19/12 (sau mở 17/12, trước hoàn tất 20/12). Gửi `lines` và `nextPeriod.lines` theo id dòng kỳ cũ với mục tiêu dương của từng dòng (`D-Collab`: 1, `D-Full`: 1 — đúng số quyền chép `P`, `Q`).
- Assert 2xx, `S.renewedById` có, hàng chép chỉ có `P′`, `Q′` (không có của `L`, `N`); 20/12 hoàn tất ⟹ 409 `NEXT_PERIOD_RECORDED`.

### 17.5. Dùng `completedOn` (Major 4; thay §15.3 gạch cuối và §16.9 gạch cuối)

`markCompleted` dùng `now` (timestamp). Mọi chỗ dùng ngày nghiệp vụ hiện có giữ nguyên `completedOn` (vd. `reportOutcome` `grantedOn: completedOn`, `recordGranted`); chỗ dùng mới: `until` của `L`, `servingOn` khi kiểm dòng đích (§16.5), `endedOn` của `inPlaceSwitch`.

### 17.6. PLAN

- S3 được bổ sung VD-26 vào `test/integration/licensing/plan-switch-in-place.integration-spec.ts` (tệp do S2 tạo).
- S4 cột tệp: `test/support/lock-wait.ts`.
- S2: `ProvisioningTaskRecord`, `ASSIGNMENT_SELECT`, `toRecord` đều ở `provisioning/provisioning-task.types.ts`; `findLiveRevocationId` ở `provisioning/provisioning-task.repo.ts`.

## 18. Sửa 0.8 sau readiness 0.7 (`egm/18`; thắng §17 và mọi mục trên)

### 18.1. Tài khoản của `L` không còn thuộc miền công ty (Blocker) — **Owner chọn A (D4-20, `D16-BA`)**

Đổi tại chỗ dùng tài khoản của `L` (§17.1). Nếu miền tài khoản đó không còn trong danh sách miền công ty hiện tại, `chooseAccount` (`provisioning.policy.ts:134`) sẽ từ chối `PROVISIONING.PERSONAL_ACCOUNT`.

- **Đề xuất A:** không kiểm lại miền cho đổi tại chỗ — dùng nguyên tài khoản đã cấp của `L` (cùng tài khoản trên hãng, chỉ đổi gói); vẫn chạy các kiểm người hưởng của `ProvisioningHolderService.personal` (đã nghỉ, chưa bắt đầu, hết hợp đồng, IT tự cấp `selfExecuted`).
- **B:** kiểm lại miền như cấp mới ⟹ 409 `PROVISIONING.PERSONAL_ACCOUNT`; người dùng phải đổi tài khoản trên hãng trước.

Cả hai: `provisioning.dto.ts` (allowlist S2) sửa mô tả `accountIdentifier`: "Bỏ trống: cấp thường dùng email công việc; đổi tại chỗ dùng tài khoản của quyền cũ. Gửi kèm khi đổi tại chỗ phải trùng tài khoản của quyền cũ." VD-29 (I): `L` có tài khoản `e@old-domain.vn` (miền không còn trong danh sách miền công ty); X mở tác vụ đổi tại chỗ ⟹ 201, `N` ghi `e@old-domain.vn`; cùng fixture nhưng E đã nghỉ việc ⟹ lỗi người hưởng hiện có (`PROVISIONING.BENEFICIARY_DEPARTED`). Holder đổi tại chỗ không gọi `chooseAccount` (bỏ kiểm miền), giữ các kiểm người hưởng còn lại của `personal`.

### 18.2. VD-14 (b) — fixture gia hạn (Major 1; thay §17.4 phần ngày và route)

Route một bước `POST /api/v1/subscription-renewals` với `outcome: 'AS_DECIDED'`. Kỳ `S` gói năm có `adjustment.point ≤ 19/12/2026 ≤ deadline`; kỳ sau `S′` bắt đầu 01/01/2027. Mỗi dòng cũ (`D-Collab`, `D-Full`) có 2 seat (đủ dựng `P`, `Q` và mở `N`). `L.expected_end_date = N.expected_end_date = 31/12/2026`. Gửi `lines` / `nextPeriod.lines` = 1 + 1; chỉ chép `P′`, `Q′`.

### 18.3. Fixture unit `MEMBERS` (Major 2)

PLAN S2 thêm `provisioning/tasks/provisioning-grant-members.service.spec.ts`: thêm mock hai phép đọc E3 trả không xung đột; giữ assertion `recordMember` chạy trước `createFromRequest`.

### 18.4. VD-17 mốc thời gian (Minor)

Hai mốc riêng: barrier (thấy đủ cạnh chờ) ≤ 2 500 ms tính tới lúc bắt đầu nhả `holder`; sau `ROLLBACK`, chờ hai HTTP xong ≤ 10 000 ms. Giữ assertion 2xx/409 (MUT-14 đỏ nếu một request lỗi `40P01` hoặc quá mốc).

## 19. Sửa 0.9 sau readiness 0.8 (`egm/19`; thắng §18 và mọi mục trên)

### 19.1. VD-29 — fixture (Major 1; thay §18.1 câu VD-29)

Trong `test/integration/licensing/plan-switch-in-place.integration-spec.ts`:

- (a) Thành công: `L` có tài khoản `e@old-domain.vn`; miền `old-domain.vn` **không** có trong danh sách miền công ty (assert trước); body mở tác vụ **bỏ hẳn** `accountIdentifier` ⟹ 201, `N.account_identifier = e@old-domain.vn`.
- (b) Từ chối: fixture riêng; dựng `RQ-B` ở `AWAITING_EXECUTION` (chưa mở tác vụ), rồi đặt E `TERMINATED` theo mẫu AC-17 (`provisioning-grant-http.integration-spec.ts:342`); X mở tác vụ ⟹ 409 `PROVISIONING.BENEFICIARY_DEPARTED`; không có `N`. Không dùng lại `RQ-B` đã cấp.

### 19.2. Fixture unit cấp có mua seat (Major 2)

PLAN S2 thêm `provisioning/tasks/provisioning-grant-take-seat.service.spec.ts`: bổ sung dữ kiện kỳ `FIXED`, tài khoản holder, mock hai phép đọc E3 trả không xung đột; giữ assertion `buyForItems`, `notifySeatsBought`, lỗi thiếu dòng thuê bao.

### 19.3. `accountIdentifier` rỗng (Minor; bổ sung §4.2 #8, §18.1 mô tả)

Đổi tại chỗ: "vắng" = **không có trường** trong body. Gửi `""` hoặc toàn khoảng trắng ⟹ so sau chuẩn hóa với tài khoản `L` ⟹ khác ⟹ 409 `SWITCH_SAME_SUBSCRIPTION` `reason = ACCOUNT_DIFFERS`. Cấp thường giữ hành vi hiện có (`chooseAccount` coi rỗng như vắng). Mô tả OpenAPI `accountIdentifier` (`provisioning.dto.ts`) ghi cả hai hành vi. VD-5 (d) thêm biến thể body `accountIdentifier: ""` ⟹ 409 `ACCOUNT_DIFFERS`.

## 20. Sửa 1.0 sau readiness prompt (`egm/21`; thắng §19 và mọi mục trên)

### 20.1. Số khóa tham số (Blocker 1; thay §2.1 "33 khóa", VD-20 phần tham số, PLAN T3 "đủ 33 khóa")

Tập khóa = **tập khóa trên SHA bắt đầu của làn T**. Đợt 1c pha 2 thêm `CEILING_AI_TRUSTED` (nhãn, mô tả đã tiếng Việt) ⟹ khi 1c đã merge là **34 khóa**; `CEILING_AI_TRUSTED` **giữ nguyên** nhãn và mô tả (như các khóa AI ở §3.3). VD-20 kiểm: mọi khóa trong bảng §3.3 đúng chuỗi mới, các khóa còn lại giữ nguyên, tổng số khóa bằng số khóa trên SHA bắt đầu. Khóa chưa được §3.3 (kể cả câu "giữ nguyên" cho `AI_ENABLED`, `AI_PROVIDER_MODE`, 3 khóa `AI_SWITCHES`) hoặc §20.1 quy định ⟹ GAP (d).

### 20.2. Tệp test VD-21 phần R4 (Blocker 2; bổ sung PLAN T4)

Tệp mới `test/http/platform/openapi-descriptions-d4.http-spec.ts` (theo mẫu `openapi-read-wording.http-spec.ts`: dựng tài liệu bằng `createOpenApiDocument` qua `createHttpContractApp`), assertion theo operation + đường dẫn schema/property. Phần R9 `IN_PLACE` của VD-21 vẫn ở `plan-switch-in-place.integration-spec.ts` (làn S).

### 20.3. Chạy MUT (Major 1; bổ sung §9)

Push nhánh `mut/d4-<n>` **không** tự chạy CI: sau push chạy `gh workflow run ci.yml --ref mut/d4-<n>`; chỉ ghi nhận khi assertion của VD đích ở cột "VD phải đỏ" đỏ (đọc log job, ghi tên test).

### 20.4. `GET /license-assignments` (Blocker `egm/22`; bổ sung bảng §4.7) — **Owner chọn Giữ (`D17-B`)**

Thêm dòng vào bảng §4.7: `assignment-list.service.ts` `list` → `AssignmentRepo.page` (lọc `subscriptionId`, `planId`, `employeeId`, `source`, `kind`, `holdingOn`) ⟹ **Giữ** — `N` đang chờ hiện như mọi quyền đang chờ cấp khác, kể cả khi lọc `holdingOn` (`HOLDING` không loại hàng chờ); wire theo §4.8 (`grantedOn` rỗng khi chờ, không có `switchSourceAssignmentId`). Không sửa `assignment.repo.ts` `page` / `HOLDING`.

## 21. Sửa 1.1 — đủ đường đọc `N` đang chờ (`egm/23`; Owner chốt `D17-C`; thắng §20 và mọi mục trên)

Nguyên tắc: `N` đang chờ xử lý **như mọi quyền đang chờ cấp khác**, trừ chỗ một người bị tính **hai lần** cho cùng một quyền (L + N) hoặc `N` có thể thành quyền nguồn. Bảng này bổ sung và sửa bảng §4.7 (+ §20.4); số dòng tra trên `06e7f3370`. Đường đọc nào khác lọc `license_assignments` theo người–kỳ / tài khoản ngoài §4.7 + §20.4 + bảng này ⟹ GAP vùng nhạy cảm, dừng (giữ §4.7 câu cuối).

### 21.1. Đổi hành vi (Loại `N`, dùng `NOT_PENDING_IN_PLACE` ở cả trang và tổng)

| Đường đọc                                                                                                                                                                                                                                 | Quyết định                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assignment.repo.ts` `pageHeldOfPlans` (`:327-350`; caller `similar-seats.service.ts`, `group-need-preconditions.service.ts`, `group-submission-facts.service.ts`, `plan-switch-facts.service.ts` qua `LicensingApi.getSeatsHeldInPlans`) | **Loại** (`D17-C` a) — `N` không thành quyền nguồn đổi gói, không tính đôi khi duyệt / yêu cầu nhóm                                                                                           |
| `assignment.repo.ts` `openHolders` (`:372-380`; `employee-import-review-queue.service.ts`)                                                                                                                                                | **Loại** (`D17-C` f)                                                                                                                                                                          |
| `revocation-read.repo.ts` `heldPage` (`:108-146`) ⟹ `revocation-view.service.ts` `heldSoftwareOf` / `LicensingApi.pageHeldSoftwareOf` (thành viên phòng, người giữ thiết bị)                                                              | **Loại** (`D17-C` g) — **sửa** §4.7: bỏ `revocation-view.service.ts:74-104` khỏi dòng "hiển thị — Giữ"; dòng `revocation-read.repo.ts … :108-146` giữ **Loại**. Không đổi kiểu `HeldSoftware` |

### 21.2. Giữ (không đổi code) — ghi rõ để coder không dừng

| Đường đọc                                                                                                                                                                                                                                                                                            | Lý do                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `open-grant-task.repo.ts` `heldSeatsOfRequests` (`:179-223`; hóa đơn kỳ thiếu, kế hoạch hóa đơn, `year-start-commitments-batch.service.ts`)                                                                                                                                                          | **Giữ** (`D17-C` b, tiền): như mọi cấp đang chờ; cam kết `RQ-A` được trả khi hoàn tất (§4.5/§15.7, `currentYear` lúc hoàn tất). Thêm **VD-30** |
| `provisioning-task.repo.ts` `findOpenGrantTasksForItems`, `countPendingGrantTasksOfPlan` (`:575-621`; `seat-purchase-route.service.ts`)                                                                                                                                                              | **Giữ**: tác vụ của `N` là tác vụ `GRANT` mở như mọi cấp đang chờ                                                                              |
| `saas-issue-facts.repo.ts` (`:68-134`), `saas-issue.service.ts`, `saas-issue-sweep.service.ts`                                                                                                                                                                                                       | **Giữ**: báo sự cố trên quyền có tác vụ cấp chưa xong đã là tính năng hiện có (`grantTaskId`)                                                  |
| `assignment.repo.ts` `subscriptionIdsHolding` (`:288-296`), `holdingOfPlans` (`:300-319`)                                                                                                                                                                                                            | **Giữ**: sức chứa kỳ; chặn dừng ứng dụng / gói khi còn tác vụ cấp mở                                                                           |
| `provisioning-task.repo.ts` `findGrantOf`, `lockGrantOfRequest`, `findGrantRefOfRequest`, `lockGrantsOfRequests`, trang tác vụ (`:47-77,153-165,325-385,540-568`); `open-grant-task.repo.ts:97-168`; `open-requests.service.ts`; `provisioning-department-use.repo.ts`; `saas-issue.repo.ts:377-405` | **Giữ**: đọc / khóa tác vụ, cần cho hủy / thất bại §4.6                                                                                        |
| Guard DB `20261023110000_time_limited_staff_open_assignment_end`                                                                                                                                                                                                                                     | Không đổi kết quả: lúc `N` chờ thì `L` vẫn mở nên `EXISTS` đã đúng                                                                             |

### 21.3. Không áp dụng cho `N` (phạm vi tự loại) — không đổi code

`countHoldersOfPlans` (chỉ gói K1); `ownedServiceAccounts`, `migration-preflight.repo.ts` (chỉ `SERVICE`); `assignment-seat-month.repo.ts` (`seatHeldRange` đã bỏ hàng `REQUEST` chưa cấp; `standalone…` lọc `subscriptionId = null`); `open-grant-task.repo.ts:240-424` (chuỗi / ghế K1); `provisioning-k1-checklist.*` (K1); `revocation-read.repo.ts` `terminatingOf`, `listTransferIdsWithFailedRevocation` (cần `REVOKE` hoàn tất / đóng thất bại); `dashboard-facts.repo.ts:197-262` (tính theo `REVOKE`; kết thúc `L` tại chỗ không tạo dòng thu hồi); `assignment-facts.repo.ts` + cổng trả / gia hạn (`GRANT_NOT_COMPLETED`), mở thu hồi hết hạn (qua `RevocationService.open`, §4.7); `device-activation.repo.ts`, `shared-pool-capacity.repo.ts:247-280` (K4); guard Cost Center / lô khóa (lịch sử, K4); `assignment-carry.repo.ts` (§6 bước 7; `takeBack` theo `predecessor_id`); SQL trong migration cũ (chạy một lần, không backfill).

### 21.4. VD-30 (tiền, integration, `plan-switch-in-place.integration-spec.ts`)

Như VD-11 nhưng `N` mở ngày 30/12 năm Y và chưa hoàn tất khi chạy lô cam kết đầu năm Y+1: (a) sau lô 01/01 ⟹ cả `RQ-A` (giữ `L`) và `RQ-B` (giữ `N` qua tác vụ cấp mở) đều có cam kết năm Y+1 như luật hiện có; (b) hoàn tất ngày 05/01 Y+1 ⟹ cam kết Y+1 của `RQ-A` có đúng một khoản `REVOKED` `planSwitchInPlace:<id tác vụ cấp>`; cam kết Y+1 của `RQ-B` không có khoản `REVOKED`. Số tiền tính theo `revocationBreakdown` hiện có (test lấy kỳ vọng từ bảng giá fixture, ghi công thức trong tên test).

### 21.5. PLAN / MUT

- S3 thêm tệp: `licensing/assignment/assignment.repo.ts` (`pageHeldOfPlans`, `openHolders` — tệp đã trong S3), `licensing/provisioning/revocation-read.repo.ts` (`heldPage` — tệp đã trong S3). Test S3 thêm VD-31: `N` đang chờ ⟹ không có trong `getSeatsHeldInPlans`, `openHolders`, `pageHeldSoftwareOf`; sau hoàn tất có. VD-30 vào S3.
- **MUT-16:** bỏ lọc `N` ở `pageHeldOfPlans` ⟹ VD-31 đỏ.

### 21.6. Sửa 1.2 sau `egm/24` (thay §21.4 phần fixture và §21.5 VD-31)

- **VD-30 fixture:** kỳ `S` **trả theo năm** phục vụ `01/07/Y → 30/06/Y+1` (một kỳ, không ghi kỳ kế tiếp), hai dòng `D-Collab` 310 000/tháng và `D-Full` 620 000/tháng; `L` (RQ-A, Collab) và `N` (RQ-B, Full) không có ngày kết thúc trước 30/06/Y+1; cùng Cost Center, đã có ngân sách năm Y+1 ban hành. `L` dựng với `expected_end_date = 30/06/Y+1`, `valid_until = NULL` trước hoàn tất (lô đầu năm lấy mốc cuối từ quyền, không từ ngày hết kỳ `S` — `egm/25`). `N` mở 30/12/Y; chạy lô cam kết đầu năm Y+1; hoàn tất 05/01/Y+1. Kỳ vọng: (a) sau lô ⟹ cam kết Y+1 của `RQ-A` và của `RQ-B` đều có; **assert trước** `months` của cam kết Y+1 `RQ-A` = `Y+1-01 … Y+1-06` (lệch ⟹ GAP (d), dừng); (b) sau hoàn tất ⟹ cam kết Y+1 `RQ-A` có đúng một khoản `REVOKED` `planSwitchInPlace:<id tác vụ cấp>` = `270000` (05–31/01: `310000 − 310000×4/31`) `+ 5 × 310000` = **`1820000`** (chặn trên bởi `heldMinor`); cam kết Y+1 `RQ-B` không có khoản `REVOKED`.
- **VD-31 kỳ vọng** (E chỉ có `L`, `N`): `getSeatsHeldInPlans(E, [gói đích])` ⟹ `[]`, `0` khi chờ; `[N]`, `1` sau hoàn tất (assertion lúc chờ là assertion MUT-16 phải làm đỏ). `pageHeldSoftwareOf(E)` ⟹ `[L]`, `1` khi chờ; `[N]`, `1` sau hoàn tất. `openHolders(ngày)` ⟹ dòng của E `seats = 1` khi chờ và sau hoàn tất.

## 22. Sửa 1.3 sau rà lại trên `dev` mới (`egm/25`, `egm/26`; Owner chốt `D18-AI` → `D18-AL`; thắng §21 và mọi mục trên)

Nền đối chiếu mới: `origin/dev` `b3879371e` (Đợt 3 A-cat, A-req, B; AI-fix Gói 1). Đợt 3b (SPEC 0.8, PLAN "Sửa 0.9", "Sửa 1.0") merge **trước** làn S. Số dòng `tệp:dòng` ở §0–§21 là trên `ff441d1aa` (lịch sử); khóa khớp là tệp + chuỗi / tên hàm. Báo cáo: `egm/25-codebase-details-drift-codex.md`, `egm/26-readiness-design-deep-codex.md` (áp các khối "Thay … bằng" của hai tệp đó **trừ chỗ mục dưới nói khác**).

### 22.1. Làn T — tham số và bảng chữ (egm/25 #1–#3, egm/26 #6, #10, #11, #12)

- **33 khóa** trên `b3879371e` (gồm `CEILING_AI_TRUSTED`). Xóa hàng `REQUEST_OPEN_NEW_LIMIT` khỏi §3.3 (Đợt 3 R1 đã bỏ). Dịch **27** khóa của bảng §3.3, giữ nguyên nhãn / mô tả 6 khóa AI (`AI_ENABLED`, `AI_PROVIDER_MODE`, ba công tắc AI, `CEILING_AI_TRUSTED`). Giữ assertion khóa vắng và cập nhật trả `404 PARAMETER.NOT_FOUND`. Thay §20.1 và VD-20 phần tham số. T3 lấy tập khóa thực tế trên SHA bắt đầu; lệch 33 ⟹ GAP, dừng.
- Mốc mới: §3.2 #4 `notification-texts-mf1-it.types.ts:19,77,107,201` (giữ tổng 10 lần); #17 khớp `ACCESS_REQUEST.LINES_ROUTED` (`audit-action-catalog-requests.types.ts:65–66`); #20 `notification-labels.types.ts:52,53,83,378` (giữ 29 dòng, 30 lần thay).
- Mô tả mới: `DOCUMENT_MAX_SIZE_MB` — "Dung lượng tối đa của mỗi tệp khi tải lên hợp đồng, chứng từ mua hàng hoặc hồ sơ ngân sách, gồm tệp giải trình rà soát quý. Tệp vượt mức này bị từ chối."; `SEAT_PURCHASE_INVOICE_DUE_WORKING_DAYS` — "Số ngày làm việc để nộp hóa đơn mua thêm seat theo hạn thường. Tính từ ngày mua nếu đó là ngày làm việc, hoặc từ ngày làm việc kế tiếp."; `SEAT_PURCHASE_LATE_INVOICE_DAYS` — "Số ngày lịch tính từ ngày mua thêm seat để nộp hóa đơn xuất sau cho thuê bao không trả theo tháng. Với hóa đơn xuất sau của kỳ thuê bao năm, tính từ ngày thanh toán của kỳ."; `REVOCATION_DUE_WORKING_DAYS` chỉ dùng biến thể có "người giữ thôi giữ vai được cấp quyền theo vai" khi `hasStandardDeadline` trên SHA bắt đầu đã nhận `ROLE_ENDED` (3b T4).
- OpenAPI nền **509** operation trên `b3879371e`; Đợt 3b thêm 2 ⟹ SHA bắt đầu của T dự kiến **511** (lấy số thật trên SHA giao). D4 giữ delta 0. Áp khối "Thêm vào prompt T" của `egm/25` #3 (giữ nhãn `SEAT_LEDGER.VENDOR_RECORDED`/`SEAT_LEDGER_VENDOR_RECORDED` = "Đối chiếu số seat với nhà cung cấp", placeholder `DEPARTMENT_SOFTWARE_PROPOSED/_DECIDED`, chữ của operation Đợt 3 / 1c).
- R5: áp `egm/26` #11 (cận `9999-12-31`, VD-18(h) `9999-06-01 → 9999-06-01` hợp lệ; hai fixture cũ dùng `from=2025-11-15,to=2026-11-14`; VD-18(g) riêng đến `2026-11-15` ⟹ `RANGE_TOO_LONG`).
- VD-20 / VD-21: áp `egm/26` #12 (T2 thêm `audit-action-catalog.policy.spec.ts`, `src/app/messages/requests-spend.messages.spec.ts`; VD-21 theo operation → schema → property). Bản `en` của `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`: `An in-place plan switch within the same subscription is unavailable for this case. See the reason in the error details.` (làn S).

### 22.2. Làn S — giao điểm Đợt 3b và Đợt 3 (egm/25 #4–#10, #12)

Áp nguyên các khối "Thêm vào quy ước fixture S" (#4: hai gói K2 cùng `tier`, hóa đơn `TOP_UP` K2 dùng link `SUBSCRIPTION` + `seatPurchaseId`, bỏ `dataLossOnRemoval`), "Thêm vào §4.8 và §21.2" (#5: `IN_PLACE` chỉ ở `PlanSwitchOutcome`/`planSwitchViewSchema`; giữ `PlanSwitchBriefsService.briefsOf`; VD-30 dựng hai Request `PAID_IN_CATALOG`; mốc `access-request-view-facts.service.ts:13,30–31`, `access-request.dto.ts:202–213`), "Thay chỉ dẫn chép SQL và mapper" (#7: chép guard bản M2 `20261231010500` của 3b, thêm duy nhất `switch_source_assignment_id`; chép hai EXCLUDE bản `20261113000600`; ghép ba trường role-right vào `RECORD_SELECT`/`toRecord`), "Thêm vào prompt S" (#9: giữ `ROLE_ENDED`, thứ tự `employees → app_users`, đường T5; dùng `readLockWaits`/`waitForLockShape` của 3b), "Thay câu hiện trạng §2.2 và bổ sung PLAN S2" (#10), mốc `RevocationViewService.heldSoftwareOf` (`:73`) (#12). Gợi ý tái dùng #11 (`readSqlState`, `isUniqueViolation`, `normalizeAccountIdentifier`, `coverageOf`/`revocationBreakdown`/`givenAtTransfer`; `findLiveRevocationId` dùng chung truy vấn với `hasLiveRevocation`) là bắt buộc khi helper có trên SHA S.

### 22.3. Làn S — E3 với cấp quyền theo vai (Critical; Owner `D18-AJ`; thay `egm/25` #8)

Cấp quyền theo vai `K2` (`RoleRightGrantService`, Đợt 3b) chạy **E3** dưới khóa kỳ, sau kiểm `ALREADY_HELD` theo gói và trước `INSERT`: trùng người–kỳ (kể cả `N` đang chờ) ⟹ `409 ROLE_RIGHT.ALREADY_HELD`; trùng tài khoản chuẩn hóa ⟹ `409 ROLE_RIGHT.IDENTIFIER_IN_USE` (mã có trên SHA S thì dùng; chưa có ⟹ thêm vào `role-right.http-errors.ts` + ví dụ OpenAPI, cùng commit `openapi:export`). `personalOfPlan` giữ predicate 3b. S2 được sửa `role-right-grant.service.ts`, `role-right.http-errors.ts` và test của chúng.

- **VD-32** (I): A có `L` (K2 kỳ P, tài khoản `a@x`) mở đổi tại chỗ ⟹ `N` chờ; `L` kết thúc; Người duyệt chi E cấp quyền theo vai cho B trên gói khác cùng kỳ P với tài khoản `a@x` ⟹ 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`, không có hàng mới; hoàn tất `N` ⟹ 200. Biến thể người–kỳ: cấp theo vai cho chính A trên gói khác cùng kỳ khi `N` chờ ⟹ 409 `ROLE_RIGHT.ALREADY_HELD`.
- **MUT-17**: bỏ kiểm E3 ở đường cấp theo vai ⟹ VD-32 đỏ (201 thay 409).

### 22.4. Làn S — cờ tài khoản máy trên `N` đang chờ (Owner `D18-AK`)

`licenseAssignmentSetMachineAccount` trên `N` chưa cấp ⟹ `409 LICENSE_ASSIGNMENT.NOT_OPEN` theo predicate dùng chung; `N` đã cấp ⟹ luật hiện hành. S3 được sửa `machine-account.policy.ts` / `machine-account.service.ts`, spec và mô tả OpenAPI route.

- **VD-33** (I): sau VD-1, người hưởng là IT Admin bật cờ trên `N` ⟹ 409 `LICENSE_ASSIGNMENT.NOT_OPEN`, `N.is_machine_account = false`; sau hoàn tất bật được.

### 22.5. Làn S — năm hoàn cam kết (Critical; egm/26 #2)

`afterInPlaceSwitch` truyền `currentYear = fiscalYearOf(endedOn)` vào `give`, với `endedOn = completedOn` đã ghi cho `L`; `now` chỉ là timestamp ghi sổ; caller khác giữ cách lấy năm hiện có.

- **VD-34** (I): `completedOn = 31/12/Y`, listener chạy `01/01/Y+1` (đồng hồ giả), cam kết tháng 12 còn 310.000 VND ⟹ sổ ghi `REVOKED` 10.000 VND cho năm Y. **MUT-18**: dùng năm của `now` ⟹ VD-34 đỏ.

### 22.6. Làn S — tranh chấp với lô cam kết đầu năm (Critical; egm/26 #3)

Áp nguyên khối "Thêm vào §8.1 và §21.6" của `egm/26` #3: Requests khóa một lượt theo `id` tăng các Request trong phạm vi hoàn của `L` cùng `RQ-B` **trước** khi Licensing khóa kỳ, đọc lại dưới khóa, `reportOutcome` dùng lại khóa; sửa lịch §8.1 đủ tầng `3c`, `4`, `9`, `9b` theo `docs/rules/database-business.md`. **VD-30(c)** (I, 2 kết nối) như khối đó (`RQ-A` còn đúng 40.000 VND cho 01–04/01). **MUT-19**: bỏ khóa Request trước khóa kỳ ⟹ VD-30(c) đỏ. Allowlist S2/S4 thêm cổng Requests và tệp liên quan (ghi tên thật trên SHA S vào PROGRESS).

### 22.7. Làn S — khôi phục deploy (Critical; egm/26 #4)

Áp nguyên khối "Thêm vào SPEC §6 và PLAN S1" của `egm/26` #4: đăng ký dạng dữ liệu `license-assignment-in-place-switch` trong recovery preflight và nhãn runtime `Dockerfile` (đếm hàng `switch_source_assignment_id IS NOT NULL`, 0 khi cột chưa có); test image thiếu nhãn qua preflight trước khi có hàng D4 và bị từ chối sau. Allowlist S1: `Dockerfile`, `recovery-target.policy.ts`, `migration-preflight.repo.ts`, hai spec recovery, mục runbook liên quan.

### 22.8. Làn S — quyền và các ca khác (egm/26 #7, #9, #15)

Áp nguyên: #7 (authorization trước chi tiết R9; actor ngoài phạm vi 403 `PROVISIONING.NOT_IN_CHARGE`, task thiếu 404 `PROVISIONING_TASK.NOT_FOUND`, vắng chi tiết R9; hủy qua cổng cancellation hiện hành — thành **VD-35** (I)); #9 (viết SQL migration trực tiếp, không `migrate dev`; `provisioning-complete-lock.service.spec.ts` vào allowlist S2, hai probe cũ `switchSourceAssignmentId: null`); #15 (assertion tiền bổ sung VD-30: `LATE_GRANT` 80.000 VND cho `RQ-B`).

### 22.9. Điều kiện giao, integration, MUT (egm/25 #6, egm/26 #5, #13, #14; Owner `D18-AI`, `D18-AL`)

- **Làn T**: sau khi Đợt 3b tích hợp P1 + hai nhánh P2 + PR sổ M1/M2 (`D18-AI`, song song gói sửa AI). Nhận `<SHA_T>` 40 ký tự và `<N_OPENAPI>` trên chính SHA đó.
- **Làn S**: sau Đợt 3b như trên **và** làn T đã merge, khi Neon xong phần code Gói 2. Nhận `<SHA_S>`, `<N_OPENAPI>`, `<MIGRATION_D4>` (> migration cuối trên `<SHA_S>`, sau M2 `20261231010500`; dự kiến `20261231010600_licensing_in_place_plan_switch`). Kiểm trên `<SHA_S>`: M1/M2 trong cây và sổ, `AssignmentRecord.roleRight`, `ROLE_ENDED` trong `hasStandardDeadline`, `sharedPoolLines.roleRight`. Làn S rebase sau khi T merge là bỏ (bắt đầu sau T).
- **Integration cục bộ** (`D18-AL`): chạy `pnpm test:integration -- <spec của task>` trên PostgreSQL 17 cô lập theo `test/README.md`; MUT integration ưu tiên chạy máy; HTTP, nightly vẫn CI.
- **MUT và CI**: áp khối "Thêm vào cả hai prompt" + bảng tiền tố test của `egm/26` #13 (một run mỗi lần, `headSha` khớp, ghi SHA/run ID/tên test trước khi xóa nhánh MUT). MUT mới: 17 (VD-32), 18 (VD-34), 19 (VD-30(c)).

## 23. Sửa 1.4 sau readiness 1.3 (`egm/27`; thắng §22 và mọi mục trên)

Văn bản dưới chép nguyên các khối thay thế của `egm/27`, điều phối đã kiểm với code `b3879371e` và thiết kế Đợt 3b. Mỗi mục thay đúng phần nêu trong tiêu đề; phần §22 không bị nêu vẫn giữ.

### 23.1. VD-32 và mã lỗi E3 khi cấp quyền theo vai (thay §22.3 phần VD/MUT, mã lỗi, allowlist)

**VD-32(a,b) (I)** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`, S2. Cho A có `L` với tài khoản `a@corp.example`, mở `N` theo VD-1 rồi thu hồi xong `L` theo ca §4.4(ii), không có quyền kế nhiệm. A và B đều là Người duyệt chi hợp lệ. X là IT Admin phụ trách dòng K2 thứ ba trong cùng kỳ, khác dòng của `L` và `N`, còn seat trống. Mỗi ca dùng fixture riêng và bằng chứng hợp lệ do X tải. Khi X gọi `roleRightGrant` cho B với `A@corp.example`, trả 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`. Khi X gọi cho A với cùng body ngoài người nhận, trả 409 `ROLE_RIGHT.ALREADY_HELD`, kể cả khi cả hai phép kiểm đều khớp. Mỗi ca xác nhận không có Assignment mới và hoàn tất `N` trả 200. **MUT-17:** bỏ hai phép đọc E3 cho K2, giữ `personalOfPlan` và mapper lỗi insert. `VD-32(a)` và `(b)` đỏ ở assertion 409 vì grant trả 201.
Dùng lại hai lỗi miền và hai mapping 409 của Đợt 3b SPEC §3.1 bước 9 và §4 cho các từ chối trước `INSERT`. Cho phép sửa `src/modules/licensing/role-right/role-right-grant.service.ts`, `src/modules/licensing/assignment/assignment.repo.ts` và tệp integration của VD-32. Nếu SHA S thiếu mapping 3b, ghi `CHƯA-BẮT-ĐẦU`. Giữ `personalOfPlan` theo Đợt 3b, kể cả kết quả hiện hành nếu chính truy vấn này gặp `N` cùng gói. `currentOfRoleRightChain`, `listRoleRights`, `openRoleRights` giữ tập quyền theo vai hiện hành.

### 23.2. Cổng khóa Request, lịch §8.1, VD-30(c), MUT-19 (thay §22.6 và dòng hoàn tất tại chỗ của §8.1)

Hoàn tất tại chỗ đi theo `employees` (1) → tác vụ cấp (3a) → authorization và kiểm tác vụ hiện hành → bằng chứng (3c) → Request (4) → kỳ, dòng, plan (6, 6c, 7) → `L`, `N` (8) → cam kết và dòng tháng (9, 9b). Không khóa 3b. Sau bằng chứng và trước `InPlaceSwitchCompletion` khóa kỳ, gọi `GrantRequestGate.lockForInPlaceCompletion(tx, requestId, source)` qua hook hiện có. Requests lấy tập id từ `SeatReleaseRepo.coverageOf` theo chuỗi nguồn của `L`, hợp với `RQ-B`, khóa `access_requests` trong một câu `ORDER BY id FOR UPDATE`, rồi đọc lại phạm vi. Nếu tập id thay đổi, rollback và chạy lại từ đầu giao dịch. `reportOutcome` dùng lại khóa của `RQ-B`. Cho phép S2 sửa `src/modules/licensing/public/licensing.extension-points.ts`, `src/modules/licensing/provisioning/tasks/provisioning-grant-completion.service.ts`, `src/modules/licensing/provisioning/tasks/in-place-switch-completion.service.ts`, `src/modules/requests/grant/access-request-grant.listener.ts`, `src/modules/requests/grant/seat-release.repo.ts` và `src/modules/requests/access-request/access-request.repo.ts`, cùng các spec của completion và listener. Luật khóa số 6 của prompt dẫn §8.1 sau sửa đổi này.
**VD-30(c) (I, 2C)** — `test/integration/licensing/plan-switch-in-place-race.integration-spec.ts`, S4. Dùng tiền và ngày của VD-30. Dựng batch chứa `RQ-A` mà không chứa `RQ-B`. Giữ batch bằng barrier test sau khi đã khóa `RQ-A` và đọc `L` còn mở, trước khi ghi cam kết. Gửi hoàn tất `N`. Chờ một trong hai trạng thái có hạn: hoàn tất chờ PID của batch, hoặc hoàn tất đã trả 200 trong lúc batch còn giữ barrier. Nhả barrier trong `finally`, đợi cả hai giao dịch thành công. Assert cam kết năm `Y+1` của `RQ-A` đã giữ `1.860.000`, hoàn đúng `1.820.000` với `reason_text = planSwitchInPlace:<grantTaskId>`, còn `40.000` VND. **MUT-19:** bỏ riêng cổng khóa Request sớm, giữ khóa `RQ-B` hiện hành ở `reportOutcome`. Fixture và barrier vẫn hợp lệ, assertion số dư đỏ vì batch ghi `1.860.000` sau khi hoàn tất đã bỏ qua khoản chưa tồn tại.

### 23.3. VD-34, MUT-18 (thay §22.5 phần VD/MUT)

**VD-34 (I), S2** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. Cho `L` còn mở, `N` chờ và cam kết HELD của `RQ-A` năm `Y` có đúng lát `Y-12`, giá và số dư `310.000` VND. Khi hoàn tất `N`, kiểm `L.valid_until = 31/12/Y`. Điều khiển đồng hồ để listener ghi sổ vào `01/01/Y+1`. Assert cam kết `RQ-A/Y` có đúng một `REVOKED` `10.000` VND, `reason_text = planSwitchInPlace:<grantTaskId>`, và số dư `300.000` VND. `give` dùng `fiscalYearOf(endedOn)` cho cả `lockSeatCommitments` và `revocationBreakdown`. `now` dùng ghi timestamp. **MUT-18:** thay năm truyền vào `give` bằng năm nghiệp vụ của `now`. `VD-34` đỏ ở assertion đúng một khoản hoàn trên cam kết `RQ-A/Y`.

### 23.4. Cờ tài khoản máy, VD-33 (thay §22.4)

S3 mở rộng helper trong `src/modules/licensing/assignment/pending-in-place-switch.ts` để policy nhận diện `switchSourceAssignmentId != null && grantedOn == null && validUntil == null` trên hàng đã khóa. Tại bước kiểm `NOT_OPEN`, trước kiểm người giữ và trước nhánh no-op, trả `MachineAccountRefusedError('NOT_OPEN')` qua mapping hiện hành. S3 sửa `src/modules/licensing/machine-account/machine-account.policy.ts`, `machine-account.policy.spec.ts`, `machine-account.controller.ts` và sinh `openapi.json`. **VD-33 (I)** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. Cho người hưởng của VD-1 là IT Admin đang hoạt động và người gọi có vai IT Admin. Khi gọi `licenseAssignmentSetMachineAccount` với `isMachineAccount: true` và `note` hợp lệ trên `N` chờ, assert 409 `LICENSE_ASSIGNMENT.NOT_OPEN` và DB vẫn `false`. Sau khi hoàn tất `N`, gửi lại cùng body, assert 200 và cả response lẫn DB là `true`.

### 23.5. VD-35(a–e) (thay đoạn `#7` của §22.8)

**VD-35(a–e) (I), S2** — `test/integration/licensing/plan-switch-in-place.integration-spec.ts`. (a) Với Request có đích hợp lệ và `REVOKE(L)` sống, IT ngoài phạm vi gọi `provisioningTaskGrant`: 403 `PROVISIONING.NOT_IN_CHARGE`. (b) Với `N` chờ và `REVOKE(L)` sống, IT ngoài phạm vi gọi `provisioningTaskComplete`: cùng 403. (c) IT hợp lệ hoàn tất task id không tồn tại: 404 `PROVISIONING_TASK.NOT_FOUND`. Cả ba response vắng `details.sourceAssignmentId` và `details.revocationTaskId`, DB không đổi. (d) Gọi `accessRequestCancelForDeparture` với body hợp lệ: người thiếu vai nhận 403, IT Admin với Request id không tồn tại nhận 404 `ACCESS_REQUEST.NOT_FOUND`. (e) Dùng fixture nghỉ việc và bằng chứng của VD-15, IT Admin hủy hợp lệ: assert `N.cancelled_at` có giá trị, trạng thái `RQ-B` là `CANCELLED`, toàn bộ hàng `L` giữ nguyên so với ngay trước khi hủy. Giữ cổng acting IT, substitute/designee và cổng cancellation hiện hành. `beforeLock` của hoàn tất tại chỗ chỉ khóa nhân viên.

### 23.6. S1 migration và khôi phục deploy (thay §22.7 và đoạn `#9` migration của §22.8)

Viết trực tiếp `prisma/migrations/<MIGRATION_D4>/migration.sql` theo §6 và §22.2. Áp DB-05/15/16, chạy `prisma migrate deploy` và `prisma migrate diff --from-config-datasource --to-schema prisma --exit-code` trên DB sạch tại mốc CI S1. S1 được sửa `Dockerfile`, `src/modules/installation/public/recovery-target.policy.ts`, `src/modules/installation/migration-preflight/migration-preflight.repo.ts`, `src/modules/installation/public/recovery-target.policy.spec.ts`, `test/integration/installation/recovery-target-facts.integration-spec.ts` và mục recovery của `docs/guides/containers.md`. Dùng cùng bộ nhãn baseline có đủ các dạng dữ liệu cũ. Kiểm cột chưa tồn tại trả count 0, có cột nhưng chưa có hàng D4 thì image cũ vẫn `COMPATIBLE`, có một hàng D4 thì `INCOMPATIBLE` với count 1, thêm nhãn D4 thì `COMPATIBLE`. Runbook chỉ cho khôi phục bằng image tương thích sau khi đã ghi hàng D4.

### 23.7. Điều kiện giao (thay §22.9 gạch "Làn T", "Làn S" và bảng Bắt đầu của PLAN)

T bắt đầu ngay sau khi `dev` tích hợp P1, P2-Bảo, P2-Neon và PR ledger M1/M2 của Đợt 3b, song song gói sửa AI. S bắt đầu sau các mốc đó, sau khi T merge và Neon hoàn tất C1, C2, C6, chấm thử của Gói 2. Điều phối giao SHA 40 ký tự của làn, danh sách SHA tích hợp cần có và `<N_OPENAPI>`. Xác nhận các SHA tích hợp là tổ tiên của SHA giao, SHA giao là tổ tiên của `origin/dev`, và M1/M2 có trong cây lẫn ledger. S kiểm thêm ba dấu hiệu 3b ở §22.9 và `<MIGRATION_D4>` lớn hơn migration cuối trong cây và ledger. Ghi tập `(method, path, operationId)` từ `openapi.json` trên SHA giao và kiểm tập cuối làn bằng đúng tập này. Thiếu điều kiện thì ghi `CHƯA-BẮT-ĐẦU`. Tạo nhánh từ SHA giao.

### 23.8. Roster MUT và bằng chứng (thay §22.9 gạch "MUT và CI")

T chạy MUT-10, 11. S chạy MUT-1, 2, 3, 5, 6, 8, 12, 13, 14, 15, 16, 17, 18, 19. Bảng `egm/26 #13` áp cho các MUT cũ. Thêm ba dòng `MUT-17 → VD-32(a,b): 409`, `MUT-18 → VD-34: đúng một REVOKED 10.000 VND`, `MUT-19 → VD-30(c): còn 40.000 VND`. Integration chạy trên PostgreSQL 17 cô lập theo D18-AL. Với MUT integration chạy local, ghi SHA gốc, lệnh, tên test, assertion đỏ và kết quả hoàn tác. Nếu chuyển sang CI, ghi T0, `headSha`, run ID và job trước khi xóa nhánh. CI và nightly của làn dùng SHA bàn giao. Sau rebase được điều phối cho phép, chạy lại CI, nightly và MUT có đường mã hoặc assertion thay đổi. Allowlist là hai cột tệp và test của task, cộng các đường dẫn cụ thể trong PLAN Sửa 1.3.

### 23.9. Làn T, VD-3, test HTTP (bổ sung §22.1 và thay dẫn chiếu chung `egm/26` #12)

T3 áp §22.1. Baseline có 33 khóa, dịch 27 và giữ sáu khóa AI. Bỏ hàng `REQUEST_OPEN_NEW_LIMIT` và kỳ vọng cũ về `calendar week`. Giữ assertion khóa vắng và cập nhật trả `404 PARAMETER.NOT_FOUND`. T2 áp nguyên văn đoạn “Thêm vào prompt T” của `egm/25 #3`. T4 kiểm `groundsNote` trên body nghỉ dài, nghỉ việc và điều chuyển, gồm preview, cùng ba property R4 trên `budgetCycleCreate/List/Get/Update/Open` trong `test/http/platform/openapi-descriptions-d4.http-spec.ts`. S2 kiểm enum và mô tả `IN_PLACE` của `accessRequestGet` trong `test/http/requests/access-request-get.http-spec.ts`, giữ test integration kiểm outcome runtime. T5 thêm VD-18(h) vào `usage-overview.policy.spec.ts`.  
**VD-3 (I)** — cho dòng đích có 0 seat trống. Khi mở với `purchase: {}`, trả 201, seat mua và seat giữ cùng tăng một, `freeToday` vẫn 0, có đúng một `TOP_UP` trên dòng đích và `L` vẫn mở.

### 23.10. Dẫn chiếu báo cáo (thay câu mở đầu §22 "áp các khối … trừ chỗ mục dưới nói khác")

Hai báo cáo EGM là bằng chứng đối chiếu. Coder thực hiện các chỉ dẫn được nêu đích danh trong §22 và PLAN Sửa 1.3. Điều kiện giao, integration và roster MUT áp §22.9. Bảo đọc thêm §20.1–§20.3 theo các thay thế của §22.1. Neon đối chiếu bảng đường đọc theo §4.7, §20.4, §21 và các bổ sung §22.2–§22.4. SPEC §22 có ưu tiên cao nhất trong gói 1.3.

## 24. Sửa 1.5 — giao làn S trên `dev` `8e28d5dc8` (`egm/28`; 21/12/2026; thắng §23 và mọi mục trên)

Readiness `egm/28-readiness-lane-s-8e28d5dc8-codex-sol.md` (Codex sol, chỉ đọc) trên SHA giao: 3 Critical, 7 Required. Điều phối kiểm từng điểm trên code `8e28d5dc8`. Mục này chỉ sửa phần làn S; làn T đã merge (#281). Câu nào ở §15–§23 trái với mục này thì mục này thắng. Không đổi luật nghiệp vụ.

### 24.1. Bộ giao (thay §23.7 phần giá trị, PLAN "Bắt đầu", PROMPT-NEON "Điều kiện bắt đầu")

| Giá trị                      | Đã kiểm                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<SHA_S>`                    | `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e` (`origin/dev` 21/12)                                                                                         |
| SHA tích hợp phải là tổ tiên | P1 `40584f259`, ledger M1/M2 `61860dbd3`, P2-Bảo `8dae2b7a2`, P2-Neon `efe5e9587`, T5 test `8ece91aa7`, làn T `ae8d5b0cd`, thôi vai lần nữa `8e28d5dc8` |
| `<N_OPENAPI>`                | **511** operation; tập `(method, path, operationId)` ghi vào PROGRESS ở đầu làn, cuối làn so **bằng đúng** tập này (D4 không thêm route)                |
| `<MIGRATION_D4>`             | `20261231010600_licensing_in_place_plan_switch` (sau M2 `20261231010500_licensing_role_right_flag`; M1/M2 có ở `scripts/verify/merged-migrations.txt`)  |
| `<SHA_T>`                    | `ae8d5b0cd` (làn T đã merge #281)                                                                                                                       |
| Gói 2 AI xong                | Bằng chứng: `docs/reviews/coordinator/2026-12-19/HANDOFF-CHAT-14.md` + BE tooling `014cf418a`; Gói 3 merge #280                                         |

Nhánh: `git switch -c feat/d4-doi-goi 8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`. Không rebase giữa làn; `dev` đổi ⟹ hỏi điều phối.

### 24.2. VD-32 — fixture vai (Critical 1; thay §23.1 phần "Cho")

DB chỉ cho **một** người giữ `SPENDING_APPROVER` hiệu lực, và `RoleRightGrantService` kiểm vai của **người nhận** lúc cấp. Mỗi ca dựng riêng, theo thứ tự:

1. A (chưa giữ vai Người duyệt chi) có `L` (K2 kỳ P, tài khoản `a@corp.example`) theo VD-1; mở `N`; thu hồi xong `L` theo §4.4(ii); không có quyền kế nhiệm. Request `RQ-A`, `RQ-B` của A đã qua mọi bước duyệt trước bước 2.
2. Gán vai `SPENDING_APPROVER` (qua `PUT /api/v1/app-users/{id}/role`, như fixture 3b) cho **B ở ca (a)**, cho **A ở ca (b)**. Chỉ một người giữ vai tại một thời điểm. Đổi vai bị từ chối vì Request còn mở của A ⟹ GAP, dừng ca (b), báo.
3. X (IT Admin phụ trách dòng K2 thứ ba cùng kỳ P, khác dòng của `L` và `N`, còn seat trống) tải bằng chứng hợp lệ và gọi `roleRightGrant`:
   - (a) người nhận B, `accountIdentifier = A@corp.example` ⟹ 409 `ROLE_RIGHT.IDENTIFIER_IN_USE`;
   - (b) người nhận A, cùng body ngoài người nhận ⟹ 409 `ROLE_RIGHT.ALREADY_HELD` (thứ tự E3: `ALREADY_HELD` xét trước `IDENTIFIER_IN_USE`, cả hai dưới khóa kỳ; kể cả khi cả hai cùng khớp).
4. Mỗi ca: không có Assignment mới; hoàn tất `N` trả 200.

Hai mapping 409 role-right **đã có** (`role-right.http-errors.ts:57–60`, ví dụ `role-right.controller.ts:60–61`) ⟹ **không** sửa `role-right.http-errors.ts`. Giữ `personalOfPlan` và mapper insert. **MUT-17** bỏ đúng hai phép đọc E3 ở đường cấp theo vai ⟹ cả (a) và (b) đỏ vì trả 201.

### 24.3. Cổng khóa Request lúc hoàn tất (Critical 2; thay §23.2 đoạn đầu)

Không thêm dependency, không thêm mã lỗi:

- `GrantRequestGate` (`licensing/public/licensing.extension-points.ts`) thêm `lockForInPlaceCompletion(tx, input: { requestId: string; sourceAssignmentId: string }): Promise<void>`. `ProvisioningGrantCompletion` gọi qua `this.gate` **đã có** (giữ 8 dependency), **sau** authorization, kiểm tác vụ hiện hành và khóa bằng chứng (3c), **trước** `InPlaceSwitchCompletion` khóa kỳ (6).
- `AccessRequestGrantGate` (`requests/grant/access-request-grant.listener.ts`, đã có `repo` và `seats`) cài đặt: (1) lấy tập id Request bao phủ `L` qua method mới của `SeatReleaseService` dùng `SeatReleaseRepo.coverageOf({ requestIds: [], assignmentIds: [sourceAssignmentId] })`, hợp với `requestId` (`RQ-B`); (2) khóa cả tập trong **một câu** `SELECT … FROM access_requests WHERE id = ANY(…) ORDER BY id FOR UPDATE` (method mới của `AccessRequestRepo`); (3) đọc lại tập bao phủ dưới khóa; khác tập ở (1) ⟹ ném `TransientDatabaseError` (đường 503 thử lại sẵn có, `transaction-runner.ts`; giao dịch rollback toàn bộ, **không** tự retry trong server — đúng quy ước của runner).
- `reportOutcome` của `RQ-B` dùng lại khóa đã lấy (khóa lại cùng hàng trong cùng giao dịch là no-op).
- Lịch §8.1 hoàn tất tại chỗ: `employees` (1) → tác vụ cấp (3a) → authorization, kiểm tác vụ → bằng chứng (3c) → **Request (4, cổng trên)** → kỳ, dòng, plan (6, 6c, 7) → `L`, `N` (8) → cam kết, dòng tháng (9, 9b). Không khóa 3b. Chú thích cũ ở §8.1 đặt Request sau Assignment là **bỏ**.
- Spec: unit `provisioning-grant-completion.service.spec.ts` (thứ tự gọi: bằng chứng → `lockForInPlaceCompletion` → khóa kỳ) và `access-request-grant.listener.spec.ts` (một câu khóa theo id tăng; tập đổi ⟹ `TransientDatabaseError`).

### 24.4. VD-30(c) và MUT-19 — lịch dựng (Critical 3; thay §23.2 đoạn VD-30(c))

Tệp `test/integration/licensing/plan-switch-in-place-race.integration-spec.ts`, S4. Dùng tiền, ngày, fixture VD-30(a,b) và thêm:

1. Ghim `RQ-B.id < RQ-A.id` (chọn UUID cố định khi tạo fixture).
2. Chạy **lô thật** của cam kết đầu năm: `YearStartCommitmentsBatchService.commitBatch(tx, pass, afterId = RQ-B.id)` (`requests/year-start-commitments/year-start-commitments-batch.service.ts`; `lockBatch` khóa theo id tăng sau `afterId`) ⟹ lô chỉ khóa `RQ-A`, không khóa `RQ-B`; assert tập Request lô đã khóa có `RQ-A`, vắng `RQ-B`.
3. Barrier: `jest.spyOn` lời gọi thật `holdYearStart` mà `commitBatch` dùng để ghi cam kết (đối tượng chứa method trên SHA S ghi PROGRESS) để chờ một promise test **trước khi** gọi hàm gốc, **sau khi** lô đã khóa `RQ-A` và đọc `L` còn mở.
4. Gửi hoàn tất `N` trên kết nối thứ hai. Chờ có hạn (deadline 20 s, dùng `readLockWaits`/`waitForLockShape` của `test/support/lock-wait.ts`) **một trong hai**: hoàn tất đang chờ PID của lô, hoặc hoàn tất đã trả 200. Nhả barrier trong `finally`; đợi cả hai giao dịch xong.
5. Kỳ vọng bản chuẩn: cam kết `RQ-A/Y+1` giữ `1.860.000`, đúng một khoản `REVOKED` `1.820.000` `reason_text = planSwitchInPlace:<grantTaskId>`, **còn 40.000 VND**.

**MUT-19:** bỏ riêng lời gọi `lockForInPlaceCompletion` (giữ khóa `RQ-B` ở `reportOutcome`) ⟹ fixture và barrier vẫn qua, assertion số dư đỏ ở **1.860.000** (lô ghi sau khi hoàn tất đã bỏ qua khoản chưa có).

### 24.5. VD-34 — hai đồng hồ (Required; bổ sung §23.3)

`pretendBusinessToday(h.ctx.app, 'Y-12-31')` cho ngày nghiệp vụ lúc hoàn tất ⟹ `completedOn = 31/12/Y`, `L.valid_until = 31/12/Y`. Listener lấy timestamp ghi sổ bằng `new Date()`: dùng `jest.useFakeTimers({ now: new Date('<Y+1>-01-01T01:00:00+07:00'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] })` (chỉ giả `Date`) trong cùng lần hoàn tất; khôi phục trong `finally`. Assert: đúng một `REVOKED` 10.000 VND trên `RQ-A/Y` (`reason_text = planSwitchInPlace:<grantTaskId>`), số dư 300.000 VND, `L.valid_until`. Ghi riêng trong VD-30(a,b) khoản `LATE_GRANT` 80.000 VND của `RQ-B` (`egm/26 #15`).

### 24.6. Allowlist làn S — một bản duy nhất (Required; thay §23.1–§23.8 phần allowlist, PLAN "Làn S" cột tệp, PLAN:61)

- **S1:** `prisma/migrations/<MIGRATION_D4>/migration.sql`, `prisma/models/licensing.prisma`, `Dockerfile`, `src/modules/installation/public/recovery-target.policy.ts` (+ `.spec.ts`), `src/modules/installation/migration-preflight/migration-preflight.repo.ts`, `test/integration/installation/recovery-target-facts.integration-spec.ts`, `docs/guides/containers.md` (mục recovery), `licensing/public/licensing.types.ts`, `licensing/assignment/assignment-record.mapper.ts`, `licensing/assignment/assignment.mapper.ts`, `licensing/assignment/assignment.policy.ts` (wire, §24.9).
- **S2:** như PLAN S2 + `licensing/assignment/pending-in-place-switch.ts` (**tạo ở S2**, S3 dùng lại), `licensing/role-right/role-right-grant.service.ts` (+ spec), `licensing/assignment/assignment.repo.ts`, `licensing/public/licensing.extension-points.ts`, `licensing/provisioning/tasks/provisioning-grant-completion.service.ts` (+ spec), `licensing/provisioning/tasks/in-place-switch-completion.service.ts`, `licensing/provisioning/tasks/provisioning-complete-lock.service.spec.ts`, `requests/grant/access-request-grant.listener.ts` (+ spec), `requests/grant/seat-release.service.ts`, `requests/grant/seat-release.repo.ts`, `requests/access-request/access-request.repo.ts`, `requests/request-view/access-request-view-facts.service.ts`, `requests/access-request/access-request.dto.ts`, `src/app/messages/requests-spend.messages.ts` (+ spec), `test/http/requests/access-request-get.http-spec.ts`, `test/integration/licensing/plan-switch-in-place.integration-spec.ts`, `openapi.json`. **Không** sửa `role-right.http-errors.ts`.
- **S3:** như PLAN S3 + `licensing/machine-account/machine-account.policy.ts` (+ spec), `machine-account.controller.ts`, `licensing/provisioning/revocation-read.repo.ts`.
- **S4:** `test/integration/licensing/plan-switch-in-place-race.integration-spec.ts`.
- Bảng đường đọc (S3) = §4.7 + §15.2 + §20.4 + §21 + §22.2–§22.4 + §23.4; `personalHoldingsIn`, `personalOfPlan`, truy vấn quyền theo vai giữ predicate hiện hành (Đợt 3b).
- Cần tệp ngoài danh sách ⟹ GAP, dừng task đó.

### 24.7. Giữ nguyên hành vi của #282 (Required)

Làn S **không** đổi: `RevocationOpeningQuery.lock` (`provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts`: REVOKE → Assignment → đọc/khóa lại REVOKE; nhánh `CLOSED_FAILED` với `{ id, closedAt }` và `reopenFailedClosedUntil`), `RevocationReadRepo.findClosedFailedRevocationFor`, `AssignmentRepo.openRoleRights`, `RoleRightEndService` (đọc mốc thôi vai sau `employees → app_users`). Sửa `assignment.repo.ts`/`revocation-read.repo.ts` chỉ ở hàm của R9. E1 của D4 từ chối `N` ở `RevocationService.open` trên Assignment đã khóa. `findLiveRevocationId` dùng predicate **đọc không khóa** chung với `hasLiveRevocation` (`provisioning-task.repo.ts`), tính cả `COMPLETED` như cổng hiện hành. Hồi quy: chạy `role-right-end-again.integration-spec.ts` (VD-29…29h), `role-right.integration-spec.ts`, spec cổng thu hồi (VD-29e/f) theo **tệp + tên đầy đủ**.

### 24.8. S1 — migration và recovery (Required; thay §23.6 phần chỉ dẫn)

- **Viết SQL trực tiếp** vào `prisma/migrations/<MIGRATION_D4>/migration.sql`; skill `create-migration` chỉ dùng làm checklist — **không** chạy `pnpm db:migrate:dev`. Kiểm bằng `prisma migrate deploy` + `prisma migrate diff --from-config-datasource --to-schema prisma --exit-code` trên DB sạch (như CI `ci.yml:166–167`).
- Recovery: dạng dữ liệu tên **`license-assignment-in-place-switch`**, **append** vào ba nhãn runtime hiện có trong `Dockerfile` (không thay); preflight dùng `hasColumn` trước khi đếm; đếm **mọi** hàng `switch_source_assignment_id IS NOT NULL`. Kiểm bốn ca §23.6 (cột chưa có ⟹ 0; có cột chưa hàng ⟹ image cũ `COMPATIBLE`; một hàng ⟹ `INCOMPATIBLE` count 1; thêm nhãn D4 ⟹ `COMPATIBLE`). Cập nhật hướng khôi phục tự động và làm tay ở `docs/guides/containers.md` (`:245–269`, `:419–433` trên SHA S).

### 24.9. Hợp đồng lỗi và biên wire (Required)

- §5 (bảng mã lỗi làn S) thêm `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` với `details.reason` đủ các giá trị, gồm **`TARGET_NOT_SERVING`** (§15.4). Chuỗi `vi`/`en` ghim theo route trong `requests-spend.messages.ts` (bản `en` §22.1). Unit cũ `provisioning-switch-same-sub.service.spec.ts` đổi: kiểm **ca từ chối cụ thể**, mapping 409 có `details.reason`, và hồi quy **khác kỳ** vẫn qua; sửa constructor theo chữ ký mới (ghi `SPEC 1.5 §24.9` trong thân commit).
- Wire: `AssignmentView` loại `switchSourceAssignmentId` (kiểu view `Omit` + `toAssignmentView`/`toAssignmentWire`); S1 kiểm cột **vắng** trên mọi wire Assignment; S2 kiểm ngày cấp của Assignment và My Software đọc từ `granted_on` cho `N`. `IN_PLACE` chỉ thêm vào `PlanSwitchOutcome`/`parseSwitchOutcome` (`access-request-view-facts.service.ts`) và `planSwitchViewSchema` (`access-request.dto.ts`); VD-21 S kiểm schema OpenAPI của `accessRequestGet` và outcome runtime; giữ các schema brief.

### 24.10. Roster MUT, bằng chứng, mốc tra cứu (Required + Minor; thay PROMPT-NEON bước 5 và §23.8 phần roster)

- **Roster S:** MUT-1, 2, 3, 5, 6, 8, 12, 13, 14, 15, 16, 17, 18, 19. MUT integration chạy **máy** (Postgres 17 cô lập): ghi SHA gốc, lệnh, tên test, assertion đỏ, kết quả hoàn tác — **không** push nhánh `mut/` trừ khi máy không chạy được (khi đó ghi T0, `headSha`, run ID, job trước khi xóa nhánh).
- CI: mốc S1, mốc chung sau S3, mốc cuối sau S4 (§15.2); nightly trên SHA cuối `-f ref=<SHA 40 ký tự>`.
- Mốc `tệp:dòng` ở §0–§23 là lịch sử; tra theo **tên hàm/symbol** trên SHA S. Mốc mới (egm/28 Minor): guard bất biến M2 `20261231010500` (từ dòng 35, giữ ba trường `role_right*`); hai EXCLUDE `20261113000600:34–54`; `AssignmentRepo` hủy/failed `285–301`, sức chứa `328–386`, `countHoldingByHolder` `390`, `personalHoldingsIn` `572`, `pageHeldOfPlans` `457`, `openHolders` `502`, `subscriptionIdsHolding`/`holdingOfPlans` `418`/`430`; `heldSoftwareOf` `73`; `RightChain` `licensing.types.ts:517`.
