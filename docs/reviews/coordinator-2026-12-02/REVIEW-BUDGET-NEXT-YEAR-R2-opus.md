# Review sâu lần 2 (Opus): `fix/w8-budget-next-year` sau khi sửa B1

- **Skill đã đọc và dùng:**
  - `agent-skills:code-review-and-quality` (quy trình): review 5 trục, gắn mức cho từng phát hiện.
  - `agent-skills:security-and-hardening` (chuyên đề): soát quyền đọc route, đầu vào và SQL.
  - `superpowers:verification-before-completion`: chỉ kết luận "pass" khi có lệnh và kết quả CI kèm theo.
- **Phạm vi:** `git diff origin/dev...origin/fix/w8-budget-next-year`, HEAD `09b7767ef`, merge-base = `origin/dev` `242759a6b`. Có 34 file, +1972/−134. Đã đọc mọi dòng code và test thay đổi. Đọc tại worktree `D:/FPT/FALL2026/Code/w8-budget` (cùng HEAD).
- **Cách làm:** chỉ đọc tĩnh. Không chạy test, không chạy DB, không sửa code, không commit.
  - Có chạy: `gh run view` (CI), `git merge-tree`.
  - Câu "test đỏ khi bỏ fix" dưới đây là **suy luận tĩnh** (tính tay theo code), **không** phải mutation đã chạy.

## Kết luận

**Chưa nên mở PR vào `dev`.** Không có lỗi Critical, nhưng còn **1 việc Required** (mức Medium, đang xảy ra) do chính lần sửa B1 gây ra.

**Required — R-1.** Màn Người duyệt chi (`nextYearBudget`) nay chỉ cộng phần năm sau "chưa thành seat", gồm:

- Request đơn `AWAITING_EXECUTION`;
- dòng nhóm `APPROVED`.

Phần còn lại giao cho chi phí đang chạy. Nhưng chi phí đang chạy chỉ thấy seat `K2` đã cấp xong (`grantedOn` khác null), trên thuê bao `K2` `ACTIVE`/`TERM`. Vì vậy ba loại Request **bị rơi khỏi màn**:

- Request `K1` đã cấp.
- Request hoặc dòng nhóm `EXECUTING` (IT đã nhận việc, seat chưa cấp xong).
- Request tiếp tục đã áp (`COMPLETED`) mà record mới chưa hiệu lực.

Cả ba đều được `dev` đếm, và lượt 01/01 cũng đếm. Đây là **hồi quy so với `dev`**, trái `FR-5.8`(6) ("mỗi quyền trả phí đang chạy có Request **và mỗi Request đã duyệt chưa cấp**") và trái `FR-3.20` dòng 708 ("tổng số năm sau đã lưu của các Request đã duyệt chi").

Phần còn lại của B1 đạt: nhóm có người cấp lỗi, seat đóng giữa Y+1, _Dùng lâu dài_ tính 12 × giá lúc duyệt, seat không Request, N1/N2, M2, R3, N1/N2 (Nit). Ba nơi khớp nhau ở các ca này (bảng số ở §3).

**Điều kiện để PR:**

1. Sửa R-1 kèm test đỏ/xanh (§5).
2. PR #122 vào `dev` trước. Sau đó merge `dev` vào nhánh này, chạy lại `pnpm arch:graph` và `arch:docs:check`.
3. Full CI: job `quality` xanh mọi bước; integration chỉ đỏ các tên mà `dev` cũng đỏ cùng ngày. Lý tưởng nhất là chờ `dev` xanh lại.
4. **Bắt buộc** có một run mà `year-start-commitments.integration-spec.ts` **xanh**: nhánh refactor lượt 01/01, mà file này đang đỏ sẵn theo ngày nên chưa kiểm được (R-4).

## 1. Bảng đối chiếu mục review cũ

