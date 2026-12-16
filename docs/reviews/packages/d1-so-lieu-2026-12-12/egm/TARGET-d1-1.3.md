<!-- Bản ghép EGM gọn 13/12/2026 từ D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12 -->

# SPEC 1.3 — Đợt 1: số liệu khớp giữa các màn (A, B, C, E, F)

> 12/12/2026, **1.3 ngày 13/12/2026** sau kiểm định EGM của Neon (NO-GO, 11 Blocker — `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1/consolidated_review_report.md`).
> Đối chiếu code `origin/dev` `24416dd7f`. Quyết định: [D12-1 → D12-23](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-12/DECISIONS.md), sửa bởi
> [D13-19 → D13-27, D13-29](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/coordinator/2026-12-13/DECISIONS.md). **Tách gói (D13-19):** phần D (đọc BM-10) và cổng FB-07 sang **Đợt 1b**
> (SPEC riêng). Số liệu VPS ở §3 lấy 12/12, chưa kiểm lại 13/12 (ghi `unverified` khi dùng).
> **Bắt đầu code khi gói dọn code A1 đã merge `dev`** (D13-7); A2 chạy song song — nhánh merge sau rebase.

## 0. Thuật ngữ

- **K1** thuê bao trả theo tháng/năm theo người · **K2** seat trong thuê bao công ty · **K4** khóa mua đứt · **K5** phần mềm nội bộ miễn phí.
- **Năm** = năm tài chính = năm dương lịch (`QĐ-103`). **Phòng chịu chi ngày 01/01** = phòng mà lượt chuyển năm 01/01 ghi khoản giữ (`year-start-commitments-batch.service.ts:288`).
- **Mục bỏ / dừng phiên / CI đỏ:** như SPEC gói dọn code 3.0 §8 (`../don-code-2026-12-12/SPEC.md`) — chép ở §9 (D13-26).

## 1. Mục tiêu

Hội đồng 07/12 cho bảo vệ lại vì **số liệu lệch giữa các màn**.

| Mã | Việc | Quyết định |
| --- | --- | --- |
| A (FB-20) | Tiền trả về phòng cũ khi điều chuyển: xem trước và lịch sử cùng **ba dòng**, cùng phép tính (kể cả dòng Request nhóm) | D12-1, D13-23 |
| B (FB-06) | Số chuyển sang năm sau: **một nguồn** theo từng Request; Finance không lập phiên bản thấp hơn; khoản chờ duyệt chi tách riêng; danh sách đối chiếu; cảnh báo/lối thoát trần năm | D12-2, D13-21, D13-25 |
| C (FB-11) | Bỏ "Dùng lâu dài"; không gửi số tháng ⟹ hạn **cắt đúng 31/12**; dữ liệu cũ gán hạn 31/12 | D12-3, D12-3b, D13-22, D13-27 |
| E | Trần dự phòng kho 30 % | D12-5 |
| F (FB-19) | Xem trước điều chuyển ghi trạng thái cấp quyền từng Request + dòng tóm tắt | D12-21, D13-24 |

**Không thuộc đợt này:** D (BM-10), FB-07 (Đợt 1b); BL-#15, #16, #58, #87; FE (theo tài liệu API sau đợt).

## 2. Quyết định áp dụng

| Mã | Nội dung |
| --- | --- |
| D12-1 | Xem trước + lịch sử điều chuyển: 3 dòng *Request bị hủy* · *phần tháng chưa dùng của phần mềm đang dùng* · *tổng*; xem trước dùng đúng phép tính lúc hiệu lực |
| D12-2, C-1, C-2 | Số chuyển năm do hệ thống tính, Finance không sửa; tạo/sửa phiên bản (kể cả phiên bản điều chỉnh) với `base + reserve < carriedOver` ⟹ chặn; số chuyển năm tăng sau khi ghi ⟹ chỉ cờ đỏ |
| D13-21 | Một nguồn theo từng Request, Cost Center = phòng chịu chi ngày 01/01, cho cả khoản đã duyệt, khoản chờ và danh sách |
| D13-25 | Cảnh báo người duyệt chi khi phần năm sau vượt chỗ trống dưới **trần năm sau**; sau hạn nộp Finance được **nâng trần** chỉ tới mức thiếu do chuyển năm, kèm lý do + audit |
| D12-3, C-4, C-5, D13-22, D13-27 | Bỏ "Dùng lâu dài" ở mọi ô thời hạn; không gửi số tháng ⟹ `term_months = 13 − tháng(ngày bắt đầu)` **và** `expected_end_date = 31/12 của năm ngày bắt đầu` (sớm hơn nếu đã có ngày kết thúc ngoài biên chế); gửi "lâu dài" ⟹ `TERM_LONG_TERM_NOT_ALLOWED` |
| D12-3b, C-11, D13-22 | Migration: quyền đang chạy + Request chưa kết thúc không hạn ⟹ hạn 31/12; tính lại tiền (§4.3.5) |
| C-7 | Điều chuyển ghi trước đợt này: dòng "Request bị hủy" và "Tổng" = `null` |
| D13-23 (sửa C-8) | Giữ `commitmentToRelease` / `commitmentsReleased`, đánh dấu `deprecated` trong OpenAPI, giá trị = dòng tương ứng của `moneyBack`; xóa ở đợt sau khi FE chuyển xong |
| D12-21, D13-24 | `grantStage` từ **một hàm thuần chung** gồm cả RENEWAL; hàng việc IT giữ phạm vi cũ |
| D12-5 | Trần dự phòng kho 30 %, cảnh báo 10 % |
| C-9 | Route mới một việc; không nhồi luồng vào route có sẵn. `POST /department-transfers` giữ nguyên hình phản hồi |

## 3. Hiện trạng (code đọc 12–13/12; VPS 12/12 `unverified`)

