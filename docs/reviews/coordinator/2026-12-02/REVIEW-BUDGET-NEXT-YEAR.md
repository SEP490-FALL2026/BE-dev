# Review độc lập: `fix/w8-budget-next-year` (C6 + N1/N2)

- Phạm vi: `git diff origin/int/redesign-w8...origin/fix/w8-budget-next-year` (HEAD `4c1c5f7ac`): commit `058f6de0c`, `7b70809f5`. Merge `4c1c5f7ac` chỉ kéo int vào.
- Cách làm: đọc code (read-only), không sửa và không commit. Không chạy test. Chỉ chạy hai lệnh kiểm tĩnh `pnpm arch:docs:check` và `pnpm arch:check`, rồi đọc kết quả CI trên GitHub.
- Skill đã dùng:
  - `agent-skills:code-review-and-quality`: review 5 trục, gắn mức cho từng phát hiện.
  - `superpowers:verification-before-completion`: mọi kết luận "pass" đều có bằng chứng (CI run, lệnh đã chạy).

## Kết luận

**Có thể merge vào `int/redesign-w8`.**

- Không có lỗi Critical.
- Không làm vỡ dataset v5.
- Không nới gate.

Nhánh sửa đúng C6, N1 và N2 cho mọi ca seat **không** Request, và cho seat có Request một seat. Ba ca số của Owner cho ra đúng 0 / 500 000 / 6 000 000.

Còn hai việc mức Medium, nên làm trên chính nhánh này trước khi int đi tiếp lên dev/main:

- **R1**: phần "đã lưu" được tính theo **Request**, chưa tính theo **seat**. Vì vậy số khác với lượt 01/01 khi Request nhóm có người cấp lỗi, rút hoặc bị thu hồi.
- **T1**: đường "seat có Request ⟹ dùng `next_year_amount_minor`" (lõi của C6) chưa có test nào chạy trên DB thật.

### Bằng chứng kiểm chứng

- CI `Backend CI` run `46639756006` trên `4c1c5f7ac`:
  - Unit 11091/11091 pass.
  - `integration (1..3)`, `integration-inband`, `http-contract`, `e2e-smoke` pass.
  - `quality` đỏ **chỉ** ở `test/gates/capability-graph.gate-spec.ts`, với `core/simulated-invoice-marker.ts (ai-assist only)`. Int cũng đỏ y hệt ở run `46631968656`, nên đây là lỗi kế thừa từ int, không do nhánh này.
- Vì `quality` dừng sớm, `arch:check` và `arch:docs:check` không chạy trong CI. Tôi chạy tại worktree `w8-budget`:
  - `pnpm arch:docs:check`: exit 0, nghĩa là `docs/generated/module-graph.md` khớp sau khi sinh lại.
  - `pnpm arch:check`: "no dependency violations found (3440 modules)".
- Riêng `module-graph.gate-spec.ts` và `extension-wiring` pass trong CI.

## Bảng phát hiện

