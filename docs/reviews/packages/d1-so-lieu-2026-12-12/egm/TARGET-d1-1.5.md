<!-- EGM target 13/12/2026: D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12 — SPEC, then PLAN + code PROMPT. Relative links resolve against that folder. -->

# SPEC 1.5 — Đợt 1: số liệu khớp giữa các màn (A, B, C, E, F)

> 12/12/2026, 1.3 và **1.4 ngày 13/12/2026** (1.4 sau EGM gọn 3 reviewer — `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1-1.3/compact_review_report.md`) sau kiểm định EGM của Neon (NO-GO, 11 Blocker — `D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1/consolidated_review_report.md`).
> Đối chiếu code `origin/dev` `24416dd7f`. Quyết định: [D12-1 → D12-23](../../coordinator/2026-12-12/DECISIONS.md), sửa bởi
> [D13-19 → D13-26, D13-33 → D13-39](../../coordinator/2026-12-13/DECISIONS.md). **Tách gói (D13-19):** phần D (đọc BM-10) và cổng FB-07 sang **Đợt 1b**
> (SPEC riêng). Số liệu VPS ở §3 lấy 12/12; kiểm lại 13/12 ở §11. **1.5** (13/12): điều phối review — sửa lọc migration §4.3.6, tên hàm ở §7, tên trường VD-17c.
> **Bắt đầu code khi gói dọn code A1 đã merge `dev`** (D13-7); A2 chạy song song — nhánh merge sau rebase.

## 0. Thuật ngữ

- **K1** thuê bao trả theo tháng/năm theo người · **K2** seat trong thuê bao công ty · **K4** khóa mua đứt · **K5** phần mềm nội bộ miễn phí.
- **Năm** = năm tài chính = năm dương lịch (`QĐ-103`). **Phòng chịu chi ngày 01/01** = phòng mà lượt chuyển năm 01/01 ghi khoản giữ (`year-start-commitments-batch.service.ts:288`).
- **Mục bỏ / dừng phiên / CI đỏ:** như SPEC gói dọn code 3.0 §8 (`../don-code-2026-12-12/SPEC.md`) — chép ở §9 (D13-26).

## 1. Mục tiêu

Hội đồng 07/12 cho bảo vệ lại vì **số liệu lệch giữa các màn**.

| Mã        | Việc                                                                                                                                                                            | Quyết định                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| A (FB-20) | Tiền trả về phòng cũ khi điều chuyển: xem trước và lịch sử cùng **ba dòng**, cùng phép tính (kể cả dòng Request nhóm)                                                           | D12-1, D13-23                          |
| B (FB-06) | Số chuyển sang năm sau: **một nguồn** theo từng Request; Finance không lập phiên bản thấp hơn; khoản chờ duyệt chi tách riêng; danh sách đối chiếu; cảnh báo/lối thoát trần năm | D12-2, D13-21, D13-25                  |
| C (FB-11) | Bỏ "Dùng lâu dài"; không gửi số tháng ⟹ hạn **tới 31/12 của năm bắt đầu** (cờ `term_until_year_end`); dữ liệu cũ gán hạn 31/12                                                  | D12-3, D12-3b, D13-22, D13-33 → D13-35 |
| E         | Trần dự phòng kho 30 %                                                                                                                                                          | D12-5                                  |
| F (FB-19) | Xem trước điều chuyển ghi trạng thái cấp quyền từng Request + dòng tóm tắt                                                                                                      | D12-21, D13-24                         |

**Không thuộc đợt này:** D (BM-10), FB-07 (Đợt 1b); BL-#15, #16, #58, #87; FE (theo tài liệu API sau đợt).

## 2. Quyết định áp dụng

| Mã                              | Nội dung                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D12-1, D13-36                   | Xem trước + lịch sử điều chuyển (xem trước nghỉ việc dùng chung phép tính dòng nhóm): 3 dòng _Request bị hủy_ · _phần tháng chưa dùng của phần mềm đang dùng_ · _tổng_; xem trước dùng đúng phép tính lúc hiệu lực                                                                                                                             |
| D12-2, C-1, C-2                 | Số chuyển năm do hệ thống tính, Finance không sửa; tạo/sửa phiên bản (kể cả phiên bản điều chỉnh) với `base + reserve < carriedOver` ⟹ chặn; số chuyển năm tăng sau khi ghi ⟹ chỉ cờ đỏ                                                                                                                                                        |
| D13-21                          | Một nguồn theo từng Request, Cost Center = phòng chịu chi ngày 01/01, cho cả khoản đã duyệt, khoản chờ và danh sách                                                                                                                                                                                                                            |
| D13-25, D13-37, D13-38          | Màn người duyệt chi dùng **nguồn chung** + cảnh báo theo **trần năm sau**; Finance được **nâng trần** (kể cả khi kỳ `LOCKED`) chỉ tới mức thiếu do chuyển năm, lý do + audit                                                                                                                                                                   |
| D12-3, C-4, C-5, D13-22, D13-33 | Bỏ "Dùng lâu dài" ở mọi ô thời hạn; không gửi số tháng ⟹ cờ `term_until_year_end = true`: mỗi lần tính hạn, `months = 13 − tháng(ngày bắt đầu)`, hạn = min(31/12 năm ngày bắt đầu, hạn hợp đồng từng người); `term_months` lưu giá trị lúc gửi; `expected_end_date` **giữ nghĩa cũ** (không ghi); gửi "lâu dài" ⟹ `TERM_LONG_TERM_NOT_ALLOWED` |
| D12-3b, C-11, D13-34, D13-35    | Migration: quyền **K1/K2** đang chạy không hạn ⟹ 31/12/2026 (K5 bỏ qua); Request chưa kết thúc không hạn ⟹ cờ + phần năm sau = 0; không tính lại cam kết năm nay (giới hạn §4.7)                                                                                                                                                               |
| C-7                             | Điều chuyển ghi trước đợt này: dòng "Request bị hủy" và "Tổng" = `null`                                                                                                                                                                                                                                                                        |
| D13-23 (sửa C-8)                | Giữ `commitmentToRelease` / `commitmentsReleased`, đánh dấu `deprecated` trong OpenAPI, giá trị = dòng tương ứng của `moneyBack`; xóa ở đợt sau khi FE chuyển xong                                                                                                                                                                             |
| D12-21, D13-24, D13-39          | `grantStage` từ **một bảng quy tắc** gồm RENEWAL, khóa đối chiếu với `CASE` SQL của hàng việc IT bằng test; hàng việc giữ phạm vi + SQL                                                                                                                                                                                                        |
| D12-5                           | Trần dự phòng kho 30 %, cảnh báo 10 %                                                                                                                                                                                                                                                                                                          |
| C-9                             | Route mới một việc; không nhồi luồng vào route có sẵn. `POST /department-transfers` giữ nguyên hình phản hồi                                                                                                                                                                                                                                   |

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

1. **Phần chưa dùng — một phép tính.** Tách phần tính của `SeatReleaseService.give` (`requests/grant/seat-release.service.ts`, dùng chung cho `afterRevocation`, `afterGrant`,
   `afterTransferEffective`) thành hàm `planTransferRelease(input)` trong `requests/grant/` (16 tệp, còn chỗ) nhận `{ commitments, rights, chains, coverage, effectiveOn }` và trả
   số trả theo từng khoản — **không** đọc/ghi. Giới hạn "không trả quá số còn giữ" lấy từ `planYearRelease` có sẵn (`budgets/budget/commitment-release.policy.ts:43-61`), công khai qua
   `BudgetsApi` (hàm thuần). Đọc không khóa: `budgets` thêm `readSeatCommitments(requestIds, fromYear)` ở `budgets/commitment/commitment.service.ts` (12 tệp) = cùng đọc với
   `lockSeatCommitments` (gồm `transferReleases` và tháng qua `CommitmentMonthService` bản đọc không `FOR UPDATE` — thêm hàm đọc ở `budgets/commitment/month/`), bỏ khóa;
   **không** mô phỏng idempotency `releasedFor` (xem trước không có `reference`). `requests` thêm `previewReleaseForTransfer` cạnh `TransferImpactService` gọi
   `planTransferRelease` với `rights`/`chains` lấy như `afterTransferEffective` (`licensing.listRightChainsOf`, `coverageOf`, nhánh `K1` 12 tháng); năm = `fiscalYearOf(effectiveOn)`
   (thêm tham số năm cho đường điều chuyển; `afterRevocation`/`afterGrant` giữ năm theo ngày gọi).
   **Thứ tự như lúc hiệu lực:** xem trước tính (1) Request bị hủy trước, rồi (2) phần chưa dùng **trên cam kết còn lại sau (1)** (trừ phần (1) đã trả khỏi cùng khoản).