| Mục              | Nội dung                                                                                      | Kết quả                                               | Bằng chứng (`file:line` trên HEAD)                                                                                                                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 (review 1)    | Bảng Y+1 tính theo seat (nhóm lấy phần từng người)                                            | **Đạt**                                               | `year-start-kept-seats.service.ts:40-61`; `running-uncommitted.policy.ts:180-193`; `running-uncommitted-facts.service.ts:90-92,245-259`                                                                                           |
| R2               | Phần đã lưu tôn trọng ngày cuối (hết trước 01/01 ⟹ 0, đóng giữa năm ⟹ số tháng tới ngày đóng) | **Đạt**                                               | `year-start-kept-seats.service.ts:60` (`seatCountsOn` + `keptAmountOf`)                                                                                                                                                           |
| R3               | Không trừ hai lần chính Request đang xem                                                      | **Đạt**                                               | `next-year-budget.service.ts:56,59,62`; spec `next-year-budget-except.service.spec.ts:13`                                                                                                                                         |
| R4 / N1 Owner    | Mọi năm dừng ở min(`valid_until`−1, `expected_end_date`)                                      | **Đạt** (code). QĐ chưa ghi; ghi ở lượt tài liệu cuối | `core/seat-month-cost.ts:89-97`; policy `:134-136`, `:238` (K1)                                                                                                                                                                   |
| T1 (review 1)    | Integration cho đường "seat có Request"                                                       | **Đạt**                                               | `test/integration/budgets/running-uncommitted-next-year.integration-spec.ts:130-176`; `test/integration/requests/spend-approval-next-year-seats.integration-spec.ts:102-153`                                                      |
| T2 (review 1)    | Seat giả `source 'REQUEST'`, assert `>=`                                                      | **Đạt**                                               | dựng qua route thật (`grantedGroup` `:81-107`); assert số chính xác                                                                                                                                                               |
| T3               | Comment và tên test cũ                                                                        | **Đạt**                                               | README hai module, `seat-month-cost.ts:83-88`                                                                                                                                                                                     |
| A1               | Trùng `seatLastDay` / `lastDayOfSeat`; điều kiện "đã lưu" viết hai lần                        | **Một phần**                                          | `lastDayOfSeat` gọi `seatLastDay` (`year-start-commitments.policy.ts:72`). `next-year-budget.repo.ts:31-43` vẫn tự viết luật năm (`budgetYear: year − 1`), lệch `keptNumberOf` ở Request _Dùng lâu dài_ duyệt trước năm Y−1 (Nit) |
| **B1 (DEEP)**    | Số Y+1 của Người duyệt chi theo từng seat                                                     | **Một phần**                                          | Đúng cho nhóm có người cấp lỗi, seat đóng giữa năm, seat hết trước 01/01. **Sai** cho K1 đã cấp, `EXECUTING`, Request tiếp tục đã áp ⟹ **R-1**                                                                                    |
| M1 (DEEP)        | Bảng Y+1 thiếu K1, Request chưa cấp, Request tiếp tục                                         | Hoãn, theo handoff (Prompt 4+6)                       | `running-uncommitted-facts.service.ts:57` (chỉ `K2`); `seatHeldRange` `SM1-02`                                                                                                                                                    |
| M2 (DEEP)        | Chốt `HELD` theo Request ở nhánh "đã lưu"                                                     | **Đạt**                                               | `running-uncommitted.policy.ts:163-165,185`; spec `running-uncommitted-next-year.policy.spec.ts:143,154`                                                                                                                          |
| M3 (DEEP)        | Cost Center của Request hay của phòng chịu                                                    | Owner giữ Cost Center của Request                     | `year-start-kept-seats.service.ts:61`                                                                                                                                                                                             |
| T1 (DEEP)        | Bỏ lệnh tắt trigger `license_assignments`                                                     | **Đạt**, còn một chỗ (T-a)                            | Chỉ còn `DISABLE TRIGGER USER` trên `access_request_line_amounts` (`:109-116`, có comment). Còn `UPDATE license_assignments SET valid_until` trực tiếp ở `:140-143`                                                               |
| T2 (DEEP)        | N1 năm Y có integration, tiền đề đúng                                                         | **Đạt**                                               | `:207-239`: seat nền qua import thật, 1,2 tr + 1,8 tr = 3,0 tr. Không có N1 thì ra 3,6 tr ⟹ đỏ                                                                                                                                    |
| T2b (DEEP)       | Ca K1 năm Y phân biệt được                                                                    | **Đạt**                                               | `policy.spec.ts:260` (01/10 → 15/11 = 1,0 tr; không fix = 1,5 tr)                                                                                                                                                                 |
| N1 (DEEP)        | Chỉ loại subject có số                                                                        | **Đạt**                                               | `next-year-budget.service.ts:56` (`keeping`)                                                                                                                                                                                      |
| N2 (DEEP)        | Kiểm `costCenterId` hai lần                                                                   | **Đạt**                                               | `isCountedSeat` là type guard (`policy.ts:140-148`)                                                                                                                                                                               |
| F1 (cả hai lượt) | Không ai bind ⟹ lặng lẽ tính theo tháng                                                       | Giữ nguyên, chấp nhận                                 | `budgets.extension-points.ts:125-142`                                                                                                                                                                                             |

## 2. Truy vết route → service → repo/SQL

**Màn Người duyệt chi.** Có ba nơi gọi:

