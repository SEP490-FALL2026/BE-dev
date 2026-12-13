# SPEC 2.1 — F-1: tháng ranh giới giữa quyền cũ và Request tiếp tục chỉ tính một lần (B1 có điều kiện)

> **Skill Preflight (đã đọc đủ `SKILL.md`):** `superpowers:writing-plans` (khung PLAN), `agent-skills:spec-driven-development` (giả định → mục tiêu → ranh giới →
> tiêu chí đo được → câu hỏi), `agent-skills:planning-and-task-breakdown` (task S/M, checkpoint), `superpowers:verification-before-completion` (mọi khẳng định về code
> có `file:line` đã đọc; điều chưa chạy ghi **chưa xác minh**). Bản 2.0 áp `REVIEW-opus.md` (bảng xử lý: `REVIEW-APPLIED.md`). Chỉ đọc tĩnh: không sửa code, không commit.

| Mục        | Giá trị                                                                                                                                                                                              |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thay thế   | SPEC 2.0 (sau review lượt 1) + vá review lượt 2 R2-1…R2-7 (`REVIEW-opus.md` "Lượt 2")                                                                                                                |
| Gốc code   | worktree `specs-1203`, nhánh `docs/specs-2026-12-03` = `origin/dev` `2879dc1a5`                                                                                                                      |
| Quyết định | `DECISIONS.md:173-179` (Owner 02/12: sau demo = B); **Owner 03/12 chốt Q-1…Q-9 theo khuyến nghị đã qua review Opus** (`OPEN-QUESTIONS.md`)                                                           |
| Review gốc | `coordinator/2026-12-02/REVIEW-BUDGET-NEXT-YEAR-R2-opus.md:202-207` (F-1, F-2, F-3), `…-R3-opus.md:83,283-284`; review SPEC: `REVIEW-opus.md`                                                        |
| Luật gốc   | `QĐ-104a`, `QĐ-104k`(1), `QĐ-94c`, `QĐ-120f`, `QĐ-111k`, `QĐ-111ak`, `QĐ-114w`, `QĐ-117i`, `QĐ-109b`; BRD `FR-3.2` (dòng 632), `FR-3.14`(1) (dòng 708), `FR-3.20`, `FR-3.22`(1) (dòng 775), `FR-5.8` |

---

## 1. Bài toán và mục tiêu

### 1.1. Bài toán (đã kiểm trên code)

- Request `K2` đếm **tháng lịch** (`calendarMonthsIn`, `src/core/term-limit.ts:239-251`; chọn theo loại ở `access-request/pricing.policy.ts:220-223`).
- Request tiếp tục bắt đầu ngày sau ngày hết cũ (`renewalStartOf`, `term-limit.ts:262-263`), cùng tháng với ngày cuối của quyền cũ ⟹ tháng ranh giới có
  trong số tiền của cả hai Request **khi** Request cũ đã tính tháng đó.
  - Ví dụ Owner (S1): `K2` 600.000 đ/tháng, R1 cấp 16/12/2026 3 tháng ⟹ hết 15/03/2027; R2 3 tháng từ 16/03 ⟹ R2 = tháng 3–6 = 2.400.000 (4 tháng); tháng 3 tính hai lần.
- **Không phải lúc nào Request cũ cũng tính tháng ranh giới** (review C-1): Request `K2` mới định giá và cắt lát **từ ngày duyệt chi**
  (`spend-effects.service.ts:141-146,165-173`; `repricing/request-term-ends.service.ts:36,51`), còn ngày hết seat tính **từ ngày cấp**
  (`licensing/provisioning/tasks/provisioning-grant-writer.service.ts:436-444`); cấp muộn chỉ trả tháng trước (`M-10`, `seat-release.policy.ts:203-224,270-288`),
  không thêm tháng đuôi.
  - Ví dụ S5: R1 3 tháng duyệt 28/11/2026, IT cấp 02/12/2026 ⟹ R1 định giá T11–T2 (T11 trả lúc cấp), seat hết **01/03/2027** ⟹ R1 không có T3.
    R2 từ 02/03: A tính T3–T6 ⟹ chuỗi đúng một lần; nếu R2 bỏ T3 thì **tháng 3 không ai tính**.
- `K1`, `K5` đếm tháng cuốn (`monthsBeginningIn`, `term-limit.ts:224-232`) ⟹ không chồng; `K4` không có Request tiếp tục (`term-limit.ts:112-114`).

### 1.2. Mục tiêu (đo bằng §11)

- **G1.** Với `K2`, mỗi tháng lịch của một chuỗi quyền (R1 → R2 → …) có trong số tiền/cam kết của **đúng một** Request ở: số tiền Request tiếp tục, khoản cam kết
  năm nay và lát tháng, số năm sau đã lưu, lượt 01/01, màn Người duyệt chi, chi phí đang chạy năm nay. **Ngoại lệ:** bảng Y+1 (`budgetTable?year=` năm sau) vẫn
  thiếu R2 chưa có cam kết năm sau — nợ M1 đã hoãn sang Prompt 4+6 (`HANDOFF-CHAT.md:12`).
- **G2.** Giữ công thức định giá khi duyệt Request cấp mới và `K1`/`K4`/`K5`, cách tính seat-tháng theo ngày, `KPI-4`, dòng kho, hóa đơn. F-2 thay đổi số seat-tháng, dòng kho và `KPI-4` vì tính cả seat đã tiếp tục (§5.1, H-2). Lượt 01/01 của `K1` khi thiếu số năm sau đã lưu áp quy tắc ở §6.4.
- **G3.** Sửa F-2 và F-3 trong cùng gói (quyết định kỹ thuật, §5).

### 1.3. Ngoài phạm vi

- Cách đếm Request cấp mới `K2` (bắt đầu giữa tháng ⟹ N + 1 tháng lịch, `QĐ-120f`), kể cả cấp muộn (S5) — không thêm "tháng đuôi" cho R1.
- Request cấp mới gửi sau khi quyền đã hết (`renewal-request.service.ts:62-64` ⟹ `redirect`) — Q-7.
- `K1` bị cắt hợp đồng rồi tiếp tục sau khi gia hạn hợp đồng — ca biên tháng cuốn, giữ như hiện tại.
- M1 (bảng Y+1); Request tiếp tục nhóm (hoãn, `QĐ-100ab`, `QĐ-118c`); trường API mới cho "tính tiền từ" (Q-9).

---

## 2. Giả định (đã kiểm trên `2879dc1a5`)

