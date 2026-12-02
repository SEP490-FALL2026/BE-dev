# Review lần 3 (Opus): `fix/w8-budget-next-year` sau khi sửa R-1/R-2/R-3

- **Skill đã đọc và dùng:**
  - `agent-skills:code-review-and-quality` (quy trình): review 5 trục, gắn mức cho từng phát hiện.
  - `agent-skills:security-and-hardening` (chuyên đề): quyền đọc route, đầu vào, SQL.
  - `superpowers:verification-before-completion`: chỉ nói "xanh/đỏ" khi có output CI; mọi câu "đỏ trên HEAD cũ" là **suy luận tĩnh**.
- **Phạm vi:** `git diff 09b7767ef origin/fix/w8-budget-next-year`, gồm 2 commit `094e190ee` và `6e0ae12bf`, 17 file, +865/−454. Đã đọc mọi dòng code và test thay đổi, đọc tại worktree `D:/FPT/FALL2026/Code/w8-budget` (HEAD `6e0ae12bf`, sạch). Có đối chiếu `DECISIONS-CODER.md` (D1–D8) và review R2.
- **Cách làm:** chỉ đọc tĩnh. Không chạy test hay DB, không sửa, không commit. Lệnh đã chạy: `git fetch`, `git diff`, `git merge-tree`, `gh run view` (run nhánh `46736276392`, run dev `46703128977`, `--log-failed`, so tên test).

## Kết luận

**R-1 đạt** (phương án B). **R-2 đạt.** **R-3 đạt về chữ**, nhưng ca (T-a) bị làm yếu (O-2).

Không có Critical và không có Required về code.

**Có thể mở PR vào `dev`, sau 4 điều kiện sau:**

1. PR #122 vào `dev` trước (hiện vẫn `OPEN`), rồi tới làn sửa ngày `fix/dec-date-tests` (`8336e4125`). Sau đó merge `dev` vào nhánh này.
   - `git merge-tree` với cả hai nhánh: exit 0, **không xung đột chữ**.
   - `fix/dec-date-tests` chỉ thêm tùy chọn `termMonths` vào `spend-harness.ts`, mặc định giữ nguyên.
2. Trên commit merge: chạy `pnpm arch:graph`, rồi `arch:docs:check`, rồi full CI.
   - Job `quality` phải xanh mọi bước.
   - Integration chỉ được đỏ những tên mà `dev` cùng ngày cũng đỏ.
3. **Bắt buộc** có một run mà `test/integration/requests/year-start-commitments.integration-spec.ts` **xanh**.
   - Run `46736276392` vẫn `FAIL` file này, đỏ theo ngày giống `dev`.
   - Lý do bắt buộc: R-1 nay dựa hẳn vào `judgeBatch`, nên đây là bằng chứng duy nhất ở mức DB rằng lượt 01/01 thật không đổi hành vi.
4. Ghi vào mô tả PR và mô tả API phần "ý nghĩa số đổi" (§6), cùng hệ quả D7 (§2 ca 8). Ghi QĐ ở lượt tài liệu cùng F-4/N1.

## 1. Truy vết R-1: luồng thật

`NextYearBudgetService.of` (`next-year-budget.service.ts:42-95`):

- `year` = năm tài chính hôm nay + 1. `keeping` = các subject có `budgetYear = year−1`, tiền VND, phần năm sau > 0.
- Ba lệnh đọc chạy song song:
  - `approvedBudgetsOfYear`;
  - **`carried.keptOfRequests(costCenterIds, year)`** (`:62`);
  - `runningUncommittedOfYear(..., { withoutRequestOnly: true })` (`:65`).
- `keptByOthers = othersHold(...)` (`:99`): bỏ các Request đang đọc, cộng theo Cost Center.
- `thisMinor = ownShareOf(...)` (`:113`): Request đang đọc thuộc `considered` thì lấy số của lượt 01/01, ngược lại lấy `next_year_amount_minor`.

`YearStartCarriedOverService.keptOfRequests` (`year-start-carried-over.service.ts:56-99`):