**A.** Lúc hiệu lực, `TransferEffectsService.apply` (`personnel/transfer-grace/transfer-effects.service.ts:25-50`) chạy: (1) `requests.cancelForBeneficiaryGone` —
Request nguyên trả qua `RequestEndService.close`, **dòng Request nhóm** trả phần của người đó qua `GroupGrantService.release` (`requests/group-request/group-grant.service.ts:94-111`:
`shareToRelease(await this.amounts.of(requestId, employeeId, tx))`); (2) `requests.releaseForTransfer` (`SeatReleaseService.afterTransferEffective`, `requests/grant/seat-release.service.ts:92-122, 285-300`)
đọc cam kết qua `budgets.lockSeatCommitments` (khóa) và giới hạn "không trả quá số còn giữ" nằm trong `budgets.releaseForRequest` (`budgets/public/budgets.api.ts:82-93`);
năm lấy theo ngày gọi (`seat-release.service.ts:285`). Ảnh chụp `snapshot_before.commitmentsReleased` chỉ lưu đường (2). Xem trước (`TransferImpactService.impactOf`)
chỉ tính đường (1) và **chỉ Request nguyên** (`requests/cancellation/beneficiary-gone-cancellation.service.ts:93-95` `whole = wouldCancel.filter(item => !item.line)`).
Khung phản hồi xem trước dùng chung với nghỉ việc (`personnel/impact-preview/impact-preview.dto.ts:36` `impactShape`). `POST /department-transfers` trả
`transferRecordedSchema = transferDetailSchema` (`personnel/transfer/transfer.dto.ts:127`), không có impact. Ca VPS Hoàng Văn Em (12/12): 1.000.000 + 1.013.710 = 2.013.710.

**B.** Ba cách gán Cost Center: tổng `carriedOverOf` theo phòng chịu chi 01/01 (`year-start-commitments-batch.service.ts:288`); `keptOfRequests` theo Cost Center lúc duyệt
(`year-start-carried-over.service.ts:14, 86-94`); khoản chờ theo `latest.cost_center_id` (`requests/spend/budget-check.repo.ts:271`). Điểm mở rộng có sẵn:
`CarriedOverContributions`, `PendingSpendContributions` (`budgets/public/budgets.extension-points.ts:14-81`). Màn người duyệt chi đã có chỗ trống năm sau **theo phiên bản
đã duyệt của Cost Center** (`requests/spend-approval-view/next-year-budget.policy.ts`), chưa so với **trần năm**. Sau hạn nộp trần năm khóa (`budgets/cycle/budget-cycles.controller.ts:154`).

**C.** `termRuleOf` (`src/core/term-limit.ts:58`) cho `K2`, `K5` không hạn. Request **không lưu ngày kết thúc**; ngày kết thúc tính lại bằng `termRunOf` (`term-limit.ts:191`, cắt theo
`contractEndDate`) ở 6 nơi: `access-request/request-facts.service.ts:364`, `group-request-submission/group-submission-facts.service.ts:199`, `repricing/request-term-ends.service.ts:51`,
`spend-effects/spend-effects.service.ts:163,191`, `licensing/provisioning/tasks/provisioning-grant-writer.service.ts:460`. Cột `access_requests.expected_end_date`,
`access_request_lines.expected_end_date` có sẵn (ngày quyền kết thúc của người ngoài biên chế; việc cấp lấy làm ngày kết thúc seat — `endAfterGrant`, `term-limit.ts:26`).
Request tiếp tục sử dụng: `renewal-request.dto.ts:17` `.refine(longTerm xor extensionMonths)` chặn body không gửi cả hai. Trigger `access_request_lines_guard`
(`prisma/migrations/20261024130100_requests_group_lines/migration.sql:211-214`) chặn mọi sửa dòng đã kết thúc (`COMPLETED`…) — `55000`.

**E.** `SHARED_POOL_RESERVE_CAP_PERCENT` mặc định 25 (`operating-parameters/parameter-definitions-budget.types.ts:63-70`).

**F.** Hàng việc cấp IT (`requests/grant-queue/grant-queue.repo.ts:11, 118, 134`) chỉ `GRANT`, `SERVICE_ACCOUNT`, `GROUP_GRANT`; xem trước điều chuyển đếm cả `RENEWAL`
`AWAITING_EXECUTION` (`requests/cancellation/beneficiary-gone-scope.policy.ts:17, 71-85`). Hàng việc IT mặc định liệt kê cả `DONE` (`grant-queue.dto.ts:19`).

**Thư mục đầy (gate `module-layout`, tối đa 25 tệp — `test/gates/module-layout.gate-spec.ts:26`):** `budgets/budget`, `budgets/version`, `requests/year-start-commitments`,
`personnel/transfer-grace` đều 25/25 ⟹ **tệp mới đặt ở thư mục mới** (§4.6).

## 4. Thiết kế

### 4.1. A — tiền trả về khi điều chuyển

1. **Phần chưa dùng — một phép tính.** `budgets` thêm hàm đọc **không khóa** `readSeatCommitments(requestIds, fromYear, tx?)` (cùng truy vấn với `lockSeatCommitments`,
   bỏ `FOR UPDATE`) và hàm thuần `capReleaseToRemaining(commitment, amounts)` — đúng giới hạn mà `commitments.release` đang áp; `releaseForRequest` gọi lại hàm thuần này.
   `requests` thêm `previewReleaseForTransfer(input)` dùng `readSeatCommitments` + cùng chọn quyền (`transferReleaseEndsOn`, bỏ `K1` 12 tháng), `coverageOf`,
   `revocationBreakdown`, `capReleaseToRemaining`; `afterTransferEffective` gọi **cùng** phần tính rồi mới ghi. Năm dùng `fiscalYearOf(effectiveOn)` (không phải ngày gọi).
2. **Request bị hủy — một phép tính, gồm dòng nhóm.** Hàm đọc `cancelRefundOf(item)`: Request nguyên ⟹ phần đang giữ (`heldByRequests`); dòng Request nhóm ⟹
   `shareToRelease(await amounts.of(requestId, employeeId))` (chỉ đọc). Xem trước cộng `cancelRefundOf` cho **mọi** mục `wouldCancel` (bỏ lọc `!item.line`).
   `GroupGrantService.release` và `RequestEndService.close` trả về số đã trả; `BeneficiaryGoneResult` thêm `released: Money[]` = tổng các số đó.