2. **Request bị hủy — một phép tính, gồm dòng nhóm (D13-36).** Hàm đọc `cancelRefundOf(item)` ở `requests/cancellation/` (≈15 tệp): Request nguyên ⟹ phần đang giữ
   (`heldByRequests`); dòng Request nhóm ⟹ chỉ khi `holdsMoney(line.state)` (`group-withdrawal.policy.ts:65`) thì `shareToRelease(await amounts.of(requestId, employeeId))`.
   `previewBeneficiaryGone` dùng `cancelRefundOf` cho **mọi** mục `wouldCancel` — **cả xem trước nghỉ việc** (`heldToRelease`, `departure-impact.service.ts:50`) đổi số theo
   (hình phản hồi nghỉ việc không đổi). Đổi kiểu trả: `GroupGrantService.release` trả số đã trả; `BeneficiaryGoneClosing.cancelRequest`/`cancelLine`
   (`beneficiary-gone-closing.service.ts:52-96`) và `BeneficiaryGoneCancellation.run` (`:44-69`) trả số đã trả; `BeneficiaryGoneResult` (`requests/public/requests.types.ts:65-68`)
   thêm `released: Money[]`. `RequestEndService.close` đã trả `ReleasedCommitment[]` — dùng lại.
3. **Khung phản hồi riêng.** Tách `transferImpactShape` khỏi `impactShape` (nghỉ việc MF-2 **giữ nguyên** khung và `DepartureImpact.commitmentToRelease`).
   `TransferImpact` (xem trước `POST /department-transfers/preview`) thêm `moneyBack: { cancelledRequests: Money[]; unusedRightMonths: Money[]; total: Money[] }`;
   giữ `commitmentToRelease` (`deprecated`, = `moneyBack.cancelledRequests`).
4. **Lịch sử.** `TransferSnapshotBefore` thêm `requestsReleased?: Money[]` (tùy chọn — ảnh chụp cũ không có). `GET /department-transfers/:id` thêm `moneyBack`
   (`unusedRightMonths` = `commitmentsReleased` của ảnh chụp; `cancelledRequests` = `requestsReleased` hoặc `null`; `total` = tổng hoặc `null`); giữ `commitmentsReleased`
   (`deprecated`). Điều chuyển chưa hiệu lực (`snapshot_before` null) ⟹ `moneyBack: null`. IT Admin (bản tối giản) ⟹ `moneyBack: null`.
   `POST /department-transfers` giữ nguyên hình (`transferDetailSchema`), `moneyBack: null` vì chưa hiệu lực.
   Tệp: `personnel/transfer/transfer.mapper.ts:122`, `transfer.dto.ts:117-127`, `personnel/transfer-grace/transfer-snapshot.json.ts:25-31` (`requestsReleased` tùy chọn),
   `transfer-effects.service.ts:43-52` — **chỉ sửa**, không thêm tệp vào `transfer-grace/` (25/25). Registry `api-collection` (gate `api-collection-contract.gate-spec.ts:281-300`):
   thêm 3 khóa `departmentTransferGet#moneyBack.cancelledRequests`, `#moneyBack.unusedRightMonths`, `#moneyBack.total` vào `test/support/api-collection-registry-nested-mf3b.ts`
   (`maxItems` = `.max()` của schema) và 3 sự kiện `added` vào `api-collection-registry-events-mf3b.ts`; tương tự cho mảng mới của xem trước.
5. **Kiểm chéo:** test tích hợp xem trước ngày D ⟹ hiệu lực ⟹ lịch sử: ba dòng bằng nhau từng đồng.

### 4.2. B — số chuyển năm

1. **Một nguồn (D13-21).** `CarriedOverContribution` (`budgets/public/budgets.extension-points.ts:57`) thêm `carriedOverRowsOf(year, tx?)` trả **mọi** dòng của tổ chức
   `{ requestId, costCenterId, group: 'APPROVED' | 'PENDING_SPEND', amountMinor }` (Cost Center là kết quả phán xét nên **không** lọc được ở truy vấn — tính một lần cho
   cả năm rồi lọc trong bộ nhớ; dữ liệu đồ án nhỏ, chấp nhận ở §4.7). Cài ở `CarriedOverListener` (`year-start-commitments/carried-over.listener.ts:25`, sửa tệp có sẵn) gọi
   service mới ở `requests/carried-over-rows/`:
   - `costCenterId`: tách biểu thức của `year-start-commitments-batch.service.ts:268-288` (`bearingDepartmentOf` + `costCenters.get(bearing ?? departmentId)`) thành hàm ở
     `requests/carried-over-rows/` mà **batch import** (không chép; `dependency-cruiser no-circular` phải xanh).
   - `APPROVED`: số = `judgeYearStart` như lượt 01/01.
   - `PENDING_SPEND`: điều kiện "đang chờ" tách từ `BudgetCheckRepo.queryPending` (`requests/spend/budget-check.repo.ts:248-298`, private) thành mảnh SQL dùng chung
     (`pendingSpendCondition`) mà cả `queryPending` và repo mới `requests/carried-over-rows/carried-over-rows.repo.ts` dùng; số = `next_year_amount_minor`, `budget_year = year − 1`;
     dòng nhóm: tổng `access_request_line_amounts` `held = false`, `budget_year = year`.
     `carriedOverOf` = tổng dòng `APPROVED` theo Cost Center (giữ chữ ký cũ cho nơi gọi cũ); `pendingCarriedOver` = tổng `PENDING_SPEND`.
2. **Trường mới.** `pendingCarriedOver` (Money) cạnh `carriedOverNextYear` ở phản hồi phiên bản (`budget.dto.ts`) và số liệu nền kỳ (`cycle.dto.ts`); mô tả OpenAPI tiếng Anh:
   "Next-year amount of requests still waiting for the spending approver; not part of carriedOverNextYear."
3. **Chặn khi ghi (C-1, C-2).** Tạo phiên bản (`version-creation`, `version-baseline-creation`, **`version-adjustment-creation`**) và sửa số (`version-figures` patch):
   `base + reserve < carriedOver` ⟹ `422 BUDGET.BELOW_CARRIED_OVER` (`details: { carriedOverMinor, totalMinor, shortfallMinor }`). Cờ `belowCarriedOver` giữ.
4. **Danh sách đối chiếu.** Route mới `GET /api/v1/budget-cycles/{year}/carried-over` query `costCenterId` (**bắt buộc**), `page`, `pageSize` (chuẩn phân trang repo).
   Vai: `FINANCE`, `SPENDING_APPROVER` (mọi Cost Center); `MANAGER` chỉ Cost Center phòng mình — kiểm phạm vi **trước** khi đọc (Cost Center phòng khác ⟹ `403`
   mã phạm vi có sẵn của budgets, kể cả id không tồn tại). Phản hồi: `items[]: { requestId, applicationName, planName, departmentId, group, amount: Money, state }`
   (sắp `group`, `requestId`), `totals: { approved: Money, pendingSpend: Money }` — **bằng** `carriedOverNextYear`/`pendingCarriedOver` vì cùng nguồn. Lọc Cost Center đẩy xuống truy vấn.
5. **Màn người duyệt chi và trần năm sau (D13-25, D13-37, D13-38).**
   (a) `NextYearBudgetService` (`spend-approval-view/next-year-budget.service.ts:42-95`): `keptByOthersMinor` lấy từ `carriedOverRowsOf` (Cost Center của Request này, trừ chính nó) thay
   `keptOfRequests`; thêm vào `NextYearBudget` hai trường `ceilingRemainingAfter` (Money) và `ceilingWarning` (boolean): khi kỳ năm sau có trần —
   `trần − dự phòng kho − Σ APPROVED (mọi Cost Center) − Σ PENDING_SPEND (mọi Cost Center, trừ Request này) − phần năm sau của Request này`; `< 0` ⟹ `ceilingWarning` (không chặn).
   `budgets` thêm vào `BudgetsReadApi` hàm `cycleCeilingOf(year)` ⟹ `{ annualCeilingMinor, sharedPoolReserveMinor } | null`. Wire `NextYearBudgetWire` (`spend-approval.dto.ts`)
   dùng `Money` như các trường hiện có. `keptOfRequests` xóa nếu không còn nơi gọi (grep).
   (b) `PATCH /budget-cycles/:year` (`budgetCycleUpdate`): logic ở `budgets/cycle/cycle.policy.ts` (`ceilingChanged` dòng ~138, khóa ~117-200) và `cycle.service.ts` (~49-76). Thêm nhánh: body
   **chỉ** đổi `annualCeiling` + `reason` ⟹ cho qua dù sau hạn nộp hoặc `LOCKED`, **khi** `Σ APPROVED (mọi Cost Center) + dự phòng kho > trần hiện tại` **và**
   `trần mới ≤ Σ APPROVED + dự phòng kho` **và** `trần mới > trần hiện tại`; audit `BUDGET_CYCLE.UPDATED` (hành động có sẵn) với số trước/sau + lý do. Ngoài điều kiện ⟹ lỗi
   như hiện nay (`BUDGET_CYCLE.LOCKED` 409 khi khóa). Sửa mô tả `@ApiOperation` của route.