1. Request tiếp tục là **một người**, ghi `expectedEndDate` = ngày kết thúc mới (`renewal-request-submission.mapper.ts:61`) và một hàng `access_request_renewals`
   (`previousExpectedEndDate`, `newExpectedEndDate`, `successorAssignmentId`) (`renewal-request-writer.service.ts:115-121`).
2. IT hoàn tất `EXTEND` ⟹ `src/modules/licensing/assignment/renewal/assignment-renewal.service.ts:59-89`: record cũ `valid_until = max(previousEnd, hôm nay)` (`:61-63`),
   record mới `source 'REQUEST'`, `predecessor_id` = record cũ, `valid_from` cùng ngày, **không** `granted_on`. Tác vụ `EXTEND` gắn record **cũ**
   (`provisioning-extension.service.ts:58-61`).
3. Thực chi `K2` = seat-tháng theo ngày (`seat-month.policy.ts:52-77`), áp vào lát tháng của cam kết của `requestId` (`seat-month-seat-facts.service.ts:51`,
   `seat-month-subscription.service.ts:187-192`); lát dư trả cuối tháng (`commitment-month-settlement.service.ts:117-140`).
4. Lát `K2` của cam kết 01/01 kéo tới tháng ngày cuối seat (`yearStartMonthsOf`, `year-start-commitments.policy.ts:365-387`) và `monthRowsOf` dồn chênh vào tháng cuối
   (`commitment-month.policy.ts:53-56`) ⟹ có thể có lát `share_minor = 0` (S5: lát T3 của R1 bằng 0). "Tháng Request đã tính" = lát có `share_minor > 0`.
5. `holdYearStart` từ chối số tiền ≤ 0 (`budgets/commitment/commitment.service.ts:336-339`, `BudgetCommitmentNotHoldableError('NOT_POSITIVE')`).
6. Seed v5b không có Request tiếp tục (không bước nào gọi `/access-requests/renewals`; `renewals.steps.ts:89-102` là `/subscription-renewals`).
7. Integration chỉ chạy trên CI; ghim ngày bằng `pretendBusinessToday` (`test/support/pretend-today.ts:11`).

---

## 3. Bản đồ nơi áp luật "tháng đã bắt đầu tính trọn"

### 3.1. Lõi (`src/core/`)

| #   | Nơi                                         | Luật                                                | 2.0                                                         |
| --- | ------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------- |
| C1  | `term-limit.ts:239-251` `calendarMonthsIn`  | `K2` tháng lịch                                     | giữ                                                         |
| C2  | `term-limit.ts:224-232` `monthsBeginningIn` | `K1`/`K5` tháng cuốn                                | giữ                                                         |
| C3  | `term-limit.ts:191-205` `termRunOf`         | ngày kết thúc, cắt hợp đồng                         | giữ (ngày kết thúc R2 vẫn từ `renewalStartOf`)              |
| C4  | `term-limit.ts:262-263` `renewalStartOf`    | R2 bắt đầu `previousEnd + 1` / hôm nay              | giữ cho thời hạn; thêm `renewalChargedFrom` cho tiền (§4.1) |
| C5  | `seat-month-cost.ts:89-97` `seatLastDay`    | min(`valid_until − 1`, `expected_end_date`)         | **giữ** (bản 1.0 định đổi — bỏ theo M-2)                    |
| C6  | `seat-month-cost.ts:70-81` `seatHeldRange`  | seat Request chưa `granted_on` ⟹ không giữ          | giữ hàm; sửa nơi gọi (L1)                                   |
| C7  | `seat-month-cost.ts:41-62`                  | trả theo ngày khi thu hồi / cấp giữa tháng (`M-10`) | giữ                                                         |

### 3.2. Số tiền Request tiếp tục và cam kết năm nay

| #   | Nơi                                                                                        | 2.0                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | `access-request/pricing.policy.ts:218-246` `recurringAmountOf`                             | nhận `from` = ngày tính tiền; luật (a) "kỳ trọn trong tháng ranh giới ⟹ 0" đặt **trước** nhánh `startYear > year` (`:229`) (H-1); luật (b) _Dùng lâu dài_ bắt đầu năm sau ⟹ năm sau 12 tháng |
| R2  | `access-request/request-facts.service.ts:100-110` (`AssessmentInput`), `:246-269`          | thêm `AssessmentInput.renewalChargedFrom?: BusinessDate` (tên duy nhất, L-1); `from = k1Transfer?.chargeFrom ?? input.renewalChargedFrom ?? input.termStart`                                 |
| R3  | `renewal-request/renewal-request.service.ts:76`, `renewal-request-writer.service.ts:61-69` | writer gọi `RenewalBoundaryService.chargedFromOf` (§4.2) rồi truyền `renewalChargedFrom`                                                                                                     |
| R4  | `repricing/repricing.service.ts:46-56`                                                     | `from` = `RenewalBoundaryService.chargedFromOf(...)`                                                                                                                                         |
| R5  | `spend-effects/spend-effects.service.ts:128-146` (`monthlySlicesForHold`), `:307-331`      | `start` = `chargedFromOf(...)`                                                                                                                                                               |
| R6  | `spend-effects/spend-effects.service.ts:64-79`                                             | giữ: năm nay 0 ⟹ không cam kết, audit `NO_CURRENT_YEAR_COMMITMENT`                                                                                                                           |
| R7  | `request-view/request-cost-view.service.ts:58-61`                                          | tự theo R1                                                                                                                                                                                   |
| R8  | `request-view/pricing-view.service.ts:56-70` `costTermOf`                                  | chỉ preview Request mới — không đổi                                                                                                                                                          |
| R9  | Kiểm tra ngân sách `spend/budget-check.service.ts` (`FR-3.20`)                             | tự theo R1                                                                                                                                                                                   |

### 3.3. Năm sau: lượt 01/01, màn Người duyệt chi, bảng Y+1