3. **Khung phản hồi riêng.** Tách `transferImpactShape` khỏi `impactShape` (nghỉ việc MF-2 **giữ nguyên** khung và `DepartureImpact.commitmentToRelease`).
   `TransferImpact` (xem trước `POST /department-transfers/preview`) thêm `moneyBack: { cancelledRequests: Money[]; unusedRightMonths: Money[]; total: Money[] }`;
   giữ `commitmentToRelease` (`deprecated`, = `moneyBack.cancelledRequests`).
4. **Lịch sử.** `TransferSnapshotBefore` thêm `requestsReleased?: Money[]` (tùy chọn — ảnh chụp cũ không có). `GET /department-transfers/:id` thêm `moneyBack`
   (`unusedRightMonths` = `commitmentsReleased` của ảnh chụp; `cancelledRequests` = `requestsReleased` hoặc `null`; `total` = tổng hoặc `null`); giữ `commitmentsReleased`
   (`deprecated`). Điều chuyển chưa hiệu lực (`snapshot_before` null) ⟹ `moneyBack: null`. IT Admin (bản tối giản) ⟹ `moneyBack: null`.
   `POST /department-transfers` giữ nguyên hình (`transferDetailSchema`), `moneyBack: null` vì chưa hiệu lực.
5. **Kiểm chéo:** test tích hợp xem trước ngày D ⟹ hiệu lực ⟹ lịch sử: ba dòng bằng nhau từng đồng.

### 4.2. B — số chuyển năm

1. **Một nguồn (D13-21).** `CarriedOverContribution` thêm `carriedOverRowsOf(costCenterIds, year, tx?)` trả từng dòng
   `{ requestId, costCenterId, group: 'APPROVED' | 'PENDING_SPEND', amountMinor }`:
   - `costCenterId` = Cost Center **hiện hành** của phòng chịu chi ngày 01/01 của `year` (cùng biểu thức `costCenters.get(bearing.get(id) ?? departmentId)` của lượt 01/01 — tách thành hàm dùng chung, không chép).
   - `APPROVED`: Request đã duyệt chi chưa kết thúc, số = `judgeYearStart` như lượt 01/01 (luật có sẵn của `carriedOverOf`).
   - `PENDING_SPEND`: Request đang chờ người duyệt chi theo `BudgetCheckRepo.queryPending` (bước `SPEND_APPROVAL` mở, hoặc `AWAITING_SPEND_SUBMISSION` + `USES_RESERVE`),
     `budget_year = year − 1`, số = `next_year_amount_minor` (ước tính lúc định giá; khi được duyệt, số chuyển sang luật `APPROVED`).
   `carriedOverOf` = tổng dòng `APPROVED`; `pendingCarriedOver` = tổng dòng `PENDING_SPEND` — **tính từ cùng các dòng**.
2. **Trường mới.** `pendingCarriedOver` (Money) cạnh `carriedOverNextYear` ở phản hồi phiên bản (`budget.dto.ts`) và số liệu nền kỳ (`cycle.dto.ts`); mô tả OpenAPI tiếng Anh:
   "Next-year amount of requests still waiting for the spending approver; not part of carriedOverNextYear."
3. **Chặn khi ghi (C-1, C-2).** Tạo phiên bản (`version-creation`, `version-baseline-creation`, **`version-adjustment-creation`**) và sửa số (`version-figures` patch):
   `base + reserve < carriedOver` ⟹ `422 BUDGET.BELOW_CARRIED_OVER` (`details: { carriedOverMinor, totalMinor, shortfallMinor }`). Cờ `belowCarriedOver` giữ.
4. **Danh sách đối chiếu.** Route mới `GET /api/v1/budget-cycles/{year}/carried-over` query `costCenterId` (**bắt buộc**), `page`, `pageSize` (chuẩn phân trang repo).
   Vai: `FINANCE`, `SPENDING_APPROVER` (mọi Cost Center); `MANAGER` chỉ Cost Center phòng mình — kiểm phạm vi **trước** khi đọc (Cost Center phòng khác ⟹ `403`
   mã phạm vi có sẵn của budgets, kể cả id không tồn tại). Phản hồi: `items[]: { requestId, applicationName, planName, departmentId, group, amount: Money, state }`
   (sắp `group`, `requestId`), `totals: { approved: Money, pendingSpend: Money }` — **bằng** `carriedOverNextYear`/`pendingCarriedOver` vì cùng nguồn. Lọc Cost Center đẩy xuống truy vấn.
5. **Trần năm sau (D13-25).**
   (a) `nextYearBudgetOf` (`spend-approval-view/next-year-budget.policy.ts`) thêm `ceilingRemainingAfterMinor`, `ceilingWarning`: khi kỳ năm sau đã có trần —
   `trần − dự phòng kho − Σ carriedOver (mọi Cost Center) − Σ pendingCarriedOver (mọi Cost Center, trừ Request này) − phần năm sau của Request này < 0` ⟹ cảnh báo (không chặn).
   (b) `PATCH` kỳ sau hạn nộp: cho đổi `annualCeiling` **chỉ khi** `Σ carriedOver (mọi Cost Center) + dự phòng kho > trần hiện tại`, giá trị mới **không vượt** tổng đó,
   lý do bắt buộc, audit có số trước/sau (cùng hành động audit đổi trần hiện có); ngoài điều kiện ⟹ từ chối như nay.

### 4.3. C — bỏ "Dùng lâu dài", hạn cắt 31/12

1. `termRuleOf`: `K2`, `K5` ⟹ `longTermAllowed: false`. `checkNoMonths`: `null` ⟹ `TERM_LONG_TERM_NOT_ALLOWED` (mọi người); `undefined` ⟹ không lỗi, người gọi điền mặc định.
   `K4` không đổi. **`K1` năm** (`referenceCommitmentMonths === 12`) giữ 12 tháng như nay, không áp mặc định.
2. **Mặc định (D13-22, D13-27).** Hàm thuần `defaultTermOf(start, contractEnd)` ở `src/core/term-limit.ts`: `months = 13 − tháng(start)`,
   `endCap = min(31/12 của năm(start), contractEnd)`. Nơi nhận số tháng, form không gửi ⟹ lưu `term_months = months` **và** `expected_end_date = endCap`
   (Request nguyên; Request nhóm: Request và mọi dòng). Áp ở: gửi Request cá nhân (`request-facts.service.ts`), Request nhóm (`group-submission-facts.service.ts`),
   IT đánh giá (kể cả `NEW_SOFTWARE` chưa có gói), Request tiếp tục sử dụng. `K1` tháng cũng nhận mặc định (trước là `TERM_REQUIRED`); người có hạn hợp đồng: mặc định
   bị cắt theo `contractEnd` (không còn `TERM_REQUIRED`).
