# SPEC 0.10 — Đợt 2: bỏ ân hạn điều chuyển / nghỉ việc + thu hồi đúng hạn (nhánh A `feat/d2a-bo-an-han`, nhánh B `feat/d2b-thu-hoi`)

> 15/12/2026. **0.10** = 0.9 + reviewer đọc riêng §13 + D15-17: **§14 thắng mọi mục (kể cả §13)**. **0.9** = 0.8 + EGM gọn 3 reviewer + D15-13 → D15-16: **§13 thắng mọi mục khác khi khác nhau**. **0.8** = 0.7 + điều phối tự review trên code (D14-39 hệ thống hủy tác vụ cấp, D14-40 seed). **0.7** = 0.6 sau EGM đầy đủ (8 reviewer Sonnet, báo cáo `D:/FPT/FALL2026/.dev/docs/egm-2026-12-14/d2-0.6/`) và lựa chọn Owner D14-28 → D14-33.
> Đối chiếu `origin/dev` `9b8f6abfa` + VPS chỉ đọc 14/12. Quyết định: [DECISIONS](../../coordinator/2026-12-13/DECISIONS.md) (tóm tắt §11). Ảnh hưởng:
> [`IMPACT.md`](../../audits/bo-an-han-2026-12-14/IMPACT.md) (tham khảo, **không** phải danh sách tệp — danh sách tệp ở PLAN).
> **Đọc kèm bắt buộc:** [`SPEC-0.5.md`](SPEC-0.5.md), [`PLAN-0.5.md`](PLAN-0.5.md) (bản đóng băng) cho các mục ghi "0.5 §x". **Khi 0.7 và 0.5 khác nhau, 0.7 thắng**; mọi chỗ 0.5 nói
> ân hạn điều chuyển, FB-21/22 "hai ngày", `TRANSFER_GRACE`, migration backfill `…5000` là **đã bỏ**. Quy trình kiểm / MUT / CI: [SPEC Đợt 1 bản 1.7 §8](../d1-so-lieu-2026-12-12/SPEC.md).
> Đường dẫn `licensing/…`, `personnel/…`, `requests/…` = `src/modules/…`. Dẫn **tên hàm**; số dòng chỉ để tìm nhanh.

## 0. Thuật ngữ

- **MF-2** nghỉ việc, **MF-3** điều chuyển, **MF-5** ghost seat (seat có người giữ mà không dùng). **R-49**: luồng cũ "xin lại phần mềm trong ân hạn, quyền mới thay quyền cũ".
  **`K1`/`K2`**: kiểu cấp (thuê bao cá nhân theo tháng / seat của gói công ty). **GH-2**: luật "không xin gói đang giữ"; **GH-4**: đổi gói (`switchFromAssignmentId`, `PLAN_SWITCH`).
- **Ngày hiệu lực** = `department_transfers.effective_on`. **Ngày cuối** = `offboarding_cases.last_working_day`. **Ngày mở** = ngày (múi giờ tổ chức, `businessToday`) bộ quét
  tạo tác vụ thu hồi. **Đã hiệu lực** = điều chuyển `status = 'EFFECTIVE'`.
- **Tác vụ thu hồi** = dòng `provisioning_tasks` `kind = 'REVOKE'`, có ≥ 1 **lý do** (`provisioning_task_reasons`: `source`, `reference_id`, `due_on`). Hạn tác vụ = `due_on` sớm nhất
  của các lý do còn đứng. Lý do bất biến (trigger `provisioning_task_reasons_immutable`) trừ khi rút (`withdrawn_at`).
- **Hạn (`due_on`) chỉ là hạn của IT** — hệ thống **không** tự cắt quyền ở hạn; quá hạn = hôm nay > `due_on` mà tác vụ chưa xong.
- **Quyền phòng cũ** = quyền cá nhân (seat của riêng người đó, không phải kho dùng chung) có trong ảnh chụp ngày hiệu lực (`snapshot_before.rights`), còn hiệu lực, thu hồi được
  (`isRevocableType`). **Quyền cấp muộn** = quyền cá nhân cấp xong **sau** ảnh chụp cho một Request trả phí phòng cũ mà ngày hiệu lực đã để IT xử lý (§3.4).
- **Request trả phí phòng cũ** = Request trả phí gửi từ phòng cũ, người thụ hưởng là người chuyển (phạm vi `PAID_OLD_DEPARTMENT` của `cancelForBeneficiaryGone`; nghỉ việc dùng
  phạm vi `ALL_OPEN`).
- **Đếm ngày làm việc** (`nthWorkingDayFrom(start, n, nonWorking)`, `src/core/working-days.ts`): `start` là ngày 1 nếu là ngày làm việc, không thì ngày làm việc kế là ngày 1;
  trả ngày làm việc thứ `n`. Ví dụ `nthWorkingDayFrom(T6 11/12, 5)` = T5 17/12; `nthWorkingDayFrom(T2 14/12, 1)` = 14/12.
- **Đ3, Đ4, Đ8**: các đợt sau (giới hạn Request, chữ thông báo, tài liệu Docs). **Neon** code nhánh A (Owner chạy), **Bảo** code nhánh B. `D-n` = mục bỏ (§9).

## 1. Vấn đề, mục tiêu, phạm vi

**Góp ý mentor 14/12** (nguyên ý): "nghỉ 19/12 thì dùng tới 19/12, đúng 19/12 thu hồi; điều chuyển tương tự". **Hiện tại** (`9b8f6abfa`): điều chuyển giữ quyền phòng cũ thêm
5 ngày làm việc rồi mới mở thu hồi; nghỉ việc hạn IT = ngày làm việc kế sau ngày cuối. Giữ từ 0.5: tác vụ `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` không hạn, không
ai nhắc; hồ sơ nghỉ việc qua ngày cuối vẫn `HANDING_OVER`; điều chuyển không thu máy `PC`.

| Mục SPEC | Nội dung                                                                                                               | Task PLAN      | Quyết định                            |
| -------- | ---------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------------------------- |
| §3.1     | Đổi tên thư mục / lớp (PR riêng)                                                                                       | T-A0           | D14-22, D14-33(5)                     |
| §3.2     | Hạn nghỉ việc = ngày cuối                                                                                              | T-A1           | D14-8, D14-19, D14-20                 |
| §3.3     | Điều chuyển: ghi hiệu lực, thông báo, bộ quét, hạn, đóng, pha                                                          | T-A2           | D14-8, D14-16, D14-21, D14-23, D14-30 |
| §3.4     | Request trả phí phòng cũ chờ cấp: hệ thống hủy `QUEUED`; quyền cấp muộn thu qua bộ quét                                | T-A3           | D14-14, D14-15, D14-28                |
| §3.5     | Bỏ R-49 + `K1` năm `QĐ-117c`                                                                                           | T-A4           | D14-9, D14-26                         |
| §3.6     | Ghost seat: giữ tạm dừng khi điều chuyển đang thu hồi; mặc định ân hạn 0                                               | T-A5 (+ T-A10) | D14-12, D14-32                        |
| §3.7     | API, xem trước, bảng điều khiển                                                                                        | T-A6           | D14-17, D14-33(4)                     |
| §3.8     | Báo cáo SLA                                                                                                            | T-A7           | D13-53, D13-67                        |
| §3.9     | Thu máy `PC` khi điều chuyển                                                                                           | T-A8           | D13-5, D13-50, D13-56, D13-65, D13-66 |
| §3.10    | Seed                                                                                                                   | T-A9           | D14-27                                |
| §3.11    | Tham số + migration xóa cột (cuối nhánh)                                                                               | T-A10          | D14-8, D14-12, D14-17, D14-33         |
| §4       | Phần 0.5 còn lại: hạn 3 nguồn, nhắc quá hạn, `revocation` ở quyền người, route ứng viên, job _đã nghỉ việc_, test khóa | T-B1 → T-B7    | D14-31 (làm đủ)                       |

**Ngoài phạm vi:** chữ thông báo chi tiết (Đ4); `QĐ` và BRD (Đ8); bỏ giới hạn Request (Đ3 — đợt này chỉ bỏ miễn `TRANSFER_GRACE`); FE; cơ chế ân hạn ghost seat (giữ, chỉ đổi mặc định).

## 2. Hiện trạng đã kiểm (`9b8f6abfa`)

- **MF-3:** `TransferSettlementService.record` (personnel/transfer) chạy **một lần** cho mỗi điều chuyển: chỉ giao dịch thắng bước lật `PENDING ⟹ EFFECTIVE` của `TransferRepo.settle*`
  (`UPDATE … RETURNING`) nhận dòng. `record` ⟹ `TransferGraceService.open`: `graceOf`, `TransferGraceRepo.claim` (ghi `grace_*`), `TransferEffectsService.apply` (hủy Request trả phí
  phòng cũ chưa có tác vụ sống, trả tiền giữ chỗ — Đợt 1), `keepSnapshot`, audit `DEPARTMENT_TRANSFER.GRACE_OPENED`, `transferGraceStarted`. `TransferGraceSweeper` mỗi giờ:
  `announceUnannounced`, `remind`, `TransferRevocationService.sweep` (hết ân hạn ⟹ `openRevocation` nguồn `TRANSFER` **không hạn**, `transferRightsRevoking`, `closeIfDue`).
  Nhánh cũ "m-17": điều chuyển không có ảnh chụp ⟹ `keepPicture` dựng ảnh lúc quét; `isOldRightOf` lấy quyền có `effectiveFrom ≤ ngày hiệu lực`.
- **Trigger / CHECK đọc cột sẽ xóa hoặc luật sẽ đổi:** `department_transfers_guard()` (bản mới nhất `20261113002000_personnel_transfer_superseded`) đọc `grace_ends_on`,
  `grace_reminder_on`, `reminded_at`, `superseded_by_case_id` và có nhánh mở lại điều chuyển bị thay; `license_assignment_reject_change()` (bản mới nhất
  `20261203000300_w3_personal_rights_allocations`) liệt kê `replaces_assignment_id`; CHECK `offboarding_cases_revocation_due_check` đòi `revocation_due_on > last_working_day`
  (`20261113001100`).
- **Ghost seat khi điều chuyển (`QĐ-90c`):** khuyến nghị ghost seat của người có điều chuyển đã hiệu lực chưa đóng bị tạm dừng (`optimization/decision/decision-transfer.service.ts`,
  `decision-leave.service.ts`, `usage-rules/usage-rules-seat.service.ts`, `usage-rules-context.service.ts`); `escalation.policy.ts` bỏ qua với lý do `TRANSFER_GRACE` (lưu trong
  `escalation-results.json.ts`, `ESCALATION_SKIP_REASONS`).
- **Request đang chờ cấp lúc hiệu lực:** `verdictOf` (`beneficiary-gone-scope.policy.ts`) xét **trạng thái Request**: `EXECUTING`, gia hạn `AWAITING_EXECUTION`, `AWAITING_IT_CLOSE`
  ⟹ `NEEDS_IT_CHECK` (báo IT qua `BeneficiaryGoneItNotice`); còn lại mở ⟹ `CANCEL`. Hủy tác vụ cấp đi qua `ProvisioningCancellationService` (`grantCancelAction`; nguyên nhân
  `BENEFICIARY_TRANSFERRED` đòi bằng chứng ở mọi trạng thái). `preview()` cùng luật, không khóa (dùng bởi `TransferImpactService`).
- **R-49 rải ở:** requests (`TransferGraceHoldContributions`, `graceHoldOf`, `k1Transfer`, `access-request.service.ts` dòng ~214/272/286–294, `access-request-grant.listener.ts`
  `reportRightReplaced`), licensing (`provisioning-replacement.service.ts` — **cùng tệp có guard GH-4** `assertNotSameSwitchSubscription*` phải giữ; `assignment.repo.ts`,
  `assignment-chain.repo.ts` `k1RootOf`, `open-grant-task.repo.ts` SQL thô, `licensing-open-grants.types.ts` `replacedFromAssignmentId`, `licensing.extension-points.ts`
  `reportRightReplaced`, `listRegrantedAssignments`, `listWaitingRegrants`), budgets (`InvoiceAllocationTransferService`), `core/term-limit.ts` (`requiredEndDate`),
  `requests/purchase-invoice/confirmation/k1-annual-confirmation.policy.ts` (chuyển tiếp `QĐ-117c`). `LIMIT_EXEMPTIONS` trong code = `['TRANSFER_GRACE', 'ROLE_ENDED']`.
- **Seed:** điều chuyển tạo qua HTTP (`src/cli/seed/steps/personnel.steps.ts`), khai ở `fixture/shared-demo-v5/usage.ts` (`NV-ITO1` hiệu lực D0, `NV-DES4` D0+7); API chỉ nhận ngày
  hiệu lực ≥ hôm nay (FB-23).
- **VPS:** reset bằng `scripts/ops/seed.sh --confirm-reset <database>` (Owner chạy); `pnpm seed:reset` chỉ cho máy local.