### 4.3. C — bỏ "Dùng lâu dài", hạn tới 31/12 (cờ `term_until_year_end`, D13-33)

1. `termRuleOf`: `K2`, `K5` ⟹ `longTermAllowed: false`. `checkNoMonths`: `null` ⟹ `TERM_LONG_TERM_NOT_ALLOWED` (mọi người); `undefined` ⟹ không lỗi, người gọi áp §4.3.2.
   `K4` không đổi. **`K1` năm** (`referenceCommitmentMonths === 12`): giữ luật hiện có (gửi không tháng ⟹ `K1_ANNUAL_TERM_FIXED` như nay; tiếp tục sử dụng tự điền 12).
2. **Cờ.** Migration thêm `access_requests.term_until_year_end boolean NOT NULL DEFAULT false` (Prisma `termUntilYearEnd Boolean @default(false)`). Form **không gửi** số tháng
   (Request cá nhân, Request nhóm, IT đánh giá — kể cả `NEW_SOFTWARE` — và tiếp tục sử dụng) ⟹ `term_until_year_end = true`, `term_months = 13 − tháng(ngày bắt đầu lúc gửi)`
   (để hiện và định giá lúc gửi). `expected_end_date` **không** ghi (giữ nghĩa: ngày quyền kết thúc nhập tay/người ngoài biên chế).
3. **Mọi lần tính hạn** dùng hàm thuần mới `termOf(facts)` ở `src/core/term-limit.ts`: cờ `true` ⟹ `months = 13 − tháng(start)`, `run = termRunOf({ start, months,
contractEndDate: min(contractEnd, 31/12 của năm(start)) })` (cắt hợp đồng **từng người** giữ nguyên); cờ `false` ⟹ như cũ. Nơi gọi `termRunOf` hiện có chuyển sang `termOf`
   **khi chưa bị chặn bởi `expectedEndDate !== null`**: `access-request/request-facts.service.ts:364`, `group-request-submission/group-submission-facts.service.ts:199`,
   `repricing/request-term-ends.service.ts:51`, `spend-effects/spend-effects.service.ts:163,191`, `licensing/provisioning/tasks/provisioning-grant-writer.service.ts:460`
   (grant writer đọc cờ qua dữ liệu Request nó đã nhận — thêm trường vào kiểu `claimed`). Các nhánh `expectedEndDate !== null` (`request-term-ends.service.ts:30`,
   `spend-effects.service.ts:153-155,189`, `provisioning-grant-writer.service.ts:457`) **không đổi**.
   Ví dụ: gửi 15/06/2026 không tháng (7 tháng lúc gửi); IT cấp 05/07/2026 ⟹ hạn 31/12/2026; cấp 05/01/2027 ⟹ `months` 12, hạn 31/12/2027.
4. **Tiếp tục sử dụng.** `renewal-request.dto.ts:30-33` bỏ `.refine` xor; chỉ cấm gửi đồng thời `longTerm` và `extensionMonths`; `longTerm: true` ⟹ `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`
   (trường giữ, `deprecated`). Không gửi tháng ⟹ cờ `true`, ngày bắt đầu = `renewalStartOf` (ngày sau hạn cũ), `new_expected_end_date = 31/12 của năm(start)` (luôn > hạn cũ).
   Sửa: `renewal-request.policy.ts:100-111` (`renewalTermMonthsOf`), `renewal-request-writer.service.ts:70,77,94`, `renewal-request.service.ts:122`,
   `renewal-request-submission.mapper.ts:100`. IT đánh giá: `assessment/assessment-term-fit.service.ts:37`.
5. **Lưu khi gửi.** `request-intake/access-request-submission.mapper.ts:44-46` ghi `termUntilYearEnd`; nháp giữ cờ (`request-draft/request-draft-policy.json.ts:21`,
   `draft/request-draft-content.mapper.ts:30`); Request nhóm dùng cờ của Request cho mọi dòng (`group-need-routing.policy.ts:95-115` đọc cờ khi tính hạn dòng).
6. **Migration `20261231003000_requests_term_until_year_end`** (SQL tay, chạy lại an toàn; "năm hiện hành" `Y` = `EXTRACT(YEAR FROM (now() AT TIME ZONE o.time_zone))` của tổ chức):
   - Thêm cột cờ (mặc định `false`).
   - `license_assignments` đang chạy (`valid_until IS NULL`, `failed_at IS NULL`, `cancelled_at IS NULL`, `expected_end_date IS NULL`, `valid_from <= make_date(Y,12,31)`),
     plan `provisioning_type IN ('K1','K2')` (join `plans`), **trừ** `personal_commitment_months = 12` ⟹ `expected_end_date = make_date(Y,12,31)`. **K5 bỏ qua** (D13-34).
     Hàm trigger `license_assignment_reject_change` (trigger `license_assignments_immutable`) cho phép `NULL → giá trị` nhưng **chặn mọi đổi** trên dòng đã `failed_at`/`cancelled_at`
     (`license_assignments_failed_is_final`, `…_cancelled_is_final`, `55000`) ⟹ bắt buộc hai điều kiện `IS NULL` trên. VPS 13/12: 44 quyền `K2` khớp (0 dòng hủy/thất bại).
   - `access_requests` chưa kết thúc (`state NOT IN ('COMPLETED','REJECTED','IT_REJECTED','WITHDRAWN','CANCELLED','FAILED','DRAFT')`), `type IN ('GRANT','GROUP_GRANT')`,
     `term_months IS NULL`, `expected_end_date IS NULL`, `plan_id IS NOT NULL`, plan `provisioning_type IN ('K1','K2','K5')` ⟹ `term_until_year_end = true`,
     `term_months = 13 − EXTRACT(MONTH FROM (submitted_at AT TIME ZONE o.time_zone))`, `next_year_amount_minor = 0` (nếu đang khác null).
   - `access_request_renewals` của Request `RENEWAL` chưa kết thúc có `new_expected_end_date IS NULL` ⟹ `new_expected_end_date = make_date(EXTRACT(YEAR FROM previous_expected_end_date + 1)::int, 12, 31)`
     (luôn > hạn cũ; giữ CHECK `access_request_renewals_end_order`), Request đó `term_until_year_end = true`.
   - `access_request_line_amounts` `held = false`, `budget_year = Y + 1` của Request chưa kết thúc ở trên ⟹ `amount_minor = 0` (không xóa dòng; không đụng bảng `access_request_lines`).
   - Không đụng Request/dòng đã kết thúc, `K4`, `DRAFT`, `NEW_SOFTWARE` chưa có gói. `RAISE NOTICE` số dòng từng bước.
   - Quyền đã `COMPLETED` có seat chạy: hạn 31/12 ⟹ lượt 01/01 tự không tính (`seatCountsOn`), không cần sửa số Request.
   - **Không** tính lại cam kết năm nay (D13-35) — giới hạn §4.7.
7. Chữ: `ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED` — `access-request.errors.ts:112-113` (en) và `src/app/messages/requests-need.messages.ts:184-188` (vi/en):
   vi "Chọn số tháng sử dụng (1–12); hệ thống không cấp quyền không thời hạn." / en "Choose a term of 1–12 months; the system does not grant access with no end date."
   Mô tả OpenAPI `termMonths` bỏ "null for a right with no end" ở `access-request.dto.ts:24-29,40,264`, `assessment.dto.ts:49`, `group-request.dto.ts:35`, `my-requests.dto.ts:84`,
   `need-decision-queue.dto.ts:63`; mô tả cờ mới ở DTO đọc Request. `analysis-facts.service.ts:89` bỏ nhánh "Dùng lâu dài". Seed: `src/cli/seed/steps/request.steps.ts:13`,
   `fixture/demo-fixture.types.ts:421`, `steps/file-builders.ts` không sinh Request/quyền không hạn. **Mẫu BM-10** (`budget-proposal-template.policy.ts:66`) để Đợt 1b sửa.

### 4.4. E — trần kho