| #   | Mức    | Nhãn                                       | Vị trí                                                                                                                                                                    | Tóm tắt                                                                                                                                                                                                                                                                                                                           |
| --- | ------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Medium | hiện tại                                   | `budgets/running-uncommitted/running-uncommitted.policy.ts:157-183`; `requests/spend-approval-view/next-year-kept.repo.ts:16-41`                                          | Cộng nguyên `next_year_amount_minor` của **Request** một lần, chỉ cần một seat còn hiệu lực. Lượt 01/01 thì cộng **theo từng seat còn đứng**, và với GROUP_GRANT lấy phần của từng người. Kết quả: Request nhóm có người cấp lỗi, rút hoặc bị thu hồi thì Y+1 bị đếm thừa.                                                        |
| T1  | Medium | hiện tại (lỗ hổng test)                    | `test/integration/budgets/running-uncommitted-next-year.integration-spec.ts` (cả file); không có spec cho `next-year-kept.repo.ts`                                        | Đường chính của C6 (seat có Request, dùng phần đã lưu) chỉ được test bằng mock. Bộ lọc SQL của `NextYearKeptRepo` và việc listener bind trong graph thật chưa được chứng minh red→green trên DB.                                                                                                                                  |
| R2  | Minor  | lý thuyết                                  | `running-uncommitted.policy.ts:157-162` (`keptOfSeat`)                                                                                                                    | Nhánh "đã lưu" bỏ qua ngày cuối của seat: seat có `valid_until`/`expected_end_date` trước 01/01 Y+1 vẫn cộng đủ phần đã lưu. 01/01 (`seatCountsOn`) cho 0, và nếu seat đóng trong Y+1 thì 01/01 chặn ở số tháng tới ngày đóng (`keptAmountOf`).                                                                                   |
| R3  | Minor  | hiện tại (có từ trước, không phải hồi quy) | `requests/spend-approval-view/next-year-budget.service.ts:56-64`                                                                                                          | `exceptRequestIds = kept.requestIds` không gồm chính Request đang xem. Finance mở `latestCheck` của Request **đã cấp** thì seat của nó nằm trong running Y+1 **và** bị trừ lần nữa qua `thisMinor`, nên `remainingAfter` bị trừ hai lần.                                                                                          |
| R4  | Minor  | hiện tại                                   | `running-uncommitted.policy.ts:135-137,147-154`, `:217` (N1/N2 cho năm Y)                                                                                                 | Năm Y nay dừng ở `expected_end_date`. Hợp lý: bỏ được việc tính trùng với Request tiếp tục đang chờ. Nhưng chưa có QĐ ghi điều này (D-10/F7 chỉ nói Y+1, còn QĐ-116af/117i không nói ngày cuối). Seat quá hạn mà chưa thu hồi thì tháng đang chạy không vào running, dù seat-month vẫn tính ngày giữ.                             |
| T2  | Minor  | hiện tại                                   | integration spec `:24`, `:57-58`                                                                                                                                          | Seat chèn với `source 'REQUEST'` mà không có Request hay chuỗi cấp: dòng không thể có thật, chỉ để đi nhánh "không Request". Test năm Y đặt tên "leaves the current year as it was" (trái N1) và assert `>= 1_500_000n` không chốt được gì (số thật ≈ 18 tr). Ngoài ra test lệch ngày 01–04/01 vì `valid_from = Y-01-05 > today`. |
| T3  | Nit    | hiện tại                                   | `running-uncommitted-facts-next-year.service.spec.ts:85`; `core/seat-month-cost.ts:85-87`; `running-uncommitted.policy.ts:15`; `budgets/README.md:71`                     | Comment và tên test cũ, nay trái hành vi sau `7b70809f5`: "keeps the current year as it was: a seat past its expected end" (seat không quá hạn, và N1 có đổi năm Y), "for what a seat will cost in a year to come", "Read only for the year after". README có câu cụt "Seat không Request; seat có Request…".                     |
| A1  | Nit    | —                                          | `core/seat-month-cost.ts:88` và `requests/year-start-commitments/year-start-commitments.policy.ts:72`; `next-year-kept.repo.ts:22-30` và `next-year-budget.repo.ts:26-36` | Hai cặp trùng: `seatLastDay` ≡ `lastDayOfSeat`; điều kiện "phần đã lưu" viết hai lần (`keptOfRequests` và `keptByCostCenter`). Sửa một chỗ mà quên chỗ kia thì hai số lệch nhau.                                                                                                                                                  |
| F1  | FYI    | có từ trước                                | `RunningUncommittedFactsService.periodsOf` (chỉ `K2`)                                                                                                                     | Bảng Y+1 vẫn chưa tính Request `K1` và Request đã duyệt nhưng chưa cấp. Số của Người duyệt chi (`keptByCostCenter`) có tính hai loại này, nên hai số chưa "nói cùng một số" ở các ca đó. Ngoài phạm vi C6.                                                                                                                        |
| F2  | FYI    | lý thuyết (seed)                           | `src/cli/seed/steps/budget-targets.ts:121` (trên int)                                                                                                                     | Seed coi `endInDays` là ngày **loại trừ** (`today + endInDays − 1`), còn code coi `expected_end_date` là ngày cuối **có tính**. v5 không có seat nền nào có `endInDays`, nên hiện không ảnh hưởng.                                                                                                                                |

## Chi tiết theo 6 câu hỏi

### (1) Số học và biên ngày

`seatLastDay(heldUntil, expectedEndOn)`:

- Bằng `min(heldUntil − 1, expectedEndOn)`.
- `heldUntil` là ngày loại trừ (ngày đầu tiên không còn giữ), nên trừ 1.
- `expected_end_date` là ngày cuối có tính.
- Không có cả hai thì trả `null`, tức là tới hết năm.
- Cùng định nghĩa với `lastDayOfSeat` của lượt 01/01.
- Ngày là chuỗi `BusinessDate` `YYYY-MM-DD`, đọc từ cột DATE qua `fromDateColumn` như `validUntil`. So sánh theo chuỗi, nên không có lệch múi giờ.