## 3. Thiết kế — nhánh A (Neon)

### 3.1. Đổi tên (D14-22) — PR riêng `chore/d2a0-rename-transfer-effect`, merge `dev` trước mọi task khác

Chỉ `git mv` + sửa import + tên lớp / hàm / kiểu theo bảng; **không** đổi hành vi, không sửa chú thích (chú thích sửa ở task chạm tệp đó). Test cũ phải xanh nguyên.

| Cũ                                                                       | Mới                                                                            |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| thư mục `personnel/transfer-grace/`                                      | `personnel/transfer-effect/`                                                   |
| `transfer-grace.service.ts`, `TransferGraceService.open`                 | `transfer-effective.service.ts`, `TransferEffectiveService.takeEffect`         |
| `transfer-grace.repo.ts`, `TransferGraceRepo`                            | `transfer-effect.repo.ts`, `TransferEffectRepo`                                |
| `transfer-grace.job.ts`, `TransferGraceSweeper`                          | `transfer-effect.job.ts`, `TransferEffectSweeper`                              |
| `transfer-grace.policy.ts` (+ spec)                                      | `transfer-effect.policy.ts` (+ spec)                                           |
| `transfer-grace.dto.ts`, `transfer-grace.types.ts`, `GraceTransferFacts` | `transfer-effect.dto.ts`, `transfer-effect.types.ts`, `EffectiveTransferFacts` |
| Các tệp khác trong thư mục                                               | Giữ tên tệp, chỉ đổi thư mục                                                   |
| Test integration `test/integration/**/transfer-*grace*`                  | Giữ tên (task sau xóa / viết lại)                                              |

### 3.2. Nghỉ việc: hạn = ngày cuối (D14-8, D14-19, D14-20)

- `departure-deadline.policy.ts` `revocationDueOn(lastWorkingDay)` trả **đúng** `lastWorkingDay` (ngày lịch, kể cả T7/CN); bỏ tham số `workingDays`, `nonWorkingDates`,
  `deadlineWindowEnd`, `CALENDAR_WINDOW_DAYS`. `DepartureDeadlineService.revocationDueOn` giữ chữ ký async, không đọc tham số / lịch. Nơi gọi thẳng hàm policy
  (`personnel/dashboard-facts/dashboard-facts.service.ts`) sửa cùng task.
- `BLOCK_NOW` (ngày cuối = hôm nay) ⟹ hạn hôm nay. `isRevocationOverdue` không đổi. IT vẫn mở / xong tác vụ bất kỳ lúc nào trong bàn giao (D14-20).
- CHECK `offboarding_cases_revocation_due_check` thành `revocation_due_on >= last_working_day` — migration riêng của task này
  `20261231005000_personnel_departure_due_on_last_day` (để task sau vẫn chạy được test integration).
- Chữ thông báo nói "trước {revocationDueOn}" (`inbox.policy.ts` chú thích, `notification-texts-org.types.ts` các mã chặn quyền nghỉ việc) đổi thành "chậm nhất trong ngày
  {revocationDueOn}". Mô tả OpenAPI ở `offboarding.dto.ts` / `offboarding.controller.ts`: **nhánh A sửa ở T-A1** (§14.5).

### 3.3. Điều chuyển: ngày hiệu lực (D14-8, D14-16, D14-21, D14-23, D14-30, D14-33(1))

1. **Ghi hiệu lực** (`TransferEffectiveService.takeEffect`, trong giao dịch của `record`): bỏ `claim` (bước lật `settle*` đã bảo đảm chạy một lần) và mọi ghi `grace_*`;
   `TransferEffectsService.apply` (§3.4) rồi `keepSnapshot` **luôn** ghi `snapshot_before` (người không giữ quyền nào ⟹ `rights: []`, không null). Audit mới
   `DEPARTMENT_TRANSFER.TOOK_EFFECT` (`after`: `rights`, `requestsCancelled`, `grantsCancelled`, `requestsToCheck`). Mã `GRACE_OPENED`, `SUPERSEDED` giữ trong danh mục audit (đọc
   dòng cũ), không ghi. `ItHandoverMilestoneService.reached` giữ.
2. **Thông báo duy nhất** (D14-16, D14-30) gửi **trong `takeEffect`**: `TRANSFER_RIGHTS_REVOKING`. Người nhận = người chuyển, trưởng phòng cũ, trưởng phòng mới
   (`getDepartmentHeads` ngày hiệu lực), IT phụ trách phòng cũ và mới (`itAdminsOrSuperAdminOfDeparture`); mỗi người một lần, vai ưu tiên người chuyển > trưởng phòng > IT; gửi cả
   khi `rightCount = 0`. Tham số: `transferId`, `employeeId`, `fromDepartmentId`, `toDepartmentId`, `rightCount` (= số quyền trong ảnh chụp), `dueOn` (= ngày hiệu lực),
   `audience`. Khóa trùng `TRANSFER_RIGHTS_REVOKING:<transferId>`. Đích (`notification-target.policy.ts`) theo `audience` như `TRANSFER_GRACE_STARTED` hôm nay.
   Chữ vi — tiêu đề "Điều chuyển phòng: thu hồi quyền phòng cũ"; nội dung "Quyền của phòng cũ ({rightCount} phần mềm) được thu hồi từ {dueOn}. Cần dùng tiếp ở phòng mới thì gửi
   Request sau khi IT thu hồi xong." (D14-29). Chữ en — "Department transfer: old rights revoked" / "The rights of the old department ({rightCount} software) are revoked from
   {dueOn}. To keep using one in the new department, send a request after IT has revoked it.". Bộ quét **không** gửi thông báo này nữa.
   Bỏ hẳn mã `TRANSFER_GRACE_STARTED`, `TRANSFER_GRACE_ENDING` (đăng ký, chữ, `PersonnelNotifier.transferGraceStarted`/`transferGraceEnding`, `TransferTellingService.remind`/
   `announceUnannounced`).
3. **Bộ quét mỗi giờ** (`TransferEffectSweeper`): chỉ còn `TransferRevocationService.sweep`. Trang chọn = điều chuyển đã hiệu lực, chưa đóng (`pageGraceOver` ⟹ `pageInForce`).
   `revocationDue` = `status = 'EFFECTIVE' && !closed && snapshotBefore !== null`. Mỗi lượt cho một điều chuyển: mở tác vụ cho quyền phòng cũ chưa có lý do `TRANSFER` của điều
   chuyển này và cho quyền đang cấp đã cấp xong (**thay bởi §14.1**), rồi `closeIfDue`. Xóa `keepPicture`, nhánh "m-17" của `isOldRightOf` (ảnh chụp luôn có), `reminderDue`, `legacyAnnouncementDue`,
   `supersedable`, và hàm repo chỉ phục vụ chúng (`findInGraceOf`, `pageReminderDue`, `pageUnannounced`, `claimReminder`, `lockSupersededBy`, `hasNewerThan`, `TransferInGrace`).
4. **Hạn**: quyền phòng cũ `dueOn = transferRevocationDueOn(effectiveOn, ngày mở)` = `max(effectiveOn, ngày mở)` (ngày lịch; hàm thuần ở `transfer-effect.policy.ts`); quyền cấp muộn — **thay bởi §14.1**: quyền đang cấp chưa thu tới khi `COMPLETED`, `dueOn = max(effectiveOn, grantedOn)`. `reopen` (IT mở lại sau thất bại) dùng cùng hàm với ngày mở lại; lý do cũ giữ hạn cũ (bất biến).
5. **Đóng** (`closureDue`) — **thay bởi §13.1**: đã hiệu lực, chưa đóng, `openRights === 0` (quyền phòng cũ + quyền cấp muộn còn hiệu lực) **và** `pendingOldGrants === 0` (§3.4). `closeIfDue` đọc
   `pendingOldGrants` **trước** danh sách quyền. Bộ quét là nơi đóng chính; listener `RevocationListeners` (tác vụ hoàn tất) giữ.
6. **Pha** (`transferPhase`): `PENDING` | `REVOKING` (đã hiệu lực, chưa đóng) | `CLOSED` | `CANCELLED`. `RightOutcome` chỉ còn `REVOKED`, `ENDED`; codec `snapshot_after` từ chối
   `REGRANTED`, `TAKEN_OVER`.
7. **Nghỉ việc ghi khi điều chuyển `REVOKING`:** lý do `DEPARTURE` thêm vào tác vụ đang mở như mọi nguồn (`RevocationService.open`); điều chuyển đóng khi hết quyền.
   `TransferClosureListener` bỏ đăng ký `PersonnelFileHookContributions` (xóa `supersede`, `reopenSuperseded`), sửa `static binds`.

### 3.4. Request trả phí phòng cũ lúc hiệu lực (D14-14, D14-15, D14-28)

- **Điều kiện hủy:** Request trả phí phòng cũ có tác vụ cấp `GRANT` (Request `EXECUTING`, hoặc dòng của người đó ở Request nhóm) hoặc tác vụ gia hạn `EXTEND` (Request gia hạn
  `AWAITING_EXECUTION`) ở trạng thái **`QUEUED`**, đọc **sau khi khóa tác vụ** (thứ tự khóa: tác vụ ⟹ Request/dòng, như `beneficiary-gone-cancellation.service.ts`).
- **Hành động:** hủy tác vụ qua `ProvisioningCancellationService` với nguyên nhân mới `TRANSFER_EFFECTIVE` (thêm vào `GrantCancelCause`, `licensing-open-grants.types.ts`):
  `grantCancelAction(status, 'TRANSFER_EFFECTIVE', _)` = `QUEUED` ⟹ `CANCEL` (không cần bằng chứng); trạng thái khác ⟹ `NOT_APPLICABLE` (không làm gì; Request đi nhánh
  `NEEDS_IT_CHECK`). Rồi hủy Request / dòng như nhánh `CANCEL` của `BeneficiaryGoneClosing` (lý do hủy `SYSTEM_BENEFICIARY_TRANSFERRED`, trả tiền giữ chỗ). Thông báo dùng luật trạng thái có sẵn, không mã mới: IT phụ trách nhận `GRANT_TASK_CANCELLED` (luật `PROVISIONING_TASK.CANCELLED`, `status-rules-withdrawal.policy.ts` —
  sự kiện audit do `ProvisioningCancellationService` ghi); người yêu cầu, người chuyển và Finance (khi có tiền trả về) nhận `REQUEST_CANCELLED_BENEFICIARY_GONE`
  (`status-rule.policy.ts`, `reasonKind` `TRANSFER`). Gia hạn `EXTEND` bị hủy: quyền gốc (trong ảnh chụp) vẫn
  bị thu hồi như mọi quyền phòng cũ.
- **Hệ thống hủy được tác vụ (D14-39):** CHECK `provisioning_tasks_status_columns` hiện bắt tác vụ `CANCELLED` có `closed_by_app_user_id`; hàm hủy licensing chỉ nhận
  `AuthenticatedPrincipal`. Sửa: (1) migration `20261231005010_licensing_task_cancelled_by_system` theo cách của `20261222000200_it_evidence_text_optional` (đọc CHECK đang cài,
  thay vị từ `closed_by_app_user_id IS NOT NULL` của nhánh `CANCELLED` bằng `(closed_by_app_user_id IS NOT NULL OR close_reason = 'TRANSFER_EFFECTIVE')`, dừng nếu lệch);
  (2) `cancelReasonOf('TRANSFER_EFFECTIVE')` = chuỗi `TRANSFER_EFFECTIVE`; (3) `ProvisioningCancellationService` (đường hủy của nguyên nhân này) nhận actor
  `AuthenticatedPrincipal | SystemActor`: `SYSTEM` ⟹ `markCancelled(…, appUserId: null, …)`, `endUnplacedWorkDesignations(endedByAppUserId: null)`, audit
  `PROVISIONING_TASK.CANCELLED` tác nhân hệ thống (`licensingAuditEvent` đã nhận `SystemActor`). Đường hủy của người dùng **không đổi**.
- **Thay bởi §13.2 (bảng quyết định, tên hàm):** `verdictOf` nhận thêm `liveTaskStatus: ProvisioningTaskStatus | null`, đọc qua hàm licensing mới `grantTaskStatusOf(tx, requestId, employeeId, { lock })` (`run`: khóa
  `FOR UPDATE`; `preview`: không khóa): phạm vi `PAID_OLD_DEPARTMENT` + `QUEUED` ⟹ `CANCEL`; phạm vi `ALL_OPEN` **không đổi**. `preview()` (xem trước điều chuyển) dùng cùng luật. `judge()` gọi hàm này (`lock: true`, cùng hàm repo `ProvisioningTaskRepo.lockGrantOfRequest` đang dùng) **thay cho** lời gọi
  `lockGrantOfRequest` hiện có; chữ ký `LicensingApi.lockGrantOfRequest` (trả `boolean`, 10 nơi gọi) **không đổi**.