`SHARED_POOL_RESERVE_CAP_PERCENT` mặc định 25 ⟹ **30**. Không đổi logic. Test khóa số 25: `test/integration/budgets/budget-cycle-reserve-share.integration-spec.ts:12,43`,
`test/integration/operating-parameters/operating-parameters-http.integration-spec.ts:225-231`, `budgets/cycle/cycle-reserve.service.spec.ts:13`, `cycle.policy.spec.ts:60,65`,
`cycle.service.spec.ts:92`; `budgets/README.md:226`. VPS có dòng Super Admin đặt thì giá trị chạy không đổi (điều phối kiểm trước deploy).

### 4.5. F — trạng thái cấp quyền (FB-19, D13-39)

1. Bảng quy tắc `GRANT_STAGE_RULES` + hàm `grantStageOf({ type, requestState, lineState })` ở `requests/grant-stage/`: `GRANT`/`SERVICE_ACCOUNT`/`RENEWAL` `AWAITING_EXECUTION` ⟹
   `WAITING_GRANT`; `EXECUTING`, `AWAITING_IT_CLOSE` ⟹ `GRANTING`; `COMPLETED`, `FAILED` ⟹ `DONE`; trước bước cấp ⟹ `NOT_APPROVED`; dòng nhóm: `lineState = 'APPROVED'` và
   Request `AWAITING_EXECUTION` ⟹ `WAITING_GRANT`, Request `EXECUTING` ⟹ `GRANTING`. Hàng việc IT (`grant-queue.repo.ts:108-136`) **giữ** SQL `CASE`; test mới
   `grant-stage.policy.spec.ts` khóa đối chiếu: với mỗi trạng thái mà SQL nhận, `WAITING ↔ WAITING_GRANT`, `EXECUTING ↔ GRANTING`, `DONE ↔ DONE` (đọc danh sách trạng thái từ
   một hằng số export ở `grant-queue.repo.ts`, SQL dựng từ cùng hằng số tên trạng thái).
2. `TransferImpact` (khung điều chuyển, §4.1.3): mỗi mục `openRequestsToCancel`, `provisioningInFlight` thêm `grantStage`; `grantSummary: { notApproved, waitingGrant, granting, willCancel, itCheck }`,
   `willCancel` = số mục `openRequestsToCancel`, `itCheck` = số mục `provisioningInFlight`. Khung nghỉ việc **không** có hai trường này.

### 4.6. Đặt tệp (gate 25 tệp/thư mục), đăng ký module

| Tệp mới                                                                                                       | Thư mục                                            |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| route đối chiếu (controller, dto, service)                                                                    | `budgets/carried-over/` (mới)                      |
| `carriedOverRowsOf` service + `carried-over-rows.repo.ts` (SQL thô chỉ ở `*.repo.ts`) + hàm Cost Center 01/01 | `requests/carried-over-rows/` (mới)                |
| `grantStageOf`, bảng quy tắc + spec                                                                           | `requests/grant-stage/` (mới)                      |
| `transferImpactShape`, mapper `moneyBack`                                                                     | `personnel/transfer-money/` (mới)                  |
| `planTransferRelease` + spec                                                                                  | `requests/grant/`                                  |
| `cancelRefundOf` + spec                                                                                       | `requests/cancellation/`                           |
| `readSeatCommitments`, đọc tháng không khóa                                                                   | `budgets/commitment/`, `budgets/commitment/month/` |
| `termOf`                                                                                                      | `src/core/term-limit.ts` (tệp có sẵn)              |

Thư mục mới đăng ký provider/controller ở `budgets.module.ts`, `requests.module.ts`, `personnel.module.ts`. Không thêm tệp vào `budgets/budget`, `budgets/version`,
`requests/year-start-commitments`, `personnel/transfer-grace` (25/25) — chỉ sửa tệp có sẵn. Hậu tố tệp theo `FILE_SUFFIXES` của gate `module-layout`.

### 4.7. Chấp nhận

- Tiền trả về theo **ngày** trong tháng (`revocationBreakdown`) — giữ luật.
- Xem trước ngày D khác lịch sử nếu dữ liệu đổi giữa hai lúc — đúng (ảnh của lúc xem).
- `PENDING_SPEND` là ước tính lúc định giá; sau khi duyệt, số theo luật 01/01 (VD-10 ca đơn giản bằng nhau).
- `carriedOverRowsOf` tính toàn tổ chức mỗi lần đọc (danh sách đối chiếu, màn người duyệt chi) — dữ liệu đồ án nhỏ.
- Request "lâu dài" cũ chưa kết thúc giữ cam kết năm nay như lúc duyệt (D13-35), dù hạn mới tới 31/12; seat-tháng vẫn tính theo dùng thật.
- Quyền K1/K2 cũ không hạn hết hạn 31/12/2026 ⟹ 01/01/2027 hệ thống mở tác vụ thu hồi cho quyền không được gia hạn (nhắc gia hạn có sẵn 7 ngày trước). Điều phối báo Owner/IT
  trước deploy (§11).
- Request gửi cuối năm, cấp sang năm sau: định giá lúc gửi theo số tháng lúc gửi; hạn thật theo ngày cấp (31/12 năm cấp); kiểm ngân sách lúc duyệt định giá lại theo luật hiện có.

## 5. Mã lỗi, contract

Mới: `BUDGET.BELOW_CARRIED_OVER` (422) theo **quy ước có sẵn của budgets**: lớp lỗi trong `budgets/budget/budget.errors.ts` mang câu en
"The total of the version is below the amount the requests already carry into the year.", ánh xạ ở `budget.http-errors.ts` + `EXAMPLES`, câu vi
"Tổng phiên bản thấp hơn số tiền các yêu cầu đã chuyển sang năm này." (đặt cạnh các câu vi của budgets như mã `BUDGET.*` hiện có), `details: { carriedOverMinor, totalMinor, shortfallMinor }`.
Khai `@ApiErrorResponses` ở `budgetVersionCreate`, `budgetVersionUpdate` (`PUT /budget-versions/:id`), route tạo từ số liệu nền và `budgetAdjustmentCreate`; ví dụ ở
`test/support/openapi-example-route-codes-budgets.ts`. Sửa số: `VersionFigures.patchOf` (`version-figures.service.ts:50`) nhận thêm `costCenterId`, `year`, `tx` để so tổng sau sửa với
`carriedOver`; `version.service.ts` truyền vào. Phiên bản điều chỉnh: `version-adjustment-creation.service.ts` inject `VersionFigures` (chỉ chạy khi Cost Center **chưa** có phiên bản —
`budget-adjustment-apply.service.ts:50`).
Contract: thêm `moneyBack`, `grantStage`, `grantSummary`, `pendingCarriedOver`, `termUntilYearEnd`, route đối chiếu, `ceilingRemainingAfter`/`ceilingWarning`; `commitmentToRelease`/
`commitmentsReleased` `deprecated`; `termMonths: null` bị từ chối.

## 6. Ví dụ nghiệp vụ (`VD-n`) — mỗi dòng ≥ 1 test, không sửa kỳ vọng

Đồng hồ giả đặt rõ trong từng test.