Ba ca số (đọc code và spec `running-uncommitted-next-year.policy.spec.ts`, cả `K2` lẫn `K1`):

| Ca                 | Cách tính                                          | Kết quả       |
| ------------------ | -------------------------------------------------- | ------------- |
| Hết 09/12/Y        | `lastDay = Y-12-09 < effectiveStart = (Y+1)-01-01` | **0**         |
| Hết 18/01/Y+1      | Tháng 1 → tháng 1 = 1 tháng lịch                   | **500 000**   |
| Không có ngày cuối | 12 tháng                                           | **6 000 000** |

Luật tháng:

- Ca 18/01 cho 500 000 vì code tính trọn tháng lịch, **không chia theo ngày**.
- Cách này khớp với QĐ-104a ("mỗi tháng đã bắt đầu tính một tháng"), với `calendarMonthsIn` khi định giá Request `K2`, và với QĐ-117i.
- Seat-month thật của tháng 1 sẽ chia theo ngày (khoảng 18/31 × giá). Số ước tính cao hơn một chút là chủ ý.
- Không thấy lỗi lệch một ngày.

### (2) Tính trùng

- **Với `NextYearBudgetService`:**
  - `keptByCostCenter` cộng phần đã lưu của các Request khác.
  - Running thì loại `kept.requestIds` (Request có phần đã lưu > 0).
  - Request có phần đã lưu = 0 không bị loại, nhưng nhánh mới cho 0, nên không rơi về "giá × tháng".
  - Kết luận: không tính trùng giữa các Request. Riêng chính Request đang xem thì xem **R3**.
- **Với cam kết `HELD` của Y+1:** `isCountedSeat` loại seat có cam kết `HELD` cùng Cost Center. Trước 01/01 không có cam kết Y+1 (QĐ-109b), nên đây chỉ là chốt chặn.
- **Với `exceptRequestIds`:** loại trước khi xét phần đã lưu (spec có ca này).
- **Request nhiều seat và GROUP_GRANT:** chỉ đếm một lần nhờ `keptCounted`. Nhưng đếm **nguyên** tổng của Request, nên sai khi không phải mọi seat đều còn (xem R1). Ví dụ:
  - Nhóm 3 người, _Dùng lâu dài_, giá 500 000, một người cấp lỗi.
  - Nhánh này: 18 000 000.
  - Lượt 01/01: 2 × 6 000 000 = 12 000 000.
  - Trước khi sửa: 12 000 000.
  - Ca này là hồi quy cục bộ.
  - Nguyên nhân: `group-withdrawal-aftermath`, `grant-settlement` và `group-grant` chỉ gọi `markReleased` trên `access_request_line_amounts`, **không** giảm `access_requests.next_year_amount_minor`.
  - Đề xuất: tính theo seat, giống `keptOf` của `YearStartCommitmentsBatchService`:
    - GROUP_GRANT lấy `access_request_line_amounts` theo (`requestId`, `employeeId`), `held = false`, `budgetYear = Y+1`.
    - Request đơn lấy `next_year_amount_minor`.
    - Bỏ seat có `seatLastDay < 01/01 Y+1`; cách này đóng luôn R2.
- **Cost Center:** phần đã lưu vào Cost Center của **Request**, giống `keptByCostCenter`, đúng ý Owner ("cách 3"). Lượt 01/01 thì dùng Cost Center của phòng đang chịu seat (`bearingDepartmentOf`). Hai bên chỉ lệch khi người giữ seat đã chuyển phòng. Ghi để Owner biết, không coi là lỗi của nhánh.
- **Request _Dùng lâu dài_ duyệt từ năm Y−1 trở về trước:** `budgetYear = year − 1` không khớp, nên rơi về 12 × giá hiện tại. Lượt 01/01 dùng giá lúc duyệt. Chỉ lệch về giá. Hệ thống mới chạy từ 2026, nên ca này hiện là lý thuyết.

### (3) N1 với năm hiện tại