3. **Mọi nơi tính ngày kết thúc** (6 nơi §3 C) truyền thêm `expected_end_date` của Request/dòng làm mốc cắt: `termRunOf` nhận `cutOn = min(contractEndDate, expectedEndDate)`
   (đổi tham số `contractEndDate` thành `cutOn`; R-38/R-39 giữ — tháng đã bắt đầu tính tròn). Ví dụ: gửi 15/06 mặc định, cấp 05/07 ⟹ hạn 31/12, 6 tháng bắt đầu.
4. **Request tiếp tục sử dụng.** `renewalSubmitSchema`: bỏ `.refine` xor; chỉ cấm gửi đồng thời `longTerm` và `extensionMonths`; `longTerm: true` ⟹
   `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` (trường giữ, `deprecated`). Ngày bắt đầu = ngày sau ngày kết thúc quyền đang có; không gửi tháng ⟹ `defaultTermOf`.
   Sửa cùng: `renewal-request.policy.ts:100-111` (`renewalTermMonthsOf`), `renewal-request-writer.service.ts:70,77,94`.
5. **Migration `20261231003000_requests_term_no_long_term`** (SQL tay, chạy lại an toàn, sau dải A2/B):
   - `license_assignments` đang chạy (`valid_until IS NULL`, chưa hủy/thất bại), kiểu `K1`/`K2`/`K5`, `expected_end_date IS NULL` ⟹ `expected_end_date = 31/12` năm tài chính hiện hành.
   - `access_requests` **chưa kết thúc** (không ở `COMPLETED`, `REJECTED`, `IT_REJECTED`, `WITHDRAWN`, `CANCELLED`, `FAILED`, `DRAFT`), kiểu `GRANT`/`GROUP_GRANT`/`RENEWAL`,
     `K1`/`K2`/`K5`, `term_months IS NULL`, `plan_id IS NOT NULL` ⟹ `term_months = 13 − tháng(ngày bắt đầu)` (ngày bắt đầu = ngày gửi, C-11), `expected_end_date = 31/12` năm đó.
   - `access_request_lines` của các Request trên, dòng **chưa kết thúc** (trigger chỉ chặn dòng đã kết thúc) ⟹ `expected_end_date = 31/12`.
   - **Không** sửa Request/dòng đã kết thúc, `K4`, `DRAFT`, `NEW_SOFTWARE` chưa có gói (`plan_id IS NULL`). `RAISE NOTICE` số dòng đổi.
   - **Tính lại tiền (D12-3b, D13-29):** migration không tính tiền. Lệnh CLI mới `pnpm cli requests:reprice-term-cut` (thư mục `src/cli/`, theo mẫu lệnh CLI có sẵn)
     chọn Request chưa kết thúc có `expected_end_date = 31/12` năm hiện hành, `pricing_status = 'PRICED'`, rồi gọi `RepricingService` có sẵn
     (`requests/repricing/repricing.service.ts`) — cam kết năm nay và `next_year_amount_minor` theo luật định giá hiện hành, audit như định giá lại thường.
     Owner chạy một lần sau deploy; chạy lại cho cùng kết quả (VD-29b).
6. Chữ: câu `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` vi "Chọn số tháng sử dụng (1–12); hệ thống không cấp quyền không thời hạn." / en
   "Choose a term of 1–12 months; the system does not grant access with no end date." Mô tả OpenAPI `termMonths` (3 DTO) bỏ "null for a right with no end".
   `analysis-facts.service.ts:89` bỏ nhánh "Dùng lâu dài". Mẫu BM-10 cột *Số tháng* bỏ câu "Quyền dùng lâu dài tính đủ 12 tháng". Seed không sinh Request/quyền không hạn.

### 4.4. E — trần kho

`SHARED_POOL_RESERVE_CAP_PERCENT` mặc định 25 ⟹ **30**. Không đổi logic. Test khóa số 25: `test/integration/budgets/budget-cycle-reserve-share.integration-spec.ts:12,43`,
`test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:225-231`, `budgets/cycle/cycle-reserve.service.spec.ts:13`, `cycle.policy.spec.ts:60,65`,
`cycle.service.spec.ts:92`; `budgets/README.md:226`. VPS có dòng Super Admin đặt thì giá trị chạy không đổi (điều phối kiểm trước deploy).

### 4.5. F — trạng thái cấp quyền (FB-19)

1. Hàm thuần `grantStageOf({ type, state, lineState })` ở thư mục mới `requests/grant-stage/`: `GRANT`/`SERVICE_ACCOUNT`/`GROUP_GRANT`/`RENEWAL` ở `AWAITING_EXECUTION`
   (dòng nhóm: dòng `APPROVED`) ⟹ `WAITING_GRANT`; `EXECUTING` ⟹ `GRANTING`; chưa tới bước cấp ⟹ `NOT_APPROVED`. `GrantQueueRepo` dùng cùng hàm cho 3 loại của nó
   (phạm vi hàng việc không đổi).
2. `TransferImpact`: mỗi mục `openRequestsToCancel`, `provisioningInFlight` thêm `grantStage`; thêm `grantSummary: { notApproved, waitingGrant, granting, willCancel, itCheck }` với
   `willCancel` = số mục `openRequestsToCancel`, `itCheck` = số mục `provisioningInFlight` (đúng hai danh sách đang trả).

### 4.6. Đặt tệp (gate 25 tệp/thư mục)

Tệp mới: `src/modules/budgets/carried-over/` (controller, dto, service của route §4.2.4), `src/modules/requests/carried-over-rows/` (`carriedOverRowsOf`, hàm Cost Center 01/01),
`src/modules/requests/grant-stage/`, `src/modules/personnel/transfer-money/` (`moneyBack`, khung `transferImpactShape`). Không thêm tệp vào 4 thư mục đầy §3; spec mới đặt cạnh tệp mới.

### 4.7. Chấp nhận