- Chạy trong `runner.run`: một transaction Read Committed, timeout 10 s.
- Vòng lặp:
  - `repo.readBatch(org, afterId, 100)`: mọi Request của tổ chức có `type ∈ {GRANT, SERVICE_ACCOUNT, GROUP_GRANT, RENEWAL}`, `branch ∈ {PAID_IN_CATALOG, NEW_SOFTWARE}`, state ∈ `{AWAITING_EXECUTION, EXECUTING, COMPLETED}`, `plan_id` khác null. **Không khóa.**
  - `repo.candidatesOfRequests(ids)`: đọc lại các Request đó để lấy `cost_center_id`, rồi lọc giữ những Request thuộc các Cost Center đang hỏi.
  - **`batches.judgeBatch(tx, pass, own)`**: đúng hàm mà `commitBatch` của lượt 01/01 thật gọi (`year-start-commitments-batch.service.ts:124,186`).
  - Cộng `item.amountMinor` theo `requestId`. Cost Center lấy theo **Request** (D2/M3), không theo phòng chịu chi phí.

`judgeBatch` gồm các bước:

- `ofPaidKinds`: giữ K1 và K2.
- `withoutCommitment`: bỏ Request đã có cam kết của năm `year`.
- `seatsOf`:
  - `unclaimedSeatsOf`: Request đơn `AWAITING_EXECUTION`, dòng nhóm `APPROVED`;
  - `grantedSeatsOf`: `listHeldSeatsOfRequests`. Gốc là task GRANT có status khác `CANCELLED`/`CLOSED_FAILED`, **kể cả task đang mở**. Đi theo chuỗi `predecessor_id` tới record cuối, giữ seat còn đứng vào 01/01. Request tiếp tục đi qua `renewalSuccessors`. Seat mà Request khác đã gia hạn thì bị loại qua `renewalsThatBegan`.
- Cuối cùng `judgeYearStart` / `keptAmountOf`.

Running Y+1 với `withoutRequestOnly`:

- `seatsAskedFor` chỉ giữ seat có `requestId === null`, tức seat nền, seat import, seat nhà thầu (`running-uncommitted-facts.service.ts:272-274`).
- `requestId` của seat lấy theo grant cuối đã hoàn tất trên chuỗi (`grantsOfChains`). Vì vậy record gia hạn hoặc bàn giao vẫn mang Request và bị loại ⟹ **không đếm hai lần**.
- Cách dựng này còn **xóa luôn race**: Request được cấp xong giữa hai lần đọc thì seat của nó vẫn bị loại khỏi running bất kể thời điểm.

Khác biệt còn lại giữa màn NDC và lượt 01/01 thật (đều FYI, đều có từ trước ở `carriedOverOf`):

- (a) Cost Center theo Request, không theo phòng chịu chi phí (D2). Chỉ lệch theo **Cost Center** khi người được cấp đã đổi phòng; tổng theo Request vẫn bằng nhau.
- (b) Lần chạy thử không truyền `confirmedInvoices`, nên seat **K1 năm đã trả trước nhưng đã thu hồi** (`extraPaid`) không được đếm trên màn. Lượt 01/01 thật thì có đếm.

## 2. Số cụ thể theo ca

Quy ước:

- Y+1 duyệt 30 tr.
- Unit harness: K2 500 k/tháng, hôm nay 15/11/2027.
- Integration: 600 k/tháng, 9 tháng, duyệt 15/11.
- "NDC" = phần của Request khác mà màn trừ.
- "HEAD cũ" = `09b7767ef`.

