# SPEC 0.6 — Đợt 2: gỡ ân hạn + thu hồi khi nghỉ việc / điều chuyển (nhánh A `feat/d2a-bo-an-han`, nhánh B `feat/d2b-thu-hoi`)

> 14/12/2026. **0.6** = 0.5 + góp ý mentor 14/12: **gỡ hẳn ân hạn MF-2 / MF-3** và luồng R-49 (D14-5, D14-8 → D14-11), mặc định ân hạn ghost seat 0 ngày (D14-12), các lựa chọn
> D14-14 → D14-27 (Owner 14/12, [DECISIONS](../../coordinator/2026-12-13/DECISIONS.md)). Phần 0.5 còn giữ (hạn 3 nguồn, nhắc quá hạn chung, job _đã nghỉ việc_, thu máy `PC`,
> SLA `TASK`, route ứng viên, `revocation` ở quyền người) chia lại cho hai nhánh. Đối chiếu `origin/dev` `9b8f6abfa` (Đợt 1 #219 đã merge) + VPS chỉ đọc 14/12.
> Đường dẫn `licensing/…`, `personnel/…`, `requests/…`, `devices/…`, `dashboards/…` = `src/modules/…`. Dẫn **tên hàm**; số dòng chỉ để tìm nhanh.
> Bảng ảnh hưởng đầy đủ: [`audits/bo-an-han-2026-12-14/IMPACT.md`](../../audits/bo-an-han-2026-12-14/IMPACT.md).

## 0. Thuật ngữ

- **Tác vụ thu hồi**: dòng `provisioning_tasks` `kind = 'REVOKE'`; mỗi tác vụ có một hay nhiều **lý do** (`provisioning_task_reasons`: `source`, `due_on`, bất biến trừ thao tác rút).
  Hạn tác vụ = hạn sớm nhất của các lý do còn đứng (`effectiveTiming`, `markTiming`).
- **Ngày hiệu lực** điều chuyển = `department_transfers.effective_on`. **Ngày cuối** nghỉ việc = `offboarding_cases.last_working_day`.
- **Quyền phòng cũ** = quyền cá nhân có trong ảnh chụp ngày hiệu lực (`snapshot_before`, `isOldRightOf`), còn hiệu lực, thu hồi được (`rightsToTakeBack`).
- **Ngày làm việc** = T2–T6 không nằm trong `non_working_dates`. **Ngày lịch** = mọi ngày.
- **Trạng thái còn mở** của tác vụ = khác `COMPLETED`, `CLOSED_FAILED`, `CANCELLED`.
- `D-n` = mục bỏ của coder (§9); `D13-n`, `D14-n` = quyết định Owner.

## 1. Vấn đề, mục tiêu, phạm vi

**Góp ý mentor 14/12:** nghỉ việc / điều chuyển thu hồi **đúng ngày** — nghỉ 19/12 thì dùng tới hết 19/12, đúng 19/12 thu hồi; điều chuyển tương tự. Hôm nay: điều chuyển giữ quyền
phòng cũ thêm 5 ngày làm việc (`TRANSFER_GRACE_WORKING_DAYS`), hết ân hạn mới mở thu hồi; nghỉ việc hạn IT = ngày làm việc kế sau ngày cuối
(`DEPARTURE_REVOCATION_WORKING_DAYS` 1). Ngoài ra (giữ từ 0.5): tác vụ `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` không có hạn và không ai được nhắc; hồ sơ nghỉ việc
qua ngày cuối vẫn `HANDING_OVER`; điều chuyển không thu máy `PC`.

| Mã việc               | Nội dung                                                                                    | Nhánh | Quyết định                            |
| --------------------- | ------------------------------------------------------------------------------------------- | ----- | ------------------------------------- |
| NEW-14a               | Gỡ ân hạn MF-3: thu hồi mở ngày hiệu lực, hạn = ngày hiệu lực                               | A     | D14-5, D14-8, D14-21, D14-23          |
| NEW-14a               | Hạn nghỉ việc = ngày cuối, bỏ tham số                                                       | A     | D14-8, D14-19, D14-20                 |
| NEW-14a               | Bỏ R-49 + nhánh tiền `K1` năm `QĐ-117c`                                                     | A     | D14-9, D14-26                         |
| NEW-14a               | Request phòng cũ đang chờ cấp ngày hiệu lực                                                 | A     | D14-14, D14-15                        |
| NEW-14a               | Một thông báo ngày hiệu lực; bỏ `TRANSFER_GRACE_*`                                          | A     | D14-16, D14-25                        |
| NEW-14a               | Xóa 5 cột (+ `reminded_at`), bỏ pha `IN_GRACE`, `SUPERSEDED`                                | A     | D14-17                                |
| NEW-14a               | Ghost seat MF-5: mặc định `GHOST_SEAT_REVOCATION_GRACE_DAYS` = 0                            | A     | D14-12                                |
| FB-15, BL-#47, NEW-02 | Hạn + nhắc quá hạn: 3 nguồn còn lại (`TRANSFER` nay có hạn riêng ở A)                       | B     | D13-1, D13-6, D13-48, D14-27          |
| FB-12                 | Lý do + hạn thu hồi ở chi tiết quyền của người                                              | B     | D13-52                                |
| FB-16                 | Route ứng viên kế nhiệm                                                                     | B     | D13-3, D13-51                         |
| BL-#56                | Job tự chuyển hồ sơ _đã nghỉ việc_                                                          | B     | D13-4, D13-54, D13-57, D13-64         |
| BL-#46                | Thu máy `PC` khi điều chuyển                                                                | A     | D13-5, D13-50, D13-56, D13-65, D13-66 |
| D13-53                | Báo cáo SLA: hạn điều chuyển = `due_on` đã lưu, đơn vị `TASK`                               | A     | D13-53, D13-67                        |
| FB-23, BL-#99         | Ngày cuối / ngày hiệu lực ≥ hôm nay; tác vụ ghost seat mở lại có hạn — **đã có**, test khóa | B     | —                                     |

**Bỏ so với 0.5:** FB-21/FB-22 "hai ngày tách bạch" (nay chỉ còn một ngày); migration gán hạn tác vụ cũ `…5000` (D13-49 — thay bằng reset VPS, D14-27).

**Ngoài phạm vi:** chữ thông báo chi tiết (Đ4); ghi `QĐ` / BRD (Đ8 — bỏ `QĐ-110p`/`q`/`r`, `QĐ-117c`, sửa `BR-MF5-04`); giới hạn Request (Đ3, D14-7 — Đợt 2 chỉ bỏ phần miễn
`TRANSFER_GRACE`); FE; ân hạn ghost seat MF-5 (cơ chế giữ, chỉ đổi mặc định).

## 2. Hiện trạng đã kiểm (`origin/dev` `9b8f6abfa`, VPS 14/12)

- **MF-3:** `TransferSettlementService.record` (personnel/transfer) ⟹ `TransferGraceService.open`: `graceOf` (5 ngày làm việc, nhắc trước 2), `TransferGraceRepo.claim` (ghi
  `grace_ends_on`, `grace_reminder_on` — cũng là cờ "đã mở"), `TransferEffectsService.apply` (hủy Request trả phí phòng cũ, trả tiền giữ chỗ — Đợt 1, ảnh chụp), audit
  `DEPARTMENT_TRANSFER.GRACE_OPENED`, thông báo `TRANSFER_GRACE_STARTED` (người chuyển, trưởng 2 phòng, IT 2 phòng). Bộ quét mỗi giờ `TransferGraceSweeper`: `announceUnannounced`,
  `remind` (`TRANSFER_GRACE_ENDING`), `TransferRevocationService.sweep` (`revocationDue`: hôm nay > `graceEndsOn`) ⟹ `openRevocation` nguồn `TRANSFER`, **không truyền hạn**,
  thông báo `TRANSFER_RIGHTS_REVOKING` (người chuyển + IT phòng mới), `TransferClosureService.closeIfDue`.
- **R-49:** `TransferGraceHoldListener` (`TransferGraceHoldContributions`) ⟹ `RequestFactsService.graceHoldOf`: Request xin lại phần mềm đang giữ trong ân hạn được miễn GH-2
  (`limitExemption = 'TRANSFER_GRACE'`), ghi `access_requests.replaces_assignment_id`; cấp xong thì `ProvisioningReplacementService` kết thúc quyền cũ
  (`license_assignments.replaces_assignment_id`); `K1` năm: `k1TransferReplacementPeriod`, `SeatReleaseService.transferK1AnnualIfInvoiced` ⟹ `BudgetsApi.transferK1AnnualAllocations`
  (người gọi duy nhất). Báo cáo SLA có khối `transferReRequests` (Request xin lại trong ân hạn).
- **Nghỉ việc ghi khi điều chuyển đang ân hạn:** `TransferClosureListener` ⟹ `TransferClosureService.supersede` (đóng điều chuyển, `superseded_by_case_id`), hủy nghỉ việc ⟹
  `reopenSuperseded`.
- **MF-2:** `DepartureDeadlineService.revocationDueOn` = `nthWorkingDayFrom(ngày cuối + 1, DEPARTURE_REVOCATION_WORKING_DAYS)`, lưu `offboarding_cases.revocation_due_on`, truyền
  `timing.dueOn` cho mọi tác vụ của hồ sơ (`OffboardingRevocationService.openOne`). Nơi gọi: `offboarding-change-writer.service.ts`, `departure-impact.service.ts`,
  `block-announcement.service.ts`, `offboarding-case-writer.service.ts`. IT mở tác vụ bất kỳ lúc nào trong bàn giao (không có `notBefore`) — giữ (D14-20).
- **Request đang chờ cấp ngày hiệu lực:** `cancelForBeneficiaryGone` phạm vi `PAID_OLD_DEPARTMENT` (`beneficiary-gone-scope.policy.ts` `verdictOf`): Request có tác vụ sống
  (`EXECUTING`, gia hạn `AWAITING_EXECUTION`) hoặc `AWAITING_IT_CLOSE` ⟹ `NEEDS_IT_CHECK` (chỉ báo IT); quyền cấp xong sau ảnh chụp **không** bị thu hồi. `grantCancelAction`
  với `BENEFICIARY_TRANSFERRED` đòi bằng chứng kiểm với hãng ở mọi trạng thái.
- **Tham số:** `TRANSFER_GRACE_WORKING_DAYS` 5, `TRANSFER_GRACE_REMINDER_WORKING_DAYS`, `DEPARTURE_REVOCATION_WORKING_DAYS` 1, `GHOST_SEAT_REVOCATION_GRACE_DAYS` mặc định 7
  (VPS đặt riêng 0), `REVOCATION_DUE_WORKING_DAYS` mặc định 5.
- **VPS 14/12:** điều chuyển 2 đang ân hạn, 2 đang thu hồi, 1 đóng, 0 `SUPERSEDED`; 0 dòng `replaces_assignment_id` ở cả hai bảng; 0 quyền `K1` năm còn hiệu lực; 5 tác vụ
  `TRANSFER` `QUEUED` không hạn; 6 hồ sơ nghỉ việc chưa đóng. **Sau deploy Owner chạy `seed:reset`** (`prisma migrate reset` + seed) ⟹ không cần migration dữ liệu (D14-27).

## 3. Thiết kế — nhánh A (Neon) `feat/d2a-bo-an-han`

### 3.1. Điều chuyển: thu hồi mở ngày hiệu lực (D14-8, D14-21, D14-23)

1. **Đổi tên** (D14-22, `git mv`): thư mục `personnel/transfer-grace/` ⟹ `personnel/transfer-effect/`; `TransferGraceService` ⟹ `TransferEffectiveService` (`open` ⟹ `takeEffect`),
   `TransferGraceRepo` ⟹ `TransferEffectRepo`, `TransferGraceSweeper` ⟹ `TransferEffectSweeper`, `transfer-grace.policy.ts` ⟹ `transfer-effect.policy.ts`, `transfer-grace.{dto,types,job}.ts`
   theo cùng mẫu; `GraceTransferFacts` ⟹ `EffectiveTransferFacts`; mọi chú thích nói "grace" của MF-3 viết lại. Tên giữ: `TransferEffectsService`, `TransferRevocationService`,
   `TransferClosureService`, `TransferTellingService`, `TransferImpactService`, `transfer-sweep.policy.ts`.
2. **Ngày hiệu lực** (`TransferEffectiveService.takeEffect`, trong giao dịch hiệu lực như hôm nay): cờ "đã ghi hiệu lực" = `snapshot_before IS NOT NULL` (`claim` đổi điều kiện từ
   `grace_ends_on IS NULL` sang `snapshot_before IS NULL`, vẫn một câu `UPDATE … RETURNING` để idempotent); `TransferEffectsService.apply` như hôm nay + §3.4; audit mới
   `DEPARTMENT_TRANSFER.TOOK_EFFECT` (`after`: `rights`, `requestsCancelled`, `requestsToCheck`, `grantsCancelled`); mã cũ `DEPARTMENT_TRANSFER.GRACE_OPENED` **giữ** trong danh mục
   audit (đọc dòng cũ) nhưng không ghi nữa. **Không** gửi thông báo ở bước này (thông báo đi cùng thu hồi — §3.5). `ItHandoverMilestoneService.reached` giữ.
3. **Bộ quét mỗi giờ** (`TransferEffectSweeper`): bỏ `announceUnannounced`, `remind`; giữ `TransferRevocationService.sweep`. Trang chọn = điều chuyển `EFFECTIVE`, chưa đóng
   (`pageGraceOver` ⟹ `pageInForce`). `revocationDue` (transfer-sweep.policy) = `status = 'EFFECTIVE' && !closed`. Bỏ `reminderDue`, `legacyAnnouncementDue`, `supersedable`,
   `graceEndsOn`/`graceReminderOn` khỏi `SweptTransfer`.
4. **Hạn** (D14-19, D14-23): `TransferRevocationService.takeBack` truyền `timing: { dueOn }` với `dueOn = max(effectiveOn, hôm nay)` theo **ngày lịch** (hôm nay =
   `businessToday`): bộ quét thấy đúng ngày ⟹ hạn = ngày hiệu lực kể cả T7/CN; thấy muộn (máy chủ tắt) ⟹ hạn = ngày mở. Hàm thuần mới `transferRevocationDueOn(effectiveOn, today)`
   trong `transfer-effect.policy.ts`. `reopen` (IT mở lại sau thất bại) dùng cùng hàm.
5. `closureDue` = `EFFECTIVE && !closed && openRights === 0 && pendingOldGrants === 0` (bỏ điều kiện `today > graceEndsOn`; `pendingRegrants` ⟹ `pendingOldGrants` — §3.4).
6. **Pha** (`transferPhase`, `transfer-effect.policy.ts`): `PENDING` | `REVOKING` (đã hiệu lực, chưa đóng) | `CLOSED` | `CANCELLED`; bỏ `IN_GRACE`, `SUPERSEDED`
   (`transferPhaseSchema` theo).
7. **Xem trước điều chuyển** (Đợt 1 `transfer-impact.service.ts`): bỏ `graceEndsOn` khỏi phản hồi; tiền trả về (`moneyBack`, `transferReleaseEndsOn`) **không đổi**.
8. `GET /department-transfers`, `GET /department-transfers/:id`: bỏ khối `grace` và query `graceEndsBefore`, `graceEndsFrom`; thêm `revocationDueOn` (0.5 §3.3 giữ phần này:
   `LicensingApi.revocationDueOnOfTransfers(transferIds)` — còn tác vụ còn mở ⟹ `min(due_on)` của chúng; hết ⟹ `max(due_on)` đã có; chưa có ⟹ không có trong kết quả ⟹ `null`).
   Sửa `transfer.dto.ts`, `transfer.mapper.ts`, `transfer-query.service.ts`, `transfer.repo.ts`, `transfer.types.ts`, mô tả route `transfers.controller.ts`.
   `GET /me/department-transfer` (`me-department-transfer.controller.ts`, `my-transfer.service.ts`): bỏ ngày ân hạn, thêm `revocationDueOn`.
9. **Nghỉ việc ghi sau ngày hiệu lực:** không còn `supersede` — `TransferClosureListener` bỏ hook `onRecorded` / `onCancelled` (giữ hook `RevocationListeners` đóng điều chuyển khi
   tác vụ hoàn tất); lý do `DEPARTURE` thêm vào tác vụ đang mở như hôm nay; điều chuyển đóng khi hết quyền phòng cũ. Bỏ `supersede`, `reopenSuperseded`, `RightOutcome` `TAKEN_OVER`,
   `REGRANTED` (giữ `REVOKED`, `ENDED`); audit `DEPARTMENT_TRANSFER.SUPERSEDED` giữ trong danh mục (đọc dòng cũ), không ghi.
10. **Bảng điều khiển** (`personnel/dashboard-facts`, `dashboards/progress`): khối điều chuyển bỏ `inGrace`, `graceEndingSoon`; giữ `revoking` (= `EFFECTIVE` chưa đóng),
    `revocationFailed` (bỏ điều kiện "hết ân hạn"). `graceWindowsOf`, `GraceWindowFacts`, `transferGraceRequests`, `TransferGraceRequestFacts`, `sentInTransferGrace` bỏ.
11. **Escalation MF-5** (`optimization/escalation`): bỏ lý do `TRANSFER_GRACE` / `inTransfer` (`escalation.policy.ts`, `escalation.types.ts`, `escalation-facts.service.ts`).

### 3.2. Nghỉ việc: hạn = ngày cuối (D14-8, D14-19, D14-20)

- `departure-deadline.policy.ts`: `revocationDueOn(lastWorkingDay)` trả **chính** `lastWorkingDay` (ngày lịch, không dời ngày nghỉ); bỏ tham số `workingDays`, `nonWorkingDates`,
  `deadlineWindowEnd`, `CALENDAR_WINDOW_DAYS`. `DepartureDeadlineService.revocationDueOn` không đọc tham số / lịch nữa (giữ chữ ký async để 4 nơi gọi không đổi).
- Hồ sơ `BLOCK_NOW` (ngày cuối = hôm nay) ⟹ hạn hôm nay. `isRevocationOverdue` không đổi (quá hạn từ ngày sau hạn).
- Mô tả: `offboarding.dto.ts` (dòng ~107) và `offboarding.controller.ts` (mô tả danh sách, dòng ~145) — **nhánh B sửa** (B đã sửa hai tệp này ở §4.5); A **không** đụng.

### 3.3. Bỏ R-49 và nhánh `K1` năm (D14-9, D14-26)

- requests: bỏ `TransferGraceHoldContributions`, `TransferGraceHolding`, `TransferGraceHoldContribution` (`requests.extension-points.ts`), `graceHoldOf`, `graceHold`, `k1Transfer`
  (`request-facts.service.ts`, `resolveTransferContext` chỉ còn `heldAccess`); `k1TransferReplacementPeriod` (`access-request.policy.ts`); ghi `replacesAssignmentId`
  (`access-request-submission.mapper.ts`, `access-request.repo.ts`, `access-request.types.ts`, `access-request-record.mapper.ts`, `access-request.dto.ts`); miễn `TRANSFER_GRACE`
  (`request-limits.policy.ts`, `request-limits.service.ts`, `request-limits.repo.ts`, `request-ticket-precheck.service.ts`, `request-preview.service.ts`/`.dto.ts`,
  `my-requests-facts.repo.ts`, `year-start-commitments.repo.ts`): người đang giữ phần mềm xin lại gói đó ⟹ `ACCESS_REQUEST.ALREADY_HOLDS_ACCESS` như mọi người; xin được sau khi
  tác vụ thu hồi hoàn tất. Giá trị `limitExemption` còn lại: `TRANSFER_OVERLAP`, `ROLE_ENDED` (CHECK `access_requests_limit_exemption_known`, `access_request_lines_limit_exemption_known` tạo lại ở migration §3.9).
  Không có Request nào còn `TRANSFER_GRACE` sau reset (D14-27); trên DB còn dòng cũ migration sẽ lỗi — chấp nhận.
- requests/grant: `SeatReleaseService` bỏ nhánh thay quyền (`transferK1AnnualIfInvoiced`, `REGRANT_REFERENCE`, `k1TransferReleaseBreakdown` trong `seat-release.policy.ts`);
  `grant.policy.ts`, `grant-settlement.service.ts` bỏ phần R-49.
- licensing: bỏ `provisioning-replacement.service.ts` (cả tệp + spec), phần R-49 của `provisioning-grant-writer.service.ts`, `provisioning-grant.policy.ts`,
  `provisioning-grant-completion.service.ts`, `assignment.service.ts` (`giveBackReplaced`), `assignment.repo.ts`, `assignment.policy.ts`, `licensing.api.ts`, `licensing.types.ts`,
  `licensing.extension-points.ts`. **Giữ** đổi gói `switchFromAssignmentId` (GH-4, `PLAN_SWITCH` — không phải R-49).
- budgets: bỏ `InvoiceAllocationTransferService` (`invoice-allocation-transfer.service.ts` + spec), `BudgetsApi.transferK1AnnualAllocations`, kiểu `K1TransferAllocationInput`
  (`budgets.types.ts`); `invoice-allocation.policy.ts`, `license-lot-cost.policy.ts`/`.service.ts` chỉ sửa chỗ nhắc R-49 / `QĐ-117c` (coder đọc từng chỗ — chỗ là hành vi
  khác R-49 ⟹ giữ + `D-n`). Giá trị enum phân bổ `TRANSFER_OUT`/`TRANSFER_IN` **giữ** trong Prisma (không migration enum).
- `LicenseEndReason` `TRANSFER`: giữ giá trị, sửa chú thích Prisma ("người giữ chuyển phòng, quyền phòng cũ thu hồi từ ngày hiệu lực").

### 3.4. Request phòng cũ đang chờ cấp ngày hiệu lực (D14-14, D14-15)

- **Chưa ai làm ⟹ hủy** (trong `TransferEffectsService.apply`, cùng giao dịch hiệu lực): Request trả phí phòng cũ (phạm vi `PAID_OLD_DEPARTMENT`) có tác vụ cấp (`GRANT`) hoặc gia hạn
  (`EXTEND`) trạng thái **`QUEUED`** ⟹ hệ thống hủy tác vụ + Request (hoặc dòng của người đó với Request nhóm), trả tiền giữ chỗ như nhánh `CANCEL` hiện có, lý do
  `SYSTEM_BENEFICIARY_TRANSFERRED`; báo IT + người yêu cầu như `BeneficiaryGoneItNotice` / thông báo hủy có sẵn. Cách làm: `verdictOf` nhận thêm trạng thái tác vụ sống
  (`liveTaskStatus`), phạm vi `PAID_OLD_DEPARTMENT` + `QUEUED` ⟹ `CANCEL`; hủy tác vụ qua licensing với nguyên nhân mới `TRANSFER_EFFECTIVE` của `grantCancelAction`
  (`QUEUED` ⟹ `CANCEL` không cần bằng chứng; mọi trạng thái khác ⟹ không áp dụng cho nguyên nhân này). Phạm vi `ALL_OPEN` (nghỉ việc) **không đổi**.
- **Đã làm** (`RETRY_SCHEDULED`, `IN_PROGRESS`, `FAILED`, Request `AWAITING_IT_CLOSE`) ⟹ như hôm nay `NEEDS_IT_CHECK`, báo IT. Khi Request đó kết thúc **cấp xong** sau ngày
  hiệu lực: listener mới của personnel trên `RequestOutcomeListeners` (`transfer-effect/transfer-old-grant.listener.ts`): sự kiện `GRANTED`, người thụ hưởng có điều chuyển
  `EFFECTIVE` chưa đóng với `fromDepartmentId = event.departmentId` và `effectiveOn ≤ endedOn` ⟹ mở thu hồi nguồn `TRANSFER` (tham chiếu điều chuyển) cho quyền vừa cấp, hạn =
  `endedOn` (D14-15), cùng giao dịch kết thúc Request; thông báo §3.5 khóa `TRANSFER_RIGHTS_REVOKING:<transferId>:<assignmentId>`. Quyền đó không nằm trong ảnh chụp ⟹
  `rightsToTakeBack` nhận thêm danh sách quyền "cấp muộn của phòng cũ" — coder chọn chỗ đọc (tham chiếu Request của quyền); không tìm được cách đọc sạch ⟹ `D-n`, dừng mục.
- **Đóng điều chuyển chờ** (`pendingOldGrants`): số Request trả phí phòng cũ của người đó còn ở `EXECUTING` / `AWAITING_IT_CLOSE` / gia hạn `AWAITING_EXECUTION` (đọc qua
  `RequestsApi`, hàm mới `openOldDepartmentGrantsOf(employeeId, fromDepartmentId)`) — thay `regrantsPendingOf`.

### 3.5. Thông báo (D14-16, D14-25)

- Bỏ mã `TRANSFER_GRACE_STARTED`, `TRANSFER_GRACE_ENDING` khỏi `IN_APP_NOTIFICATION_CODES`, `PARAM_KEYS_BY_CODE`, `notification-target.policy.ts`, `notification-texts-org.types.ts`;
  bỏ `PersonnelNotifier.transferGraceStarted`, `transferGraceEnding`; `TransferTellingService` bỏ `remind`, `announceUnannounced`. Dòng cũ trong hộp thư mất cùng reset VPS (D14-27).
- `TRANSFER_RIGHTS_REVOKING` là **thông báo duy nhất** của ngày hiệu lực, gửi trong lượt quét mở thu hồi (`TransferTellingService.revocationOpened`): người nhận = người chuyển,
  trưởng phòng cũ, trưởng phòng mới (`getDepartmentHeads` ngày hiệu lực), IT phụ trách phòng cũ và phòng mới (`itAdminsOrSuperAdminOfDeparture`), mỗi người một lần, ưu tiên vai
  người chuyển > trưởng phòng > IT (như `transferGraceStarted` hôm nay). Gửi **kể cả khi `rightCount = 0`** (người không giữ quyền nào — điều chuyển đóng cùng lượt).
  Tham số: `transferId`, `employeeId`, `fromDepartmentId`, `toDepartmentId`, `rightCount`, `dueOn`, `audience` (sửa `PARAM_KEYS_BY_CODE`). Khóa trùng giữ
  `TRANSFER_RIGHTS_REVOKING:<transferId>`; quyền cấp muộn (§3.4) khóa `…:<transferId>:<assignmentId>`, chỉ gửi người chuyển + IT phòng mới. Chữ vi/en sửa tối thiểu cho đúng nghĩa
  "Quyền phòng cũ ({rightCount} phần mềm) thu hồi từ {dueOn}; cần dùng tiếp thì gửi Request ở phòng mới" (chữ chi tiết Đ4).

### 3.6. Tham số (D14-8, D14-12)

`parameter-definitions.policy.ts` (+ `parameter-definitions.policy.spec.ts` khóa số): bỏ `TRANSFER_GRACE_WORKING_DAYS`, `TRANSFER_GRACE_REMINDER_WORKING_DAYS`,
`DEPARTURE_REVOCATION_WORKING_DAYS`; `GHOST_SEAT_REVOCATION_GRACE_DAYS` mặc định 7 ⟹ **0** (khoảng 0–30 giữ nguyên — Super Admin vẫn đặt
1–30); mô tả `REVOCATION_DUE_WORKING_DAYS`: "Hạn thu hồi thường: số ngày làm việc IT có để thu hồi một quyền ghost seat, hoàn trả, trưởng phòng báo không cần hay
hết thời hạn, tính từ ngày mở" (nhánh B dùng). Test dựa mặc định 7 sửa theo (đọc `git grep GHOST_SEAT_REVOCATION_GRACE_DAYS` trong test). Dòng `parameter_values` của 3 khóa bỏ:
migration §3.8 xóa (khóa không còn định nghĩa ⟹ đọc sẽ lỗi).

### 3.7. Báo cáo SLA (D13-53, D13-67 — chuyển từ 0.5 §3.8, sửa theo gỡ ân hạn)

- Đơn vị `TRANSFER`: `startOn` = ngày hiệu lực; `dueOn` = `due_on` sớm nhất các tác vụ của điều chuyển (`LicensingDashboardApi.revocationTasksOf` trả thêm `dueOn`); điều chuyển
  chưa có tác vụ ⟹ `dueOn = max(effectiveOn, hôm nay)` (cùng hàm §3.1.4). Bỏ `DEPARTURE_REVOCATION_WORKING_DAYS` khỏi `dashboard-facts.service.ts` (`revocationWindows`).
  `transferWindows` (dashboard-facts.repo) chọn theo `effective_on` trong khoảng thay `grace_ends_on + 1`.
- Đơn vị `TASK` (0.5 §3.8 giữ nguyên): mỗi tác vụ thu hồi có `due_on` mà không có lý do đang đứng `DEPARTURE`, `ABRUPT_DEPARTURE`, `TRANSFER`; `startOn` = ngày tạo; đúng hạn ⟺
  hoàn tất ≤ `dueOn`; `LicensingDashboardApi.revocationTaskUnitsOf(from, to)`. `SlaSource` = `'OFFBOARDING' | 'TRANSFER' | 'TASK'`.
- Bỏ khối `transferReRequests` khỏi phản hồi (`revocation-sla.dto.ts`, `revocation-sla.policy.ts` `transferReRequestsOf`, `GraceReRequest`, `GraceWindow`,
  `revocation-sla-query.service.ts` `reRequests`). Sửa mô tả "day after the grace" ở policy / controller.

### 3.8. Thu máy `PC` khi điều chuyển (D13-5, D13-50, D13-56, D13-65, D13-66 — 0.5 §3.7 giữ nguyên)

Như 0.5 §3.7: điểm móc `TransferSettlementService.record`; `DevicesApi.openReturnTasksForTransfer(tx, { employeeId, transferId, departmentId: phòng cũ, dueOn })`,
`dueOn = nthWorkingDayFrom(ngày hiệu lực, 1, ngày nghỉ)` (D13-56, khác hạn thu hồi quyền); `DeviceReturnTaskService` tách vòng lặp, lọc `PC` qua `device_type`; lỗi lan (D13-65);
việc ở lại với điều chuyển khi nghỉ việc sau đó (D13-66); `LAP`/`OTH` không sinh việc. Migration `20261231005100_devices_return_task_transfer` đúng như 0.5 (cột `transfer_id`,
`offboarding_case_id` bỏ `NOT NULL`, `CHECK` một chủ, hàm `device_return_tasks_guard()` thêm `transfer_id` bất biến). DTO việc thu máy: `offboardingCaseId` nullable + `transferId`.

### 3.9. Migration nhánh A (cấu trúc, không dữ liệu — D14-27)

- `20261231005000_personnel_drop_transfer_grace` (SQL tay, `SET LOCAL lock_timeout = '5s';`): xóa `department_transfers.grace_ends_on`, `grace_reminder_on`, `reminded_at` (cột thứ 6,
  chỉ ghi khi nhắc ân hạn — cùng D14-17), `superseded_by_case_id` (+ FK, index, CHECK nhắc tới các cột này — liệt kê bằng `\d department_transfers` trên DB CI, ghi thân commit);
  `license_assignments.replaces_assignment_id` (+ FK, index `@@index([replacesAssignmentId])`); `access_requests.replaces_assignment_id` (+ FK
  `access_requests_replaces_assignment_id_fkey`, CHECK `access_requests_replaces_assignment_check` — tạo ở `20261113002100_requests_replaces_assignment`); xóa `parameter_values`
  của 3 khóa bỏ; tạo lại 2 CHECK `limit_exemption_known` chỉ còn `('TRANSFER_OVERLAP', 'ROLE_ENDED')`. Prisma: `personnel.prisma`, `licensing.prisma` (`replaces`, `replacedByRequests`), `requests.prisma`
  (`replacesAssignment`) theo.
- `20261231005100_devices_return_task_transfer` (§3.8).
- Thêm hai tên vào `scripts/verify/merged-migrations.txt` **chỉ khi** điều phối merge (Neon không sửa tệp này).

### 3.10. Seed (D14-27)

Seed MF-3 (`src/cli/seed/**`: điều chuyển "ENG1, ENG2, DES1 đang ân hạn") viết lại theo luật mới, 2–3 bản ghi mỗi trạng thái (luật seed): `PENDING` (hiệu lực ngày tương lai),
`REVOKING` (hiệu lực ngày qua, tác vụ `TRANSFER` hạn = ngày hiệu lực — một đúng hạn, một quá hạn), `CLOSED`; một điều chuyển kèm việc thu máy `PC`. Ngày tương đối. Bỏ dữ liệu
R-49 / `K1` năm chuyển phòng nếu seed có. `seed-rerun` (integration) xanh.

## 4. Thiết kế — nhánh B (Bảo) `feat/d2b-thu-hoi`

Phần 0.5 không đụng ân hạn. Bắt đầu khi Bảo xong Đợt 1b nấc 2; nhánh tách từ `dev` mới nhất; **merge sau nhánh A** (rebase lên `dev` sau khi A merge — §5).

### 4.1. Hạn 3 nguồn (0.5 §3.1, bỏ `TRANSFER`)

Như 0.5 §3.1 mục 1–3 nhưng tập nguồn = `RETURN`, `MANAGER_NOT_NEEDED`, `TIME_LIMITED_EXPIRY` (`TRANSFER` nay luôn có `timing.dueOn` từ nhánh A). **Không** có migration gán hạn tác vụ
cũ (D14-27). Mô tả tham số: nhánh A sửa (§3.6).

### 4.2. Nhắc quá hạn chung (0.5 §3.2 giữ nguyên)

`GhostSeatRevocationOverdueService`/`Repo`: tác vụ `due_on < hôm nay`, trạng thái còn mở, mệnh đề `none` (D13-63); mã `GHOST_SEAT_REVOCATION_OVERDUE` / `REVOCATION_TASK_OVERDUE`,
một khóa trùng, audit `PROVISIONING_TASK.REVOCATION_OVERDUE`. Áp cho cả tác vụ `TRANSFER` (có hạn từ nhánh A) và `PLAN_SWITCH`.

### 4.3. `revocation` ở chi tiết quyền của người (0.5 §3.4 giữ nguyên)

### 4.4. Route ứng viên kế nhiệm (0.5 §3.5 giữ nguyên)

### 4.5. Job tự chuyển _đã nghỉ việc_ (0.5 §3.6 giữ nguyên) + mô tả hạn nghỉ việc

Như 0.5 §3.6, migration đổi tên `20261231006200_personnel_marked_left_by_system_value`, `20261231006300_personnel_system_marks_left`. Thêm: sửa mô tả `revocation.dueOn` ở
`offboarding.dto.ts` và mô tả danh sách ở `offboarding.controller.ts` thành "the last working day itself (the IT Admin is late from the next day)".

## 5. Chia nhánh, tệp, thứ tự (D14-18)

- **Thứ tự merge:** Đợt 1b (`…4000`) ⟹ **A** (`…5000`, `…5100`) ⟹ **B** (`…6200`, `…6300`). Deploy một lần sau B (D14-4) ⟹ Owner duyệt `seed:reset` trên VPS (D14-27).
- **Tệp chung** (cả hai nhánh sửa, khác dòng): `prisma/models/personnel.prisma` (A xóa cột điều chuyển; B thêm giá trị enum), `notifications/public/notifications.types.ts`,
  `notifications/inbox/inbox.policy.ts`, `notifications/inbox/notification-target.policy.ts` (A bỏ 2 mã, sửa khóa tham số; B thêm 1 mã), `licensing/public/licensing.types.ts`,
  `licensing/public/licensing.api.ts` (A bỏ R-49, thêm `revocationDueOnOfTransfers`; B thêm `revocation` vào `HeldSoftware`), `personnel/personnel.module.ts`, `personnel/README.md`,
  `licensing/README.md`; tệp sinh (`openapi.json`, `docs/generated/*`, `src/generated/**`). B rebase sau khi A merge, giải xung đột giữ cả hai phía, sinh lại tệp sinh.
- **Mọi tệp khác thuộc đúng một nhánh** theo PLAN; sửa tệp ngoài danh sách nhánh mình ⟹ dừng phiên (§9).

## 6. Hành vi theo vai

| Vai          | Thấy / làm                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Employee     | Ngày hiệu lực điều chuyển: một thông báo "quyền phòng cũ thu hồi từ hôm nay"; muốn dùng tiếp ⟹ Request ở phòng mới sau khi quyền cũ thu hồi xong        |
| Trưởng phòng | Được báo ngày hiệu lực (cả phòng cũ và mới); chi tiết quyền người trong phòng có nguồn + hạn thu hồi (B)                                                |
| IT Admin     | Tác vụ thu hồi điều chuyển hạn = ngày hiệu lực, nghỉ việc hạn = ngày cuối; 3 nguồn còn lại hạn N ngày làm việc (B); quá hạn được nhắc (B); thu máy `PC` |
| Super Admin  | Hồ sơ tự sang _đã nghỉ việc_ (B); route ứng viên (B); đặt ân hạn ghost seat 1–30 nếu muốn                                                               |
| Finance      | Không đổi (tiền trả về phòng cũ từ ngày hiệu lực — Đợt 1)                                                                                               |

## 7. `VD-n` (lịch 2026: 11/12 T6, 14/12 T2, 16/12 T4, 18/12 T6, 19/12 T7, 21/12 T2; không ngày lễ; mức: U unit, I integration, H http, M migration — I/H/M chỉ chạy CI)

### 7.1. Nhánh A

| VD          | Cho                                                                                                                                | Khi                                                                                 | Thì                                                                                                                                                                                                                                                      | Mức |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| A-1         | Hồ sơ nghỉ việc `WITH_LAST_DAY`, ngày cuối T6 18/12                                                                                | Ghi hồ sơ; IT mở 2 tác vụ thu hồi                                                   | `revocation_due_on` 18/12; 2 lý do `DEPARTURE` `due_on` 18/12                                                                                                                                                                                            | I   |
| A-2         | `BLOCK_NOW` ghi T2 14/12                                                                                                           | Ghi                                                                                 | Hạn 14/12                                                                                                                                                                                                                                                | U   |
| A-3         | `revocationDueOn('2026-12-19')` (T7)                                                                                               | Gọi hàm                                                                             | `2026-12-19`                                                                                                                                                                                                                                             | U   |
| A-4         | Hồ sơ A-1 còn quyền chưa thu                                                                                                       | `isRevocationOverdue` ngày 18/12; 21/12                                             | 18/12 `false`; 21/12 `true`                                                                                                                                                                                                                              | U   |
| A-5         | Người giữ Figma (`K2`) + Jira (`K1`), điều chuyển ENG ⟹ DES hiệu lực T2 14/12                                                      | Bộ quét chạy 14/12                                                                  | 2 tác vụ `TRANSFER` `due_on` 14/12, hàng đợi IT phòng DES; pha `REVOKING`; 1 thông báo `TRANSFER_RIGHTS_REVOKING` cho mỗi: người chuyển, trưởng ENG, trưởng DES, IT ENG, IT DES; 0 thông báo `TRANSFER_GRACE_*`; audit `DEPARTMENT_TRANSFER.TOOK_EFFECT` | I   |
| A-6         | Như A-5 nhưng bộ quét lần đầu thấy hiệu lực T4 16/12                                                                               | Quét 16/12                                                                          | `due_on` 16/12                                                                                                                                                                                                                                           | I   |
| A-7         | Điều chuyển hiệu lực T7 19/12                                                                                                      | Quét 19/12; IT hoàn tất T2 21/12                                                    | `due_on` 19/12; SLA `source=TRANSFER` đơn vị trễ                                                                                                                                                                                                         | I   |
| A-8         | Người không giữ quyền nào, hiệu lực 14/12                                                                                          | Quét 14/12                                                                          | Điều chuyển `CLOSED` cùng lượt; thông báo `rightCount = 0` cho người chuyển + 2 trưởng phòng + IT 2 phòng                                                                                                                                                | I   |
| A-9         | Request trả phí phòng ENG cho người chuyển, tác vụ `GRANT` `QUEUED`; Request gia hạn `AWAITING_EXECUTION` tác vụ `EXTEND` `QUEUED` | Hiệu lực 14/12                                                                      | Cả hai tác vụ `CANCELLED`, Request hủy lý do `SYSTEM_BENEFICIARY_TRANSFERRED`, tiền giữ chỗ trả về ENG; IT + người yêu cầu được báo; audit `TOOK_EFFECT.grantsCancelled = 2`                                                                             | I   |
| A-10        | Như A-9 nhưng tác vụ `GRANT` `IN_PROGRESS`                                                                                         | Hiệu lực 14/12; IT hoàn tất cấp T4 16/12                                            | 14/12: tác vụ giữ, IT được báo (`requestsToCheck = 1`), điều chuyển không đóng dù hết quyền ảnh chụp; 16/12: tác vụ `TRANSFER` cho quyền vừa cấp `due_on` 16/12                                                                                          | I   |
| A-11        | Như A-10 nhưng IT đóng tác vụ `CLOSED_FAILED` 16/12, quyền ảnh chụp đã thu xong                                                    | Kết thúc Request                                                                    | Không mở thu hồi; điều chuyển `CLOSED`                                                                                                                                                                                                                   | I   |
| A-12        | Như A-9 nhưng điều chuyển của người **nghỉ việc** (phạm vi `ALL_OPEN`)                                                             | Chặn quyền                                                                          | Hành vi cũ: `QUEUED` vẫn theo đường hiện có (không dùng nguyên nhân `TRANSFER_EFFECTIVE`)                                                                                                                                                                | I   |
| A-13        | Người A-5 còn giữ Figma (tác vụ `TRANSFER` chưa xong), gửi Request Figma ở DES                                                     | Gửi                                                                                 | `ACCESS_REQUEST.ALREADY_HOLDS_ACCESS`; sau khi IT hoàn tất thu hồi ⟹ gửi được, không `limitExemption`                                                                                                                                                    | I   |
| A-14        | Người A-5, tác vụ `TRANSFER` đang mở; Super Admin ghi nghỉ việc 16/12, IT mở thu hồi theo hồ sơ                                    | Ghi; mở                                                                             | Tác vụ có thêm lý do `DEPARTURE`; điều chuyển vẫn `REVOKING`, đóng khi tác vụ hoàn tất; không `SUPERSEDED`                                                                                                                                               | I   |
| A-15        | Điều chuyển `PENDING`, `REVOKING`, `CLOSED`, `CANCELLED`                                                                           | `GET /department-transfers`, `/:id`                                                 | `phase` đúng 4 giá trị; không có `grace`; `revocationDueOn` = 14/12 (A-5), `null` khi `PENDING`; query `graceEndsBefore` ⟹ 422 `VALIDATION_ERROR`                                                                                                        | H   |
| A-16        | Tham số ghost seat không đặt; trưởng phòng quyết thu hồi ghost seat T2 14/12                                                       | Quyết                                                                               | `not_before` 14/12; đặt tham số 7 ⟹ `not_before` 21/12                                                                                                                                                                                                   | U   |
| A-17        | Ghost seat của người đang có điều chuyển `REVOKING`                                                                                | Escalation chạy                                                                     | Không có lý do bỏ qua `TRANSFER_GRACE` (đi luật thường)                                                                                                                                                                                                  | U   |
| A-18        | Tác vụ `RETURN` hạn 11/12 xong 14/12; `PLAN_SWITCH` hạn 15/12 xong 15/12; tác vụ có `TRANSFER` + `RETURN`                          | `GET /reports/revocation-sla?source=TASK`                                           | 2 đơn vị; tác vụ có `TRANSFER` thuộc đơn vị điều chuyển (0.5 VD-31)                                                                                                                                                                                      | I   |
| A-19        | SLA khoảng chứa A-5                                                                                                                | `GET /reports/revocation-sla`                                                       | Không có khóa `transferReRequests`; đơn vị điều chuyển `startOn` 14/12, `dueOn` 14/12                                                                                                                                                                    | H   |
| A-20        | Xem trước điều chuyển (Đợt 1) người giữ `K2`                                                                                       | `GET` xem trước                                                                     | Không có `graceEndsOn`; `moneyBack` như test Đợt 1                                                                                                                                                                                                       | I   |
| A-21        | Sau migration `…5000`                                                                                                              | Đọc `information_schema.columns`; chèn Request `limit_exemption = 'TRANSFER_GRACE'` | 6 cột không còn; 3 khóa tham số không còn; chèn bị `23514`                                                                                                                                                                                               | M   |
| A-22        | Tham số                                                                                                                            | Đọc định nghĩa                                                                      | Không có 3 khóa bỏ; `GHOST_SEAT_REVOCATION_GRACE_DAYS` mặc định 0                                                                                                                                                                                        | U   |
| A-23        | Bảng điều khiển tiến độ                                                                                                            | `GET` progress                                                                      | Khối điều chuyển không có `inGrace`, `graceEndingSoon`; `revoking` đếm `EFFECTIVE` chưa đóng                                                                                                                                                             | U   |
| A-24        | Seed                                                                                                                               | `seed-rerun`                                                                        | Xanh; có điều chuyển `PENDING`, `REVOKING` (1 đúng hạn, 1 quá hạn), `CLOSED`                                                                                                                                                                             | I   |
| A-25 → A-31 | = 0.5 VD-23, 23b, 24, 25, 26, 26b, 36 (thu máy `PC`)                                                                               | —                                                                                   | Như 0.5                                                                                                                                                                                                                                                  | I/M |
| A-32        | `transferRevocationDueOn('2026-12-14','2026-12-16')`, `('2026-12-19','2026-12-19')`, `('2026-12-21','2026-12-14')`                 | Gọi hàm                                                                             | 16/12; 19/12; 21/12                                                                                                                                                                                                                                      | U   |

### 7.2. Nhánh B

0.5 VD-2 → VD-10, VD-13 → VD-22b, VD-27 → VD-30, VD-32 giữ nguyên số (đổi tiền tố `B-`), trừ: VD-1 đổi nguồn `TRANSFER` ⟹ `RETURN` (mở T6 11/12 ⟹ `due_on` T5 17/12); thêm
**B-1b**: mở `TRANSFER` không `timing` (không còn nơi gọi nào như vậy — gọi thẳng `RevocationService.open` trong test) ⟹ `due_on` null (không thuộc 3 nguồn); VD-7, VD-10 đổi tác vụ
`TRANSFER` ⟹ `RETURN`; **bỏ** VD-11, VD-12, VD-23 → VD-26b, VD-31, VD-34 → VD-36 (sang A hoặc bỏ). Thêm **B-33**: `GET /departures` mô tả + `revocation.dueOn` = ngày cuối (hồ sơ A-1)
— chạy sau rebase lên A.

## 8. `MUT-n` (máy = unit trên máy; CI = nhánh tạm `mut/d2a-<MUT>` / `mut/d2b-<MUT>`)

| MUT     | Đột biến                                                                                       | Test bắt   | Chạy    |
| ------- | ---------------------------------------------------------------------------------------------- | ---------- | ------- |
| MUT-A1  | Hạn điều chuyển = ngày hiệu lực + 1                                                            | A-32, A-5  | máy     |
| MUT-A2  | Bỏ `max(…, hôm nay)`                                                                           | A-32, A-6  | máy     |
| MUT-A3  | Hạn nghỉ việc = ngày làm việc kế sau ngày cuối                                                 | A-3, A-1   | máy     |
| MUT-A4  | Không hủy tác vụ `QUEUED` phòng cũ                                                             | A-9        | CI      |
| MUT-A5  | Hủy cả tác vụ `IN_PROGRESS`                                                                    | A-10       | CI      |
| MUT-A6  | Listener không mở thu hồi khi cấp muộn                                                         | A-10       | CI      |
| MUT-A7  | Đóng điều chuyển bỏ `pendingOldGrants`                                                         | A-10       | CI      |
| MUT-A8  | Thông báo bỏ trưởng phòng                                                                      | A-5        | CI      |
| MUT-A9  | Không gửi thông báo khi `rightCount = 0`                                                       | A-8        | CI      |
| MUT-A10 | Mặc định ghost seat 7                                                                          | A-22, A-16 | máy     |
| MUT-A11 | `ALL_OPEN` cũng dùng nguyên nhân `TRANSFER_EFFECTIVE`                                          | A-12       | CI      |
| MUT-A12 | SLA điều chuyển đọc lại tham số thay `due_on`                                                  | A-19       | CI      |
| MUT-A13 | Sinh việc thu máy mọi loại máy (0.5 MUT-12)                                                    | A-25       | CI      |
| MUT-A14 | Giao việc thu máy cho phòng mới (0.5 MUT-13)                                                   | A-25       | CI      |
| MUT-A15 | `transferId` không ghi (0.5 MUT-19)                                                            | A-25       | CI      |
| MUT-B*  | = 0.5 MUT-1 → MUT-7, MUT-9 → MUT-11, MUT-14 → MUT-18 (MUT-1: bỏ gán hạn cho `RETURN`, bắt B-1) | như 0.5    | như 0.5 |

## 9. Kiểm, mục bỏ, dừng phiên, CI đỏ (D13-26)

- **Kiểm:** theo SPEC Đợt 1 bản 1.7 §8; task đổi Prisma chạy `pnpm prisma:validate` + `pnpm prisma:generate`; cuối nhánh `pnpm openapi:export`, `pnpm arch:routes`,
  `pnpm arch:graph`. Migration SQL tay theo `create-migration`, soát bằng agent `prisma-migration-reviewer`. Đổi tên thư mục: `pnpm arch:check` + `pnpm rules:check` xanh.
- **Mục bỏ:** SPEC chưa nói ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn phương án.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; phải sửa tệp ngoài danh sách nhánh mình.
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi (ân hạn, R-49, `SUPERSEDED`, `TRANSFER_GRACE_*`, hạn nghỉ việc ngày kế, mặc định ghost seat 7, `transferReRequests`, hai `source`
  SLA, `offboarding_case_id` bắt buộc, `superAdminToMarkLeft`) ⟹ sửa / xóa kỳ vọng **đúng như SPEC**, ghi thân commit; test chỉ kiểm ân hạn / R-49 ⟹ xóa cả tệp, liệt kê trong
  `PROGRESS.md`; (b) test dùng thứ bị xóa trong setup ⟹ sửa setup; (c) test hành vi không đổi đỏ ⟹ sửa code; (d) hạ tầng ⟹ chạy lại 1 lần.

## 10. Quyết định đã chốt (Owner 14/12)

| Mã     | Câu                                    | Owner chọn                                                                                                                  |
| ------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| D14-14 | Request phòng cũ chờ cấp ngày hiệu lực | Hủy tác vụ cấp + Request, trả tiền, báo IT + người yêu cầu                                                                  |
| D14-15 | Tác vụ cấp đã làm dở                   | Chưa làm (`QUEUED`) hủy; đã làm để IT kết thúc, cấp xong ⟹ thu hồi ngay, hạn = ngày cấp xong                                |
| D14-16 | Thông báo người điều chuyển            | Một thông báo ngày hiệu lực: dùng lại `TRANSFER_RIGHTS_REVOKING`, thêm trưởng 2 phòng + IT 2 phòng, cả khi 0 quyền          |
| D14-17 | Cột ân hạn / R-49                      | Xóa 5 cột + pha `SUPERSEDED`                                                                                                |
| D14-18 | Chia việc                              | 2 nhánh nối tiếp: A Neon ngay, B Bảo sau Đợt 1b nấc 2                                                                       |
| D14-19 | Hạn rơi ngày nghỉ                      | Đúng ngày lịch                                                                                                              |
| D14-20 | Chặn IT thu hồi trước ngày cuối        | Không chặn (giữ như hôm nay)                                                                                                |
| D14-21 | Lúc mở thu hồi điều chuyển             | Bộ quét mỗi giờ                                                                                                             |
| D14-22 | Tên thư mục / lớp                      | Đổi tên (`transfer-effect/`, bỏ chữ Grace)                                                                                  |
| D14-23 | Hệ thống thấy hiệu lực muộn            | Hạn = max(ngày hiệu lực, ngày mở)                                                                                           |
| D14-24 | Hạn tác vụ `TRANSFER` cũ               | Ngày deploy — **thay bởi D14-27** (reset VPS)                                                                               |
| D14-25 | Thông báo `TRANSFER_GRACE_*` cũ        | Xóa — thực hiện bằng reset VPS (D14-27), code chỉ bỏ mã                                                                     |
| D14-26 | Nhánh tiền `K1` năm `QĐ-117c`          | Bỏ cùng R-49                                                                                                                |
| D14-27 | Dữ liệu VPS                            | Reset (`seed:reset`) sau deploy; bỏ mọi migration dữ liệu (D14-10 SQL, D13-49 backfill, D14-24, D14-25, hồ sơ nghỉ việc cũ) |

**Điểm thiết kế điều phối đề xuất (Owner duyệt cùng SPEC):** cờ "đã hiệu lực" = `snapshot_before` (§3.1.2); audit mới `TOOK_EFFECT`, giữ mã cũ trong danh mục; nguyên nhân hủy mới
`TRANSFER_EFFECTIVE` chỉ cho `QUEUED` (D14-15 "chưa làm" = `QUEUED`; `RETRY_SCHEDULED`/`FAILED` tính là "đã làm"); listener `RequestOutcomeListeners` cho cấp muộn; đóng điều
chuyển chờ `pendingOldGrants`; enum `TRANSFER_OUT`/`TRANSFER_IN` giữ; tham số ghost seat đổi mặc định (khoảng 0–30 có sẵn); bảng điều khiển bỏ `inGrace`/`graceEndingSoon`; SLA bỏ `transferReRequests`;
B sửa mô tả hạn nghỉ việc ở 2 tệp offboarding để tệp không giao nhau.

## 11. Lịch sử

0.1 → 0.3 (13/12) nháp; **0.4** sau EGM đầy đủ; **0.5** (13/12 khuya) điều phối review. **0.6 (14/12)** — gỡ ân hạn MF-2/MF-3 + R-49 + `K1` năm `QĐ-117c` (D14-5 → D14-27); chia
nhánh A / B; bỏ FB-21/22, migration backfill `…5000` cũ; SLA + thu máy `PC` sang A; VD/MUT đánh lại theo nhánh.