| #   | Nơi                                                                                                          | 2.0                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Y1  | `year-start-commitments.policy.ts:118-126` `keptNumberOf`                                                    | tự đúng: số lưu của R2 đã theo R1                                                          |
| Y2  | `…policy.ts:184-203` `keptAmountOf`                                                                          | khi seat có `countsFrom`: tính lại với `from = countsFrom`, `provisioningType: 'K2'` (M-1) |
| Y3  | `…policy.ts:207-230` `priceSeatsByEnd`                                                                       | nhóm theo (`countsFrom`, ngày cuối); truyền `from`, `provisioningType: 'K2'`               |
| Y4  | `…policy.ts:365-387` `yearStartMonthsOf`                                                                     | lát từ tháng `countsFrom` nếu cùng năm; bỏ seat không tính                                 |
| Y4' | `…policy.ts:77-81` `seatCountsOn`                                                                            | thêm: `countsFrom` sau ngày cuối ⟹ không tính (`NO_SEAT` ⟹ `NOTHING`) — hàng rào H-1       |
| Y5  | `year-start-commitments-batch.service.ts:413-441` `unclaimedSeatsOf`; seat từ `renewalSuccessors` `:480-503` | R2 `K2` ⟹ `countsFrom = firstChargedDayOf(R2)` (§4.3) — **chỉ `K2`**, loại khác null (M-1) |
| Y6  | `…batch.service.ts:444-505`, lọc `:479`; `year-start-commitments.repo.ts:427-440` `renewalsThatBegan`        | F-3 (§5.2)                                                                                 |
| Y7  | `year-start-carried-over.service.ts:56-99` (`judgeBatch` `:90,:117`)                                         | màn Người duyệt chi tự theo Y1–Y6                                                          |
| Y8  | `spend-approval-view/next-year-budget.service.ts:59-79`, `:113-117`                                          | tự theo                                                                                    |
| Y9  | `year-start-kept-seats.service.ts:36-65` (bảng Y+1, theo seat, **không** qua `judgeBatch`)                   | record R2 đúng nhờ số lưu; R2 đã áp mà record chưa hiệu lực ⟹ vẫn thiếu (M1, ngoại lệ G1)  |

### 3.4. Chi phí đang chạy

| #   | Nơi                                                       | 2.0                                                                                                                                                                                                                                            |
| --- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | `running-uncommitted.policy.ts:98-123` `seatMonthsLeft`   | giữ                                                                                                                                                                                                                                            |
| U2  | `running-uncommitted.policy.ts:83-92` `isUncommittedSeat` | seat có `previousRequestId` (L2): Request của seat **không có cam kết năm đó** (không phải: có nhưng khác trạng thái/Cost Center) **và** Request trước có cam kết `HELD` cùng Cost Center ⟹ coi là có cam kết (ca §6.2) (R2-6)                 |
| U2b | `running-uncommitted.policy.ts:98-123` `seatMonthsLeft`   | seat có `requestId`, `previousRequestId` null, `renewedEnd` có và **không** phải ngày 1 (seat nền đã tiếp tục, S6) ⟹ **tháng của `renewedEnd`** đếm 1 tháng chưa cam kết (nếu chưa có `seat_month_runs`); các tháng sau theo cam kết R2 (R2-1) |
| U3  | `running-uncommitted.policy.ts:135-137`, `:218-233`       | giữ                                                                                                                                                                                                                                            |
| U4  | `running-uncommitted.policy.ts:168-193`                   | theo Y9                                                                                                                                                                                                                                        |
| U5  | `running-uncommitted-facts.service.ts:63-67,72-102`       | map `previousRequestId`, `renewedEnd`; đọc cam kết của cả `previousRequestId` (`commitmentsOfRequestsInYear`)                                                                                                                                  |

### 3.5. Seat-tháng, dòng kho, `KPI-4`, lát, trả lại

| #   | Nơi                                                                                                                                                                                                        | 2.0                                                                                                                                                                                                                                                                                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L1  | `licensing/assignment/assignment-seat-month.repo.ts:103-153` (`needsGrant` `:141`), `:175-215` (`:206`)                                                                                                    | F-2: `needsGrant = source 'REQUEST' && predecessor_id IS NULL`                                                                                                                                                                                                                                                                        |
| L2  | `licensing/assignment/assignment-chain.repo.ts:50-64` `grantsOfChains` (nơi gọi `assignment-seat-month.repo.ts:130,195`)                                                                                   | Request của record = tác vụ hoàn tất gần nhất (`GRANT` gắn record **hoặc** `EXTEND` gắn record **trước** nó); trả thêm `previousRequestId` = Request của tác vụ hoàn tất kế trước trong chuỗi (null nếu không có) và `renewedEnd` = `expected_end_date` của record mà tác vụ `EXTEND` được chọn gắn (null khi tác vụ chọn là `GRANT`) |
| L3  | `budgets/seat-month/seat-month-seat-facts.service.ts:51`; `seat-month-subscription.service.ts:187-192`; `seat-month.policy.ts:82-99`                                                                       | Q-8: tháng mà cam kết của `requestId` **không có lát** (kể cả khi **không có cam kết năm đó**, vd. §6.2) nhưng cam kết của `previousRequestId` **có lát** ⟹ áp vào cam kết của `previousRequestId`                                                                                                                                    |
| L4  | `commitment-month-settlement.service.ts:117-140`                                                                                                                                                           | giữ                                                                                                                                                                                                                                                                                                                                   |
| L5  | `requests/grant/seat-release.policy.ts:229-251` (hết đúng hạn không trả ở **`:238`**), `:172-199`                                                                                                          | giữ                                                                                                                                                                                                                                                                                                                                   |
| L6  | `requests/grant/seat-release.service.ts:232-249` `afterGrant` (`M-10`)                                                                                                                                     | giữ; Request tiếp tục không qua (`renewal-apply.service.ts:70-108`, `provisioning-grant-completion.service.ts:77-80`)                                                                                                                                                                                                                 |
| L7  | **Dòng kho** `budgets/shared-pool-line/shared-pool-line-facts.service.ts:247` (`getSeatsOfMonth`) và **`KPI-4`** `licensing/subscription-renewal/kpi/kpi-missed-adjustment.service.ts:63` (`seatsOfPlans`) | cùng loader L1 ⟹ **số đổi** do F-2: seat đã tiếp tục nay là seat bận (dòng kho _Trống_ giảm, seat-ngày `KPI-4` đếm đúng) — công thức không đổi (H-2)                                                                                                                                                                                  |
| L8  | `assignment-chain.repo.ts:19-43` `grantOfChain` (số ít; thu hồi, `revocation-aftermath.service.ts:57`)                                                                                                     | giữ luật cũ (chỉ `GRANT`); thu hồi đã kéo Request tiếp tục qua `coverageOf` (`seat-release.repo.ts:68-90`) — ghi JSDoc lý do hai luật khác nhau (L-3)                                                                                                                                                                                 |

### 3.6. Đã kiểm, không bị F-1 và không đổi số