- `GET /api/v1/access-requests/{id}/budget-check`, `latestCheck`. Chỉ Finance hoặc người giữ bước chi đọc được (`budget-check-view.service.ts:46-55`).
- `GET /spend-approvals` (`spend-approval-queue-facts.service.ts:50`).
- `GET /access-requests/{id}/spend-approval` (`spend-approval-sources.service.ts:47`).

Ba nơi cùng đi vào `NextYearBudgetService.of`, rồi tính:

- `approved` = `BudgetsReadApi.approvedBudgetsOfYear`.
- `keptByOthers` = `NextYearBudgetRepo.keptByCostCenter`, gồm hai câu Prisma (`next-year-budget.repo.ts:31-62`):
  - (a) `access_requests`: `type ∈ {GRANT, SERVICE_ACCOUNT, RENEWAL}`, `state = 'AWAITING_EXECUTION'`, `budget_year = Y`, `amount_currency = VND`, `id ∉ readIds`.
  - (b) `access_request_line_amounts`: `budget_year = Y+1`, `held = false`, VND, `line.state = 'APPROVED'`, Request `GROUP_GRANT` ở trạng thái `YEAR_START_REQUEST_STATES`.
- `running` = `BudgetsReadApi.runningUncommittedOfYear(Y+1, except readIds)`, chạy như sau:
  - `RunningUncommittedFactsService.ofYearWithFlags` gọi `LicensingSeatMonthApi.getSeatsInForceOn(today)`.
  - Hàm này đọc `AssignmentSeatMonthRepo.loadHeldSeats`: chỉ seat có thuê bao, và seat Request phải có `granted_on` (`seatHeldRange` `needsGrant`).
  - `periodsOf` chỉ giữ thuê bao `ACTIVE`/`TERM`/`K2`.
  - `NextYearKeptContributions.ofSeats` đi tới `NextYearKeptListener`, rồi `YearStartKeptSeatsService.keptOfSeats`. Service này đọc `candidatesOfRequests` (Prisma) và `keptLinesOfGroups` (`access_request_line_amounts`), rồi áp `keptNumberOf` / `seatCountsOn` / `keptAmountOf`.
  - Cuối cùng `accumulateSeats`.
- `thisMinor` = `access_requests.next_year_amount_minor` của chính Request đang xem.

**Bảng ngân sách Y+1:** `BudgetViewNumbersService.totals` → `totalsWithFlags`. Phần running dùng cùng policy ở trên. Lượt 01/01 lấy các Request K1 + K2 ở trạng thái `AWAITING_EXECUTION`/`EXECUTING`/`COMPLETED`, gồm:

- `unclaimedSeats`: Request đơn `AWAITING_EXECUTION` và dòng nhóm `APPROVED`;
- `grantedSeatsOf`: mọi task GRANT chưa hủy, chưa đóng lỗi, **kể cả task đang làm**, theo chuỗi record;
- `renewalSuccessors`.

**Lượt 01/01:** `YearStartCommitmentsBatchService.judgeBatch`, rồi `unclaimedSeatsOf` + `grantedSeatsOf` (`year-start-commitments-batch.service.ts:413-503`).

## 3. Số cụ thể: so ba nơi

Quy ước:

- Giá K2 500.000 đ/tháng, trừ khi ghi khác.
- Hôm nay 20/11/Y. Y+1 duyệt 30 tr cho Cost Center (CC).
- Cột "Màn NDC" = `keptByOthers + running`, là phần Y+1 của **Request khác** mà màn Người duyệt chi trừ. `remaining` = 30 tr − số này.