- Tiền trả về theo **ngày** trong tháng (`revocationBreakdown`) — giữ luật.
- Xem trước ngày D khác lịch sử nếu dữ liệu đổi giữa hai lúc — đúng (ảnh của lúc xem).
- `PENDING_SPEND` là ước tính lúc định giá; sau khi duyệt, số theo luật 01/01 (VD-10 ca đơn giản bằng nhau).

## 5. Mã lỗi, contract

Mới: `BUDGET.BELOW_CARRIED_OVER` (422) — câu vi/en trong `src/app/messages` (tệp messages của budgets, đăng ký ở `app-user-messages.ts`), khai `@ApiErrorResponses` ở route
tạo/sửa phiên bản, ví dụ trong `test/support/openapi-example-route-codes-budgets.ts`. Contract: thêm `moneyBack`, `grantStage`, `grantSummary`, `pendingCarriedOver`, route
đối chiếu, `ceilingRemainingAfterMinor`/`ceilingWarning`; `commitmentToRelease`/`commitmentsReleased` `deprecated`; `termMonths: null` bị từ chối. Cập nhật
`test/support/api-collection-registry-nested-mf3b.ts`, `api-collection-registry-events-mf3b.ts` (gate `api-collection-contract`).

## 6. Ví dụ nghiệp vụ (`VD-n`) — mỗi dòng ≥ 1 test, không sửa kỳ vọng

Đồng hồ giả đặt rõ trong từng test.