| Nơi                                                                       | Vì sao                                              |
| ------------------------------------------------------------------------- | --------------------------------------------------- |
| _Tránh được_ `QĐ-108d` — `licensing/shared-pool/shared-pool.policy.ts:42` | chỉ khi cấp từ kho; Request tiếp tục không cấp seat |
| `K1` năm chuyển phòng — `seat-release.policy.ts:317-330`                  | tháng cuốn                                          |
| `monthsBetween` (`renewal-request.policy.ts:22`), `periodCount` (`K1`)    | không phải tiền `K2`                                |
| Seed — `src/cli/seed/steps/budget-targets.ts:196-235`                     | chỉ Request cấp mới; seed không có Request tiếp tục |

---

## 4. Luật B1 có điều kiện (Owner 03/12, Q-1)

### 4.1. Phát biểu

> Với `K2`: tháng chứa `previousEnd` (tháng ranh giới) **thuộc quyền cũ khi quyền cũ đã tính tháng đó**; khi ấy Request tiếp tục tính tiền từ ngày 1 của tháng kế
> tiếp (hoặc từ ngày bắt đầu nếu muộn hơn). Quyền cũ **chưa** tính tháng ranh giới ⟹ Request tiếp tục tính từ ngày bắt đầu như hiện tại. Thời hạn (ngày kết thúc) không đổi.

Hàm lõi (`src/core/term-limit.ts`, thuần):

```ts
/** The first day a renewal is charged from (QĐ-F1): K2 whose old right already counted the month it ends in starts the month after; otherwise its start. */
export function renewalChargedFrom(facts: {
  previousEnd: BusinessDate;
  start: BusinessDate;
  kind: TermKind | undefined;
  boundaryCounted: boolean;
}): BusinessDate;
// K2 && boundaryCounted ⟹ max(start, monthBoundsOf(previousEnd).nextStart); còn lại ⟹ start.
```

### 4.2. "Quyền cũ đã tính tháng ranh giới" (`boundaryCounted`) — cách (a) review, không migration

Service mới `src/modules/requests/renewal-request/renewal-boundary.service.ts`, `chargedFromOf(tx, { assignmentId, previousEnd, start, kind })`:

1. `kind !== 'K2'` ⟹ `start`.
2. **Request trước** (`prev`): Request tiếp tục có `successor_assignment_id = assignmentId` và trạng thái trong `YEAR_START_REQUEST_STATES`
   (`access_request_renewals`, module requests); không có ⟹ `grantsOfChains([assignmentId]).get(assignmentId)?.requestId` (cùng luật L2, mở qua
   `LicensingRenewalApi` — thêm hàm đọc `requestOfRecord`; **không** dùng `grantOfChain` số ít, R2-4).
3. `prev` null (seat nền, nhập lúc khởi tạo): chi phí đang chạy của seat cũ tính trọn tháng ngày cuối (`QĐ-117i`, `running-uncommitted.policy.ts:98-123`) ⟹
   `boundaryCounted = (ngày của previousEnd ≠ 1)`. Ngày 1 thì record cũ đóng ở `valid_until = previousEnd` nên chỉ giữ tới tháng trước (`seatLastDay`) ⟹ chưa tính.
   (Khác review lượt 1 "seat nền như A"; **review lượt 2 xác nhận cách này đúng** — `REVIEW-opus.md` §2.1. Phần ngày còn lại của tháng ranh giới sau khi record cũ
   đóng được chi phí đang chạy đếm qua `renewedEnd` — U2b, R2-1.)
4. `prev` có:
   - `prev.type = 'GROUP_GRANT'` ⟹ **`false`** (lát nhóm không nói được tháng đó có tính cho người này — R2-5).
   - `prev` là `K2` có thời hạn, `budget_year = y − 1`, **không** lưu số năm sau (`next_year_amount_minor` null hoặc 0) và seat chạy sang năm `y`
     (`previousEnd ≥ 01/01/y`) ⟹ **`true`**: lượt 01/01 tự tính `prev` từ T1 tới tháng `previousEnd` theo giá 01/01 (`priceSeatsByEnd`,
     `year-start-commitments.policy.ts:207-230,268-286`) (S9, R2-2).
   - Còn lại: tháng cuối `prev` đã tính trong năm `y = year(previousEnd)`:
   - có cam kết năm `y` có lát ⟹ tháng lớn nhất có `share_minor > 0` (giả định 4) — đọc qua hàm mới của `BudgetsApi` `pricedMonthsOf(requestIds, year)`;
   - không có cam kết năm `y` mà `prev.budget_year = y − 1` ⟹ `next_year_amount_minor ÷ monthly_price_minor` tháng tính từ T1;
   - không có cam kết năm `y` mà `prev.budget_year = y` (cam kết đã trả hết) ⟹ `amount_months` tháng đếm lùi từ tháng cuối của khoảng định giá — nếu không xác định được ⟹ **false**.
   - `boundaryCounted = tháng cuối ≥ tháng của previousEnd`.
5. Không đọc được gì ⟹ `false` (an toàn: thà tính hai lần như A hơn là không ai tính).

Gọi ở ba nơi định giá R2 (R3 lúc gửi, R4 lúc trình/duyệt, R5 lúc giữ cam kết) — cùng một service ⟹ một kết quả.

### 4.3. Ngày tính tiền của R2 cho người đọc về sau (`firstChargedDayOf`)

Lượt 01/01 (Y5) không tính lại `boundaryCounted`: đọc từ **số đã lưu của chính R2** (R2 một người, giả định 1), hàm thuần trong `year-start-commitments.policy.ts`:

- `K2`, có `expectedEndDate` (= `newEnd`), có `monthlyPriceMinor` > 0: tổng tháng = `amount_months` (năm `budget_year`) + `next_year_amount_minor ÷ monthly_price_minor`;
  tháng đầu = tháng(`newEnd`) − tổng + 1 ⟹ `countsFrom` = ngày 1 tháng đó (nhưng không trước `previousEnd + 1`). Tổng 0 ⟹ `countsFrom` = ngày sau `newEnd` (H-1).
- _Dùng lâu dài_, `K1`, `K5`, thiếu số ⟹ `null` (như hiện tại).
- R2 duyệt trước deploy (luật A) ⟹ công thức cho đúng tháng bắt đầu cũ ⟹ không lệch với số đã ghi (Q-3).

### 4.4. Ví dụ số (giá 600.000 đ/tháng, `K2`)