| #   | Ca                                                                                                                                                           | Bảng ngân sách Y+1                                                    | Lượt 01/01                                                           | Màn NDC (HEAD)                                                                                                                       | `dev`                                                | Khớp?                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | ---------------------------------------------------------- |
| 1   | Nhóm 3 người _Dùng lâu dài_, mỗi người 6 tr; 2 cấp xong, 1 cấp lỗi                                                                                           | 2 × 6 tr = **12 tr**                                                  | **12 tr** (task `CLOSED_FAILED` bị loại)                             | dòng `FAILED` ≠ `APPROVED` ⟹ kept 0; running 12 tr ⟹ **12 tr** (remaining 18 tr; spec `next-year-budget-seated.service.spec.ts:259`) | 18 tr                                                | Có                                                         |
| 1b  | Như integration `spend-approval-next-year-seats:102`: nhóm 3 × 9 tháng × 600 k, duyệt 15/11, 1 cấp lỗi                                                       | 9,6 tr                                                                | 9,6 tr                                                               | 9,6 tr ⟹ remaining 20,4 tr                                                                                                           | 14,4 tr ⟹ 15,6 tr                                    | Có                                                         |
| 2   | Request đơn _Dùng lâu dài_ đã lưu 6 tr; seat `valid_until` 01/04/Y+1                                                                                         | `keptAmountOf`: đóng 31/03 < không ngày cuối ⟹ 3 × 500 k = **1,5 tr** | **1,5 tr**                                                           | **1,5 tr** (remaining 28,5 tr; spec `:275`)                                                                                          | 6 tr                                                 | Có                                                         |
| 3   | _Dùng lâu dài_ duyệt năm Y−1 ở 500 k, giá nay 600 k                                                                                                          | `keptNumberOf` (cả đời) = 12 × 500 k = **6 tr**                       | **6 tr** (`QĐ-117h`, `QĐ-114w`)                                      | **6 tr** (running theo seat)                                                                                                         | 7,2 tr: repo lọc `budgetYear = Y`, rơi về 12 × 600 k | Có (sửa thêm được 1 lệch của `dev`)                        |
| 4   | Seat nền, không Request, `expected_end_date` 18/01/Y+1                                                                                                       | **500 k** (1 tháng)                                                   | không có khoản (`QĐ-109a`)                                           | **500 k**                                                                                                                            | 6 tr                                                 | Có (bảng = NDC)                                            |
| 4b  | Seat nền `valid_until` 01/03/Y+1, `expected_end` 15/05/Y+1                                                                                                   | min(28/02, 15/05) ⟹ 2 tháng = **1,0 tr**                              | —                                                                    | **1,0 tr**                                                                                                                           | 1,0 tr                                               | Có                                                         |
| 4c  | Seat nền hết 09/12/Y; năm Y chưa chạy seat-tháng tháng 12                                                                                                    | Y+1: **0**. Năm Y: 500 k (tháng 12, N1)                               | —                                                                    | 0                                                                                                                                    | Y+1: 6 tr                                            | Có                                                         |
| 5   | **K1** Request đơn 9 tháng × 600 k, duyệt 15/11, **đã cấp** (`COMPLETED`). Phần năm sau = 15/01…15/07 = 7 kỳ = 4,2 tr                                        | **0** (M1: running không đọc K1 có Request)                           | **4,2 tr** (`YEAR_START_PLAN_KINDS` gồm K1)                          | **0**: không thuộc (a) vì `COMPLETED`, không thuộc running vì K1                                                                     | 4,2 tr                                               | **Không ⟹ R-1**                                            |
| 6   | K2 Request đơn 9 tháng × 600 k, **`EXECUTING`** (IT bấm cấp, task chưa xong). Phần năm sau Jan–Aug = 4,8 tr                                                  | **0** (`granted_on` null, M1)                                         | **4,8 tr** (`heldSeatsOfRequests` lấy task chưa hủy)                 | **0**                                                                                                                                | 4,8 tr                                               | **Không ⟹ R-1**                                            |
| 6b  | Integration `spend-approval-next-year-seats:126-135`, **giữa** `grantLine` và `complete`: 3 dòng `EXECUTING`                                                 | 0                                                                     | 14,4 tr                                                              | **0** ⟹ remaining **30 tr** (đúng phải là 15,6 tr)                                                                                   | 14,4 tr                                              | **Không** (test không đo khoảng này)                       |
| 7   | K2 Request đơn _Dùng lâu dài_ `AWAITING_EXECUTION` (chưa cấp), 6 tr                                                                                          | 0 (M1)                                                                | **6 tr**                                                             | **6 tr** (câu (a))                                                                                                                   | 6 tr                                                 | NDC = 01/01                                                |
| 8   | Cấp sang năm sau (`QĐ-117h`): duyệt 20/12/Y, cấp 05/01/Y+1                                                                                                   | trong Y: 0 (M1)                                                       | **6 tr** (`unclaimed`)                                               | **6 tr**                                                                                                                             | 6 tr                                                 | NDC = 01/01                                                |
| 9   | Request tiếp tục R2 (6 tháng, 16/02 → 15/08/Y+1, phần năm sau 7 × 500 k = 3,5 tr), **đã áp** 25/11/Y. Record cũ của R1 hết 15/02/Y+1, R1 đã lưu Jan–Feb 1 tr | 1 tr (record cũ; record mới chưa hiệu lực / `granted_on` null)        | 3,5 tr (R2 qua `renewalSuccessors`; record cũ bị loại vì đã gia hạn) | **1 tr**: R2 `COMPLETED` không thuộc (a), record mới không thuộc running                                                             | 4,5 tr                                               | **Không ⟹ R-1** (01/01 tự nó cũng bỏ 1 tr của R1: FYI F-3) |
| 10  | K4 (mua đứt)                                                                                                                                                 | 0                                                                     | 0                                                                    | 0                                                                                                                                    | 0                                                    | Có                                                         |
| 11  | K1 không Request (N2), hết 18/01/Y+1, giá tham chiếu 500 k                                                                                                   | 500 k                                                                 | —                                                                    | 500 k                                                                                                                                | 6 tr                                                 | Có                                                         |