- Kiểm tra ngân sách (`BudgetsReadApi.yearFacts` / `BudgetsApi.yearFacts` → `ofCostCenterYears` → `ofYear`) và bảng ngân sách (`BudgetViewNumbersService` → `totalsWithFlags` → `ofYearWithFlags`) cùng gọi một policy. Hai bên vẫn khớp nhau. RV-1 (`BudgetReviewFiguresService.ofYear`) cũng vậy.
- N1 chỉ có thể làm running **giảm**, nên không tạo số âm mới.
- N1 còn bỏ được một ca tính trùng có thật. Request A hết hạn trong năm có cam kết đã `EXPENSED`, và Request tiếp tục B đang chờ. Trước đây seat của A bị tính tới tháng 12 **và** B lại nằm trong phần chờ chi.
- Điểm còn mở là R4: Owner cần ghi một câu làm rõ QĐ-116af/117i ("dừng ở ngày kết thúc dự kiến"). Ca seat quá hạn mà chưa thu hồi thì thiếu phần tháng đang chạy; số nhỏ, chấp nhận được.

### (4) Ranh giới module

- `NextYearKeptContributions` nằm trong `BudgetsReadFacadeModule`. Chỗ này đúng, vì `RunningUncommittedFactsService` ở đây và worker không nạp `BudgetsModule` (F8 của FIX-B1).
- Listener nằm trong `RequestsWorkFacadeModule`. Module này có trong cả graph API (`RequestsModule`/`RequestsHttpModule`) lẫn graph worker. Module Nest là singleton, nên chỉ `add` một lần; CI integration không ném lỗi "already added". `static binds` đã khai.
- Mục thêm vào `module-graph.gate-spec.ts` là một cặp `Module: token` cụ thể, cùng kiểu với `BudgetsModule: CarriedOverContributions`. Đây là đăng ký hợp đồng đúng cách, **không nới gate**.
- `docs/generated/module-graph.md` (39→41) khớp với `arch:docs:check`. Hai README có cập nhật (xem T3 về câu chữ).
- Khi không ai bind thì nhánh "đã lưu" lặng lẽ rơi về "theo ngày cuối". Hiện mọi graph đều bind, nên chấp nhận được. Chỉ lưu ý rằng nguyên tắc F8 là "không trả số lặng lẽ".

### (5) Test

- Spec của policy và facts phủ đủ ba ca số, N1, N2, đếm một lần cho mỗi Request, Cost Center của phần đã lưu, `exceptRequestIds`, cam kết `HELD`, và năm Y không đọc phần đã lưu.
- Các spec cũ chỉ thêm `new NextYearKeptContributions()` hoặc `expectedEndOn: null`. **Không có assertion nào bị nới.**
- Thiếu (T1):
  - Một integration tạo Request `K2` đã duyệt, có `next_year_amount_minor`, seat cấp qua chuỗi thật. Kỳ vọng `ofYear(Y+1)` = phần đã lưu, và `NextYearBudgetService` không trừ hai lần.
  - Một ca nhóm có một người cấp lỗi (R1).
- Integration hiện có thì yếu và không thật (T2).
- Không có bằng chứng red→green trong commit message. CI xanh chỉ chứng minh green.

### (6) Dataset demo v5

- Seat nền v5 không có `endInDays`, nên `expected_end_date` rỗng. Running Y+1 của seat nền vẫn là seat × 12, khớp D-45 (`nextYearBaselineAmount`).
- Seat Request đổi từ 12 × giá sang phần đã lưu, nhỏ hơn hoặc bằng. Năm Y thì N1 chỉ làm giảm.
- Vì vậy FIN/ITO Y+1 không âm thêm, và DES/FIN năm Y không âm thêm.
- Request nhóm của v5 (G02, G03) còn đang chờ, nên lúc seed không chạm R1. Nếu buổi demo duyệt G03 rồi cấp cả hai người thì cũng không chạm R1.

## Việc nên làm (theo thứ tự)

1. **R1 + R2** (một commit nhỏ):
   - Tính phần đã lưu **theo seat**:
     - GROUP_GRANT: phần của từng người.
     - Request đơn: số của Request.
     - Bỏ seat có `seatLastDay < 01/01 Y+1`.
   - Nên để `next-year-kept.repo.ts` trả map theo (`requestId`, `employeeId`).
   - Spec Prove-It: nhóm 3 người, một người cấp lỗi, Y+1 = 2 phần.
2. **T1**: integration cho đường có Request (ENG 2027 kiểu C6) và cho `NextYearBudgetService`.
3. **R3**: thêm id của chính các Request đang xem vào `exceptRequestIds`. Sửa một dòng.
4. **T2/T3/A1**: sửa tên test, comment và câu README. Có thể dùng chung điều kiện "phần đã lưu" giữa hai repo.
5. **R4**: Owner ghi QĐ làm rõ "running năm Y dừng ở ngày kết thúc dự kiến" (`docs-sync-check`).