| #   | Ca                                                                                                                           | Lượt 01/01 (`judgeBatch`)                                                                                     | Màn NDC (HEAD mới)                                                                                         | Bảng Y+1                                | HEAD cũ (NDC)                        | Bằng chứng                                                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| 1   | Request đơn **EXECUTING**, phần năm sau 4,8 tr                                                                               | task mở là gốc ⟹ seat đứng, `savedMinor` 4,8 tr ⟹ **4,8 tr**                                                  | **4,8 tr** ⟹ remaining 25,2 tr                                                                             | 0 (`granted_on` null, M1)               | 0 ⟹ 30 tr                            | unit `next-year-budget-seated.service.spec.ts` "R-1 being carried out"                                    |
| 2   | **K1 COMPLETED** 9 × 600 k, phần năm sau 15/01…15/07 = 7 kỳ                                                                  | K1 thuộc `YEAR_START_PLAN_KINDS` ⟹ **4,2 tr**                                                                 | **4,2 tr** ⟹ 25,8 tr                                                                                       | 0 (running không đọc K1 có Request, M1) | 0 ⟹ 30 tr                            | unit "K1"; integration `spend-approval-next-year-seats:166` (trước cấp 25,8 tr, sau cấp **vẫn** 25,8 tr)  |
| 3   | **Dòng nhóm EXECUTING** 3 × 4,8 tr (khoảng giữa `grantLine` và `complete`)                                                   | 3 task mở ⟹ **14,4 tr**                                                                                       | **14,4 tr** ⟹ 15,6 tr / 11,4 tr                                                                            | 0 (M1)                                  | 0 ⟹ 30 tr                            | integration `spend-approval-next-year-seats:119-145` (đúng điểm review R2 yêu cầu); unit 2 × 6 tr ⟹ 18 tr |
| 4   | **Request tiếp tục** R2 COMPLETED, record mới chưa hiệu lực (16/02 → 15/08, 7 × 500 k). R1 cũ hết 15/02, đã lưu Jan–Feb 1 tr | R2 qua `renewalSuccessors` = 3,5 tr. R1: record cuối của chuỗi do R2 gia hạn ⟹ bị loại (F-3) ⟹ **3,5 tr**     | **3,5 tr** (seat cũ của R1 có `requestId` ⟹ bị loại khỏi running)                                          | 1 tr (record cũ R1, M1/F-2)             | 1 tr ⟹ 29 tr                         | unit "renewed" (stand-in `listHeldSeatsOfRequests`). **Chưa có integration** (F-2)                        |
| 5   | **Nhóm 3 × 6 tr, 1 cấp lỗi** (Request khác)                                                                                  | task `CLOSED_FAILED` bị loại ⟹ 2 × 6 tr = **12 tr**                                                           | **12 tr** ⟹ 18 tr                                                                                          | 12 tr                                   | 12 tr                                | unit `seated` Prove-It; integration `:103` (2 × 4,8 tr = 9,6 tr)                                          |
| 5'  | Cùng nhóm, là **chính Request đang xem** (R-2)                                                                               | 12 tr                                                                                                         | `thisMinor` = **12 tr** ⟹ remaining 30 tr, remainingAfter **18 tr**                                        | —                                       | `thisMinor` 18 tr ⟹ 12 tr            | unit `next-year-budget-own-share.service.spec.ts`                                                         |
| 6   | Seat `valid_until` **01/04**/Y+1, _Dùng lâu dài_, đã lưu 6 tr                                                                | `keptAmountOf` đóng 31/03 ⟹ 3 × 500 k = **1,5 tr**                                                            | Request khác: **1,5 tr** ⟹ 28,5 tr. Chính nó: `thisMinor` **1,5 tr** ⟹ remainingAfter 28,5 tr              | 1,5 tr                                  | khác: 1,5 tr; chính nó: 6 tr ⟹ 24 tr | unit `seated`, `own-share`                                                                                |
| 7   | Seat **thu hồi trước 01/01** (`valid_until` 01/12/Y)                                                                         | không còn đứng vào 01/01 ⟹ `NOTHING` ⟹ **0**                                                                  | Request khác: **0**. Chính nó: thuộc `considered`, `thisMinor` = 0 ⟹ **khối `nextYearBudget` = null** (D4) | 0                                       | chính nó: −6 tr                      | unit `own-share` "revoked"; `except` spec                                                                 |
| 8   | **Duyệt năm trước** (`budget_year` Y−1), còn chờ cấp, 9 tháng (D7)                                                           | `keptNumberOf(Y+1)` = null (số đã lưu là của năm Y) ⟹ `derivedEnd` = 01/01 + 9 tháng ⟹ 9 × 600 k = **5,4 tr** | **5,4 tr** ⟹ 10 tr − 4,2 tr − 5,4 tr = **400 k**, remainingAfter −3,8 tr                                   | 0 (M1)                                  | bỏ qua ⟹ 5,8 tr                      | integration `spend-approval-next-year-budget:137-148`                                                     |
| 8b  | Request USD bản cũ (B1A-01), 9 tháng, chờ cấp                                                                                | số USD bị bỏ (ghi audit "ignored") ⟹ 9 × 600 k = **5,4 tr**                                                   | **5,4 tr** ⟹ 400 k                                                                                         | 0                                       | 5,8 tr                               | integration `:150-169`                                                                                    |
| 9   | Request đơn chờ cấp, duyệt năm nay, 6 tr                                                                                     | **6 tr**                                                                                                      | **6 tr**                                                                                                   | 0 (M1)                                  | 6 tr                                 | unit "not yet granted" (18 tr ⟹ 12 tr)                                                                    |
| 10  | Seat nền 12 × 500 k, kèm Request đã cấp 6 tr                                                                                 | 6 tr (Request)                                                                                                | 6 tr + 6 tr (running) = 12 tr ⟹ 18 tr                                                                      | 12 tr                                   | 12 tr                                | unit "a request granted counts once"                                                                      |