| Ca                                                                                                                                               | A (hôm nay)                                      | 2.0                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | ----------------------------------------------------------------------------------- |
| S1 R1 cấp 16/12/2026 (cùng tháng duyệt), hết 15/03/2027; R2 3 tháng duyệt 25/02/2027                                                             | R2 T3–T6 = 2.400.000; T3 hai lần                 | `boundaryCounted` (lát T3 R1 600.000) ⟹ R2 T4–T6 = **1.800.000**                    |
| S5 R1 duyệt 28/11/2026, cấp 02/12/2026, hết 01/03/2027; R2 3 tháng từ 02/03                                                                      | R2 T3–T6 = 2.400.000; đúng một lần               | R1 tháng cuối có tiền = T2 < T3 ⟹ như A: **2.400.000**                              |
| S6 seat nền hết 15/03/2027; R2 3 tháng từ 16/03                                                                                                  | R2 2.400.000; T3 ở chi phí đang chạy + R2        | `prev` null, ngày ≠ 1 ⟹ R2 T4–T6 = **1.800.000**                                    |
| S7 seat nền hết 01/04/2027; R2 từ 02/04                                                                                                          | R2 T4–T7 = 2.400.000                             | ngày 1 ⟹ như A: **2.400.000** (seat cũ chỉ giữ tới 31/03)                           |
| S8 R1 là Request tiếp tục trước (hết `newEnd` 15/06); R3 từ 16/06                                                                                | R3 có T6                                         | lát T6 của R2 > 0 ⟹ R3 từ T7                                                        |
| S9 R1 3 tháng duyệt 28/09/2026 (định giá T9–T12, không lưu số năm sau), cấp 02/10/2026 ⟹ hết 01/01/2027; R2 3 tháng từ 02/01/2027, duyệt 12/2026 | 01/01: R1 T1 (giá 01/01) + R2 T1–T4 ⟹ T1 hai lần | nhánh S9 ⟹ `true` ⟹ R2 T2–T4 = **1.800.000**; 01/01: R1 600.000 (T1) + R2 1.800.000 |
| R1 là `GROUP_GRANT` (người này cấp muộn)                                                                                                         | như A                                            | `false` ⟹ như A                                                                     |
| `previousEnd` 31/03 (cuối tháng)                                                                                                                 | R2 từ 01/04                                      | như A                                                                               |

- So các phương án khác (giữ từ bản 1.0, Owner không chọn): **B2** quyền cũ trả lát tháng ranh giới khi R2 duyệt (sửa cam kết Request cũ, không hoàn tác được khi R2
  thất bại); **B3** ngày 15 (nửa số ca mang nhược điểm B2). **B1 không điều kiện** (bản 1.0) sai ở S5 (tháng 3 không ai tính) — lý do đổi sang có điều kiện.

### 4.5. Seat-tháng và tiền trả lại tháng ranh giới (S1, tháng 3 có 31 ngày)

Record R1 giữ 01–14/03, record R2 từ 15/03 (giả định 2): 600.000 × 14/31 = **270.968**; × 17/31 = **329.032**.

| Phương án                             | Thực chi T3 | Lát T3 R1: áp / trả cuối tháng | Lát T3 R2: áp / trả | Giữ trước khi chạy T3 |
| ------------------------------------- | ----------- | ------------------------------ | ------------------- | --------------------- |
| A, code hôm nay (có F-2)              | 270.968     | 270.968 / 329.032              | 0 / 600.000         | 1.200.000             |
| A + sửa F-2                           | 600.000     | 270.968 / 329.032              | 329.032 / 270.968   | 1.200.000             |
| **2.0 (B1 có điều kiện + F-2 + Q-8)** | 600.000     | **600.000 / 0**                | — (không có lát)    | **600.000**           |

- Q-8 (Owner 03/12): seat-tháng của record R2 ở tháng R2 không có lát ⟹ trừ vào lát của Request trước (L3) ⟹ "tháng thuộc quyền cũ" đúng cả theo Request.
- S5 (không `boundaryCounted`): R2 có lát T3 ⟹ seat-tháng record R2 tháng 3 áp vào R2 như A + F-2.
- Hóa đơn `K2` ghi dòng kho, không khớp Request ⟹ không đổi. `M-10` (cấp giữa tháng) chỉ cho cấp mới ⟹ không đổi.

---

## 5. Hai lỗi sửa cùng (quyết định kỹ thuật, Q-4)

### 5.1. F-2 — record của Request tiếp tục không được tính (current)

- Đường kích hoạt: R2 `K2` duyệt ⟹ IT hoàn tất `EXTEND` ⟹ `renewal-apply.service.ts:75-81` ⟹ `assignment-renewal.service.ts:66-89` chèn record `source 'REQUEST'` không
  `granted_on` ⟹ `assignment-seat-month.repo.ts:136-142` `seatHeldRange(needsGrant: true)` null. `granted_on` chỉ ghi ở `markGranted` (`assignment.repo.ts:119-125`) khi `GRANT` xong.
  Mức chứng cứ: **đọc tĩnh** (review xác nhận); không integration nào kiểm seat-tháng sau tiếp tục. Bằng chứng chạy = AC-7.
- Hậu quả hôm nay: thực chi `K2` của ghế mất từ ngày tiếp tục; lát R2 trả hết cuối mỗi tháng; chi phí đang chạy, **dòng kho** và **`KPI-4`** bỏ seat đó (L7).
- Sửa: L1 (không ghi `granted_on`, không migration); L2 (record R2 quy về R2, có `previousRequestId`); U2 (không đếm đôi chi phí đang chạy).
- **Hệ quả hiển thị phải báo Owner** (H-2): sau deploy, thực chi, dòng kho (_Trống_ giảm) và `KPI-4` của thuê bao có seat đã tiếp tục **đổi số** từ tháng chạy sau deploy;
  tháng đã chạy **không** tính bù (Q-3).

### 5.2. F-3 — lượt 01/01 bỏ phần năm sau của R1 khi R2 đã áp (current, hiếm)

- Đường: R1 hết trong Y+1 (vd. 15/01), R2 duyệt và áp tháng 12 năm Y ⟹ `heldSeatsOfRequests` lấy record cuối chuỗi (`open-grant-task.repo.ts:189-220`) ⟹
  `laterAssignmentIds` có record R2 ⟹ lọc `year-start-commitments-batch.service.ts:479` ⟹ R1 không có cam kết Y+1.