| VD     | Đầu vào                                                                                                                                                                                                                                                                                                                                        | Kết quả                                                                                                                                                                                                                             | Loại                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| **A**  |                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                     |                         |
| VD-1   | Người ở phòng cũ: 2 Request `GRANT` trả phí `AWAITING_EXECUTION` giữ 500.000 năm 2026 mỗi cái; 3 quyền `K2` 1 tháng cấp 01/12/2026 giá 625.000, 420.000, 212.000; hiệu lực 07/12/2026; xem trước 06/12                                                                                                                                         | `cancelledRequests` 1.000.000 · `unusedRightMonths` 1.013.710 · `total` 2.013.710; `commitmentToRelease` = 1.000.000                                                                                                                | integration             |
| VD-1b  | Như VD-1 thêm 1 dòng của người đó trong Request nhóm `GROUP_GRANT` đã duyệt (phần người đó giữ 300.000)                                                                                                                                                                                                                                        | `cancelledRequests` 1.300.000; lịch sử sau hiệu lực cũng 1.300.000                                                                                                                                                                  | integration             |
| VD-2   | VD-1 cho hiệu lực rồi `GET /department-transfers/:id`                                                                                                                                                                                                                                                                                          | `moneyBack` = ba số VD-1; `commitmentsReleased` = 1.013.710 (deprecated); 2 dòng `REQUEST_CANCELLED`, 3 dòng `TRANSFER_EFFECTIVE`                                                                                                   | integration             |
| VD-3   | Gọi xem trước VD-1 hai lần                                                                                                                                                                                                                                                                                                                     | Bằng nhau; `budget_commitment_releases`, `access_requests.state`, audit, thông báo không đổi                                                                                                                                        | integration             |
| VD-4   | Chỉ quyền `K4`, `K5`, không Request trả phí                                                                                                                                                                                                                                                                                                    | Ba dòng mảng rỗng                                                                                                                                                                                                                   | integration             |
| VD-5   | Quyền `K1` 12 tháng                                                                                                                                                                                                                                                                                                                            | Không có tiền ở `unusedRightMonths`, xem trước và lịch sử                                                                                                                                                                           | unit + integration      |
| VD-6   | Lịch sử điều chuyển ghi trước đợt (ảnh chụp không có `requestsReleased`)                                                                                                                                                                                                                                                                       | `cancelledRequests: null`, `total: null`, `unusedRightMonths` = số cũ                                                                                                                                                               | integration             |
| VD-7   | IT Admin đọc lịch sử; điều chuyển chưa hiệu lực đọc bởi Super Admin                                                                                                                                                                                                                                                                            | `moneyBack: null` cả hai                                                                                                                                                                                                            | integration             |
| VD-7b  | Xem trước ngày 31/12/2026 cho hiệu lực 02/01/2027                                                                                                                                                                                                                                                                                              | Năm của phần chưa dùng = 2027 (theo ngày hiệu lực)                                                                                                                                                                                  | unit                    |
| VD-7c  | Xem trước nghỉ việc (MF-2) sau đợt                                                                                                                                                                                                                                                                                                             | Khung phản hồi y như trước (không `moneyBack`, không `grantSummary`)                                                                                                                                                                | http                    |
| VD-7d  | Nghỉ việc của người ở VD-1b                                                                                                                                                                                                                                                                                                                    | `commitmentToRelease` của nghỉ việc gồm cả 300.000 dòng nhóm (D13-36)                                                                                                                                                               | integration             |
| VD-7e  | Dòng nhóm của người đó ở trạng thái `NEED_PENDING` (chưa giữ tiền)                                                                                                                                                                                                                                                                             | Không tính vào `cancelledRequests`                                                                                                                                                                                                  | unit                    |
| **B**  |                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                     |                         |
| VD-8   | Request `K2` 9 tháng bắt đầu 15/06/2026, 1.000.000/tháng, đã duyệt chi                                                                                                                                                                                                                                                                         | 2026 giữ 7.000.000; `carriedOverNextYear` 2027 = 2.000.000; danh sách 1 dòng `APPROVED` 2.000.000                                                                                                                                   | integration             |
| VD-9   | Như VD-8 nhưng đang chờ người duyệt chi                                                                                                                                                                                                                                                                                                        | `carriedOverNextYear` 0; `pendingCarriedOver` 2.000.000; dòng `PENDING_SPEND`                                                                                                                                                       | integration             |
| VD-10  | VD-9 rồi duyệt                                                                                                                                                                                                                                                                                                                                 | `carriedOverNextYear` 2.000.000, `pendingCarriedOver` 0                                                                                                                                                                             | integration             |
| VD-11  | VD-8; tạo phiên bản 2027 `base` 1.500.000, `reserve` 0                                                                                                                                                                                                                                                                                         | `422 BUDGET.BELOW_CARRIED_OVER` (2.000.000 / 1.500.000 / 500.000); không ghi                                                                                                                                                        | unit + integration      |
| VD-12  | VD-8; `base` 1.500.000, `reserve` 500.000                                                                                                                                                                                                                                                                                                      | Tạo được                                                                                                                                                                                                                            | unit                    |
| VD-13  | VD-8; không gửi `base`                                                                                                                                                                                                                                                                                                                         | `base` = 2.000.000                                                                                                                                                                                                                  | integration             |
| VD-14  | Phiên bản 2027 đã duyệt tổng 2.000.000; Request khác duyệt thêm 600.000 phần 2027                                                                                                                                                                                                                                                              | Không chặn; `belowCarriedOver` true, `carriedOverShortfall` 600.000                                                                                                                                                                 | integration             |
| VD-15  | VD-14; sửa `base` phiên bản nháp mới xuống 2.400.000                                                                                                                                                                                                                                                                                           | `422 BELOW_CARRIED_OVER` (2.600.000)                                                                                                                                                                                                | integration             |
| VD-15b | Cost Center FIN **chưa có** phiên bản 2027, `carriedOver` 600.000; tạo điều chỉnh `TRANSFER` chuyển 400.000 sang FIN (`POST /budget-adjustments`)                                                                                                                                                                                              | `422 BELOW_CARRIED_OVER` (tạo phiên bản điều chỉnh 400.000 < 600.000); không ghi gì                                                                                                                                                 | integration             |
| VD-16  | Người A (Request đã duyệt ở phòng ENG, Cost Center ENG lúc duyệt) điều chuyển sang FIN hiệu lực 20/12/2026; quyền vắt sang 2027                                                                                                                                                                                                                | Dòng của A trong danh sách 2027 thuộc Cost Center **FIN**; `totals.approved` mỗi Cost Center = `carriedOverNextYear` của Cost Center đó                                                                                             | integration             |
| VD-17  | `MANAGER` ENG đọc danh sách với `costCenterId` của FIN; và với id không tồn tại                                                                                                                                                                                                                                                                | `403 AUTHORIZATION.FORBIDDEN` cả hai                                                                                                                                                                                                | http                    |
| VD-17b | `FINANCE` đọc danh sách thiếu `costCenterId`                                                                                                                                                                                                                                                                                                   | `422 VALIDATION_ERROR`                                                                                                                                                                                                              | http                    |
| VD-17c | Trần 2027 1.000.000.000, dự phòng kho 100.000.000, Σ carriedOver 880.000.000, Σ chờ 0; người duyệt chi xem Request có phần 2027 30.000.000                                                                                                                                                                                                     | `ceilingWarning: true`, `ceilingRemainingAfter` −10.000.000; duyệt vẫn được                                                                                                                                                         | unit + integration      |
| VD-17d | Kỳ 2027 `LOCKED` (mọi phòng đã duyệt); Σ APPROVED 950.000.000 + dự phòng 100.000.000 > trần 1.000.000.000; Finance `PATCH` chỉ trần 1.050.000.000 + lý do; rồi 1.060.000.000; rồi đổi trần kèm hạn nộp                                                                                                                                         | Lần 1 thành công + audit `BUDGET_CYCLE.UPDATED`; lần 2, lần 3 `409 BUDGET_CYCLE.LOCKED`                                                                                                                                             | integration             |
| **C**  |                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                     |                         |
| VD-18  | Request `K2` `termMonths: null`                                                                                                                                                                                                                                                                                                                | `422 ACCESS_REQUEST.TERM_LONG_TERM_NOT_ALLOWED`                                                                                                                                                                                     | unit + http             |
| VD-19  | Request `K2` gửi 15/06/2026 không `termMonths`, 1.000.000/tháng                                                                                                                                                                                                                                                                                | `term_months` 7, `term_until_year_end` true, `expected_end_date` null; 7.000.000 năm 2026; `next_year_amount_minor` 0                                                                                                               | unit + integration      |
| VD-19b | VD-19, IT cấp ngày 05/07/2026                                                                                                                                                                                                                                                                                                                  | Seat kết thúc 31/12/2026 (không phải 04/02/2027)                                                                                                                                                                                    | integration             |
| VD-19c | VD-19 nhưng người gửi chọn 7 tháng                                                                                                                                                                                                                                                                                                             | Như cũ (QĐ-104a): cờ false, hạn 14/01/2027                                                                                                                                                                                          | unit                    |
| VD-19d | Gửi 20/12/2026 không tháng; IT cấp 05/01/2027                                                                                                                                                                                                                                                                                                  | Seat hạn 31/12/2027 (không lỗi CHECK `expected_end_date >= valid_from`)                                                                                                                                                             | integration             |
| VD-20  | Gửi 03/12/2026 không tháng                                                                                                                                                                                                                                                                                                                     | `term_months` 1, hạn 31/12/2026                                                                                                                                                                                                     | unit                    |
| VD-21  | `K1` tháng gửi 15/06/2026 không tháng                                                                                                                                                                                                                                                                                                          | `term_months` 7, hạn 31/12/2026 (trước: `TERM_REQUIRED`)                                                                                                                                                                            | unit                    |
| VD-21b | `K1` năm gửi không tháng                                                                                                                                                                                                                                                                                                                       | `K1_ANNUAL_TERM_FIXED` như nay                                                                                                                                                                                                      | unit                    |
| VD-21c | Người có hạn hợp đồng 30/09/2026, `K2`, gửi 15/06/2026 không tháng                                                                                                                                                                                                                                                                             | `term_months` 7 (lưu lúc gửi), hạn tính ra 30/09/2026 (cắt hợp đồng), 4 tháng bắt đầu                                                                                                                                               | unit                    |
| VD-21d | Request nhóm `K2` 2 người gửi 15/06/2026 không tháng; A hợp đồng tới 30/09/2026, B không hạn hợp đồng                                                                                                                                                                                                                                          | A hạn 30/09/2026 (4 tháng), B hạn 31/12/2026 (7 tháng); tiền theo từng người                                                                                                                                                        | integration             |
| VD-22  | `K5` nội bộ không tháng ngày 01/10/2026                                                                                                                                                                                                                                                                                                        | `term_months` 3, hạn 31/12/2026; `NOT_APPLICABLE`                                                                                                                                                                                   | unit                    |
| VD-23  | `K4` `termMonths: 6`                                                                                                                                                                                                                                                                                                                           | `TERM_NOT_ASKED`; không gửi ⟹ không lỗi                                                                                                                                                                                             | unit                    |
| VD-24  | Request nhóm `K2` gửi 15/06/2026: (a) không tháng; (b) `termMonths: null`                                                                                                                                                                                                                                                                      | (a) cờ true, 7 tháng, mọi dòng hạn 31/12/2026; (b) 422 `TERM_LONG_TERM_NOT_ALLOWED`                                                                                                                                                 | integration             |
| VD-25  | IT đánh giá đặt `termMonths: null`                                                                                                                                                                                                                                                                                                             | `TERM_LONG_TERM_NOT_ALLOWED`                                                                                                                                                                                                        | integration             |
| VD-26a | Tiếp tục sử dụng gửi `longTerm: true`                                                                                                                                                                                                                                                                                                          | `422 TERM_LONG_TERM_NOT_ALLOWED`                                                                                                                                                                                                    | http                    |
| VD-26  | Tiếp tục sử dụng cho quyền `K2` kết thúc 31/12/2026, không tháng, hôm nay 15/12/2026                                                                                                                                                                                                                                                           | Bắt đầu 01/01/2027, `term_months` 12, `new_expected_end_date` 31/12/2027                                                                                                                                                            | unit + integration      |
| VD-26b | Gửi cả `longTerm: false` và `extensionMonths: 3`                                                                                                                                                                                                                                                                                               | `422 VALIDATION_ERROR`                                                                                                                                                                                                              | http                    |
| VD-27  | Migration (`Y` = 2026): Request `K2` `AWAITING_EXECUTION`, null tháng, gửi 10/10/2026, `next_year_amount_minor` 7.500.000                                                                                                                                                                                                                      | `term_until_year_end` true, `term_months` 3, `next_year_amount_minor` 0                                                                                                                                                             | integration (migration) |
| VD-28  | Migration: quyền `K4`; quyền `K5` không hạn; quyền đã thu hồi; quyền `K2` `cancelled_at` khác null và quyền `K2` `failed_at` khác null (cả hai `valid_until` null); quyền K1 `personal_commitment_months = 12`; Request `COMPLETED`; dòng nhóm `COMPLETED`/`CANCELLED`; `DRAFT`; `NEW_SOFTWARE` `plan_id` null; Request có `expected_end_date` | Không đổi gì; không lỗi `55000`                                                                                                                                                                                                     | integration (migration) |
| VD-28b | Migration: quyền `K2` đang chạy `expected_end_date` null, `valid_from` 01/03/2026                                                                                                                                                                                                                                                              | `expected_end_date` 31/12/2026                                                                                                                                                                                                      | integration (migration) |
| VD-28c | Migration: Request `RENEWAL` chưa kết thúc, `previous_expected_end_date` 15/11/2026, `new_expected_end_date` null                                                                                                                                                                                                                              | `new_expected_end_date` 31/12/2026, cờ true                                                                                                                                                                                         | integration (migration) |
| VD-28d | Migration: Request nhóm chưa kết thúc có dòng tiền `held = false`, `budget_year` 2027, 3.000.000                                                                                                                                                                                                                                               | `amount_minor` 0                                                                                                                                                                                                                    | integration (migration) |
| VD-29  | Chạy migration hai lần                                                                                                                                                                                                                                                                                                                         | Lần hai đổi 0 dòng                                                                                                                                                                                                                  | integration (migration) |
| VD-30  | Sau migration, lượt chạy thử 01/01/2027 (`carriedOverOf`) của Cost Center có VD-27, VD-28b, VD-28d                                                                                                                                                                                                                                             | Không còn phần năm 2027 của các mục đó                                                                                                                                                                                              | integration             |
| **E**  |                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                     |                         |
| VD-42  | Trần 1.000.000.000, dự phòng kho 300.000.000, không giá trị Super Admin                                                                                                                                                                                                                                                                        | Lưu được                                                                                                                                                                                                                            | integration             |
| VD-43  | Dự phòng 300.000.001                                                                                                                                                                                                                                                                                                                           | `422 BUDGET_CYCLE.RESERVE_OVER_SHARE_CAP`, `capPercent` 30                                                                                                                                                                          | integration             |
| VD-44  | Dự phòng 150.000.000                                                                                                                                                                                                                                                                                                                           | Lưu được, cảnh báo vượt 10 % như nay                                                                                                                                                                                                | integration             |
| **F**  |                                                                                                                                                                                                                                                                                                                                                |                                                                                                                                                                                                                                     |                         |
| VD-45  | Ca Em: 2 `GRANT` `AWAITING_EXECUTION` (A, B), 1 `GRANT` `EXECUTING` (C), 1 chờ trưởng phòng (D), 1 `RENEWAL` `AWAITING_EXECUTION` (E)                                                                                                                                                                                                          | `openRequestsToCancel` = A, B, D; `provisioningInFlight` = C, E; `grantSummary` `{ notApproved: 1, waitingGrant: 3, granting: 1, willCancel: 3, itCheck: 2 }`; `grantStage` A, B, E `WAITING_GRANT`, C `GRANTING`, D `NOT_APPROVED` | integration             |
| VD-46  | Cùng dữ liệu, hàng việc IT lọc người đó, trạng thái `WAITING`/`EXECUTING`                                                                                                                                                                                                                                                                      | Số `WAITING` = 2 (không có RENEWAL), `EXECUTING` = 1; cùng `grantStageOf`                                                                                                                                                           | integration             |