- **Đã làm** (`RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED`, hoặc Request `AWAITING_IT_CLOSE`) ⟹ `NEEDS_IT_CHECK` như hiện có. Không ghi id vào ảnh chụp (§13.1: quyền đang cấp đã nằm trong ảnh chụp, theo dõi qua `granted_on` + trạng thái tác vụ); audit `TOOK_EFFECT.after.requestsToCheck` = số Request này.
- **Quyền cấp muộn (bộ quét, D14-28) — thay bởi §13.1:** mỗi lượt, với mỗi `requestId` trong `requestsToCheckIds`: `LicensingApi.completedGrantOfRequest(tx, requestId, employeeId)` (có sẵn) trả
  `assignmentId` khi tác vụ cấp đã `COMPLETED` ⟹ quyền đó (nếu còn hiệu lực, thu hồi được) vào danh sách thu hồi: nguồn `TRANSFER`, tham chiếu điều chuyển,
  `dueOn = max(effectiveOn, effectiveFrom)`. Không thông báo riêng (IT thấy tác vụ trong hàng đợi).
- **`pendingOldGrants`** (bỏ — §13.1) = số `requestId` trong `requestsToCheckIds` mà `completedGrantOfRequest` trả null **và** Request còn mở — đọc qua hàm mới
  `RequestsApi.openRequestIdsAmong(ids)`. Request kết thúc không cấp (IT đóng thất bại, hủy) ⟹ không còn chờ.

### 3.5. Bỏ R-49 và `K1` năm `QĐ-117c` (D14-9, D14-26)

- **Hành vi:** người đang giữ phần mềm xin lại gói đó ⟹ `ACCESS_REQUEST.ALREADY_HOLDS_ACCESS` như mọi người; xin được sau khi tác vụ thu hồi hoàn tất (D14-29).
  `LIMIT_EXEMPTIONS` còn `['ROLE_ENDED']` (enum `openapi.json` theo). CHECK `limit_exemption_known` **giữ nguyên** (D14-33(3)).
- **Xóa** (kèm spec / ca spec): `TransferGraceHoldContributions`, `TransferGraceHolding`, `TransferGraceHoldContribution`, `transfer-grace-hold.listener.ts`, `graceHoldOf`,
  `graceHold`, `k1Transfer`, `k1TransferReplacementPeriod`, `requiredEndDate` của `core/term-limit.ts`, `k1TransferReleaseBreakdown`, `transferK1AnnualIfInvoiced`,
  `REGRANT_REFERENCE`, `InvoiceAllocationTransferService`, `BudgetsApi.transferK1AnnualAllocations`, `K1TransferAllocationInput`, `reportRightReplaced`
  (`licensing.extension-points.ts`, `access-request-grant.listener.ts`), `replacedFromAssignmentId` (`licensing-open-grants.types.ts` và nơi dùng), nhánh chuyển tiếp `QĐ-117c`
  của `k1-annual-confirmation.policy.ts`, `listRegrantedAssignments`, `listWaitingRegrants`, `WaitingRegrant`, `regrantsPendingOf`, miễn `TRANSFER_GRACE` của
  `request-limits.{policy,service,repo}.ts`, mọi đọc/ghi `replacesAssignmentId` / `replaces_assignment_id` (kể cả SQL thô ở `assignment.repo.ts`, `assignment-chain.repo.ts`
  `k1RootOf`, `open-grant-task.repo.ts`).
- **`provisioning-replacement.service.ts` không xóa tệp:** giữ `assertNotSameSwitchSubscriptionForClaim`, `assertNotSameSwitchSubscription` (GH-4); xóa `endReplacedRight`,
  `k1TermsOfReplaced` và phần R-49 của `lockLiveRevocation` cùng ca spec của chúng.