**Đánh giá:**

- **Màn NDC = lượt 01/01** ở mọi ca, theo cách dựng: cùng chạy `judgeBatch`.
- **Bảng Y+1 chỉ khớp ở các ca theo seat** (5, 6, 7, 10). Bảng vẫn thiếu ca 1, 2, 3, 4, 8, 9. Đây là **M1**, đã hoãn sang Prompt 4+6 theo handoff, nhánh này không làm nặng thêm. Trước đây ba nơi "khớp" nhờ cùng thiếu; nay chỉ còn bảng thiếu. Phải ghi rõ điều này trong PR.

**D7 có đúng luật không?** **Đúng theo luật mà Owner đã chọn** ("màn NDC = lượt 01/01"):

- `BR-MF1-09e`: "tháng của người chưa cấp chạy từ ngày cấp; từ 01/01 khi lần duyệt không lưu số". Đây là chữ trong `unclaimedSeatsOf` (`:410-441`).
- `FR-5.8`(6): "mỗi Request đã duyệt chưa cấp" được đếm.

Nhưng D7 **trái chữ BRD dòng 708** ("tổng số năm sau **đã lưu**"): Request ca 8 không lưu gì cho Y+1. Vì vậy:

- phải ghi QĐ gộp cùng F-4 ("cách 3: theo luật 01/01");
- nên nói với Owner một hệ quả: Request duyệt từ năm Y−1 mà tới cuối năm Y vẫn chưa cấp sẽ bị lượt 01/01 **của mỗi năm** tính trọn kỳ từ 01/01. Đây là hành vi của lượt 01/01 có sẵn, không phải của nhánh này.
- Ca này hiếm, test dựng bằng SQL vì app không tạo được trong một ngày.

## 2b. R-2: phần của chính Request đang xem

Hàm `ownShareOf` (`next-year-budget.service.ts:113-117`) xử lý thế nào:

- **Ở hàng chờ và màn chi tiết** (`GET /spend-approvals`, `GET /access-requests/{id}/spend-approval`): Request đang ở `AWAITING_SPEND_DECISION`, không thuộc `considered`, nên lấy số đã lưu. Đúng, như review R2 §4(2).
- **Ở `budget-check` khi Finance đọc một Request đã duyệt:** lấy số theo seat (ca 5', 6, 7). Đúng.

Phạm vi hẹp có thể gây bất ngờ (FYI): Request thuộc `considered` nhưng `judgeBatch` cho kết quả `LEFT_OUT`, gồm ba trường hợp:

- plan không có giá vào ngày 01/01;
- phòng chịu chi phí không có Cost Center;
- Request đã có cam kết của Y+1.

Khi đó `thisMinor` = 0 và khối `nextYearBudget` = null, cùng cách hiểu với D4. Chấp nhận được, vì lượt 01/01 cũng không cam kết gì cho Request đó.

## 3. Hiệu năng, transaction, khóa

**N+1 theo dòng hàng chờ: không có.**

- `SpendApprovalQueueFactsService.load` gọi `nextYear.of` **một lần mỗi trang** (`spend-approval-queue-facts.service.ts:50`).
- Hai route chi tiết mỗi lần gọi một lần, với đúng một subject.

**Có quét toàn tổ chức mỗi lần mở màn.** Đây là Optional O-1. Cách tính:

- `readBatch` không lọc Cost Center. Nó đọc **mọi** Request trả phí `AWAITING_EXECUTION`/`EXECUTING`/`COMPLETED` của tổ chức. Tập `COMPLETED` tăng mãi theo lịch sử.
- Mỗi lô 100 Request: `readBatch` + `candidatesOfRequests` = **2 câu**. Câu thứ hai đọc lại đúng các Request đó chỉ để lấy `cost_center_id`, nên là thừa.
- Mỗi lô có ít nhất một Request thuộc Cost Center đang hỏi thì chạy `judgeBatch` ≈ **10–12 câu + 1 câu mỗi plan khác nhau**:
  - `getPlanRevocationInfo`, `listRequestsHoldingYear`, `keptNextYearOfLines` (+ `keptPerpetualLines`), `foreignKept…`;
  - `unclaimedSeats`, `renewalSuccessors`, `listHeldSeatsOfRequests` (CTE đệ quy), `renewalsThatBegan`, `getUnitCostCenterIds`;
  - `pricesOf`, vòng lặp `getPlanPrice` theo plan (N+1 theo plan, có từ trước).
- Id là UUID nên Request của một Cost Center rải đều qua mọi lô.
- **Ước lượng:** tổ chức có 1.000 Request ⟹ 10 lô ⟹ ~20 + 10 × (11 + P) ≈ **150–250 câu** mỗi lần mở hàng chờ, chi tiết hoặc `budget-check`, trong **một** transaction giữ một kết nối pool suốt thời gian chạy.
  - Ở cỡ dữ liệu demo hiện tại thì không đáng kể.
  - Ở cỡ 10k Request, cộng `DB_TRANSACTION_TIMEOUT_MS` mặc định 10 s và `maxWait` 2 s, có rủi ro hết hạn transaction hoặc lỗi transient khi nhiều người mở hàng chờ cùng lúc.

**Transaction và khóa:**

- `runner.run`: Read Committed, có `lock_timeout` và `statement_timeout`.
- `readBatch` **không** có `FOR UPDATE` (dùng `Prisma.empty`).
- `judgeBatch` không khóa gì: `lockAndResolveK1Invoices` và `lockK1AllocationYears` chỉ nằm trong `commitBatch`.
- Không ghi gì, không ghi audit (`recordSkipped`/`recordIgnored` chỉ chạy trong `commitBatch`).
- ⟹ Không chặn lượt 01/01, không chặn quyết định chi. Hai lệnh đọc còn lại (`approved`, `running`) chạy ngoài transaction này. Việc lệch thời điểm đọc không gây đếm hai lần (§1).

## 4. Ranh giới module

**`withoutRequestOnly` trên `BudgetsReadApi` (public): chấp nhận được.**

- Cờ này là bộ lọc chung ("chỉ seat không có Request"), không mang logic riêng của `requests`.
- Không thêm cạnh phụ thuộc mới: `YearStartCarriedOverService` và `NextYearBudgetService` cùng module `requests`.
- `arch:check` và `arch:docs:check` xanh trong `quality`.

Hai Nit:

- `budgets-read.api.ts:5-8` import type `RunningUncommittedOptions` từ file nội bộ `running-uncommitted-facts.service.ts`. Theo quy ước, type public nên đặt ở `budgets.types.ts`.
- API nay có **hai chế độ** chồng nhau.

**`exceptRequestIds` (D6): không còn ai gọi ở production.**

- Chỉ còn khai báo và đường xử lý (`running-uncommitted-facts.service.ts:22,99,113`; `running-uncommitted.policy.ts:73,145`), cùng test khóa (FIX-W3 B-2).
- Giữ lại trong PR này là đúng luật "không xóa test khi chưa được duyệt".
- Nên mở mục dọn ở lượt sau: bỏ `exceptRequestIds` cùng test của nó (O-3).

**Xóa `next-year-budget.repo.ts`: an toàn.**

- `grep NextYearBudgetRepo|next-year-budget.repo|keptByCostCenter` trong `src`/`test` cho kết quả rỗng.
- Provider đã gỡ khỏi `requests.module.ts`.
- `YearStartCarriedOverService` và `YearStartCommitmentsBatchService` đã là provider của `requests.module.ts` (`:444,446`), và integration chạy qua Nest DI đều PASS.
- Còn sót: `src/modules/requests/README.md:158` vẫn ghi `` `.repo.ts` `` và mô tả cũ "trừ số năm sau đã lưu của Request đã duyệt chi" (Nit N-1).

## 5. Test

| Test                                                                                             | Assert số | Đỏ trên HEAD cũ? (suy luận tĩnh)                                                                         |
| ------------------------------------------------------------------------------------------------ | --------- | -------------------------------------------------------------------------------------------------------- |
| unit `seated`: EXECUTING đơn 25,2 tr; nhóm EXECUTING 18 tr; K1 25,8 tr; Request tiếp tục 26,5 tr | có        | Có: HEAD cũ cho 30 tr ở cả 4 ca. Repo cũ chỉ nhận `AWAITING_EXECUTION`/`APPROVED`, running không có seat |
| unit `own-share`: 18 tr / 28,5 tr / null                                                         | có        | Có: `thisMinor` cũ = 18 tr / 6 tr / 6 tr ⟹ 12 tr / 24 tr / khác null                                     |
| unit `except` (4 ca), `next-year-budget.service.spec` (FIX-W3 B-2 đổi diễn giải)                 | có        | Có với R-2. Ca "chỉ loại chính Request" là khóa N1                                                       |
| unit `running-uncommitted-facts`: `withoutRequestOnly` 9,6 tr ⟹ 4,8 tr                           | có        | Có: cờ chưa tồn tại                                                                                      |
| unit `year-start-carried-over`: lọc theo Cost Center của Request, `considered`, có/không `tx`    | có        | Có                                                                                                       |
| integration `seats:119-145`: EXECUTING 15,6 tr                                                   | có        | Có: HEAD cũ cho 30 tr                                                                                    |
| integration `seats:166`: K1 sau cấp 25,8 tr                                                      | có        | Có ở assert sau cấp (HEAD cũ 30 tr). Assert trước cấp xanh trên cả hai                                   |
| integration `budget:137,150`: D7 400 k                                                           | có        | Đổi số kỳ vọng (5,8 tr ⟹ 400 k) theo luật 01/01                                                          |

- Harness `test/support/next-year-budget-harness.ts` dùng **`YearStartCommitmentsBatchService` và `RunningUncommittedFactsService` thật**, chỉ thay bảng và module khác bằng stand-in. Tốt.
- Hạn chế: `listHeldSeatsOfRequests` trả cố định, không theo `roots`, nên đường `renewalSuccessors` → seat của R2 **không thật sự được kiểm**. Cộng với việc thiếu integration cho Request tiếp tục, đây là F-2, đã ghi ở mục "Ngoài phạm vi" của DECISIONS-CODER.
- Không có `.only`/`.skip`.
- Các integration mới **không** ghi SQL vào bảng đang đo:
  - Ca K1 và EXECUTING đi hoàn toàn qua route.
  - SQL còn lại chỉ là dựng dữ liệu nền (ngày tuyển dụng, giá subscription), như trước.
- R-3 (T-a): đã bỏ `UPDATE license_assignments`. Thay bằng `contractorUntil`, tức `UPDATE employees` (dữ liệu nền), sau đó ngày hết của seat được **route cấp** ghi (`expected_end_date`). Xem O-2.
- R-3 (T-b): vẫn tắt trigger ở `access_request_line_amounts` (`running-uncommitted-next-year.integration-spec.ts:108-116,147-155`). D8 viết "như review nói" là **đọc ngược** review R2. Review R2 nói ca "3.000.000 và 4.800.000" **có** đường thật (nhà thầu có phần riêng). Mức Minor, chuyển O-2.

## 6. CI run `46736276392`

`gh run view 46736276392 --json headSha,jobs`:

- **`headSha` = `6e0ae12bf7c2e64e8261b618a414123a6e1a43af`**, đúng đầu nhánh `fix/w8-budget-next-year`.
- **`quality` xanh mọi bước**: Run local quality gate (`pnpm check`), Provision test DB role, Prisma vs migrations, Compose × 2, **Verify OpenAPI export**, Audit production dependencies.
- `http-contract` và `e2e-smoke` xanh.
- `integration (1)(2)(3)` và `integration-inband` đỏ.

So với run `46703128977` của `dev` (`242759a6b`, là merge-base):

- Lấy tên test đỏ từ `--log-failed` của hai run: **cùng 17 tên**, `diff` rỗng.
- **Cùng 7 file** đỏ:
  - `_serial/seed-check-runtime`
  - `installation/seed-bootstrap`
  - `installation/seed-rerun`
  - `installation/seed`
  - `organization/department-effective-year-r2`
  - `requests/group-request-edge`
  - `requests/year-start-commitments`
- **0 tên đỏ mới.** Shard lớn: nhánh 2117 pass so với dev 2112; nhánh 2196 so với 2194.
- **PASS** trên nhánh: `running-uncommitted-next-year`, `spend-approval-next-year-budget`, `spend-approval-next-year-seats`, `year-start-carried-over`, `year-start-commitments-kept`, `-renewal`, `-migration`, `next-year-reminder`.
- **FAIL:** `year-start-commitments.integration-spec.ts`, đỏ theo ngày giống `dev` ⟹ điều kiện 3.

## 7. OpenAPI và ý nghĩa số (cho mô tả API)

- `git diff --stat 09b7767ef origin/fix/w8-budget-next-year -- '*openapi*' '*.dto.ts' '*.controller.ts'`: rỗng. So với `origin/dev...` cũng rỗng.
- Bước "Verify OpenAPI export" xanh.
- ⟹ **Wire không đổi**: không thêm trường, không thêm mã lỗi.

**Ý nghĩa số đổi**, cần ghi vào mô tả `nextYearBudget` của các route:

- `GET /access-requests/{id}/budget-check`
- `GET /spend-approvals`
- `GET /access-requests/{id}/spend-approval`

Nội dung cần ghi:

1. `remaining` = ngân sách Y+1 đã duyệt (base + reserve) trừ hai phần:
   - (a) **phần mà lượt 01/01 sẽ cam kết cho mỗi Request khác đã duyệt chi và chưa kết thúc**. Gồm:
     - Request chưa cấp: trọn phần đã lưu. Nếu không lưu số cho Y+1 thì tính số tháng từ 01/01 × giá ngày 01/01;
     - Request **đang thực hiện** (`EXECUTING`);
     - **K1 đã cấp**;
     - **Request tiếp tục** đã áp mà record mới chưa hiệu lực;
     - người cấp lỗi = 0, seat đóng giữa năm = số tháng tới ngày đóng, seat đã thu hồi trước 01/01 = 0.

     Cost Center lấy theo Cost Center của Request.

   - (b) chi phí đang chạy của **seat không có Request** (seat nền, seat import, seat nhà thầu), tính tới ngày cuối của seat.
2. `remainingAfter` = `remaining` − phần của chính Request đang xem:
   - Request chưa duyệt chi (hàng chờ): số đã lưu khi duyệt;
   - Request đã duyệt chi: phần theo seat như lượt 01/01;
   - **Phần đó bằng 0 thì `nextYearBudget` = null.**
3. FE không phải sửa code, chỉ cần cập nhật câu mô tả.

## 8. Phát hiện

**Critical:** không có.

**Required:** không có về code. Các điều kiện ở mục Kết luận là điều kiện quy trình, không phải sửa code.

**Optional / Nit / FYI:**

- **O-1 (Optional, hiệu năng, nên làm trước khi dữ liệu lớn).**
  - Vị trí: `year-start-carried-over.service.ts:76-96`.
  - Trigger: mở hàng chờ, chi tiết hoặc `budget-check` ⟹ quét mọi Request trả phí của tổ chức, kể cả toàn bộ `COMPLETED` lịch sử (§3).
  - Sửa:
    - thêm `readBatchOfCostCenters(tx, org, costCenterIds, afterId, limit)` có `AND r."cost_center_id" = ANY(...)`;
    - trả kèm `cost_center_id`;
    - bỏ `candidatesOfRequests` trong vòng lặp.

    Kết quả: còn 1 câu mỗi lô, và `judgeBatch` chỉ chạy trên lô đã lọc. Tương đương về số, vì hiện nay cũng lọc theo `cost_center_id` của Request.
- **O-2 (Optional, chất lượng test R-3).** `running-uncommitted-next-year.integration-spec.ts:130-143`:
  - Nhà thầu hết hợp đồng 18/11 nên lần duyệt **không ghi phần Y+1** cho người đó (`group-spend-hold.service.ts:52,131` lọc `> 0`).
  - Vì vậy test không còn kiểm "seat đóng trước 01/01 dù phần đã lưu 4,8 tr ⟹ 0" (nhánh `seatCountsOn`). Bỏ `seatCountsOn` thì test vẫn xanh.
  - Nên dựng ca đó qua route thu hồi thật (tác vụ REVOKE ⟹ IT hoàn tất ⟹ `valid_until`), như review R2 (T-a) đề xuất.
  - (T-b) có thể dựng bằng nhà thầu có `contract_end_date` giữa Y+1 thay cho tắt trigger.
- **O-3 (Optional).** Dọn `exceptRequestIds` (không còn ai gọi ở production) cùng test của nó, sau khi Owner duyệt xóa test. Chuyển `RunningUncommittedOptions` sang `budgets.types.ts`.
- **O-4 (Optional).** `readRequests` (`:64-99`) gần như chép lại vòng lặp của `read` (`:101-121`). Có thể tách một hàm duyệt lô dùng chung.
- **N-1 (Nit, nên sửa luôn trong PR vì rẻ).** `src/modules/requests/README.md:158` còn nhắc `.repo.ts` và mô tả cũ. Sửa theo §7.
- **N-2 (Nit).** `keptOfRequests` dùng `new Date()` thay cho `now` mà `of(subjects, now)` nhận. Hiện vô hại: `pass.today` và `pass.now` không được `judgeBatch` dùng.
- **F-1 (FYI, Owner đã chọn A).** Tháng ranh giới bị tính hai lần. Trên màn NDC không xảy ra ở ca 4, vì lượt 01/01 bỏ cả phần Y+1 của R1 (F-3, **thiếu** 1 tr, có từ trước).
- **F-2 (FYI, vẫn mở).** Record mới của Request tiếp tục không có `granted_on`. Chưa có integration cho ca 4.
- **F-5 (FYI).** Hai khác biệt NDC ↔ lượt 01/01 thật đã nêu ở §1: Cost Center theo Request (D2), và K1 năm đã trả trước nhưng đã thu hồi không có `confirmedInvoices`.
- **M1 (FYI, hoãn sang Prompt 4+6).** Bảng Y+1 thiếu các ca 1, 2, 3, 4, 8, 9 (§2).
- **Bảo mật.**
  - Không có route mới. Quyền đọc giữ nguyên: Finance hoặc người giữ bước chi (`budget-check-view.service.ts`), người giữ bước chi (spend-approval).
  - Chỉ trả số tổng theo Cost Center cho đúng nhóm người đó, như trước.
  - Không có SQL mới: chỉ dùng hàm repo có sẵn, Prisma hoặc `$queryRaw` có tham số.
  - Không có lỗ hổng.