## 7. Đột biến (`MUT-n`)

| MUT    | Chỗ                      | Đổi                                             | Chết bởi                   | Chạy |
| ------ | ------------------------ | ----------------------------------------------- | -------------------------- | ---- |
| MUT-1  | phần tính chung tiền trả | dùng `today` thay ngày hiệu lực                 | VD-7b                      | máy  |
| MUT-2  | như trên                 | bỏ loại `K1` 12 tháng                           | VD-5                       | máy  |
| MUT-3  | `moneyBack.total`        | cộng một dòng                                   | VD-1                       | CI   |
| MUT-4  | `cancelRefundOf`         | bỏ nhánh dòng nhóm                              | VD-1b                      | CI   |
| MUT-6  | `BELOW_CARRIED_OVER`     | `<` ⟹ `<=`                                      | VD-12                      | máy  |
| MUT-7  | như trên                 | so `base` thay `base + reserve`                 | VD-12                      | máy  |
| MUT-8  | như trên                 | bỏ kiểm ở phiên bản điều chỉnh                  | VD-15b                     | CI   |
| MUT-9  | `carriedOverRowsOf`      | Cost Center lúc duyệt thay phòng chịu chi 01/01 | VD-16                      | CI   |
| MUT-10 | `carriedOverRowsOf`      | `budget_year = year` thay `year − 1`            | VD-9                       | CI   |
| MUT-11 | `termOf`                 | `12 − tháng`                                    | VD-19, VD-20               | máy  |
| MUT-12 | `termOf`                 | bỏ mốc cắt 31/12                                | VD-19b                     | CI   |
| MUT-13 | tiếp tục sử dụng         | ngày bắt đầu = hôm nay                          | VD-26 (hôm nay 15/12/2026) | máy  |
| MUT-14 | `nextYearBudgetOf`       | bỏ trừ dự phòng kho                             | VD-17c                     | máy  |
| MUT-15 | nâng trần sau hạn        | bỏ giới hạn trên                                | VD-17d                     | CI   |
| MUT-20 | `grantStageOf`           | `WAITING` ⟹ `GRANTING`                          | VD-45, VD-46               | máy  |
| MUT-21 | `grantStageOf`           | bỏ `RENEWAL`                                    | VD-45                      | máy  |
| MUT-22 | `cancelRefundOf`         | bỏ cổng `holdsMoney`                            | VD-7e                      | máy  |
| MUT-23 | `termOf`                 | cắt 31/12 theo năm lúc gửi thay năm bắt đầu     | VD-19d                     | CI   |
| MUT-24 | nâng trần                | bỏ điều kiện "chỉ đổi trần"                     | VD-17d                     | CI   |