| VD | Đầu vào | Kết quả | Loại |
| --- | --- | --- | --- |
| **A** | | | |
| VD-1 | Người ở phòng cũ: 2 Request `GRANT` trả phí `AWAITING_EXECUTION` giữ 500.000 năm 2026 mỗi cái; 3 quyền `K2` 1 tháng cấp 01/12/2026 giá 625.000, 420.000, 212.000; hiệu lực 07/12/2026; xem trước 06/12 | `cancelledRequests` 1.000.000 · `unusedRightMonths` 1.013.710 · `total` 2.013.710; `commitmentToRelease` = 1.000.000 | integration |
| VD-1b | Như VD-1 thêm 1 dòng của người đó trong Request nhóm `GROUP_GRANT` đã duyệt (phần người đó giữ 300.000) | `cancelledRequests` 1.300.000; lịch sử sau hiệu lực cũng 1.300.000 | integration |
| VD-2 | VD-1 cho hiệu lực rồi `GET /department-transfers/:id` | `moneyBack` = ba số VD-1; `commitmentsReleased` = 1.013.710 (deprecated); 2 dòng `REQUEST_CANCELLED`, 3 dòng `TRANSFER_EFFECTIVE` | integration |
| VD-3 | Gọi xem trước VD-1 hai lần | Bằng nhau; `budget_commitment_releases`, `access_requests.state`, audit, thông báo không đổi | integration |
| VD-4 | Chỉ quyền `K4`, `K5`, không Request trả phí | Ba dòng mảng rỗng | integration |
| VD-5 | Quyền `K1` 12 tháng | Không có tiền ở `unusedRightMonths`, xem trước và lịch sử | unit + integration |
| VD-6 | Lịch sử điều chuyển ghi trước đợt (ảnh chụp không có `requestsReleased`) | `cancelledRequests: null`, `total: null`, `unusedRightMonths` = số cũ | integration |
| VD-7 | IT Admin đọc lịch sử; điều chuyển chưa hiệu lực đọc bởi Super Admin | `moneyBack: null` cả hai | integration |
| VD-7b | Xem trước ngày 31/12/2026 cho hiệu lực 02/01/2027 | Năm của phần chưa dùng = 2027 (theo ngày hiệu lực) | unit |
| VD-7c | Xem trước nghỉ việc (MF-2) sau đợt | Khung phản hồi y như trước (không `moneyBack`, không `grantSummary`) | http |
| **B** | | | |
| VD-8 | Request `K2` 9 tháng bắt đầu 15/06/2026, 1.000.000/tháng, đã duyệt chi | 2026 giữ 7.000.000; `carriedOverNextYear` 2027 = 2.000.000; danh sách 1 dòng `APPROVED` 2.000.000 | integration |
| VD-9 | Như VD-8 nhưng đang chờ người duyệt chi | `carriedOverNextYear` 0; `pendingCarriedOver` 2.000.000; dòng `PENDING_SPEND` | integration |
| VD-10 | VD-9 rồi duyệt | `carriedOverNextYear` 2.000.000, `pendingCarriedOver` 0 | integration |
| VD-11 | VD-8; tạo phiên bản 2027 `base` 1.500.000, `reserve` 0 | `422 BUDGET.BELOW_CARRIED_OVER` (2.000.000 / 1.500.000 / 500.000); không ghi | unit + integration |
| VD-12 | VD-8; `base` 1.500.000, `reserve` 500.000 | Tạo được | unit |
| VD-13 | VD-8; không gửi `base` | `base` = 2.000.000 | integration |
| VD-14 | Phiên bản 2027 đã duyệt tổng 2.000.000; Request khác duyệt thêm 600.000 phần 2027 | Không chặn; `belowCarriedOver` true, `carriedOverShortfall` 600.000 | integration |
| VD-15 | VD-14; sửa `base` phiên bản nháp mới xuống 2.400.000 | `422 BELOW_CARRIED_OVER` (2.600.000) | integration |
| VD-15b | VD-14; Finance tạo phiên bản **điều chỉnh** tổng 2.400.000 | `422 BELOW_CARRIED_OVER` | integration |
| VD-16 | Người A (Request đã duyệt ở phòng ENG, Cost Center ENG lúc duyệt) điều chuyển sang FIN hiệu lực 20/12/2026; quyền vắt sang 2027 | Dòng của A trong danh sách 2027 thuộc Cost Center **FIN**; `totals.approved` mỗi Cost Center = `carriedOverNextYear` của Cost Center đó | integration |
| VD-17 | `MANAGER` ENG đọc danh sách với `costCenterId` của FIN; và với id không tồn tại | `403` mã phạm vi có sẵn cả hai | http |
| VD-17b | `FINANCE` đọc danh sách thiếu `costCenterId` | `422 VALIDATION_ERROR` | http |
| VD-17c | Trần 2027 1.000.000.000, dự phòng kho 100.000.000, Σ carriedOver 880.000.000, Σ chờ 0; người duyệt chi xem Request có phần 2027 30.000.000 | `ceilingWarning: true`, `ceilingRemainingAfterMinor` −10.000.000; duyệt vẫn được | unit + integration |
| VD-17d | Sau hạn nộp: Σ carriedOver 950.000.000 + dự phòng 100.000.000 > trần 1.000.000.000; Finance nâng trần lên 1.050.000.000 có lý do; rồi thử 1.060.000.000 | Lần 1 thành công + audit trước/sau; lần 2 bị từ chối (vượt mức thiếu) | integration |
| **C** | | | |
| VD-18 | Request `K2` `termMonths: null` | `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` | unit + http |
| VD-19 | Request `K2` gửi 15/06/2026 không `termMonths`, 1.000.000/tháng | `term_months` 7, `expected_end_date` 31/12/2026; 7.000.000 năm 2026; `next_year_amount_minor` 0 | unit + integration |
| VD-19b | VD-19, IT cấp ngày 05/07/2026 | Seat kết thúc 31/12/2026 (không phải 04/02/2027) | integration |
| VD-19c | VD-19 nhưng người gửi chọn 7 tháng | Như cũ (QĐ-104a): `expected_end_date` null, hạn 14/01/2027 | unit |
| VD-20 | Gửi 03/12/2026 không tháng | `term_months` 1, hạn 31/12/2026 | unit |
| VD-21 | `K1` tháng gửi 15/06/2026 không tháng | `term_months` 7, hạn 31/12/2026 (trước: `TERM_REQUIRED`) | unit |
| VD-21b | `K1` năm không tháng | 12 tháng như cũ | unit |
| VD-21c | Người có hạn hợp đồng 30/09/2026, `K2`, gửi 15/06/2026 không tháng | `term_months` 4, `expected_end_date` 30/09/2026 | unit |
| VD-22 | `K5` nội bộ không tháng ngày 01/10/2026 | `term_months` 3, hạn 31/12/2026; `NOT_APPLICABLE` | unit |
| VD-23 | `K4` `termMonths: 6` | `TERM_NOT_ASKED`; không gửi ⟹ không lỗi | unit |
| VD-24 | Request nhóm `K2` gửi 15/06/2026: (a) không tháng; (b) `termMonths: null` | (a) 7 tháng, Request + mọi dòng hạn 31/12/2026; (b) 422 `TERM_LONG_TERM_NOT_ALLOWED` | integration |
| VD-25 | IT đánh giá đặt `termMonths: null` | `TERM_LONG_TERM_NOT_ALLOWED` | integration |
| VD-26a | Tiếp tục sử dụng gửi `longTerm: true` | `422 TERM_LONG_TERM_NOT_ALLOWED` | http |
| VD-26 | Tiếp tục sử dụng cho quyền `K2` kết thúc 31/12/2026, không tháng, hôm nay 15/12/2026 | Bắt đầu 01/01/2027, `term_months` 12, hạn 31/12/2027 | unit + integration |
| VD-26b | Gửi cả `longTerm: false` và `extensionMonths: 3` | `422 VALIDATION_ERROR` | http |
| VD-27 | Migration: Request `K2` `AWAITING_EXECUTION`, null tháng, gửi 10/10/2026 | `term_months` 3, `expected_end_date` 31/12/2026 | integration (migration) |
| VD-28 | Migration: quyền `K4`; quyền đã thu hồi; Request `COMPLETED`; dòng nhóm `COMPLETED`; `DRAFT`; `NEW_SOFTWARE` `plan_id` null | Không đổi gì; không lỗi `55000` | integration (migration) |
| VD-28b | Migration: quyền `K2` đang chạy `expected_end_date` null | `expected_end_date` 31/12/2026 | integration (migration) |
| VD-29 | Chạy migration hai lần | Lần hai đổi 0 dòng | integration (migration) |
| VD-29b | Chạy `requests:reprice-term-cut` hai lần | Lần hai không đổi tiền, không thêm dòng cam kết | integration |
| VD-30 | Sau migration + `requests:reprice-term-cut`, Request VD-27 | Số chuyển năm 2027 không còn phần 12 tháng; cam kết 2026 = 3 tháng | integration |
| **E** | | | |
| VD-42 | Trần 1.000.000.000, dự phòng kho 300.000.000, không giá trị Super Admin | Lưu được | integration |
| VD-43 | Dự phòng 300.000.001 | Lỗi trần dự phòng có sẵn (mã hiện tại của route kỳ), `capPercent` 30 | integration |
| VD-44 | Dự phòng 150.000.000 | Lưu được, cảnh báo vượt 10 % như nay | integration |
| **F** | | | |
| VD-45 | Ca Em: 2 Request đã duyệt chờ IT cấp, 1 IT đang cấp, 1 chờ trưởng phòng, 1 `RENEWAL` `AWAITING_EXECUTION` | `grantSummary` `{ notApproved: 1, waitingGrant: 3, granting: 1, willCancel: 4, itCheck: 2 }` (theo hai danh sách thật — test ghi rõ mục nào ở danh sách nào); `grantStage` đúng từng mục | integration |
| VD-46 | Cùng dữ liệu, hàng việc IT lọc người đó, trạng thái `WAITING`/`EXECUTING` | Số `WAITING` = 2 (không có RENEWAL), `EXECUTING` = 1; cùng `grantStageOf` | integration |

## 7. Đột biến (`MUT-n`)