- **Giữ:** `switchFromAssignmentId`, `PLAN_SWITCH`; enum phân bổ `TRANSFER_OUT`/`TRANSFER_IN`; `RevocationSource.TRANSFER` (sửa chú thích Prisma: "người giữ chuyển phòng, quyền
  phòng cũ thu hồi từ ngày hiệu lực"). **Không** sửa `grant-settlement.service.ts`, `provisioning-grant-completion.service.ts`, `license-lot-cost.*` (không có R-49).

### 3.6. Ghost seat (D14-12, D14-32)

- Tạm dừng khuyến nghị ghost seat khi người giữ có điều chuyển đã hiệu lực chưa đóng (`QĐ-90c`) **giữ nguyên** (4 tệp decision / usage-rules không sửa logic). Lý do bỏ qua
  `TRANSFER_GRACE` đổi tên **`TRANSFER_REVOKING`** (`escalation.policy.ts`, `escalation.types.ts` `ESCALATION_SKIP_REASONS`, `escalation-results.json.ts`, `escalation.dto.ts`;
  `escalation-facts.service.ts` chỉ chú thích).
- `GHOST_SEAT_REVOCATION_GRACE_DAYS` (ngày lịch): mặc định 7 ⟹ **0** (§3.11), khoảng 0–30 giữ. `not_before` của tác vụ ghost seat = ngày trưởng phòng quyết + tham số.

### 3.7. API, xem trước, bảng điều khiển (D14-17, D14-33(4))

- `GET /department-transfers`, `/:id`: bỏ khối `grace`, query `graceEndsBefore`/`graceEndsFrom` (schema query **strict** ⟹ gửi khóa cũ bị 422), `supersededByCaseId`,
  `oldRights[].regranted` (`transfer-old-rights.service.ts`), pha mới §3.3.6. **Không** thêm `revocationDueOn`.
- `GET /me/department-transfer` (`me-department-transfer.controller.ts`, `my-transfer.service.ts`; `findInGraceOf` ⟹ `findRevokingOf`): trả điều chuyển `REVOKING` của chính người
  gọi (ngày hiệu lực, phòng cũ / mới, quyền phòng cũ); không có ⟹ như hiện có (không dữ liệu).
- Xem trước điều chuyển (Đợt 1 `transfer-impact.service.ts`, `impact-preview.dto.ts`, `transfer-preview.service.ts`): bỏ `graceEndsOn`, `graceReminderOn`, `graceDays()`; `moneyBack`
  **không đổi**; `provisioningInFlight` theo luật §3.4 (`QUEUED` báo "sẽ hủy", còn lại "IT kiểm").
- Bảng điều khiển: bỏ `inGrace`, `graceEndingSoon` (`personnel/dashboard-facts/dashboard-facts.repo.ts`, `personnel-dashboard.{api,types}.ts`, `dashboards/progress/*`); `revoking` = đã
  hiệu lực chưa đóng; `revocationFailed` bỏ điều kiện hết ân hạn. Xóa `graceWindowsOf`, `GraceWindowFacts`, `transferGraceRequests`, `TransferGraceRequestFacts`, `sentInTransferGrace`.

### 3.8. Báo cáo SLA (0.5 §3.8, sửa theo bỏ ân hạn)

- Đơn vị `TRANSFER`: `startOn` = ngày hiệu lực; `dueOn` = `due_on` sớm nhất của **lý do** `TRANSFER` của điều chuyển (`provisioning_task_reasons.due_on` — không lấy hạn tác vụ vì tác
  vụ có thể mang lý do `DEPARTURE` hạn khác); chưa có lý do ⟹ `dueOn` = ngày hiệu lực (báo cáo không dùng "hôm nay"). `LicensingDashboardApi.revocationTasksOf` trả thêm `dueOn`
  theo lý do. `transferWindows` chọn theo `effective_on` trong khoảng. Bỏ `DEPARTURE_REVOCATION_WORKING_DAYS` khỏi `revocationWindows`.
- Đơn vị `TASK`: như 0.5 §3.8. `SlaSource` = `'OFFBOARDING' | 'TRANSFER' | 'TASK'`.
- Bỏ `transferReRequests` (dto, `transferReRequestsOf`, `GraceReRequest`, `GraceWindow`, `reRequests`).

### 3.9. Thu máy `PC` (0.5 §3.7 giữ, thêm)

Như 0.5 §3.7 (migration `20261231005100_devices_return_task_transfer`). Thêm: migration tạo lại `device_return_tasks_guard()` từ bản mới nhất
`20261124134500_device_return_tasks_guard_open_columns`; tệp đọc `offboarding_case_id` phải nhận `null`: `device-return-task-{query,notifier,sweep}.service.ts`,
`device-return-task.{policy,controller}.ts`, `department-open-work.listener.ts`, `return-task-completion.service.ts` (+ spec).

### 3.10. Seed (D14-27, D14-40)

Fixture `src/cli/seed/fixture/shared-demo-v5/usage.ts` hiện có 4 điều chuyển: `NV-ITO1`, `NV-ITO2` hiệu lực D0; `NV-DES4`, `NV-ENG3` hiệu lực D0+7. Sau đợt này mỗi pha **2** điều
chuyển (luật seed 2–3 bản ghi mỗi trạng thái):

| Pha        | Điều chuyển                                                                                                     | Cách tạo                                                                                                                                                                                                                      |
| ---------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PENDING`  | `NV-DES4`, `NV-ENG3` (giữ)                                                                                      | Như hiện có                                                                                                                                                                                                                   |
| `REVOKING` | `NV-ITO1` (giữ) + **1 người mới** (chọn nhân viên đang giữ ≥ 1 quyền cá nhân, chưa có vai đặc biệt) hiệu lực D0 | Như hiện có; tác vụ `TRANSFER` hạn D0, IT chưa làm                                                                                                                                                                            |
| `CLOSED`   | `NV-ITO2` + **1 người mới** (tiêu chí như trên) hiệu lực D0                                                     | Như hiện có, rồi seed cho IT hoàn tất mọi tác vụ `TRANSFER` của họ qua `POST /provisioning-tasks/{id}/revocation-completion` (mẫu `steps/returns.steps.ts`, kèm tệp bằng chứng như `file-kit.ts`); lượt quét đóng điều chuyển |

Không có ca quá hạn sẵn (API không nhận ngày hiệu lực quá khứ; không ghi lùi ngày bằng SQL) — ngày sau seed, 2 điều chuyển `REVOKING` tự quá hạn. Tên 2 nhân viên mới: chọn trong
fixture theo tiêu chí trên, ghi vào `README.md` + `DEMO-DATA-MAP.md`. Sửa thêm: `organization.ts`, `requests-extra.ts` (R53), `demo-fixture.types.ts`, spec `shared-demo-v5-*.spec.ts`,
`seed-steps.spec.ts`; quyết định ghost seat ghi "7 ngày ân hạn" (`usage.ts`) theo mặc định 0; chữ README "ENG1, ENG2, DES1 đang ân hạn" sai (họ chỉ được đặt phòng từ hôm qua) — sửa.
`test/support/seed-v6-queries.ts` bỏ cột `grace_ends_on`. `seed-rerun` xanh.

### 3.11. Tham số + migration xóa cột (cuối nhánh A — D14-8, D14-12, D14-17, D14-27, D14-33)

- `parameter-definitions.policy.ts` (+ spec khóa số): bỏ `TRANSFER_GRACE_WORKING_DAYS`, `TRANSFER_GRACE_REMINDER_WORKING_DAYS`, `DEPARTURE_REVOCATION_WORKING_DAYS`;
  `GHOST_SEAT_REVOCATION_GRACE_DAYS` mặc định 0; mô tả `REVOCATION_DUE_WORKING_DAYS`: "Hạn thu hồi thường: số ngày làm việc IT có để thu hồi một quyền ghost seat, hoàn trả,
  trưởng phòng báo không cần hay hết thời hạn, đếm ngày mở là ngày 1". **Không** xóa dòng `parameter_values` (D14-33(3)). Test chèn dòng 3 khóa bỏ (vd. integration nghỉ việc)
  sửa setup.
- Migration `20261231005200_personnel_drop_transfer_grace` (SQL tay, `SET LOCAL lock_timeout = '5s';`, không bước dữ liệu), theo thứ tự:
  1. `CREATE OR REPLACE FUNCTION department_transfers_guard()` = bản `20261113002000` bỏ 4 cột và bỏ nhánh mở lại điều chuyển bị thay; giữ "ảnh chụp ghi một lần" và khóa cột đóng.
  2. `CREATE OR REPLACE FUNCTION license_assignment_reject_change()` = bản `20261203000300` bỏ `replaces_assignment_id`.
  3. `DROP COLUMN`: `department_transfers.grace_ends_on`, `grace_reminder_on`, `reminded_at`, `superseded_by_case_id` (+ FK/index); `license_assignments.replaces_assignment_id`
     (+ FK, index); `access_requests.replaces_assignment_id` (+ FK `access_requests_replaces_assignment_id_fkey`, CHECK `access_requests_replaces_assignment_check`). Tên FK / index
     lấy từ `prisma/migrations/**`, ghi thân commit.
  4. Kiểm trước khi viết: `git grep -l -E "grace_ends_on|grace_reminder_on|reminded_at|superseded_by_case_id|replaces_assignment_id" prisma/migrations` — hàm / trigger nào (bản
     mới nhất) còn nhắc cột ⟹ tạo lại theo cách bước 1–2, ghi thân commit.
     Prisma: `personnel.prisma`, `licensing.prisma`, `requests.prisma`. Trước task này: `git grep -nE "grace_ends_on|grace_reminder_on|reminded_at|superseded_by_case_id|replaces_assignment_id|graceEndsOn|graceReminderOn|replacesAssignmentId|supersededByCaseId" src test`
     phải 0 kết quả ngoài `src/generated/**`.

## 4. Thiết kế — nhánh B (Bảo)

Bắt đầu khi Bảo xong Đợt 1b nấc 2; tách từ `dev`. Làm **đủ 5 việc** + test khóa (D14-31). Merge **sau A**: CI của B trước khi rebase lên `dev` có A có thể đỏ gate `migration-order`
— không tính là lỗi; xong trước A thì chờ A merge, rebase, rồi mới xin review. B **không** sửa `parameter-definitions.policy.ts`.

### 4.1. Hạn 3 nguồn (0.5 §3.1 mục 1–3)

Tập nguồn = `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` (bỏ `TRANSFER` — A luôn truyền `timing.dueOn`). Hàm thuần mới ở `licensing/provisioning/revocation-open.policy.ts`:
`dueOnOfSource(source, openedOn, n, nonWorking): BusinessDate | null` (nguồn ngoài 3 nguồn ⟹ null). Không migration backfill (D14-27).

### 4.2. Nhắc quá hạn chung — 0.5 §3.2 nguyên văn

### 4.3. `revocation` ở chi tiết quyền của người — 0.5 §3.4 nguyên văn

### 4.4. Route ứng viên kế nhiệm — 0.5 §3.5 nguyên văn

### 4.5. Job tự chuyển _đã nghỉ việc_ (0.5 §3.6) + mô tả hạn nghỉ việc

Như 0.5 §3.6, migration đổi tên `20261231005300_personnel_marked_left_by_system_value`, `20261231005400_personnel_system_marks_left`. Mô tả OpenAPI `revocation.dueOn` (`offboarding.dto.ts`) và mô tả danh sách (`offboarding.controller.ts`) thành "the last working day itself (the IT Admin is late from the next day)" — **A làm ở T-A1** (§14.5), B không sửa.

### 4.6. Test khóa phần đã có — 0.5 T9 (VD-27, VD-28)

## 5. Tệp chung giữa A và B

| Tệp                                                                                                                                                                                          | A làm                                   | B làm                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------- |
| `prisma/models/personnel.prisma`                                                                                                                                                             | Xóa cột điều chuyển                     | Thêm giá trị enum `MARKED_LEFT_BY_SYSTEM`    |
| `notifications/public/notifications.types.ts`, `notifications/inbox/{inbox.policy,notification-target.policy}.ts` (+ spec, `inbox-mf23.policy.spec.ts`, `notification-text.domains.spec.ts`) | Bỏ 2 mã, sửa `TRANSFER_RIGHTS_REVOKING` | Thêm `REVOCATION_TASK_OVERDUE`               |
| `licensing/public/{licensing.api,licensing.types,licensing.extension-points}.ts`, `licensing/licensing.module.ts`                                                                            | Bỏ R-49, thêm `grantTaskStatusOf`       | `revocation` ở `HeldSoftware`, phụ thuộc mới |
| `personnel/personnel.module.ts`, `personnel/README.md`, `licensing/README.md`                                                                                                                | Đổi tên, bỏ provider                    | Thêm provider / mô tả                        |
| Tệp sinh (`openapi.json`, `docs/generated/*`, `src/generated/**`)                                                                                                                            | Sinh lại                                | Sinh lại sau rebase                          |

Mọi tệp khác thuộc đúng một nhánh (PLAN). B rebase sau A, giải xung đột ở các tệp này giữ cả hai phía, sinh lại tệp sinh.

## 6. Hành vi theo vai

| Vai          | Thấy / làm                                                                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Employee     | Ngày hiệu lực: một thông báo "quyền phòng cũ thu hồi từ {ngày}; cần dùng tiếp thì gửi Request sau khi IT thu hồi xong"; xin lại gói đang giữ bị từ chối tới khi thu hồi xong |
| Trưởng phòng | Được báo ngày hiệu lực (phòng cũ và mới); B: chi tiết quyền người trong phòng có nguồn + hạn thu hồi                                                                         |
| IT Admin     | Tác vụ điều chuyển hạn = ngày hiệu lực; nghỉ việc hạn = ngày cuối; quyền cấp muộn hạn = ngày cấp xong; B: 3 nguồn còn lại hạn N ngày làm việc, nhắc quá hạn; thu máy `PC`    |
| Super Admin  | B: hồ sơ tự sang _đã nghỉ việc_, route ứng viên; đặt ân hạn ghost seat 0–30                                                                                                  |
| Finance      | Không đổi                                                                                                                                                                    |

## 7. `VD-n`

Lịch 2026: 11/12 T6, 14/12 T2, 15/12 T3, 16/12 T4, 17/12 T5, 18/12 T6, 19/12 T7, 21/12 T2; không ngày lễ. Mức: U unit, I integration, H http, M migration (I/H/M chỉ chạy CI).

### 7.1. Nhánh A

| VD          | Cho                                                                                                                                        | Khi                                                                                                                  | Thì                                                                                                                                                                                                                                                                                                                                                                                                   | Mức |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| A-1         | Hồ sơ `WITH_LAST_DAY`, ngày cuối T6 18/12                                                                                                  | Ghi hồ sơ; IT mở 2 tác vụ thu hồi                                                                                    | `revocation_due_on` 18/12 (CHECK `>=` nhận); 2 lý do `DEPARTURE` `due_on` 18/12                                                                                                                                                                                                                                                                                                                       | I   |
| A-2         | `revocationDueOn('2026-12-14')`                                                                                                            | Gọi                                                                                                                  | `2026-12-14`                                                                                                                                                                                                                                                                                                                                                                                          | U   |
| A-3         | `revocationDueOn('2026-12-19')` (T7)                                                                                                       | Gọi                                                                                                                  | `2026-12-19`                                                                                                                                                                                                                                                                                                                                                                                          | U   |
| A-4         | Hồ sơ A-1 còn quyền chưa thu                                                                                                               | `isRevocationOverdue` ngày 18/12; 21/12                                                                              | `false`; `true`                                                                                                                                                                                                                                                                                                                                                                                       | U   |
| A-5         | Người giữ Figma (`K2`) + Jira (`K1`), điều chuyển ENG ⟹ DES hiệu lực T2 14/12                                                              | Ghi hiệu lực 14/12                                                                                                   | Ảnh chụp 2 quyền; 1 thông báo `TRANSFER_RIGHTS_REVOKING` (`rightCount` 2, `dueOn` 14/12) cho mỗi: người chuyển, trưởng ENG, trưởng DES, IT ENG, IT DES; audit `TOOK_EFFECT`; 0 thông báo `TRANSFER_GRACE_*`                                                                                                                                                                                           | I   |
| A-6         | Như A-5                                                                                                                                    | Bộ quét 14/12                                                                                                        | 2 tác vụ `TRANSFER` `due_on` 14/12, hàng đợi IT DES; pha `REVOKING`; không thông báo mới                                                                                                                                                                                                                                                                                                              | I   |
| A-7         | Như A-5 nhưng bộ quét lần đầu chạy T4 16/12                                                                                                | Quét 16/12                                                                                                           | `due_on` 16/12                                                                                                                                                                                                                                                                                                                                                                                        | I   |
| A-8         | Hiệu lực T7 19/12                                                                                                                          | Quét 19/12; IT hoàn tất T2 21/12                                                                                     | `due_on` 19/12; SLA đơn vị điều chuyển trễ                                                                                                                                                                                                                                                                                                                                                            | I   |
| A-9         | Người không giữ quyền, hiệu lực 14/12                                                                                                      | Ghi hiệu lực; quét                                                                                                   | `snapshot_before.rights = []`; thông báo `rightCount 0` cho người chuyển, 2 trưởng phòng, IT 2 phòng; quét ⟹ `CLOSED`                                                                                                                                                                                                                                                                                 | I   |
| A-10        | Request trả phí ENG (`GRANT` `QUEUED`); Request gia hạn ENG (`EXTEND` `QUEUED`) cho quyền Jira trong ảnh chụp                              | Hiệu lực 14/12                                                                                                       | 2 tác vụ `CANCELLED` (nguyên nhân `TRANSFER_EFFECTIVE`), 2 Request hủy `SYSTEM_BENEFICIARY_TRANSFERRED`, tiền giữ chỗ về ENG; 2 tác vụ `closed_by_app_user_id` null, `close_reason` `TRANSFER_EFFECTIVE`; IT ENG nhận 2 `GRANT_TASK_CANCELLED`, người yêu cầu nhận `REQUEST_CANCELLED_BENEFICIARY_GONE`; audit `requestsCancelled 2`, `grantsCancelled 2`, `requestsToCheck 0`; Jira vẫn bị thu (A-6) | I   |
| A-11        | Request nhóm 3 người ENG, dòng người chuyển `GRANT` `QUEUED`                                                                               | Hiệu lực 14/12                                                                                                       | Chỉ dòng người chuyển hủy, tác vụ của dòng đó `CANCELLED`; 2 dòng khác giữ                                                                                                                                                                                                                                                                                                                            | I   |
| A-12        | **Thay bởi §13.1.** Request trả phí ENG, tác vụ `GRANT` `IN_PROGRESS`                                                                                          | Hiệu lực 14/12; quét 14/12; IT xong 2 tác vụ thu 15/12; IT xong cấp T4 16/12; quét 16/12                             | 14/12: tác vụ cấp giữ, IT được báo, `requestsToCheckIds` có Request; 15/12 sau quét: điều chuyển **không** đóng; quét 16/12: tác vụ `TRANSFER` cho quyền mới `due_on` 16/12                                                                                                                                                                                                                           | I   |
| A-13        | **Thay bởi §13.1.** Như A-12 nhưng IT đóng tác vụ cấp `CLOSED_FAILED` 16/12                                                                                    | Quét 16/12                                                                                                           | Không mở thu hồi; điều chuyển `CLOSED`                                                                                                                                                                                                                                                                                                                                                                | I   |
| A-14        | Người nghỉ việc chặn quyền ngay (`ALL_OPEN`), Request có tác vụ `GRANT` `QUEUED`                                                           | Chặn quyền                                                                                                           | Kết quả như hiện có (`verdictOf` theo trạng thái Request, nguyên nhân `BENEFICIARY_LEFT`); không có lần gọi nào với `TRANSFER_EFFECTIVE`                                                                                                                                                                                                                                                              | I   |
| A-15        | `verdictOf` phạm vi `PAID_OLD_DEPARTMENT`, Request `EXECUTING`, `liveTaskStatus` = `QUEUED` / `IN_PROGRESS` / `RETRY_SCHEDULED`            | Gọi                                                                                                                  | `CANCEL` / `NEEDS_IT_CHECK` / `NEEDS_IT_CHECK`                                                                                                                                                                                                                                                                                                                                                        | U   |
| A-16        | Người A-5 còn Figma (tác vụ `TRANSFER` chưa xong) gửi Request Figma ở DES                                                                  | Gửi; IT hoàn tất thu hồi; gửi lại                                                                                    | `ALREADY_HOLDS_ACCESS`; lần sau nhận, `limitExemption` null                                                                                                                                                                                                                                                                                                                                           | I   |
| A-17        | Người A-5, tác vụ `TRANSFER` Figma hạn 14/12 đang mở; Super Admin ghi nghỉ việc 16/12, ngày cuối 18/12; IT mở thu hồi theo hồ sơ           | Mở                                                                                                                   | Tác vụ Figma thêm lý do `DEPARTURE` hạn 18/12; hạn tác vụ vẫn 14/12; điều chuyển `REVOKING`, đóng khi tác vụ xong; SLA `TRANSFER` `dueOn` 14/12                                                                                                                                                                                                                                                       | I   |
| A-18        | Điều chuyển ở 4 pha                                                                                                                        | `GET /department-transfers`; gọi kèm `graceEndsBefore`                                                               | `phase` ∈ {`PENDING`, `REVOKING`, `CLOSED`, `CANCELLED`}; không `grace`, `supersededByCaseId`; 422 `VALIDATION_ERROR`                                                                                                                                                                                                                                                                                 | H   |
| A-19        | Khuyến nghị ghost seat mở, người giữ có điều chuyển `REVOKING`                                                                             | `escalation` policy                                                                                                  | `SKIP`, lý do `TRANSFER_REVOKING`                                                                                                                                                                                                                                                                                                                                                                     | U   |
| A-20        | Tham số ghost seat không đặt; trưởng phòng quyết thu hồi T2 14/12; đặt 7                                                                   | Quyết                                                                                                                | `not_before` 14/12; với 7: 21/12                                                                                                                                                                                                                                                                                                                                                                      | U   |
| A-21        | Tác vụ `RETURN` `due_on` 11/12 (ghi thẳng ở fixture) xong 14/12; `PLAN_SWITCH` hạn 15/12 xong 15/12; tác vụ có lý do `TRANSFER` + `RETURN` | `GET /reports/revocation-sla?source=TASK`                                                                            | 2 đơn vị: `RETURN` `dueOn` 11/12 trễ; `PLAN_SWITCH` `dueOn` 15/12 đúng hạn; tác vụ thứ ba không thành đơn vị `TASK`                                                                                                                                                                                                                                                                                   | I   |
| A-22        | A-7 (`due_on` 16/12, hiệu lực 14/12)                                                                                                       | `GET /reports/revocation-sla?source=TRANSFER`                                                                        | `startOn` 14/12, `dueOn` 16/12; phản hồi không có `transferReRequests`                                                                                                                                                                                                                                                                                                                                | H   |
| A-23        | Xem trước điều chuyển của người có Request như A-10 + A-12                                                                                 | `GET` xem trước                                                                                                      | Không `graceEndsOn`, `graceReminderOn`; `moneyBack` như test Đợt 1; Request `QUEUED` "sẽ hủy", `IN_PROGRESS` "IT kiểm"                                                                                                                                                                                                                                                                                | I   |
| A-24        | Sau migration `…5200`                                                                                                                      | Đọc `information_schema.columns`; `UPDATE` đóng 1 điều chuyển đã hiệu lực; `UPDATE` kết thúc 1 quyền                 | 6 cột không còn; hai `UPDATE` thành công                                                                                                                                                                                                                                                                                                                                                              | M   |
| A-25        | Định nghĩa tham số                                                                                                                         | Đọc                                                                                                                  | Không 3 khóa bỏ; `GHOST_SEAT_REVOCATION_GRACE_DAYS` mặc định 0                                                                                                                                                                                                                                                                                                                                        | U   |
| A-26        | `dashboardProgressOf` với 2 điều chuyển `REVOKING`                                                                                         | Gọi policy                                                                                                           | `revoking` 2; không có `inGrace`, `graceEndingSoon`                                                                                                                                                                                                                                                                                                                                                   | U   |
| A-37        | Sau migration `…5010`                                                                                                                      | Ghi tác vụ `CANCELLED` `closed_by_app_user_id` null với `close_reason` `TRANSFER_EFFECTIVE`; với `close_reason` khác | Lần 1 nhận; lần 2 `23514`                                                                                                                                                                                                                                                                                                                                                                             | M   |
| A-27        | Seed                                                                                                                                       | `seed-rerun`                                                                                                         | Xanh; 2 điều chuyển mỗi pha `PENDING`, `REVOKING` (tác vụ hạn D0), `CLOSED` (§3.10)                                                                                                                                                                                                                                                                                                                   | I   |
| A-28        | `transferRevocationDueOn('2026-12-14','2026-12-16')`, `('2026-12-19','2026-12-19')`, `('2026-12-14','2026-12-14')`                         | Gọi                                                                                                                  | 16/12; 19/12; 14/12                                                                                                                                                                                                                                                                                                                                                                                   | U   |
| A-29        | Người A-5 ngày 15/12; người không điều chuyển                                                                                              | `GET /me/department-transfer`                                                                                        | Trả điều chuyển `REVOKING`; không dữ liệu                                                                                                                                                                                                                                                                                                                                                             | H   |
| A-30 → A-36 | = 0.5 VD-23, 23b, 24, 25, 26, 26b, 36 (thu máy `PC`)                                                                                       | —                                                                                                                    | Như 0.5                                                                                                                                                                                                                                                                                                                                                                                               | I/M |

### 7.2. Nhánh B — ánh xạ 0.5

| 0.5                   | 0.7                                                                                                                                                               |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-1                  | **B-1** đổi nguồn: `RETURN` mở T6 11/12 ⟹ `due_on` T5 17/12                                                                                                       |
| VD-2 → VD-6b          | B-2 → B-6b giữ                                                                                                                                                    |
| VD-7, VD-10           | B-7, B-10: tác vụ `TRANSFER` ⟹ `RETURN`                                                                                                                           |
| VD-7b, VD-8, VD-9     | B-7b, B-8, B-9 giữ                                                                                                                                                |
| VD-11, VD-12          | **Bỏ** (thay bằng A-6, A-22)                                                                                                                                      |
| VD-13 → VD-22b        | B-13 → B-22b giữ                                                                                                                                                  |
| VD-23 → VD-26b, VD-36 | **Sang A** (A-30 → A-36)                                                                                                                                          |
| VD-27, VD-28          | B-27, B-28 giữ (T-B6)                                                                                                                                             |
| VD-29 → VD-30, VD-32  | B-29 → B-30, B-32 giữ                                                                                                                                             |
| VD-31                 | **Sang A** (A-21)                                                                                                                                                 |
| VD-34, VD-34b, VD-35  | **Bỏ** (migration backfill bỏ — D14-27)                                                                                                                           |
| 0.5 không có VD-33    | —                                                                                                                                                                 |
| mới                   | **B-1b** (U): gọi thẳng `dueOnOfSource('TRANSFER', …)` ⟹ null. **B-37** (I, sau rebase lên A — thay bởi §13.6): `GET /departures` hồ sơ ngày cuối 18/12 ⟹ `revocation.dueOn` 18/12 |

## 8. `MUT-n` (D14-33(6): CI chỉ cho chỗ rủi ro)

| MUT     | Đột biến                                                                                                                                                     | Test bắt                                       | Chạy     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | -------- |
| MUT-A1  | `transferRevocationDueOn` = ngày hiệu lực + 1                                                                                                                | A-28                                           | máy      |
| MUT-A2  | Bỏ `max(…, ngày mở)`                                                                                                                                         | A-28                                           | máy      |
| MUT-A3  | Hạn nghỉ việc = ngày làm việc kế sau ngày cuối                                                                                                               | A-2, A-3                                       | máy      |
| MUT-A4  | `verdictOf` không hủy `QUEUED` phòng cũ                                                                                                                      | A-15 (máy), A-10 (CI)                          | máy + CI |
| MUT-A5  | `verdictOf` hủy cả `IN_PROGRESS`                                                                                                                             | A-15 (máy), A-12 (CI)                          | máy + CI |
| MUT-A6  | Bộ quét thu cả quyền đang cấp (§14.1)                                                                                                                                    | A-12                                           | CI       |
| MUT-A7  | `closureDue` bỏ điều kiện quyền đang cấp (§13.1)                                                                                                                           | A-12                                           | CI       |
| MUT-A8  | `ALL_OPEN` dùng nguyên nhân `TRANSFER_EFFECTIVE`                                                                                                             | A-14                                           | CI       |
| MUT-A9  | Mặc định ghost seat 7                                                                                                                                        | A-25                                           | máy      |
| MUT-A10 | Escalation không bỏ qua khi `REVOKING`                                                                                                                       | A-19                                           | máy      |
| MUT-A11 | Thu máy mọi loại máy (0.5 MUT-12)                                                                                                                            | spec unit `DeviceReturnTaskService` (lọc `PC`) | máy      |
| MUT-B   | 0.5 MUT-7, MUT-10, MUT-11: CI. 0.5 MUT-1, MUT-2: máy. 0.5 MUT-3 → 6, 9, 14 → 18: máy nếu có spec unit bắt, không thì **bỏ** và liệt kê trong `PROGRESS-B.md` | như 0.5                                        | —        |

## 9. Kiểm, mục bỏ, dừng phiên, CI đỏ

- **Kiểm:** SPEC Đợt 1 bản 1.7 §8; task đổi Prisma: `pnpm prisma:validate` + `pnpm prisma:generate`; cuối nhánh `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`;
  migration SQL tay theo skill `create-migration`, soát bằng agent `prisma-migration-reviewer`.
- **Mục bỏ:** SPEC chưa nói ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS-A.md` / `PROGRESS-B.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn phương án.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; cần sửa tệp ngoài danh sách nhánh (luật này thắng luật mục bỏ).
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi ⟹ sửa kỳ vọng theo SPEC, ghi thân commit; test **chỉ** kiểm ân hạn / R-49 / `SUPERSEDED` / `transferReRequests` ⟹ xóa cả tệp, liệt
  kê trong PROGRESS; (b) test dùng thứ bị xóa trong setup ⟹ sửa setup; (c) test hành vi không đổi đỏ ⟹ sửa code; (d) hạ tầng ⟹ chạy lại 1 lần, vẫn đỏ ⟹ dừng phiên.

## 10. Không làm (đã cân nhắc)

Listener `RequestOutcomeListeners` cho quyền cấp muộn (khóa ngược thứ tự, hoàn tác việc cấp — D14-28); thêm `revocationDueOn` ở API điều chuyển (D14-33(4)); cho xin lại khi quyền
cũ đang bị thu (D14-29); migration dữ liệu (D14-27); thông báo riêng cho quyền cấp muộn.

## 11. Quyết định

D14-4 deploy chung Đợt 1 + 1b + 2 · D14-5 bỏ hẳn ân hạn MF-2/MF-3 · D14-8 hạn = ngày cuối / ngày hiệu lực, bỏ 3 tham số · D14-9 bỏ R-49 · D14-11 gộp vào Đợt 2 · D14-12 ghost seat
mặc định 0 · D14-14 hủy tác vụ cấp đang chờ · D14-15 chưa làm hủy, đã làm cấp xong thu ngay · D14-16 một thông báo, thêm trưởng 2 phòng + IT 2 phòng · D14-17 xóa cột + pha
`SUPERSEDED` · D14-18 2 nhánh nối tiếp · D14-19 ngày lịch · D14-20 không chặn thu sớm · D14-21 bộ quét mỗi giờ · D14-22 đổi tên · D14-23 max(ngày hiệu lực, ngày mở) · D14-26 bỏ
`QĐ-117c` · D14-27 reset VPS, không migration dữ liệu · D14-28 quyền cấp muộn qua bộ quét · D14-29 chấp nhận khoảng trống, sửa chữ · D14-30 thông báo trong giao dịch hiệu lực ·
D14-31 B làm đủ · D14-32 giữ tạm dừng ghost seat, lý do `TRANSFER_REVOKING` · D14-33 bộ mặc định kỹ thuật (7 điểm) · D14-39 hệ thống hủy tác vụ cấp (nới CHECK, actor `SYSTEM`) · D14-40 seed 2 điều chuyển mỗi pha. D14-10, D14-24, D14-25 thay bởi D14-27.

## 12. Lịch sử

0.1 → 0.5 (13/12). **0.10a (15/12)** D15-21: hai migration nhánh B đổi tên `…5300`, `…5400` (phút 62/63 của tên cũ sai DB-15), nội dung giữ. **0.10 (15/12)** §14: đang cấp chỉ xét `GRANT`, đọc lệch, nơi đọc; `GrantTaskRef`, khóa hàng loạt, pha 3a/3b, preview, actor, thứ tự khóa + E5, fixture `QUEUED`, anchor literal; chữ thông báo theo `audience`; seed idempotent; tệp / VD / MUT theo task. **0.9 (15/12)** §13: quyền đang cấp dở chờ cấp xong rồi thu (D15-13, D15-14), bảng quyết định + luồng hủy + khóa + VD đồng thời, thông báo, thứ tự task, seed qua route (D15-15), R-49 bổ sung, grep / tệp / mức VD, nhánh B. **0.8 (14/12)** điều phối tự review trên code: hệ thống hủy tác vụ cấp cần nới CHECK `provisioning_tasks_status_columns` + actor `SYSTEM` (D14-39, migration `…5010`, A-37); seed 2 điều chuyển mỗi pha (D14-40); thông báo hủy dùng luật trạng thái có sẵn. **0.6 (14/12)** gỡ ân hạn + R-49, chia nhánh. **0.7 (14/12)** sau EGM đầy đủ: 2 hàm trigger + CHECK nghỉ việc; bỏ listener (bộ quét bắt quyền cấp muộn qua
`requestsToCheckIds`); bỏ `claim`; thông báo trong giao dịch hiệu lực; ghost seat giữ tạm dừng; danh sách R-49 đủ (SQL thô, giữ guard GH-4); không bước dữ liệu; đóng băng 0.5;
ánh xạ VD; MUT CI rút gọn; seed theo tệp thật; reset VPS bằng `scripts/ops/seed.sh`.

## 13. Bổ sung 0.9 (thắng mọi mục trên khi khác nhau)

> EGM gọn 3 reviewer Sonnet (`D:/FPT/FALL2026/.dev/docs/egm-2026-12-15/d2-0.8/`) + D15-13 → D15-16. Đối chiếu `origin/dev` `f6f555cdd`.

### 13.1. Quyền đang cấp dở (D15-13, D15-14) — thay "Quyền cấp muộn", `pendingOldGrants` của §0, §3.4

- **Hiện trạng code:** IT nhận việc cấp ⟹ `createFromRequest` tạo assignment `effectiveFrom` = ngày nhận, `granted_on` null, tác vụ cấp `insertAndClaim` ⟹ `IN_PROGRESS`; hoàn
  tất ⟹ `recordGranted` ghi `granted_on`, không đổi `valid_from`. `personalSeatsOf` không lọc `granted_on` ⟹ quyền đang cấp **có** trong `snapshot_before.rights`.
- **Luật:** quyền phòng cũ trong ảnh chụp mà `granted_on` null **và** tác vụ cấp (`GRANT`/`EXTEND`) của nó chưa kết thúc (`QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED`) ⟹
  **chưa thu** (không mở tác vụ `TRANSFER`, không tính `openRights`), tính là **đang cấp**. Tác vụ cấp `COMPLETED` ⟹ lượt quét kế mở thu hồi, `dueOn = max(effectiveOn, granted_on)`.
  Tác vụ cấp `CLOSED_FAILED` / `CANCELLED` ⟹ assignment không còn là quyền (đã `failedAt` / `cancelledAt`) ⟹ bỏ. `PersonalSeat` / `personalSeatsOf` thêm `grantedOn`; trạng thái tác
  vụ cấp đọc qua `LicensingApi.grantTaskStatusOfAssignment(tx, assignmentId)` **không khóa** (`ProvisioningTaskRepo` đọc tác vụ `GRANT`/`EXTEND` mới nhất của assignment, không `FOR UPDATE`).
- **Đóng** (`closureDue`): đã hiệu lực, chưa đóng, không còn quyền phòng cũ đang hiệu lực **và** không còn quyền đang cấp. Bỏ `requestsToCheckIds`, `pendingOldGrants`,
  `RequestsApi.openRequestIdsAmong`, `completedGrantOfRequest` trong bộ quét / `closeIfDue` (không cần nữa: quyền đang cấp đã nằm trong ảnh chụp, đếm theo assignment = đúng theo dòng
  của người chuyển, Request nhóm không kẹt). Audit `TOOK_EFFECT.after.requestsToCheck` = số Request `NEEDS_IT_CHECK` (giữ để IT biết).
- **Request cấp mới phòng cũ chưa có tác vụ** lúc hiệu lực (`AWAITING_EXECUTION`): `CANCEL` như hiện có (không có assignment).
- **A-12 (viết lại):** người như A-5 (Figma `K2`, Jira `K1`) + Request trả phí ENG cho Miro, tác vụ `GRANT` `IN_PROGRESS` (assignment Miro `granted_on` null). Hiệu lực T2 14/12; quét
  14/12 ⟹ 2 tác vụ `TRANSFER` (Figma, Jira), **không** tác vụ cho Miro; IT xong 2 tác vụ thu 15/12, quét 15/12 ⟹ điều chuyển **không** đóng; IT cấp xong Miro T4 16/12 (`granted_on`
  16/12); quét 16/12 ⟹ tác vụ `TRANSFER` Miro `due_on` 16/12. **A-13:** như A-12 nhưng IT đóng tác vụ cấp `CLOSED_FAILED` 16/12 ⟹ quét 16/12: không mở thu, điều chuyển `CLOSED`.
  **A-13b:** như A-12 nhưng tác vụ cấp `FAILED` (chưa đóng) ⟹ quét: không mở thu, điều chuyển **không** đóng. **A-13c:** Request nhóm 3 người, dòng người chuyển tác vụ `IN_PROGRESS`, 2
  dòng khác `COMPLETED` ⟹ chỉ quyền người chuyển tính đang cấp; IT `CLOSED_FAILED` dòng đó ⟹ điều chuyển `CLOSED` dù Request nhóm còn mở.
- **MUT-A6** = bộ quét thu cả quyền đang cấp (A-12). **MUT-A7** = `closureDue` bỏ điều kiện quyền đang cấp (A-12, A-13b). **MUT-A12** = hạn quyền cấp xong dùng `effectiveFrom` thay
  `granted_on` (A-12). Tất cả CI.

### 13.2. Hủy tác vụ cấp `QUEUED` lúc hiệu lực (§3.4) — luồng, chữ ký, khóa

- **Bảng quyết định** `verdictOf(scope, request, line, liveTaskStatus)` (`liveTaskStatus`: trạng thái tác vụ `GRANT`/`EXTEND` của Request không nhóm, hoặc của dòng người đó với nhóm;
  `null` khi không có). Chỉ phạm vi `PAID_OLD_DEPARTMENT` đọc `liveTaskStatus`; `ALL_OPEN` giữ nguyên bảng hiện có.

  | Đối tượng (đã `inScope`)                                    | Điều kiện                                 | Kết quả                      |
  | ----------------------------------------------------------- | ----------------------------------------- | ---------------------------- |
  | Không nhóm `EXECUTING`, hoặc `RENEWAL` `AWAITING_EXECUTION` | `liveTaskStatus = QUEUED`                 | `CANCEL`                     |
  | Như trên                                                    | khác `QUEUED` (gồm `null`, `RETRY_SCHEDULED` — đã thử ≥ 1 lần) | `NEEDS_IT_CHECK` |
  | Không nhóm `AWAITING_IT_CLOSE`                              | —                                         | `NEEDS_IT_CHECK` (không đổi) |
  | Không nhóm, trạng thái mở khác                              | —                                         | `CANCEL` (không đổi)         |
  | Dòng nhóm `EXECUTING`                                       | `QUEUED` ⟹ `CANCEL`; khác ⟹ `NEEDS_IT_CHECK` | —                       |
  | Dòng nhóm `AWAITING_IT_CLOSE` / `OPEN_LINE_STATES` khác     | như `byLine` hiện có                      | —                            |

  `byLine(line, liveTaskStatus)` đổi theo bảng. `judge()` gọi `ProvisioningTaskRepo.lockGrantOfRequest(tx, requestId, group ? employeeId : undefined)` (khóa) qua hàm licensing mới
  `LicensingApi.lockGrantTaskStatusOf(tx, requestId, employeeId?)` trả `ProvisioningTaskStatus | null`; `preview()` dùng `LicensingApi.grantTaskStatusOfRequest(tx, requestId, employeeId?)`
  không khóa. Hai hàm này thay `grantTaskStatusOf` của §3.4. Chữ ký `LicensingApi.lockGrantOfRequest` (boolean) không đổi. **A-15b (U):** dòng nhóm `EXECUTING` + `QUEUED` / `IN_PROGRESS` / `null` ⟹ `CANCEL` / `NEEDS_IT_CHECK` /
  `NEEDS_IT_CHECK`; Request không nhóm `EXECUTING` + `null` ⟹ `NEEDS_IT_CHECK`. **MUT-A11b:** `byLine` bỏ qua `liveTaskStatus` (A-11 CI, A-15b máy). **MUT-A8** viết lại: `verdictOf`
  coi `QUEUED` là `CANCEL` cả với `ALL_OPEN` (A-14).
- **Luồng trong `BeneficiaryGoneCancellation.run`** (theo mẫu `DepartureCancellationService`): pha 1 khóa mọi tác vụ cấp của người chuyển cần xét theo **id tăng**; pha 2 khóa Request /
  dòng; pha 3 với mỗi Request `CANCEL` có tác vụ (sắp theo `compareSeatLockOrder(subscriptionId, assignmentId)` của assignment): (1) `LicensingApi.cancelGrantOfRequest(tx, SYSTEM,
  { organizationId, requestId, employeeId: group ? employeeId : undefined, now, cause: 'TRANSFER_EFFECTIVE' })`; (2) kết quả khác `CANCELLED` ⟹ ném `Error` (không xảy ra dưới khóa);
  (3) `closing.cancelRequest` / `cancelLine`. Request `CANCEL` không có tác vụ: bước (3) như hiện có.
- **Actor `SYSTEM`** đi qua: `LicensingApi.cancelGrantOfRequest`, `GrantCancelInput`, `ProvisioningCancellationService`, `AssignmentService.cancel`, `endWithoutSeat`,
  `giveBackReplaced` (T-A4 xóa), `markCancelled(…, appUserId: string | null, …)`; `licensingAuditEvent` đã nhận `SystemActor`. `GrantCancelAction` thêm `NOT_APPLICABLE`; `decide`
  thêm nhánh trả `{ status: 'NOT_APPLICABLE' }` (thêm vào `GrantCancellation`, `licensing.types.ts`). Hằng `TRANSFER_EFFECTIVE_CANCEL_REASON` cạnh
  `BENEFICIARY_TRANSFERRED_CANCEL_REASON` (`licensing-open-grants.types.ts`). `BeneficiaryGoneResult` (`requests/public/requests.types.ts`) thêm `grantsCancelled: number`.
- **Thứ tự trong `TransferEffectsService.apply`:** hủy (`cancelForBeneficiaryGone`) **trước**, rồi mới đọc `seats` cho ảnh chụp / `releaseForTransfer` (assignment vừa hủy không vào
  `rights`, `rightCount`). A-10 thêm: tổng sổ cam kết sau hủy + `releaseForTransfer` không âm, không trả hai lần. A-23: preview khớp run (cả `moneyBack`).
- **Thứ tự trong `TransferSettlementService.record`:** audit `DEPARTMENT_TRANSFER.EFFECTIVE` ⟹ `takeEffect` (`businessToday`, `apply`, `keepSnapshot`, audit `TOOK_EFFECT`, thông báo,
  `ItHandoverMilestoneService.reached`) ⟹ `DevicesApi.openReturnTasksForTransfer` (T-A8). Khóa tổng: tác vụ cấp ⟹ Request / dòng ⟹ thuê bao / assignment (theo `compareSeatLockOrder`) ⟹
  người ⟹ máy ⟹ đăng ký ⟹ việc thu máy. Hạn thu máy (`nthWorkingDayFrom(effectiveOn, 1)`) khác hạn quyền **có chủ ý** (D13-56). Cập nhật bảng thứ tự khóa
  `docs/rules/database-business.md` (thêm `beneficiary-gone` / `takeEffect`).
- **VD đồng thời A-38 (I, 2 connection, barrier):** hai điều chuyển cùng ngày, mỗi người một Request `GRANT` `QUEUED` trên cùng thuê bao pool ⟹ cả hai giao dịch xong, không deadlock.
  **A-39:** bộ quét chạy song song IT hoàn tất tác vụ cấp cùng thuê bao ⟹ không deadlock (bộ quét đọc trạng thái không khóa).
- **Migration `…5010`:** anchor có vị từ trạng thái, đúng dạng `pg_get_constraintdef` trên DB: chỉ trong nhánh `status = 'CANCELLED'::"ProvisioningTaskStatus"` thay
  `closed_by_app_user_id IS NOT NULL` bằng `(closed_by_app_user_id IS NOT NULL OR close_reason = 'TRANSFER_EFFECTIVE')`; dừng `RAISE EXCEPTION` nếu nhánh `CANCELLED` không thấy, thay
  ≠ 1 lần, hoặc nhánh `CLOSED_FAILED` đổi; in định nghĩa cuối vào thân commit. A-37 thêm ca `CLOSED_FAILED` `closed_by_app_user_id` null + `close_reason = 'TRANSFER_EFFECTIVE'` ⟹ `23514`.
- **O1 (ghi chú):** tác vụ cấp `QUEUED` hiếm (claim ngay) — lợi chính là `EXTEND` `QUEUED`. Fixture A-10/A-11 đưa tác vụ về `QUEUED` qua luồng có sẵn (chuyển giao / đặt lại), không SQL.

### 13.3. Thông báo, chữ, audit

- `TransferTellingService.revocationOpened` **bỏ** lời gọi `transferRightsRevoking` (cả đường `reopen`); `PersonnelNotifier.transferRightsRevoking` viết lại theo thân
  `transferGraceStarted` (ưu tiên người chuyển > trưởng phòng > IT, `audience`), gọi trong `takeEffect`. `inbox.policy.ts` `PARAM_KEYS_BY_CODE.TRANSFER_RIGHTS_REVOKING` =
  `['transferId','employeeId','fromDepartmentId','toDepartmentId','rightCount','dueOn','audience']`; `notification-target.policy.ts` đích theo `audience` như `TRANSFER_GRACE_STARTED`
  (chép trước khi xóa mã cũ). `getDepartmentHeads` gọi với ngày hiệu lực. Chuỗi: vi "Quyền của phòng cũ ({rightCount} phần mềm) được thu hồi từ {dueOn:date}. …"; en "… are revoked
  from {dueOn:date}. …" (`dueOn` = ngày hiệu lực, không phải hạn tác vụ). A-6 thêm: 0 thông báo từ bộ quét và `reopen`.
- §3.2: 4 chuỗi ở `notification-texts-org.types.ts` (mã thông báo chặn quyền nghỉ việc, vi + en): vi "trước {revocationDueOn:date}" ⟹ "chậm nhất trong ngày {revocationDueOn:date}"; en
  "by {revocationDueOn:date}" ⟹ "no later than {revocationDueOn:date}". T-A1 bỏ cả đọc `DEPARTURE_REVOCATION_WORKING_DAYS` + `nonWorking` ở `dashboard-facts.service.ts`.
- Audit `TOOK_EFFECT.after`: `rights` (số), `requestsCancelled` (số), `grantsCancelled` (số; T-A2 ghi 0, T-A3 nối `BeneficiaryGoneResult.grantsCancelled`), `requestsToCheck` (số).
- Mô tả OpenAPI `transfer-revocation.controller.ts` (+ `errors`, `http-errors`): bỏ "grace" (T-A2). `offboarding.{dto,controller}.ts` mô tả hạn nghỉ việc: **A sửa ở T-A1** (không
  phải B); `test/http/personnel/offboarding-cases.http-spec.ts` chỉ A sửa; B-37 viết ở tệp test integration riêng.

### 13.4. Thứ tự task nhánh A (build được ở mọi commit)

- T-A2 **không** xóa `findInGraceOf`, `TransferInGrace`, `graceOf`, `graceStartsOn`, `graceWindowEnd`, `graceEndsOn`, `graceReminderOn`, nhánh `IN_GRACE`/`SUPERSEDED` của
  `transferPhase`, `REGRANTED`/`TAKEN_OVER` của `RightOutcome` — chỉ ngừng gọi từ `takeEffect` / bộ quét. Xóa: `findInGraceOf` ⟹ `findRevokingOf` + `TransferInGrace` ở **T-A6** (cùng
  `my-transfer.service.ts`; `transfer-grace-hold.listener.ts` đã xóa ở T-A4); `graceOf` & co ở **T-A6** (cùng `transfer-impact.service.ts`); thu hẹp pha / outcome ở **T-A6** cùng DTO.
  `graceWindowsOf`, `GraceWindowFacts`, `transferGraceRequests`, `TransferGraceRequestFacts`, `sentInTransferGrace` xóa ở **T-A7** (người dùng ở `revocation-sla-*`).
- **Mốc CI 1 dời sau T-A4.** Test ân hạn / R-49 đỏ giữa T-A2 và T-A4 là dự kiến; không sửa trước T-A4, liệt kê trong PROGRESS.
- Phần SLA của A-8, A-17 viết ở T-A7.

### 13.5. Seed (D15-15)

- **Hai nhân viên mới** (fixture không có người phù hợp: ENG4 là ca nghỉ đột ngột, ENG5 là bẫy ghost seat "chưa dùng", ENG1/ENG2/DES1 nằm trong luồng Request demo, FIN1 vai Finance):
  thêm vào `organization.ts` `person('NV-ENG8', 'Vũ Minh Khang', 'khang.vu', 'ENG', 'EMPLOYEE', 'Kỹ sư kiểm thử', 600)` và `person('NV-ENG9', 'Ngô Thanh Hà', 'ha.ngo', 'ENG',
  'EMPLOYEE', 'Kỹ sư dữ liệu', 640)`; `seats.ts` thêm `...seat('github', ['NV-ENG8', 'NV-ENG9'])` (GitHub mua 8, baseline 4 ⟹ 6; sửa chú thích); `usage.ts` thêm
  `{ kind: 'TRANSFER', employee: 'NV-ENG8', toDepartment: 'DES', effectiveInDays: 0 }` (pha `REVOKING`) và `{ kind: 'TRANSFER', employee: 'NV-ENG9', toDepartment: 'FIN',
  effectiveInDays: 0 }` (pha `CLOSED`). Nguồn usage GitHub (nếu có) cho ENG8/ENG9 ghi dòng dùng gần đây (không thành bẫy ghost seat). Spec số lượng seed sửa theo. Seed
  báo thiếu seat GitHub ⟹ dừng phiên, báo điều phối.
- Pha `REVOKING`: sau khi tạo điều chuyển hiệu lực D0, seed gọi `POST /department-transfers/{id}/revocations` bằng tài khoản IT phụ trách phòng mới ⟹ tác vụ `TRANSFER` hạn D0, IT chưa
  làm. Pha `CLOSED`: như trên, rồi IT hoàn tất từng tác vụ (`POST /provisioning-tasks/{id}/revocation-completion` kèm tệp bằng chứng như `file-kit.ts`) ⟹ listener đóng. Thêm vào T-A9:
  `src/cli/seed/steps/personnel.steps.ts`, `returns.steps.ts` (đã có), route trên không đổi hợp đồng.

### 13.6. Xóa R-49 bổ sung (T-A4), migration `…5200`, grep, tệp, mức VD

- **Xóa thêm:** `afterRightReplaced` + `REGRANT_REFERENCE` (`requests/grant/seat-release.service.ts`), `seat-release-k1-transfer.service.spec.ts`, `buildTransferOffsets` /
  `plan.offsets` (`budgets/invoice/invoice-allocation.policy.ts` + spec) nếu chỉ `InvoiceAllocationTransferService` dùng, `lockK1AllocationYears` nếu chỉ phục vụ đường này, cả hàm
  `lockLiveRevocation` của `provisioning-replacement.service.ts`, `AssignmentService.endReplacedByGrant`, `giveBackReplaced`, `regrantedAmong`, `waitingRegrantsOf`. **Hệ quả (D14-26):**
  điều chuyển không còn bù trừ hóa đơn `K1` năm; enum `TRANSFER_OUT`/`TRANSFER_IN` giữ, không còn nơi ghi.
- **`…5200`:** thêm `DROP CONSTRAINT IF EXISTS` trước `DROP COLUMN`: `access_requests_replaces_or_switch_check` (rồi tạo lại không cần — `switch_from_assignment_id` một mình),
  `department_transfers_grace_check`, `department_transfers_superseded_check`. A-24 liệt kê 6 cột (4 `department_transfers`, 1 `license_assignments`, 1 `access_requests`).
- **Grep sửa:** T-A2 `git grep -l -E "TRANSFER_GRACE_(STARTED|ENDING)|transferGraceStarted|transferGraceEnding|\.supersede\(|reopenSuperseded|supersedable|keepPicture|supersededByCaseId" src/modules/personnel src/modules/notifications src/modules/audit test`;
  T-A4 thay `TRANSFER_GRACE` bằng `'TRANSFER_GRACE'` (chuỗi có nháy, chỉ miễn giới hạn); điều kiện T-A10 bỏ qua `ghost_seat` (`git grep -nE "…" src test | grep -v ghost_seat`).
- **Tệp thêm:** T-A2 `test/integration/personnel/transfer-revocation-reopen.integration-spec.ts`, `test/http/personnel/department-transfer-revocations.http-spec.ts`,
  `…/personnel/transfer-effect/transfer-revocation.{controller,errors,http-errors}.ts`; T-A3 `…/licensing/assignment/assignment.service.ts` (+ spec), `…/licensing/public/licensing.types.ts`,
  `…/requests/public/requests.types.ts`, `…/requests/cancellation/beneficiary-gone-cancellation.service.ts`, `…/licensing/provisioning/revocation-read.repo.ts` (`grantedOn`),
  `docs/rules/database-business.md`; T-A6 `…/dashboards/{it-admin/it-admin-dashboard,super-admin/super-admin-dashboard}.service.spec.ts`, `test/http/dashboards/dashboards.http-spec.ts`;
  T-A10 `…/optimization/decision/decision-reclaim.service.spec.ts` (A-20; mock `getValue` trả mặc định thật). Bỏ khỏi T-A5: `escalation-results.json.ts`, `escalation.dto.ts` (chỉ đọc
  `ESCALATION_SKIP_REASONS`). **Luật test:** tệp `test/**`, `*.spec.ts` đỏ theo §9 (a)–(c) được sửa / xóa dù ngoài danh sách, chỉ theo nguyên nhân §9, ghi PROGRESS; `src/**` không
  phải spec vẫn phải trong danh sách / grep.
- **Mức VD:** A-18 tách A-18a (H: query `graceEndsBefore` ⟹ 422) + A-18b (I: 4 pha); A-22, A-29, B-13, B-37 là **I**. B-37: `GET /offboarding-cases/{id}` hồ sơ ngày cuối 18/12 ⟹
  `revocation.dueOn` `2026-12-18`.
- **VD "Cho" bổ sung:** A-10, A-11 người như A-5; A-17: Jira đã xong 15/12, chỉ Figma còn mở nhận lý do `DEPARTURE`; A-7: ghi hiệu lực 14/12, lượt quét mở tác vụ đầu chạy 16/12;
  A-8: bộ quét chạy cả T7; A-14 kiểm quan sát được (tác vụ `QUEUED` giữ, Request `EXECUTING`, `needsItCheck` có Request); A-21 khoảng `from` 01/12/2026, `to` 31/12/2026.

### 13.7. Nhánh B

- **Điều kiện bắt đầu B:** SPEC 0.9 trên `origin/dev` (Đợt 1b đã merge) — bỏ "khi Bảo xong Đợt 1b nấc 2".
- **T-B1:** bỏ `parameter-definitions.policy.ts` (+ spec) khỏi danh sách PLAN-0.5 T1. **T-B3** chỉ: `licensing/public/{licensing.api,licensing.types}.ts`,
  `licensing/provisioning/revocation-view.service.ts` + repo đọc, `personnel/department-member/*` (controller, dto, mapper, service của thư mục), `test/support/api-collection-registry-nested-*`;
  **không** `personnel/transfer/*`. **B-7b, B-8** dùng tác vụ `RETURN` như B-7. **0.5 MUT-1** = bỏ gán hạn cho `RETURN`. Sau rebase lên A: `git grep` khóa tham số bỏ trong test B.
- **Báo chưa bắt đầu:** ghi `D:/FPT/FALL2026/NOTE MD/logs.txt` như A.

## 14. Bổ sung 0.10 (thắng mọi mục trên, kể cả §13, khi khác nhau)

> Reviewer Sonnet đọc riêng §13 (`D:/FPT/FALL2026/.dev/docs/egm-2026-12-15/d2-0.9-s13/`) + D15-17. Đối chiếu `origin/dev` `9b0dcee42`.

### 14.1. "Đang cấp" chỉ xét tác vụ `GRANT` (sửa §13.1)

- `granted_on` chỉ ghi khi tác vụ **`GRANT`** hoàn tất (`recordGranted`); `EXTEND` không ghi; ghế baseline luôn `granted_on` null; hủy `EXTEND` không hủy assignment.
- **Quyền đang cấp** ⟺ `grantedOn` null **và** tác vụ `kind = 'GRANT'` mới nhất của assignment ở `QUEUED`, `RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED`. Mọi trường hợp khác (không có tác vụ
  `GRANT` — gồm ghế baseline và ghế có `EXTEND`; `COMPLETED` có `grantedOn`) **không** phải đang cấp ⟹ thu như thường. Ví dụ: Jira của A-10 (ghế có `EXTEND` vừa bị hủy) vẫn thu.
- **Đọc lệch:** trạng thái `COMPLETED` mà `grantedOn` đọc ra null ⟹ lượt này coi là đang cấp (không mở tác vụ); lượt sau đọc lại. Không bao giờ tính `dueOn` từ `grantedOn` null. Ca U
  cho `rightsToTakeBack`.
- **Nơi đọc:** `PersonalSeatRow` (`RevocationReadRepo.personalSeatsOf`, thêm `grantedOn: true` vào `select`) và `PersonalSeat` (`licensing.types.ts`) thêm `grantedOn: BusinessDate | null` =
  cột `license_assignments.granted_on` (**khác** `HeldSoftware.grantedOn`, vốn là `effectiveFrom`); `RevocationViewService.personalSeatsOf` chép sang. Trạng thái:
  `LicensingApi.grantTaskStatusOfAssignment(tx, assignmentId)` ⟹ `ProvisioningCancellationService` ⟹ `ProvisioningTaskRepo.latestGrantOfAssignment(tx, assignmentId)` (tác vụ
  `kind = 'GRANT'` mới nhất, `ORDER BY created_at DESC LIMIT 1`, không `FOR UPDATE`).
- **Bộ quét / đóng / mở lại:** trong `takeBack` (dùng cho `sweep` và `reopen`) và `closeIfDue`, sau `listPersonalSeatsOf`, gọi `grantTaskStatusOfAssignment` cho mỗi seat `grantedOn`
  null ⟹ `grantStatusOf: Map<assignmentId, ProvisioningTaskStatus | null>`. `rightsToTakeBack(seats, transfer, grantStatusOf)` loại quyền đang cấp; hàm thuần mới
  `grantingRightsOf(seats, transfer, grantStatusOf)` (cùng điều kiện `isOldRightOf`, `validUntil === null`). `closureDue(transfer, left: { openRights, grantingRights, pendingRegrants },
  today)` — T-A3 thêm `grantingRights`, T-A4 xóa `pendingRegrants`. `reopen` chỉ còn quyền đang cấp ⟹ 409 `NOTHING_TO_REVOKE` như hiện có. Hạn quyền cấp xong
  `dueOn = max(effectiveOn, grantedOn)`.
- §13.1 câu "Bỏ `requestsToCheckIds`, `pendingOldGrants`, `RequestsApi.openRequestIdsAmong`, `completedGrantOfRequest`" đọc là **không thêm** (chưa có trong code);
  `completedGrantOfRequest` giữ nguyên (luồng rút Request còn dùng).

### 14.2. Hủy tác vụ `QUEUED`: hàm, pha, khóa (sửa §13.2)

- **Kiểu trả** cho `lockGrantTaskStatusOf` và `grantTaskStatusOfRequest`: `GrantTaskRef | null` = `{ taskId, kind: 'GRANT' | 'EXTEND', status: ProvisioningTaskStatus, assignmentId,
  subscriptionId: string | null }`; `verdictOf` nhận `ref?.status ?? null`. Lớp: `LicensingApi` ⟹ `ProvisioningCancellationService` ⟹ `ProvisioningTaskRepo`.
- **Hàm khóa hàng loạt:** `ProvisioningTaskRepo.lockGrantsOfRequests(tx, refs: { requestId, employeeId? }[])` — một câu `SELECT … ORDER BY t.id FOR UPDATE` trên tác vụ
  `GRANT`/`EXTEND` mới nhất mỗi ref; `LicensingApi.lockGrantTasksOf(tx, refs)` trả `Map<requestId, GrantTaskRef>`.
- **`BeneficiaryGoneCancellation.run`, phạm vi `PAID_OLD_DEPARTMENT`:** pha 1 đọc Request không khóa (biết nhóm / không nhóm) ⟹ `lockGrantTasksOf` (id tác vụ tăng); pha 2 khóa
  Request theo id tăng, rồi dòng theo `employee_id`; tính `verdictOf`; pha **3a** mọi Request / dòng `CANCEL` có tác vụ, sắp `compareSeatLockOrder({ subscriptionId, assignmentId })`:
  `cancelGrantOfRequest(tx, SYSTEM, …)`, kết quả khác `CANCELLED` ⟹ ném `Error`; pha **3b** (sau khi 3a xong hết) mọi Request / dòng `CANCEL`, sắp id Request tăng:
  `closing.cancelRequest` / `cancelLine`. Phạm vi `ALL_OPEN` giữ luồng hiện có. Chữ "theo mẫu `DepartureCancellationService`" đọc là "gọi `cancelGrantOfRequest` như
  `DepartureCancellationService`".
- **Preview:** `preview()` trả thêm `cancelledAssignmentIds` (assignment `GRANT` của các mục sẽ hủy); `TransferImpactService` loại các id đó khỏi `seats` trước khi tính `moneyBack`.
- **Actor `SYSTEM`:** `cancelForWithdrawal`, `decide`, `cancelTask` nhận `actor: AuthenticatedPrincipal | SystemActor`; `cancelTask` dùng `closedBy = isSystemActor(actor) ? null :
  actor.appUserId`; `decide` thêm `case 'NOT_APPLICABLE': return { status: 'NOT_APPLICABLE' }`.
- **Thứ tự khóa (thay câu "Khóa tổng" của §13.2):** người (tầng 1, người gọi đã giữ) ⟹ hồ sơ điều chuyển ⟹ tác vụ cấp (3a) ⟹ Request / dòng (4) ⟹ thuê bao (6) ⟹ assignment (8) ⟹
  cam kết (9) ⟹ **ngoại lệ E5** máy (2b): `takeEffect` mở việc thu máy sau vòng hủy tác vụ cấp — an toàn vì vòng hủy chỉ khóa thuê bao gói `ACCOUNT`, luồng máy chỉ gói
  `DEVICE_KEY`. Thêm E5 và tên `beneficiary-gone-cancellation.service.ts` vào cột "Ví dụ" tầng 3a, 4, 9 của `docs/rules/database-business.md`. Hạn thu máy
  `nthWorkingDayFrom(effectiveOn, 1, nonWorking)`.
- **A-38** thêm ca: mỗi người 2 Request `GRANT` `QUEUED` trên 2 thuê bao pool khác nhau, thứ tự id ngược nhau giữa hai người ⟹ không deadlock. **A-39** gọi thẳng
  `TransferRevocationService.sweep()` song song IT hoàn tất. Dùng `TransferHarness` (`test/support/transfer-harness.ts`), `Barrier` (`test/support/concurrency-harness.ts`).
- **Fixture `QUEUED`:** tác vụ `GRANT` `QUEUED` = IT đang giữ gọi `POST /provisioning-tasks/{id}/report-failure` rồi `POST /provisioning-tasks/{id}/retry` (kênh `MANUAL` không chuyển giao
  được); `EXTEND` `QUEUED` = ngay sau khi Request gia hạn sang `AWAITING_EXECUTION` (chưa ai nhận).
- **Migration `…5010`:** anchor `(status = 'CANCELLED'::"ProvisioningTaskStatus") AND (closed_by_app_user_id IS NOT NULL)`; thay bằng `(status =
  'CANCELLED'::"ProvisioningTaskStatus") AND ((closed_by_app_user_id IS NOT NULL) OR (close_reason = 'TRANSFER_EFFECTIVE'::text))`; `RAISE EXCEPTION` nếu anchor khớp ≠ 1 lần hoặc định
  nghĩa mới không còn đúng 1 cụm `(status = 'CLOSED_FAILED'::"ProvisioningTaskStatus") AND (closed_by_app_user_id IS NOT NULL)`. Coder in `pg_get_constraintdef` trên DB test trước
  khi chốt chuỗi (khác dạng ⟹ dùng đúng dạng in ra, ghi thân commit). A-37 ca `CLOSED_FAILED`: hàng đủ `failed_at`, `failure_kind`, `failure_reason` để lỗi duy nhất là
  `closed_by_app_user_id` null.

### 14.3. Thông báo (sửa §13.3)

- Chữ `TRANSFER_RIGHTS_REVOKING` theo `by: 'audience'` như `TRANSFER_GRACE_STARTED`: MOVER — "Quyền của phòng cũ ({rightCount} phần mềm) được thu hồi từ {dueOn:date}. Cần dùng tiếp ở
  phòng mới thì gửi Request sau khi IT thu hồi xong."; HEAD, IT_ADMIN — "{employeeId:person} chuyển phòng: quyền của phòng cũ ({rightCount} phần mềm) được thu hồi từ {dueOn:date}.";
  en tương ứng ("The rights of the old department ({rightCount} software) are revoked from {dueOn:date}. To keep using one in the new department, send a request after IT has
  revoked it." / "{employeeId:person} moved department: the rights of the old department ({rightCount} software) are revoked from {dueOn:date}."). Đích: MOVER ⟹
  `meDepartmentTransferGet`; HEAD, IT_ADMIN ⟹ `departmentTransferGet`. Giữa T-A2 và T-A6 `/me/department-transfer` trả rỗng — chấp nhận.
- Spec chữ ràng buộc mã cũ (`notification-text.domains.spec.ts`, `notification-text.absent.spec.ts`, `notification-text.clarity-ops.spec.ts`, `notification-target.policy.spec.ts`) thuộc
  luật test §13.6 (sửa theo SPEC, ghi PROGRESS).

### 14.4. Seed (sửa §13.5)

- `organization.ts`: `{ ...person('NV-ENG8', 'Vũ Minh Khang', 'khang.vu', 'ENG', 'EMPLOYEE', 'Kỹ sư kiểm thử', 600), placedDaysAgo: 1 }` và
  `{ ...person('NV-ENG9', 'Ngô Thanh Hà', 'ha.ngo', 'ENG', 'EMPLOYEE', 'Kỹ sư dữ liệu', 640), placedDaysAgo: 1 }`; spec `shared-demo-v5-organization.spec.ts` danh sách người
  `placedDaysAgo` thành 7. `seats.ts` thêm `...seat('github', ['NV-ENG8', 'NV-ENG9'])` (chú thích "bought 8, 6 baseline"); spec `shared-demo-v5-seats.spec.ts` GitHub held 6, free 2.
  `usage.ts` nguồn `github` (roster, không ngày hoạt động) thêm `row('NV-ENG8', null)`, `row('NV-ENG9', null)` cạnh `row('NV-ENG5', null)`. Seed dừng nếu GitHub `held > bought`.
- Bước seed mới `personnel.transfer-revocations` (`personnel.steps.ts`, `needs: ['personnel.events']`, hàm `openTransferRevocations`, chạy lại được): với mỗi điều chuyển `TRANSFER`
  `effectiveInDays: 0` của người **có ≥ 1 quyền cá nhân** (ITO1, ENG8, ENG9): đọc id điều chuyển (`GET /department-transfers?employeeId=…`); đã có tác vụ thu hồi của điều chuyển
  (`GET /provisioning-tasks` lọc theo điều chuyển) ⟹ `present`; chưa ⟹ `POST /department-transfers/{id}/revocations` bằng IT phụ trách phòng **mới**. Pha `CLOSED` (ENG9): hoàn tất
  từng tác vụ (`POST /provisioning-tasks/{id}/revocation-completion`, mẫu `returns.steps.ts`) ⟹ listener đóng. **ITO2** (0 quyền) không gọi route: điều chuyển tự `CLOSED` ở lượt quét
  đầu khi API chạy (A-9); README ghi rõ. Pha `REVOKING`: ITO1 + ENG8; pha `CLOSED`: ENG9 + ITO2 (sau lượt quét đầu).

### 14.5. Danh sách tệp, VD, MUT theo task (PLAN 0.10 theo)

- **T-A1:** thêm `…/personnel/offboarding/{offboarding.dto,offboarding.controller}.ts` (mô tả hạn nghỉ việc); B **không** sửa hai tệp này.
- **T-A3:** thêm `…/personnel/transfer-effect/transfer-effective.service.ts` (nối `grantsCancelled`), `…/licensing/provisioning/{revocation-view.service,revocation-read.repo}.ts`,
  `…/licensing/provisioning/provisioning-task.repo.ts` (`latestGrantOfAssignment`, `lockGrantsOfRequests`), `docs/rules/database-business.md`; VD A-10 → A-15b, A-37 → A-39 (viết test,
  không chạy máy); MUT-A4 → MUT-A8, MUT-A12, **MUT-A13** (= MUT-A11b cũ: `byLine` bỏ qua `liveTaskStatus`). Spec vỡ biên dịch khi thêm trường (`offboarding-revocation.service.spec.ts`,
  `department-head-announcements.spec.ts`, `department-head.service.spec.ts`) thuộc luật test §13.6.
- **T-A6:** thêm `…/personnel/transfer-effect/{transfer-effect.policy,transfer-effect.repo,transfer-effect.types}.ts` (+ `transfer-effect.policy.spec.ts`).
- **T-A7:** thêm `…/personnel/public/personnel-dashboard.{api,types}.ts`, `…/requests/public/requests-dashboard.{api,types}.ts`, `…/requests/my-requests/my-requests-facts.repo.ts`; VD
  A-8, A-17 (phần SLA), A-21, A-22.
- **T-A5:** bỏ `escalation-results.json.ts`, `escalation.dto.ts` khỏi danh sách.
- **T-A9:** thêm `src/cli/seed/fixture/shared-demo-v5/seats.ts` (+ spec seats, organization).
- **Grep:** T-A4 thêm `':!src/modules/optimization/escalation/'`; điều kiện T-A10 thay `| grep -v ghost_seat` bằng loại đường dẫn `':!test/integration/optimization/'`.
- **Bảng §8:** MUT-A6 = "Bộ quét thu cả quyền đang cấp (A-12)".
- **§5 bảng tệp chung:** thêm hàng `licensing/provisioning/{revocation-view.service,revocation-read.repo}.ts` — A: `grantedOn`; B: `revocation` ở `HeldSoftware`. Tên hàm mới ở hàng
  `licensing/public/*`: `lockGrantTaskStatusOf`, `grantTaskStatusOfRequest`, `grantTaskStatusOfAssignment`, `lockGrantTasksOf`.
- **Mốc CI 1 sau T-A4:** đỏ của test ân hạn / R-49 giữa T-A2 và T-A4 **không** sửa trước T-A4 (thắng câu "đỏ ⟹ sửa" của PROMPT-A).