## 8. Kiểm

- **Mỗi task (máy, PowerShell):** `pnpm prisma:validate` + `pnpm prisma:generate` (khi đổi Prisma) ⟹ `pnpm typecheck` ⟹ `pnpm exec eslint <tệp đã sửa>` ⟹ `pnpm exec jest <spec đã sửa>`
  ⟹ `pnpm arch:check` ⟹ `pnpm rules:check` ⟹ `pnpm test:gates` ⟹ `pnpm openapi:export` (task đổi contract). Task chỉ `.sql`/`.prisma` bỏ eslint/jest. SPEC thắng skill `be-quick-check`.
- **Test không chạy trên máy:** http `test/http/<module>/*.http-spec.ts` (mẫu `test/http/budgets/budget-bm10-routes.http-spec.ts`), integration `test/integration/<module>/*.integration-spec.ts`,
  migration theo mẫu `test/integration/requests/finance-review-retired-migration.integration-spec.ts` (`deployMigrations(db, { through: migrationEndingWith('_…') })` rồi chèn dữ liệu rồi
  chạy migration). Bước "thấy đỏ" chỉ áp unit. Mốc CI đỏ ⟹ sửa ở task gây lỗi, commit riêng.
- **MUT máy:** sau khi `VD-n` của task xanh, trước commit: áp đột biến, `pnpm exec jest <spec>` phải đỏ đúng test ở cột "Chết bởi", hoàn tác.
- **MUT CI (T9):** từ SHA của Mốc CI 2 đã xanh, mỗi MUT một nhánh `mut/d1-<MUT>`: commit đột biến, `git push origin mut/d1-<MUT>`,
  `gh workflow run ci.yml --ref mut/d1-<MUT>`, `gh run list --workflow ci.yml --branch mut/d1-<MUT> --limit 1 --json databaseId,url,conclusion`, `gh run watch <id>`; "chết" = run đỏ **và**
  test đỏ trùng cột "Chết bởi" (`gh run view <id> --log-failed`); xóa nhánh `git push origin --delete mut/d1-<MUT>`. CI thủ công chạy đủ (`PATHS=ALL`, tuần tự) — chậm là bình thường.
  MUT sống ⟹ ghi `D-n`, **không** thêm test. Run đỏ trên `mut/d1-*` **không** tính vào luật "CI đỏ 3 vòng" (§9).
- **CI cuối:** `git push` rồi `gh workflow run ci.yml --ref feat/d1-so-lieu` và `gh workflow run nightly.yml --ref feat/d1-so-lieu -f ref=$(git rev-parse HEAD)`.
- **Kiểm điều kiện bắt đầu:** sau `git fetch origin`, `git show origin/dev:src/modules/requests/access-request/access-request.policy.ts | Select-String isK1AnnualPlan` phải **không** ra dòng
  nào (A1 đã xóa export này). Có dòng ⟹ dừng, ghi `logs.txt`.

## 9. Mục bỏ, dừng phiên, CI đỏ (D13-26)

- **Mục bỏ:** SPEC chưa nói ở một mục ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn phương án.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; phải đụng tệp ngoài phạm vi. Ghi lý do `PROGRESS.md` + `logs.txt`, push nhánh, dừng.
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi (ghi rõ ở §5) ⟹ sửa kỳ vọng **đúng như SPEC**, ghi trong thân commit; (b) test dùng thứ đổi trong setup ⟹ sửa setup;
  (c) test hành vi không đổi đỏ ⟹ sửa code; (d) hạ tầng ⟹ chạy lại 1 lần.

## 10. Câu mở trước khi giao

Không còn.

## 11. Việc đi kèm (điều phối)

QĐ mới D12-1 → D12-5, D13-19 → D13-27 vào sổ Docs; sửa `QĐ-104a` (hạn mặc định cắt 31/12); BRD `FR-2.8`, `FR-5.15…`, MF-3, MF-4; tài liệu API `changes/` cho FE;
seed Đ7 (không quyền không hạn; ca điều chuyển có dòng nhóm); kiểm VPS: giá trị `SHARED_POOL_RESERVE_CAP_PERCENT` đã đặt, số 62.005.000 / 54.996.000.

**Kiểm VPS chỉ đọc (điều phối, 13/12 trưa).**

- `SHARED_POOL_RESERVE_CAP_PERCENT` **chưa đặt** (`parameter_values` 0 dòng) ⟹ VPS đang dùng mặc định 25; đổi mặc định thành 30 (E) có hiệu lực ngay sau deploy.
- Phần năm sau theo trạng thái Request (câu dưới, cột `access_requests.next_year_amount_minor`, chỉ Request cá nhân — không gồm dòng nhóm):
  - `COMPLETED` = **62.005.000** (13 Request), khớp số 12/12.
  - `AWAITING_SPEND_DECISION` = **49.956.000** (4 Request), khác 54.996.000 của 12/12 (chênh 5.040.000).
  - Câu 12/12 không được lưu, nên chưa biết số cũ có gồm dòng nhóm, hay dữ liệu đã đổi sau ngày đó.

```sql
SELECT budget_year, state, count(*) AS n, sum(next_year_amount_minor) AS next_year_minor
FROM access_requests
WHERE next_year_amount_minor > 0
GROUP BY 1, 2 ORDER BY 1, 2;
```

Sau deploy Đợt 1: so tổng dòng chờ và danh sách đối chiếu (`carriedOverRowsOf`) với câu trên, cộng thêm dòng nhóm.

## 12. Lịch sử

1.0, 1.1, 1.2 (12/12). 1.3 (13/12) — sau EGM: tách D và FB-07 sang Đợt 1b; một nguồn chuyển năm theo phòng chịu chi 01/01; dòng nhóm trong tiền trả về; giữ trường cũ
deprecated; `grantStageOf` có RENEWAL; hạn mặc định cắt 31/12 qua `expected_end_date`; migration chỉ đụng dữ liệu chưa kết thúc; cảnh báo/nâng trần; đặt tệp theo gate 25.
**1.4 (13/12)** — sau EGM gọn 1.3: cờ `term_until_year_end` thay `expected_end_date` (D13-33); K5 bỏ khỏi migration (D13-34); bỏ CLI, phần năm sau = 0 (D13-35); dòng nhóm cả nghỉ việc (D13-36); nâng trần vượt `LOCKED` (D13-37); màn duyệt chi nguồn chung (D13-38); bảng quy tắc `grantStage` + test khóa (D13-39); sửa VD-15b, 21c, 45; migration renewal; thứ tự (1)→(2); `holdsMoney`; đặt tệp; quy trình MUT; lệnh kiểm bắt đầu.
**1.5 (13/12)** — điều phối review (đọc code + VPS): migration quyền thêm `failed_at IS NULL`, `cancelled_at IS NULL` (trigger chặn đổi dòng hủy/thất bại), VD-28 thêm hai ca; MUT-11, MUT-12 đổi `defaultTermOf` ⟹ `termOf` (tên ở §4.3.3); VD-17c `ceilingRemainingAfter` (tên ở §4.2.5); số VPS §11.

## Detailed Implementation Plan

### PLAN 1.5 — Đợt 1 `feat/d1-so-lieu` (A, B, C, E, F)