| MUT | Chỗ | Đổi | Chết bởi | Chạy |
| --- | --- | --- | --- | --- |
| MUT-1 | phần tính chung tiền trả | dùng `today` thay ngày hiệu lực | VD-7b | máy |
| MUT-2 | như trên | bỏ loại `K1` 12 tháng | VD-5 | máy |
| MUT-3 | `moneyBack.total` | cộng một dòng | VD-1 | CI |
| MUT-4 | `cancelRefundOf` | bỏ nhánh dòng nhóm | VD-1b | CI |
| MUT-6 | `BELOW_CARRIED_OVER` | `<` ⟹ `<=` | VD-12 | máy |
| MUT-7 | như trên | so `base` thay `base + reserve` | VD-12 | máy |
| MUT-8 | như trên | bỏ kiểm ở phiên bản điều chỉnh | VD-15b | CI |
| MUT-9 | `carriedOverRowsOf` | Cost Center lúc duyệt thay phòng chịu chi 01/01 | VD-16 | CI |
| MUT-10 | `carriedOverRowsOf` | `budget_year = year` thay `year − 1` | VD-9 | CI |
| MUT-11 | `defaultTermOf` | `12 − tháng` | VD-19, VD-20 | máy |
| MUT-12 | `defaultTermOf` | bỏ mốc cắt 31/12 | VD-19b | CI |
| MUT-13 | tiếp tục sử dụng | ngày bắt đầu = hôm nay | VD-26 (hôm nay 15/12/2026) | máy |
| MUT-14 | `nextYearBudgetOf` | bỏ trừ dự phòng kho | VD-17c | máy |
| MUT-15 | nâng trần sau hạn | bỏ giới hạn trên | VD-17d | CI |
| MUT-20 | `grantStageOf` | `WAITING` ⟹ `GRANTING` | VD-45, VD-46 | máy |
| MUT-21 | `grantStageOf` | bỏ `RENEWAL` | VD-45 | máy |

## 8. Kiểm

Lệnh như SPEC gói dọn code 3.0 §7 (mỗi task: `prisma:validate` + `prisma:generate` khi đổi Prisma, `typecheck`, `pnpm exec eslint <tệp>`, `pnpm exec jest <spec>`,
`arch:check`, `rules:check`, `test:gates`, `openapi:export` khi đổi contract). Http/integration/migration viết trên máy, chạy CI. MUT "máy": áp đột biến, chạy `pnpm exec jest <spec>`, thấy đỏ, hoàn tác. MUT "CI": commit đột biến trên nhánh tạm `mut/d1-<MUT>` tách từ nhánh của bạn, push, `gh workflow run ci.yml --ref mut/d1-<MUT>`, ghi link run đỏ vào `PROGRESS.md`, xóa nhánh tạm (`git push origin --delete mut/d1-<MUT>`). CI cuối: `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`.

## 9. Mục bỏ, dừng phiên, CI đỏ (D13-26)

- **Mục bỏ:** SPEC chưa nói ở một mục ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn phương án.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; phải đụng tệp ngoài phạm vi. Ghi lý do `PROGRESS.md` + `logs.txt`, push nhánh, dừng.
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi (ghi rõ ở §5) ⟹ sửa kỳ vọng **đúng như SPEC**, ghi trong thân commit; (b) test dùng thứ đổi trong setup ⟹ sửa setup;
  (c) test hành vi không đổi đỏ ⟹ sửa code; (d) hạ tầng ⟹ chạy lại 1 lần.

## 10. Câu mở trước khi giao

Không còn (D-OPEN-1 ⟹ D13-29).

## 11. Việc đi kèm (điều phối)

QĐ mới D12-1 → D12-5, D13-19 → D13-27 vào sổ Docs; sửa `QĐ-104a` (hạn mặc định cắt 31/12); BRD `FR-2.8`, `FR-5.15…`, MF-3, MF-4; tài liệu API `changes/` cho FE;
seed Đ7 (không quyền không hạn; ca điều chuyển có dòng nhóm); kiểm VPS: giá trị `SHARED_POOL_RESERVE_CAP_PERCENT` đã đặt, số 62.005.000 / 54.996.000.

## 12. Lịch sử

1.0, 1.1, 1.2 (12/12). **1.3 (13/12)** — sau EGM: tách D và FB-07 sang Đợt 1b; một nguồn chuyển năm theo phòng chịu chi 01/01; dòng nhóm trong tiền trả về; giữ trường cũ
deprecated; `grantStageOf` có RENEWAL; hạn mặc định cắt 31/12 qua `expected_end_date`; migration chỉ đụng dữ liệu chưa kết thúc; cảnh báo/nâng trần; đặt tệp theo gate 25.

## Implementation Plan

### PLAN 1.3 — Đợt 1 `feat/d1-so-lieu` (A, B, C, E, F)