- Bắt buộc khi có B1: R2 bỏ T1 (vì R1 đã tính) mà R1 bị loại ⟹ T1 không ai tính.
- Sửa: seat bị Request khác gia hạn vẫn là seat của R1 với `expectedEndDate` = `previousExpectedEndDate` của lần gia hạn đầu tiên bởi Request khác trên chuỗi sau seat đó,
  `validUntil = null`, `savedMinor` của R1; `renewalsThatBegan` trả thêm `previousExpectedEndDate`.
- Áp dụng F-3 cho cả `K1` và `K2`. Với seat `K1` thiếu số đã lưu, đếm tháng cuốn theo §6.4 trong phần kỳ của từng Request.

---

## 6. Ca biên

### 6.1. Bảng `renewalChargedFrom` (`K2`)

| `previousEnd` | `start`                           | `boundaryCounted` | `chargedFrom` | Ghi chú                                    |
| ------------- | --------------------------------- | ----------------- | ------------- | ------------------------------------------ |
| 15/03/2027    | 16/03/2027                        | true              | 01/04/2027    | S1                                         |
| 15/03/2027    | 16/03/2027                        | false             | 16/03/2027    | như A                                      |
| 01/03/2027    | 02/03/2027                        | false             | 02/03/2027    | S5 (cấp muộn)                              |
| 31/03/2027    | 01/04/2027                        | true              | 01/04/2027    | không có ranh giới                         |
| 01/04/2027    | 02/04/2027                        | true              | 01/05/2027    | R1 Request có lát T4                       |
| 30/12/2026    | 31/12/2026                        | true              | 01/01/2027    | §6.2                                       |
| 15/03/2027    | 05/04/2027 (duyệt trễ)            | true              | 05/04/2027    | R2 có T4                                   |
| 15/03/2027    | 20/03/2027 (duyệt trễ cùng tháng) | true              | 01/04/2027    | quyền R1 giữ tới quyết định (`FR-3.22`(4)) |
| bất kỳ        | bất kỳ, `kind` `K1`/`K5`          | bất kỳ            | `start`       | tháng cuốn                                 |

### 6.2. 31/12 → 01/01

- R1 hết 30/12/2026 (có lát T12), R2 từ 31/12/2026 3 tháng (hết 30/03/2027), duyệt 15/12/2026: A ⟹ 2026 = T12 600.000 (trùng); 2.0 ⟹ 2026 = **0**
  (audit `NO_CURRENT_YEAR_COMMITMENT`, vẫn qua Người duyệt chi, `QĐ-109b`); 2027 lưu 1.800.000. Chi phí đang chạy 2026: record R2 (30–31/12) không có cam kết 2026
  nhưng R1 có ⟹ U2 không đếm.
- S2: R1 hết 15/01/2027 (lưu T1 600.000), R2 3 tháng từ 16/01 (hết 15/04), duyệt 20/12/2026 ⟹ `boundaryCounted` qua `next_year_amount` R1 (1 tháng ≥ T1) ⟹ R2 lưu
  T2–T4 = 1.800.000; lượt 01/01 = R1 600.000 + R2 1.800.000 = **2.400.000** dù R2 đã áp hay chưa (F-3); lát R2 từ T2. Màn NDC khi duyệt R2: `thisMinor` 1.800.000.

### 6.3. Ngày 1 của tháng

- **Không** đổi `seatLastDay` (M-2). R1 Request hết 01/04: lát T4 của R1 > 0 ⟹ R2 từ 01/05; 01/01 nhờ F-3 dựng lại seat R1 với `validUntil = null` ⟹ R1 tính tới T4.
- Seat nền hết 01/04 (S7): `boundaryCounted` false ⟹ R2 từ 02/04 tính T4 ⟹ không hở tháng. FYI: **trước** khi `EXTEND` áp, record cũ chưa đóng ⟹ `seatLastDay` = 01/04
  ⟹ chi phí đang chạy đếm T4 trùng lát T4 của R2 vài ngày từ duyệt tới áp; tự hết khi áp — chấp nhận.
- Seat nền hết 15/03 (S6), `today '2027-03-20'` (record cũ đã đóng): chi phí đang chạy đếm T3 cho record R2 qua U2b (329.032 dự báo ⟹ 600.000 tháng) ⟹ không hở từ 15/03 tới cuối tháng.

### 6.4. Theo loại

| Loại       | Request tiếp tục         | 2.0                                                                                                                                                  |
| ---------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `K2`       | có                       | §4                                                                                                                                                   |
| `K1` tháng | có (≤ 9)                 | F-3 giữ kỳ cũ. Nếu seat đã cấp thiếu số năm sau đã lưu, lượt 01/01 đếm ngày bắt đầu tháng cuốn theo mốc cấp hoặc mốc tính tiền của Request tiếp tục. |
| `K1` năm   | có (đúng 12)             | Giữ số năm sau đã lưu. Khi thiếu số đã lưu, dùng cùng quy tắc tháng cuốn theo mốc seat.                                                              |
| `K4`       | không (`TERM_NOT_ASKED`) | —                                                                                                                                                    |
| `K5`       | có                       | không đổi; không có lượt 01/01 (`YEAR_START_PLAN_KINDS`, `year-start-commitments.policy.ts:19`)                                                      |

### 6.5. Từ chối / rút / thất bại / thu hồi

- Từ chối hoặc rút: R2 không cam kết; R1 giữ tới quyết định rồi thu hồi ngày D > `previousEnd` ⟹ `revocationBreakdown` không trả (`seat-release.policy.ts:238`).
- `EXTEND` thất bại: `releaseForRequest(GRANT_FAILED)` (`renewal-apply.service.ts:122`); R1 giữ tháng ranh giới.
- R2 thu hồi trước tháng tính tiền đầu: trả mọi lát của R2 (`seat-release.policy.ts:184-191`).

### 6.6. R2 nằm trọn trong tháng ranh giới (Q-5 + hàng rào H-1)

- Nhà thầu: R1 hết 15/03, hợp đồng hết 25/03 ⟹ R2 16–25/03 ⟹ **0 đ** cả hai năm (luật (a)); qua Người duyệt chi, không cam kết.
- Ranh 12 → 01: R1 hết 15/12/2026, hợp đồng hết 25/12 ⟹ R2 16–25/12, `from` 01/01/2027 > ngày cuối ⟹ luật (a) chạy **trước** nhánh năm sau ⟹ 0, `nextYearAmount` null
  (không phải 1 tháng năm sau).