Ghi chú:

- Ca 5, 6, 9 là "Request đã duyệt": dev, lượt 01/01 và chữ của BRD đều đếm chúng, chỉ màn NDC trên HEAD là không.
- Bảng ngân sách thiếu ba ca này **từ trước** (M1). Ở nhánh này hai bên chỉ "khớp" vì cùng thiếu.

## 4. Hai điểm handoff yêu cầu xem kỹ

### (1) Request `EXECUTING` không còn được tính ở màn Người duyệt chi: **sót thật** (Required, đang xảy ra)

- Khi IT bấm cấp, `ProvisioningGrantWriter` gọi `claimForGrant` (Request đơn sang `EXECUTING`, `access-request-grant.listener.ts:91`). Dòng nhóm cũng sang `EXECUTING` (`group-grant.service.ts:35`).
- Trong **cùng giao dịch**, nó tạo `license_assignments` (`provisioning-grant-writer.service.ts:87-93,147-157`) với `granted_on = NULL` cho tới khi task hoàn tất (`assignment.service.ts:614-626`).
- `seatHeldRange` trả null cho seat Request chưa có `granted_on` (`seat-month-cost.ts:76`, spec `SM1-02`). Vì vậy seat không vào running.
- `keptByCostCenter` chỉ nhận `AWAITING_EXECUTION` (`next-year-budget.repo.ts:36`) và dòng `APPROVED` (`:52`).
- Kết quả: suốt thời gian task mở, gồm cả lúc task lỗi chờ thử lại hoặc chờ IT quyết, phần Y+1 của Request **biến khỏi** màn NDC.
- Lượt 01/01 vẫn đếm (task chưa hủy ⟹ `grantedSeatsOf`), và `FR-5.8`(6) ghi rõ "mỗi Request đã duyệt chưa cấp".
- Seed v5 có Request ở `EXECUTING` (`requests-extra.ts:184,195`), nên ca này **thấy được ngay trong demo**.
- Cùng gốc với ca này: **K1 đã cấp** (ca 5) và **Request tiếp tục đã áp** (ca 9). Cả hai không vào running, và cũng đã bị bỏ khỏi câu (a).

### (2) `thisMinor` của chính Request đang xem vẫn lấy theo tổng: **có sai số thật, nhưng hẹp** (Minor)

- `thisMinor = subject.nextYearAmountMinor` (`next-year-budget.service.ts:74`).
- Ở đường chính (hàng chờ, Request đang ở bước chi, chưa cấp), con số này **đúng**:
  - chưa có seat, nên tổng = phần "chưa cấp" của lượt 01/01;
  - nhóm: `GroupSpendHold` ghi lại tổng của người được duyệt (`group-spend-hold.service.ts:57-69`).
- Sai khi **Finance** mở `GET /access-requests/{id}/budget-check` của một Request **đã cấp**. Seat của Request đó bị loại khỏi running (đúng), nhưng `thisMinor` vẫn là tổng lúc duyệt:
  - Nhóm 3 × 6 tr, 1 cấp lỗi: `remainingAfter` = remaining − 18 tr thay vì − 12 tr, **thấp 6 tr**. Cảnh báo mềm sai khi 12 tr < remaining < 18 tr.
  - Request đơn _Dùng lâu dài_ 6 tr, seat `valid_until` 01/04/Y+1: − 6 tr thay vì − 1,5 tr.
  - Seat đã thu hồi trước 01/01: − 6 tr thay vì 0.
- Không chặn duyệt, không chạm tiền. Chỉ là số đọc lại sau khi đã quyết, nên để **Minor**.
- Cách sửa rẻ: ở `budget-check` (một subject), lấy `thisMinor` theo seat:
  - `thisMinor = (running(Y+1, không loại) − running(Y+1, loại subject))[CC] + keptByCostCenter(chỉ subject)[CC]`;
  - phần đầu chính là phần theo seat của subject.

## 5. Phát hiện

### R-1 — Required (Medium), hiện tại, hồi quy so với `dev`