> Theo [SPEC 1.5](SPEC.md). Nhánh từ `origin/dev` **sau khi A1 merge** (D13-7). Làm tuần tự T1 → T9, một phiên Neon. Kiểm điều kiện bắt đầu theo SPEC §8. Vòng mỗi task: test `VD-n` trước
> (unit chạy thấy đỏ; http/integration viết, chạy ở CI) ⟹ code ⟹ lệnh SPEC §8 ⟹ commit (thân commit: việc + test đã sửa kỳ vọng theo SPEC) ⟹ một dòng
> `PROGRESS.md`. Tệp mới đặt theo SPEC §4.6. Xử lý lỗi theo SPEC §9.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| T1 | §4.4 | E: mặc định 30 % + test khóa mặc định (`budget-cycle-reserve-share.integration-spec.ts:12,43`, `operating-parameters-http.integration-spec.ts:225-231`) + README | VD-42 → VD-44 | — | typecheck, jest các spec đổi |
| T2 | §4.3.1–4.3.5, §4.3.7 | C: `termRuleOf`, `checkNoMonths`, cờ `termUntilYearEnd` (Prisma + lưu khi gửi/nháp/nhóm), `termOf` thay `termRunOf` ở 6 nơi (giữ nhánh `expectedEndDate`), tiếp tục sử dụng, IT đánh giá; chữ vi/en, OpenAPI 6 DTO, `analysis-facts`, seed; test bị ảnh hưởng (`term-limit.spec.ts`, `pricing.policy.spec.ts`, `request-facts.service.spec.ts`, `renewal-request*.spec.ts`, integration preview) | VD-18 → VD-26b | MUT-11 (máy), 12 (CI), 13 (máy), 23 (CI) | typecheck; unit; `openapi:export` |
| T3 | §4.3.6 | Migration `prisma/migrations/20261231003000_requests_term_until_year_end/migration.sql` (cột cờ đi cùng T2 — tạo migration ở T2 cho cột, thêm phần dữ liệu ở T3 vào **cùng** tệp) | VD-27 → VD-30 | — | `prisma:validate`; `test:gates`; test migration viết xong |
| — | **Mốc CI 1** | `git push`; `gh workflow run ci.yml --ref feat/d1-so-lieu` | — | — | CI xanh hoặc SPEC §9 |
| T4 | §4.1 | A: `readSeatCommitments` + đọc tháng không khóa, `planTransferRelease`, `previewReleaseForTransfer` (thứ tự (1)→(2)), `cancelRefundOf` (dòng nhóm + `holdsMoney`, chung nghỉ việc), kiểu trả `released`, `transferImpactShape`, `moneyBack` xem trước + lịch sử + snapshot, trường cũ `deprecated`; registry `api-collection-*-mf3b.ts`; test bị ảnh hưởng (`transfer-impact`, `departure-impact`, `impact-preview` http) | VD-1 → VD-7e | MUT-1, 2, 22 (máy), 3, 4 (CI) | typecheck; unit; `openapi:export`; `test:gates` |
| T5 | §4.5 | F: bảng quy tắc + `grantStageOf` (`requests/grant-stage/`), hằng số trạng thái export từ `grant-queue.repo.ts`, test khóa đối chiếu, `grantStage` + `grantSummary` | VD-45, VD-46 | MUT-20, 21 (máy) | như T4 |
| T6 | §4.2.1–4.2.2 | B: `carriedOverRowsOf` (`requests/carried-over-rows/` + repo), hàm Cost Center 01/01 dùng chung (batch import), `pendingSpendCondition` tách từ `queryPending`, `carriedOverOf`/`pendingCarriedOver` từ cùng dòng, trường `pendingCarriedOver` | VD-8 → VD-10, VD-16 | MUT-9, 10 (CI) | typecheck; unit |
| T7 | §4.2.3–4.2.4, §5 | B: chặn `BELOW_CARRIED_OVER` (tạo, từ số liệu nền, `PUT` sửa qua `patchOf`, phiên bản điều chỉnh); route đối chiếu (`budgets/carried-over/`); mã lỗi theo quy ước budgets + OpenAPI | VD-11 → VD-17b | MUT-6, 7 (máy), 8 (CI) | typecheck; `test:gates`; `openapi:export` |
| T8 | §4.2.5 | B: màn duyệt chi nguồn chung + `ceilingWarning`, `BudgetsReadApi.cycleCeilingOf`; nâng trần vượt `LOCKED` | VD-17c, VD-17d | MUT-14 (máy), 15, 24 (CI) | typecheck; unit |
| — | **Mốc CI 2** | `git push`; `gh workflow run ci.yml --ref feat/d1-so-lieu` | — | — | CI xanh hoặc SPEC §9 |
| T9 | §7, §8 | MUT CI theo SPEC §8, `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối; 19 MUT ghi kết quả |

### PROMPT cho Neon — Đợt 1 `feat/d1-so-lieu` (SPEC 1.5, PLAN 1.5)

Bạn code Đợt 1 "số liệu khớp giữa các màn" cho BE SaaS-Sentry (NestJS + Prisma + PostgreSQL): tiền trả về khi điều chuyển (A), số chuyển năm (B), bỏ
"Dùng lâu dài" (C), trần dự phòng kho (E), trạng thái cấp quyền khi điều chuyển (F). **Không** làm BM-10 và cổng FB-07 (Đợt 1b, prompt khác).

**Chỉ bắt đầu khi Owner ghi trong tin nhắn giao việc "A1 đã merge dev"** **và** lệnh kiểm SPEC §8 ("Kiểm điều kiện bắt đầu") xác nhận. Thiếu một trong hai ⟹ không làm gì, ghi `logs.txt` dòng `<dd/mm hh:mm> feat/d1-so-lieu CHƯA-BẮT-ĐẦU <lý do>` rồi dừng.

## Đọc trước

1. SPEC 1.5 `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` (toàn bộ) và PLAN 1.5 cùng thư mục. Đọc trên đĩa,
   **không** sửa gì trong `coord-1204`.
2. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, ADR-0016/0019 (điểm mở rộng, không import ngược).
3. Gói dọn code A1 đã xóa một số export (vd `isK1AnnualPlan`) — **không** dùng lại thứ đã xóa; số dòng SPEC trích theo `24416dd7f`, tìm theo tên hàm/tệp.

## Nhánh

Trong checkout BE của bạn (thư mục repo BE bạn vẫn dùng để code, không phải `D:/FPT/FALL2026/Code/coord-1204`): `git fetch origin && git switch -c feat/d1-so-lieu origin/dev`. Một phiên, tuần tự T1 → T9.

## Skill (đọc `SKILL.md` trước khi dùng)

| Khi | Skill |
| --- | --- |
| Mỗi task | `superpowers:executing-plans` + `superpowers:test-driven-development` |
| T3 migration | `.claude/skills/create-migration/SKILL.md` — **SPEC thắng skill**: SQL tay, không `db:migrate:dev`; agent repo `prisma-migration-reviewer` được gọi (cảnh báo đúng SPEC là chủ đích) |
| Sau mỗi task | lệnh SPEC §8 (**SPEC thắng `be-quick-check`**: không `pnpm lint` toàn repo) |
| Trước khi báo xong | `superpowers:verification-before-completion` |

Ngoài `prisma-migration-reviewer`, không dùng agent con. Skill không có trong phiên ⟹ bỏ qua, làm theo SPEC.

## LUẬT CỨNG

1. Làm đúng SPEC 1.5. Điều SPEC chưa nói ⟹ **mục bỏ** (SPEC §9): giữ nguyên, ghi `D-n`, làm tiếp. **Không** tự chọn phương án (D13-26).
2. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng `VD-n`; test cũ chỉ sửa kỳ vọng khi SPEC §5/§4 nói hành vi đổi (ghi trong thân commit).
3. Tệp mới đặt theo SPEC §4.6 (gate `module-layout` 25 tệp/thư mục).
4. Mã lỗi mới theo SPEC §5 (quy ước budgets; câu vi/en cho sẵn), khai `@ApiErrorResponses`, ví dụ OpenAPI; sinh lại `openapi.json` bằng `pnpm openapi:export` (không sửa tay).
5. Migration duy nhất `20261231003000_requests_term_until_year_end`; không sửa migration có sẵn, không sửa `scripts/verify/merged-migrations.txt`.
6. **Không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy; test đó viết trên máy, chạy CI.
7. Lệnh và MUT theo SPEC §8. Mốc CI 1 sau T3, Mốc CI 2 sau T8; cuối T9: `gh workflow run ci.yml --ref feat/d1-so-lieu` và
   `gh workflow run nightly.yml --ref feat/d1-so-lieu -f ref=$(git rev-parse HEAD)` (push trước). CI đỏ ⟹ SPEC §9 (3 vòng ⟹ dừng phiên).
8. Push **chỉ** `feat/d1-so-lieu` và nhánh tạm `mut/d1-*` (xóa sau khi ghi kết quả). Không mở PR, không push/merge `dev`/`main`.
9. Không đọc `.env`, không in secret. Chỉ kill tiến trình do bạn mở.
10. Commit bằng identity của bạn, không attribution AI; message `feat(…)`/`fix(…)`/`test(…)`.

## Báo cáo

- `docs/reviews/packages/d1-so-lieu-2026-12-12/PROGRESS.md` trên nhánh (commit vào nhánh): mỗi task một dòng (commit, việc, lệnh, kết quả), bảng 19 `MUT-n`
  (chết/sống, test bắt, link run nếu CI), bảng `D-n` (`| D-n | mục | tệp | việc thấy | đề xuất |`), link CI + nightly (SHA 40 ký tự).
- Một dòng `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d1-so-lieu <SHA 7> <CI xanh|đỏ> <số D-n>`.
- Không tuyên bố xanh khi chưa có run CI + nightly trên SHA cuối.