- Ranh tháng 1: R1 hết 15/01/2027, hợp đồng hết 25/01, R2 duyệt 12/2026 ⟹ 0 đ; lượt 01/01: `countsFrom` (ngày sau 25/01) > ngày cuối ⟹ `seatCountsOn` false ⟹ `NOTHING`,
  **không** gọi `holdYearStart` với 0 (tránh `NOT_POSITIVE` làm hỏng lượt).
- Ngày giữ seat 16–25 là thực chi; nhờ Q-8 trừ vào lát của R1 (R2 không có lát).

### 6.7. _Dùng lâu dài_ tiếp tục, ranh giới tháng 1 (Q-6)

- R1 hết 15/01/2027, R2 _Dùng lâu dài_ duyệt 12/2026: năm sau luôn **12 × giá** (7.200.000, luật (b)), chấp nhận T1/2027 tính hai lần ở ca hiếm này; `countsFrom` null.

### 6.8. Chuỗi và bàn giao

- R1 → R2 → R3: mỗi record quy về Request của nó (L2); `previousRequestId` của record R3 = R2.
- Tiếp tục seat nền: chuỗi không có `GRANT` ⟹ record R2 quy về R2 qua `EXTEND`, `previousRequestId` null.
- Tiếp tục rồi bàn giao (record `HANDOVER` sau record R2): record bàn giao quy về R2, `previousRequestId` = R1. Nhãn **theory**: `renew` từ chối tài khoản dịch vụ
  (`assignment-renewal.service.ts:51`) và không code nào ghi `source 'HANDOVER'` ⟹ chỉ kiểm bằng unit `grantsOfChains` với SQL giả, không integration (R2-3).

---

## 7. Năm hiện tại (Q-2: có)

Một hàm giá cho mọi năm (R1–R5). Kiểm tra ngân sách lúc trình/duyệt của R2 `K2` có `boundaryCounted` nhỏ hơn một tháng giá; từ cuối tháng ranh giới A và 2.0 hội tụ.

## 8. Dữ liệu đã có (Q-3: không migrate)

| Dữ liệu                                        | Xử lý                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| R2 chưa duyệt chi                              | tự đúng khi tính lại lúc trình/duyệt (`repricing.service.ts:36-56`)                  |
| R2 đã duyệt (cam kết, lát, `next_year_amount`) | giữ số; dư tự trả qua `MONTH_END`; `firstChargedDayOf` đọc đúng số cũ (§4.3)         |
| Record R2 đã áp (F-2)                          | không migrate; **seat-tháng, dòng kho, `KPI-4` của các tháng đã chạy không tính bù** |
| Lượt 01/01 đã chạy                             | không chạy lại                                                                       |

SQL chỉ đọc (Owner chạy trên VPS trước deploy):

```sql
SELECT r.id, r.state, rr.previous_expected_end_date, rr.successor_assignment_id
  FROM access_request_renewals rr JOIN access_requests r ON r.id = rr.request_id
 WHERE r.state IN ('AWAITING_EXECUTION','EXECUTING','COMPLETED');
```

## 9. Seed, API, tài liệu, QĐ

### 9.1. Seed v5b

Không đổi số (giả định 6; không có record `source 'REQUEST'` có `predecessor_id` ⟹ L1/L2/L7 không đổi seed). **Chưa xác minh bằng chạy** — PLAN T9.

### 9.2. OpenAPI và FE (Q-9: không đổi API)

- `openapi.json` **không đổi** (`pnpm openapi:export && git diff --stat openapi.json` rỗng).
- Đổi ý nghĩa số: (1) R2 `K2`: `pricing.months/amount/nextYearAmount`, `cost.currentYear.months` không gồm tháng ranh giới khi quyền cũ đã tính, có thể 0;
  (2) `nextYearBudget` (`GET /spend-approvals`, `/access-requests/{id}/spend-approval`, `/access-requests/{id}/budget-check`); (3) thực chi, dòng kho, `KPI-4`
  có seat đã tiếp tục (F-2).
- FE: chỉ nhãn tĩnh trên màn Request tiếp tục `K2`, vd. "Tháng đang dở của quyền hiện tại đã tính, kỳ mới tính tiền từ tháng sau" — không trường mới.
- Docs: `Figma UI-UX/API-Integration/flows/renewal-request.md:67`, `flows/annual-budget.md:180` (bỏ "(3) tháng ranh giới tính ở cả hai"), thêm mục 3 về F-2.

### 9.3. QĐ mới (số tạm `QĐ-F1`)

> **`QĐ-F1`** · Tháng ranh giới khi tiếp tục sử dụng — Với gói `K2` (đếm tháng lịch), tháng chứa ngày hết hạn của quyền hiện tại **thuộc quyền hiện tại khi số tiền
> của quyền đó đã gồm tháng ấy** (quyền không có Request: khi ngày hết hạn không phải ngày 1); khi đó Request tiếp tục tính tiền từ ngày 1 của tháng kế tiếp (hoặc từ
> ngày bắt đầu nếu muộn hơn); ngược lại tính từ ngày bắt đầu. Thời hạn vẫn nối tiếp từ ngày sau ngày hết hạn. Kỳ mới nằm trọn trong tháng ranh giới ⟹ số tiền 0, vẫn
> qua Người duyệt chi, không có khoản cam kết (kể cả ngày 01/01). Seat-tháng của các ngày ranh giới sau khi tiếp tục trừ vào khoản cam kết của quyền hiện tại.
> _Dùng lâu dài_: phần năm sau luôn 12 × giá tháng lúc duyệt. `K1`, `K5`, `K4` không đổi. Request đã duyệt trước ngày áp giữ số đã ghi; seat-tháng các tháng đã chạy
> không tính bù. _(sửa `QĐ-104a`; làm rõ `QĐ-104k`(1), `QĐ-94c`, `QĐ-120f`; `FR-3.2`, `FR-3.22`(1), `FR-5.8`(1)(2)(6))_

- BRD: `FR-3.2` dòng 632, `FR-3.22`(1) dòng 775, `FR-3.14`(1) dòng 708 (gộp F-4 review R2). Thay QĐ "trước demo = A" chờ ở `DECISIONS.md:177`.

---

## 10. Lệnh, test, ranh giới

```bash
pnpm typecheck && pnpm arch:check && pnpm rules:check && pnpm test:gates
pnpm exec eslint <file đổi>; pnpm jest <spec đơn vị>
pnpm openapi:export && git diff --stat openapi.json   # rỗng
gh workflow run ci.yml --ref fix/f1-boundary-month    # integration/http chỉ trên CI
```