- **Vị trí:** `src/modules/requests/spend-approval-view/next-year-budget.repo.ts:31-43` (`state: 'AWAITING_EXECUTION'`), `:52` (`line: { state: 'APPROVED' }`). Kết hợp với `next-year-budget.service.ts:57-63` (giao phần "đã thành seat" cho running chỉ có K2 đã cấp).
- **Trigger:** Người duyệt chi hoặc Finance mở `budget-check`, `GET /spend-approvals` hoặc `GET /access-requests/{id}/spend-approval` của một Request Y+1, trong một Cost Center có Request khác thuộc một trong ba loại:
  - (a) K1 đã cấp: `access_requests.state = 'COMPLETED'`, gói K1;
  - (b) Request hoặc dòng nhóm `EXECUTING`;
  - (c) Request tiếp tục `COMPLETED` mà record mới chưa vào running.
- **Hậu quả:** `remaining`/`remainingAfter` **cao hơn thật** đúng bằng phần đã lưu của các Request đó (ca 5: 4,2 tr; ca 6: 4,8 tr; ca 6b: 14,4 tr; ca 9: 3,5 tr), nên **không bật cảnh báo mềm** đúng lúc. Sai chiều nguy hiểm: báo dư ngân sách.
- **Cách sửa** (chọn một):
  - **B, khuyến nghị, đúng luật 01/01 theo cách dựng:**
    - Phần Request = dry run lượt 01/01 theo Cost Center cho mọi Request khác (`YearStartCarriedOverService`; thêm tham số `exceptRequestIds`, giữ Cost Center của Request theo M3).
    - Running Y+1 trên màn chỉ cộng seat **không** Request, hoặc seat có Request không phải candidate.
    - Ưu: đóng luôn K1, `EXECUTING`, Request tiếp tục, người chưa cấp. Ba nơi khớp nhau bằng cách dựng chứ không bằng liệt kê.
    - Nhược: mỗi lần đọc quét theo lô toàn tổ chức (cùng loại nợ F8). Chấp nhận được, vì hàng chờ chỉ gọi một lần mỗi trang.
  - **A+, nhỏ nhất:** trong `keptByCostCenter`:
    - (a) `state: { in: ['AWAITING_EXECUTION', 'EXECUTING'] }` cho Request đơn; seat chưa có `granted_on` nên không đếm trùng với running;
    - (b) `line.state ∈ {APPROVED, EXECUTING}`;
    - (c) cộng Request đơn hoặc dòng nhóm **K1** ở `COMPLETED`, theo số đã lưu như `dev` (hoặc theo seat nếu có API seat K1 có Request);
    - (d) cộng `RENEWAL` `COMPLETED` có `successor_assignment_id` mà record đó chưa hiệu lực hôm nay.
- **Test phải thêm** (đỏ trên HEAD, xanh sau khi sửa):
  - Unit `next-year-budget-seated.service.spec.ts`:
    - Request đơn `EXECUTING` 4,8 tr, không có seat ⟹ remaining 25,2 tr (HEAD: 30 tr);
    - K1 `COMPLETED` 4,2 tr ⟹ 25,8 tr;
    - dòng nhóm `EXECUTING`.
  - Integration `spend-approval-next-year-seats.integration-spec.ts`: thêm một `expect(checkOf(reader))` **sau `grantLine`, trước `complete`** ⟹ remaining 15,6 tr (HEAD: 30 tr).
  - Integration: một Request K1 cấp qua route rồi đọc `budget-check`.

### R-2 — Minor, hiện tại (hẹp)

`thisMinor` theo tổng (§4.2), ở `next-year-budget.service.ts:74`.

- Trigger: Finance đọc `budget-check` của Request đã cấp, có seat lỗi, đóng giữa năm hoặc đã thu hồi.
- Sửa: lấy theo seat (§4.2), kèm spec cho nhóm 3 × 6 tr có 1 lỗi ⟹ `remainingAfter` = remaining − 12 tr.
- Có thể chuyển sang Prompt 4+6.

### R-3 — Minor, hiện tại (chất lượng test)

- **(T-a)** `running-uncommitted-next-year.integration-spec.ts:140-143`: `UPDATE license_assignments SET valid_until = valid_from + 1` ghi thẳng vào DB, không qua route thu hồi. Trigger cho phép nên test xanh, nhưng trái yêu cầu "dữ liệu qua API". Đường thật là: tác vụ thu hồi, IT hoàn tất, `valid_until` được ghi.
- **(T-b)** `:148-158`: ca "3.000.000 và 4.800.000" tắt trigger để sửa phần của một người. App có đường thật cho phần lệch: nhà thầu có ngày hết hợp đồng sớm (R-38, phần riêng từng người). Chỉ ca USD (`:160`) và ca "bản cũ không lưu" (`:178`) là trạng thái app thật sự không tạo được, nên mới cần tắt trigger.
- **(T-c)** Không test nào đo `EXECUTING`, K1 đã cấp, hay Request tiếp tục đã áp trên màn NDC. Chính vì vậy R-1 lọt.