> Theo [SPEC 1.3](D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md). Nhánh từ `origin/dev` **sau khi A1 merge** (D13-7). Làm tuần tự T1 → T9, một phiên Neon. Vòng mỗi task: test `VD-n` trước
> (unit chạy thấy đỏ; http/integration viết, chạy ở CI) ⟹ code ⟹ lệnh SPEC §8 ⟹ commit (thân commit: việc + test đã sửa kỳ vọng theo SPEC) ⟹ một dòng
> `PROGRESS.md`. Tệp mới đặt theo SPEC §4.6. Xử lý lỗi theo SPEC §9.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| T1 | §4.4 | E: mặc định 30 % + 5 tệp test + README | VD-42 → VD-44 | — | typecheck, jest các spec đổi |
| T2 | §4.3.1–4.3.4, §4.3.6 | C: `termRuleOf`, `checkNoMonths`, `defaultTermOf`, lưu `expected_end_date`; 6 nơi `termRunOf` nhận `cutOn`; tiếp tục sử dụng (`renewal-request.dto.ts`, `.policy.ts`, `-writer.service.ts`); chữ vi/en, OpenAPI, `analysis-facts`, mẫu BM-10, seed | VD-18 → VD-26b | MUT-11, 12, 13 | typecheck; unit xanh; `openapi:export` |
| T3 | §4.3.5 | Migration `20261231003000_requests_term_no_long_term` + lệnh CLI `requests:reprice-term-cut` | VD-27 → VD-30 | — | `prisma:validate`; test migration viết xong |
| — | **Mốc CI 1** | push, `ci.yml` | — | — | CI xanh hoặc SPEC §9 |
| T4 | §4.1 | A: `readSeatCommitments`, `capReleaseToRemaining`, `previewReleaseForTransfer`, `cancelRefundOf` (gồm dòng nhóm), `released`, `transferImpactShape`, `moneyBack` xem trước + lịch sử + snapshot, trường cũ `deprecated`; registry `api-collection-*-mf3b.ts` | VD-1 → VD-7c | MUT-1 → MUT-4 | typecheck; unit; `openapi:export`; `test:gates` |
| T5 | §4.5 | F: `grantStageOf` (thư mục `requests/grant-stage/`), `GrantQueueRepo` dùng chung, `grantStage` + `grantSummary` | VD-45, VD-46 | MUT-20, 21 | như T4 |
| T6 | §4.2.1–4.2.2 | B: `carriedOverRowsOf` (thư mục `requests/carried-over-rows/`), hàm Cost Center 01/01 dùng chung, `carriedOverOf`/`pendingCarriedOver` từ cùng dòng, trường `pendingCarriedOver` | VD-8 → VD-10, VD-16 | MUT-9, 10 | typecheck; unit |
| T7 | §4.2.3–4.2.4, §5 | B: chặn `BELOW_CARRIED_OVER` ở 4 nơi ghi (gồm phiên bản điều chỉnh); route đối chiếu (thư mục `budgets/carried-over/`); mã lỗi + câu vi/en + OpenAPI | VD-11 → VD-17b | MUT-6, 7, 8 | typecheck; `test:gates`; `openapi:export` |
| T8 | §4.2.5 | B: `ceilingWarning` ở `nextYearBudgetOf`; nâng trần sau hạn có lý do + audit | VD-17c, VD-17d | MUT-14, 15 | typecheck; unit |
| — | **Mốc CI 2** | push, `ci.yml` | — | — | CI xanh hoặc SPEC §9 |
| T9 | §7, §8 | MUT "CI" (nhánh tạm), `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối; 16 MUT ghi kết quả |

### Prompt giao coder — PROMPT-NEON.md

### PROMPT cho Neon — Đợt 1 `feat/d1-so-lieu` (SPEC 1.3, PLAN 1.3)

Bạn code Đợt 1 "số liệu khớp giữa các màn" cho BE SaaS-Sentry (NestJS + Prisma + PostgreSQL): tiền trả về khi điều chuyển (A), số chuyển năm (B), bỏ
"Dùng lâu dài" (C), trần dự phòng kho (E), trạng thái cấp quyền khi điều chuyển (F). **Không** làm BM-10 và cổng FB-07 (Đợt 1b, prompt khác).

**Chỉ bắt đầu khi Owner ghi trong tin nhắn giao việc "A1 đã merge dev".** Không có câu đó ⟹ không làm gì, ghi một dòng `logs.txt` rồi dừng.

#### Đọc trước

1. SPEC 1.3 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` (toàn bộ) và PLAN 1.3 cùng thư mục. Đọc trên đĩa,
   **không** sửa gì trong `coord-1204`.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, ADR-0016/0019 (điểm mở rộng, không import ngược).
3. Gói dọn code A1 đã xóa một số export (vd `isK1AnnualPlan`) — **không** dùng lại thứ đã xóa; số dòng SPEC trích theo `24416dd7f`, tìm theo tên hàm/tệp.

#### Nhánh

Trong checkout BE của bạn (không phải `coord-1204`): `git fetch origin && git switch -c feat/d1-so-lieu origin/dev`. Một phiên, tuần tự T1 → T9.

#### Skill (đọc `SKILL.md` trước khi dùng)

| Khi | Skill |
| --- | --- |
| Mỗi task | `superpowers:executing-plans` + `superpowers:test-driven-development` |
| T3 migration | `.claude/skills/create-migration/SKILL.md` — **SPEC thắng skill**: SQL tay, không `db:migrate:dev`; agent repo `prisma-migration-reviewer` được gọi (cảnh báo đúng SPEC là chủ đích) |
| Sau mỗi task | lệnh SPEC §8 (**SPEC thắng `be-quick-check`**: không `pnpm lint` toàn repo) |
| Trước khi báo xong | `superpowers:verification-before-completion` |

Không dùng agent con nào khác. Skill không có trong phiên ⟹ bỏ qua, làm theo SPEC.

#### LUẬT CỨNG

1. Làm đúng SPEC 1.3. Điều SPEC chưa nói ⟹ **mục bỏ** (SPEC §9): giữ nguyên, ghi `D-n`, làm tiếp. **Không** tự chọn phương án (D13-26).
2. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng `VD-n`; test cũ chỉ sửa kỳ vọng khi SPEC §5/§4 nói hành vi đổi (ghi trong thân commit).
3. Tệp mới đặt theo SPEC §4.6 (gate `module-layout` 25 tệp/thư mục).
4. Mã lỗi mới có câu vi/en trong `src/app/messages`, khai `@ApiErrorResponses`, ví dụ OpenAPI; sinh lại `openapi.json` bằng `pnpm openapi:export` (không sửa tay).
5. Migration duy nhất `20261231003000_requests_term_no_long_term`; không sửa migration có sẵn, không sửa `scripts/verify/merged-migrations.txt`.
6. **Không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy; test đó viết trên máy, chạy CI.
7. Mốc CI 1 sau T3, Mốc CI 2 sau T8; cuối T9: `gh workflow run ci.yml --ref feat/d1-so-lieu` và
   `gh workflow run nightly.yml --ref feat/d1-so-lieu -f ref=$(git rev-parse HEAD)` (push trước). CI đỏ ⟹ SPEC §9 (3 vòng ⟹ dừng phiên).
8. Push **chỉ** `feat/d1-so-lieu` và nhánh tạm `mut/d1-*` (xóa sau khi ghi kết quả). Không mở PR, không push/merge `dev`/`main`.
9. Không đọc `.env`, không in secret. Chỉ kill tiến trình do bạn mở.
10. Commit bằng identity của bạn, không attribution AI; message `feat(…)`/`fix(…)`/`test(…)`.

#### Báo cáo

- `docs/reviews/packages/d1-so-lieu-2026-12-12/PROGRESS.md` trên nhánh (commit vào nhánh): mỗi task một dòng (commit, việc, lệnh, kết quả), bảng 16 `MUT-n`
  (chết/sống, test bắt, link run nếu CI), bảng `D-n` (`| D-n | mục | tệp | việc thấy | đề xuất |`), link CI + nightly (SHA 40 ký tự).
- Một dòng `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d1-so-lieu <SHA 7> <CI xanh|đỏ> <số D-n>`.
- Không tuyên bố xanh khi chưa có run CI + nightly trên SHA cuối.