- **Đơn vị:** `renewalChargedFrom` (§6.1), `RenewalBoundaryService` (S1, S5, S6, S7, S8, không đọc được ⟹ false), `recurringAmountOf` (thứ tự luật (a), (b)),
  `firstChargedDayOf`, `seatCountsOn`/`yearStartMonthsOf`/`priceSeatsByEnd` (H-1, mốc tháng cuốn của seat `K1` khi thiếu số đã lưu), F-3, `grantsOfChains` (§6.8), áp seat-tháng theo lát (Q-8), U2.
- **Integration (CI, ghim ngày, dữ liệu qua API, không tắt trigger):** S1, S5 (cấp muộn), S2 + 01/01, §6.2, lượt 01/01 có R2 = 0 (H-1), dòng kho + `KPI-4` sau tiếp tục
  (H-2), tiếp tục seat nền, chuỗi tiếp tục rồi bàn giao, từ chối/rút, `K1` đã cấp từ 16/11 giữ đúng một tháng ở lượt 01/01 khi thiếu số đã lưu.
- **Test cũ đổi số có chủ đích:** `renewal-term-end.integration-spec.ts:273-289` (2026 = 1 tháng), `renewal-request.integration-spec.ts:168-181` (ghim ngày),
  `year-start-commitments-batch.service.spec.ts:107` (F-3). Không xóa test.
- **Luôn:** mọi số trong test lấy từ SPEC. **Hỏi trước:** đổi ngoài §3, migration. **Không:** đổi Request cấp mới/`K1`/`K4`/`K5`, đổi `seatLastDay`, ghi `granted_on`
  cho record nối tiếp, sửa dữ liệu đã duyệt, push `dev`/`main`.

## 11. Tiêu chí hoàn thành

| AC    | Điều kiện                                                                                                                                                                                                      | Đo           |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| AC-1  | S1: R2 `amount` 1.800.000, `months` 3, lát T4–T6                                                                                                                                                               | unit + integ |
| AC-2  | S5 (cấp muộn): R2 2.400.000, lát T3–T6; chuỗi T12…T6 mỗi tháng đúng một lần                                                                                                                                    | unit + integ |
| AC-3  | S2: lượt 01/01/2027 = 2.400.000 (R1 600.000 + R2 1.800.000) cả khi R2 chưa áp lẫn đã áp; lát R2 từ T2                                                                                                          | unit + integ |
| AC-4  | Màn NDC khi duyệt R2 (S2): `thisMinor` 1.800.000; R1 có trong `keptByOthers`                                                                                                                                   | unit + integ |
| AC-5  | §6.2: R2 năm 2026 = 0, audit `NO_CURRENT_YEAR_COMMITMENT`; chi phí đang chạy 2026 không đếm record R2                                                                                                          | unit + integ |
| AC-6  | §6.3 + S7 + S6: không hở tháng ở chi phí đang chạy và 01/01; S6 `today '2027-03-20'` ⟹ chi phí đang chạy đếm T3 của record R2 (U2b)                                                                            | unit         |
| AC-6b | S9: R2 1.800.000 (T2–T4); lượt 01/01/2027 = R1 600.000 + R2 1.800.000; `GROUP_GRANT` trước ⟹ như A                                                                                                             | unit + integ |
| AC-7  | F-2 + Q-8: seat-tháng T3 = 270.968 (R1) + 329.032 (R2), cả hai áp vào lát T3 của R1 (không trả); T4 600.000 áp vào lát T4 của R2                                                                               | integ        |
| AC-8  | Chi phí đang chạy không đếm record R2 khi R2 hoặc Request trước có cam kết `HELD` cùng Cost Center                                                                                                             | unit         |
| AC-9  | `K5`, Request cấp mới `K2`: giữ số so với `2879dc1a5`. `K1`: giữ định giá khi duyệt và số năm sau đã lưu, áp F-3 cho kỳ cũ. Lượt 01/01 khi thiếu số đã lưu đếm tháng cuốn bắt đầu trong năm theo mốc của seat. | unit + integ |
| AC-10 | Từ chối/rút R2: R1 không trả lát tháng ranh giới; R2 không cam kết                                                                                                                                             | integ        |
| AC-11 | H-1: lượt 01/01 có R2 = 0 chạy xong, R2 `NOTHING`, không `NOT_POSITIVE`; `recurringAmountOf` ranh 12→01 = 0, `nextYearAmount` null                                                                             | unit + integ |
| AC-12 | H-2: sau `EXTEND`, dòng kho tháng sau đếm seat R2 là bận; `KPI-4` seat-ngày gồm seat R2                                                                                                                        | integ        |
| AC-13 | §6.8: tiếp tục seat nền quy về R2 (unit + integ); chuỗi tiếp tục rồi bàn giao quy về R2, `previousRequestId` R1 (**chỉ unit**, theory)                                                                         | unit + integ |
| AC-14 | `openapi.json` không đổi; `pnpm check` xanh; mọi job `ci.yml` xanh (trừ danh sách đỏ theo ngày của `dev`, so tên test); seed v5b số README không đổi                                                           | CI           |

## 12. Rủi ro

| Rủi ro                                                                                                                                     | Mức  | Giảm                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ---- | --------------------------------------------------------------------------- |
| `boundaryCounted` đọc sai ⟹ tháng ranh giới 0 lần                                                                                          | Cao  | mặc định `false` khi thiếu dữ liệu (thà dư như A); unit S1/S5/S6/S7/S8      |
| L2/L3 đổi Request nhận seat-tháng                                                                                                          | TB   | record R2 trước đây không được đọc (F-2) ⟹ không có lịch sử áp; AC-7, AC-13 |
| F-2 đổi số dòng kho/`KPI-4` mà người dùng không biết                                                                                       | TB   | báo Owner (§5.1), ghi tài liệu FE §9.2(3)                                   |
| Integration theo ngày thật (`dev` đỏ theo ngày 02/12)                                                                                      | TB   | ghim ngày; so tên test đỏ với `dev`                                         |
| Chồng file với Prompt 4+6 (`running-uncommitted*`, M1)                                                                                     | TB   | rebase trước PR; `git merge-tree`                                           |
| R2-7: lát còn `share > 0` nhưng đã trả trước tháng ranh giới (chuyển phòng) vẫn coi là "đã tính" ⟹ dự báo thiếu phần ngày còn lại như R2-1 | thấp | ca hiếm, chấp nhận (FYI)                                                    |