### R-4 — Minor (kiểm chứng chưa đủ)

- Nhánh refactor lượt 01/01: `approvalPriceOfRequest`, `seatApprovalPrice`, `keptNumberOf`, `keptLinesOfGroups`, `isStalePerpetualGroup` (`year-start-commitments-batch.service.ts:69-78,350,361-410`; `year-start-commitments.policy.ts:86-155`; `year-start-commitments.repo.ts:505-523`).
- Đọc tay thì tương đương từng nhánh với code cũ.
- Nhưng `test/integration/requests/year-start-commitments.integration-spec.ts` đang **đỏ 7 ca theo ngày** trên cả `dev` lẫn nhánh. Integration của lượt 01/01 vì vậy **chưa chứng minh** refactor không đổi hành vi.
- Phải có một run mà file này xanh trước khi merge.

### FYI / Nit

- **F-1 (FYI, thiết kế):** tháng ranh giới giữa Request cũ và Request tiếp tục bị tính hai lần.
  - Nguyên nhân: R1 dừng ở `previousEnd` (`calendarMonthsIn` tính trọn tháng đã bắt đầu), còn R2 bắt đầu `previousEnd + 1` (`core/term-limit.ts:262-263`), cùng tháng.
  - Ví dụ: 15/03 ⟹ tháng 3 nằm ở cả hai.
  - Do luật `QĐ-104a` "mỗi tháng đã bắt đầu tính một tháng", xảy ra như nhau ở lượt 01/01 lẫn bảng. Owner xác nhận chấp nhận.
- **F-2 (FYI, ngoài phạm vi, cần xác minh):** record mới của Request tiếp tục được tạo với `source 'REQUEST'` mà không có `granted_on` (`assignment-renewal.service.ts:65-89`, `assignment.repo.ts:59-85`). Nếu đúng vậy thì `seatHeldRange` không bao giờ coi nó là đang hiệu lực, nên seat-month và running bỏ sót mọi seat đã gia hạn. Nên mở một mục điều tra riêng.
- **F-3 (FYI, có từ trước):** lượt 01/01 bỏ phần Y+1 của record cũ R1 khi R2 đã áp (`grantedSeatsOf` lọc theo `renewalsThatBegan`). Ca 9: 01/01 = 3,5 tr, thiếu 1 tr của R1 (Jan–Feb).
- **F-4 (FYI, tài liệu):** BRD dòng 708 ghi "tổng số năm sau đã lưu của các Request đã duyệt chi". Cách 3 (theo seat) là bản làm rõ, nên ghi QĐ ở lượt tài liệu cuối cùng với N1.
- **N-1 (Nit):** câu (a) không có `branch ∈ {PAID_IN_CATALOG, NEW_SOFTWARE}` và `planId IS NOT NULL` như `candidatesOfRequests`. Cũng không đếm Request đơn _Dùng lâu dài_ duyệt trước Y−1 mà vẫn chờ cấp (lệch `keptNumberOf`). Hiếm.
- **Bảo mật:** không có route mới. Quyền đọc `budget-check` giữ nguyên (`budget-check-view.service.ts:46-55`: Finance hoặc người giữ bước chi). SQL đều qua Prisma, có tham số, không nối chuỗi. Không có lỗ hổng.

## 6. Test: mỗi fix có test đỏ khi bỏ fix không (suy luận tĩnh)

| Fix                      | Test                                                                                                        | Đỏ khi bỏ fix?                                 |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| B1-D1 (NDC theo seat)    | unit `next-year-budget-seated:259` (18 tr); integration `spend-approval-next-year-seats:146` (20,4 tr)      | Có: `dev` cho 12 tr / 15,6 tr                  |
| B1-D1 seat đóng giữa năm | unit `:275` (28,5 tr)                                                                                       | Có: `dev` cho 24 tr                            |
| B1-D3 (M2)               | `policy.spec:143`                                                                                           | Có: chốt cũ so Cost Center của người giữ ⟹ đếm |
| R3 / N1                  | `next-year-budget-except.service.spec:13`                                                                   | Có                                             |
| N1 năm Y                 | integration `:207` (3,0 tr); `policy.spec:191,202,213,260`                                                  | Có (3,6 tr / 1,5 tr)                           |
| R1/R2 bảng               | integration `running-uncommitted-next-year:130,148,160,178`; `year-start-kept-seats.service.spec:61,92,109` | Có                                             |

- Không có `.only`/`.skip`.
- Trigger chỉ tắt trên `access_request_line_amounts` (xem R-3).

## 7. CI

- Run `46703120469` (Backend CI, HEAD `09b7767ef`):
  - **`quality` xanh mọi bước:** "Run local quality gate" = `pnpm check` (rules, format, prisma, lint, typecheck, unit, gates, `arch:check`, `arch:docs:check`, build), Prisma diff, Compose, OpenAPI export, audit.
  - `http-contract` và `e2e-smoke` xanh.
  - `integration (1)(2)(3)` và `integration-inband` đỏ.
- `gh run view --log-failed`, so với run `46703128977` của `dev` (`242759a6b`):
  - **Đúng 7 file**: `_serial/seed-check-runtime`, `installation/seed-bootstrap`, `installation/seed-rerun`, `installation/seed`, `organization/department-effective-year-r2`, `requests/group-request-edge`, `requests/year-start-commitments`.
  - **17 tên test đỏ trùng khớp từng chữ** (`diff` rỗng), **0 tên đỏ mới**.
  - Nhánh có thêm 6 ca pass (2117 so với 2112 và 2195 so với 2194).
- Các spec mới PASS: `running-uncommitted-next-year`, `spend-approval-next-year-seats`, `spend-approval-next-year-budget`.

## 8. Xung đột với PR #122 (`fix/w8-budget-audit-dev`, `6ea974953`)

- `git merge-tree --write-tree origin/fix/w8-budget-audit-dev origin/fix/w8-budget-next-year` ⟹ tree `4df17ff07`, exit 0, **không xung đột chữ**.
  - Chỉ trùng `docs/generated/module-graph.md`, ở hai dòng khác nhau.
  - Bản gộp có `requests -->|42| budgets` và `requests -->|116| organization`.
  - Vẫn phải chạy lại `arch:graph` và `arch:docs:check` trên commit merge.
- **Logic `runningUncommitted` (nhánh này) và `pendingSpend` từ 01/01 (#122 Q3, `GREATEST(y.year, currentYear)`, `budget-check.repo.ts:258-282` của #122):**
  - **Màn NDC không đếm hai lần:** `NextYearBudgetService` không cộng pending (`nextYearBudgetOf` chỉ có approved/kept/running/this).
  - **Bảng / kiểm tra năm hiện tại sau 01/01:** Request tiếp tục R2 còn chờ từ năm cũ được đưa vào pending của năm mới. Seat cũ của R1:
    - có cam kết `HELD` năm mới ⟹ không vào running;
    - seat nền ⟹ N1 dừng ở `expected_end_date` của nó.
  - Phần trùng chỉ còn **tháng ranh giới** (F-1). Trước N1, seat cũ chạy tới tháng 12 ⟹ trùng tới 9–11 tháng. Nhánh này **làm nhẹ** nợ F8 chứ không làm nặng.
  - Pending mang sang là số của lần kiểm năm cũ (phần năm cũ), không phải phần năm sau, nên không chồng với `keptByOthers`.
  - **Kết luận:** không đếm hai lần mới. Còn một tháng ranh giới theo luật `QĐ-104a`, đã có từ trước.

## 9. OpenAPI đổi (cho mô tả API FE)

**`openapi.json` không đổi**: không thêm trường, không thêm mã lỗi, wire giữ nguyên. Chỉ đổi **ý nghĩa số**:

1. `nextYearBudget.remaining`, `remainingAfter`, `warning` trên `GET /access-requests/{id}/budget-check`, `GET /spend-approvals` và `GET /access-requests/{id}/spend-approval`:
   - phần Y+1 của Request khác tính **theo từng seat đang đứng**, như lượt 01/01: người cấp lỗi, rút hoặc thu hồi = 0; seat đóng giữa năm = số tháng tới ngày đóng;
   - Request đã duyệt chưa cấp tính trọn phần đã lưu;
   - chính Request đang xem không bị trừ hai lần.
   - Sau khi sửa R-1, phải thêm: K1 đã cấp, `EXECUTING`, Request tiếp tục đã áp.
2. Chi phí đang chạy không cam kết (bảng `GET /budgets`, `/budgets/summary`, `/budgets/mine`; kiểm tra ngân sách lúc gửi/quyết; RV-1):
   - **mọi năm** dừng ở min(`valid_until`−1, `expected_end_date`), nên số có thể **nhỏ hơn** trước;
   - Y+1 của seat có Request = phần đã lưu theo seat, không còn là 12 × giá hôm nay.
3. Không có đổi nào bắt FE phải sửa code. Chỉ cần cập nhật câu mô tả ở mục ngân sách năm sau.
