# Review sâu độc lập: `fix/w8-budget-next-year` (C6 cách 3 + N1/N2 + R1–R4)

- Skill đã đọc/dùng:
  - `agent-skills:code-review-and-quality` (quy trình): review 5 trục, mỗi phát hiện có mức và nhãn.
  - `superpowers:verification-before-completion`: mọi kết luận "pass/fail" dưới đây có lệnh đã chạy trong lượt này.
  - Không có skill chuyên đề "budget". Phần nghiệp vụ đối chiếu `QĐ-104a`, `QĐ-103r`, `QĐ-109a`, `QĐ-116af`, `QĐ-117i` và `DECISIONS.md` ("cách 3", N1).
- Phạm vi: `git diff origin/dev...HEAD` tại `D:/FPT/FALL2026/Code/w8-budget`, HEAD `0ea1407cd` (đã merge `origin/dev`). Có 31 file, +1346/−89. Đã đọc mọi dòng thay đổi.
- Cách làm: chỉ đọc code. Chạy unit, gate và kiểm tĩnh. Không chạy integration hay Docker. Không sửa code, không commit.

## Kết luận

**Chưa nên đưa lên `dev`: còn 1 việc mức Medium phải sửa. Không có lỗi Critical.**

- **Bảng ngân sách Y+1 và lượt 01/01 nay nói cùng một số** cho mọi seat `K2` có Request đã cấp: Request đơn, nhóm, seat hết trước 01/01, seat hết trong Y+1, seat không ngày cuối, đổi người giữ.
  - Các ca số của Owner đều đúng: 0 / 500.000 / 6.000.000.
  - Nhóm 3 người, 1 người cấp lỗi: 12.000.000.
- **Số Y+1 mà Người duyệt chi đọc** (`nextYearBudget` của `GET /access-requests/{id}/budget-check` và của hàng chờ duyệt chi) **vẫn tính theo Request** (`next_year_amount_minor`). Số này vẫn khác bảng ngân sách và khác lượt 01/01 ở chính các ca R1 (**B1**). Yêu cầu "kiểm tra ngân sách và bảng ngân sách cho cùng một số Y+1" vì vậy chưa đạt.
- Hai lo ngại quy trình của điều phối:
  - (a) Helper tắt trigger: không làm test chứng minh điều sai, nhưng có dựng trạng thái mà API không tạo được (**T1**).
  - (b) Test N1 bị xóa: tiền đề của test sai, code đúng. N1 năm hiện tại vẫn có unit test đỏ khi bỏ thay đổi, tôi đã chạy mutation để kiểm (**T2**).

### Bằng chứng kiểm chứng (chạy trong lượt này)

| Lệnh                                                                                                                                                                                                                                    | Kết quả                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CI=true pnpm jest --maxWorkers=2` trên `seat-month-cost`, `running-uncommitted/`, `budget-view/`, `review/budget-review-figures`, `requests/spend-approval-view/`, `requests/year-start-commitments/`                                  | 33 suite, 252/252 pass                                                                                                                                    |
| `pnpm jest --config ./test/config/jest.gates.cjs --maxWorkers=2`                                                                                                                                                                        | 19 suite, 371/371 pass (có `extension-wiring`, `module-graph`, `test-size`)                                                                               |
| `pnpm typecheck`                                                                                                                                                                                                                        | exit 0                                                                                                                                                    |
| `pnpm arch:check`                                                                                                                                                                                                                       | "no dependency violations found (3449 modules)"                                                                                                           |
| `pnpm arch:docs:check`                                                                                                                                                                                                                  | exit 0                                                                                                                                                    |
| `eslint` + `prettier --check` trên các file `.ts`/README đổi                                                                                                                                                                            | sạch                                                                                                                                                      |
| `git diff` tìm `.only`/`.skip`/`fit`/`xit`                                                                                                                                                                                              | không có                                                                                                                                                  |
| CI `Backend CI` run `46678116527` trên `0ea1407cd`                                                                                                                                                                                      | mọi job xanh: quality 11149 unit, integration (1)(2)(3), inband, http-contract, e2e-smoke. File `running-uncommitted-next-year.integration-spec.ts` PASS. |
| CI run `46673298830` trên `e02ee3687` (trước khi xóa test)                                                                                                                                                                              | đỏ đúng một ca: "N1: this year…", `Expected: 600000n, Received: 0n`                                                                                       |
| Mutation (scratchpad, không đụng repo): `jest.mock` cho `seatLastDay` bỏ `expectedEndOn` (= hành vi của `origin/dev`), chạy lại `running-uncommitted-next-year.policy.spec.ts` và `running-uncommitted-facts-next-year.service.spec.ts` | 11/24 đỏ. Có cả 3 ca N1 năm hiện tại ở `policy.spec.ts:170,181,192`. Ca K1 năm hiện tại `:239` vẫn xanh, tức là không phân biệt được.                     |
| Line ending README                                                                                                                                                                                                                      | `budgets/README.md`: 206 CR ở cả `dev` lẫn HEAD (CRLF giữ nguyên), numstat 1/1. `requests/README.md`: 0 CR cả hai bên, +1 dòng.                           |

## Bảng độ phủ (truy vết end-to-end)

Đường đi:

- **Bảng ngân sách** = `BudgetTableViewService` → `BudgetViewNumbersService.totals` → `RunningUncommittedFactsService.totalsWithFlags` → `ofYearWithFlags` → policy.
- **Kiểm tra ngân sách lúc gửi/quyết** = `BudgetCheckService.computeOn`. Hàm này chỉ đọc **năm `budgetYear`** (năm Y), qua `BudgetsApi/BudgetsReadApi.yearFacts` → `ofCostCenterYears` → cùng policy. Số Y+1 của màn kiểm tra là `NextYearBudgetService` (`budget-check-view.service.ts:56`, `spend-approval-queue-facts.service.ts:50`, `spend-approval-sources.service.ts:47`).
- **Lượt 01/01** = `YearStartCommitmentsBatchService.judgeAll` → `yearStartAmountOf`.

Giá 500.000/tháng. Ngày làm việc 01/12/Y, run tháng 11 đã ghi.

| #   | Ca                                                                                                   | Bảng ngân sách (Y+1)                                  | Lượt 01/01                                                                           | Người duyệt chi Y+1            | Bằng chứng                                                                     |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------ | ------------------------------------------------------------------------------ |
| 1   | Seat không Request, hết 09/12/Y                                                                      | 0 (năm Y vẫn tính tháng 12 = 500.000)                 | không có khoản (`QĐ-109a`)                                                           | 0                              | `policy.spec.ts:53,78`, `facts…spec.ts:236,248`; mutation đỏ                   |
| 2   | Seat không Request, hết 18/01/Y+1                                                                    | 500.000                                               | —                                                                                    | 500.000                        | như trên                                                                       |
| 3   | Seat không Request, không ngày cuối                                                                  | 6.000.000                                             | —                                                                                    | 6.000.000                      | `policy.spec.ts:64`                                                            |
| 4   | Request đơn _Dùng lâu dài_, duyệt năm Y                                                              | 6.000.000 (`keptNumberOf` → `keptAmountOf`)           | 6.000.000                                                                            | 6.000.000 (`keptByCostCenter`) | `year-start-kept-seats.service.spec.ts` "keeps the number of a single request" |
| 5   | Request có thời hạn, hết 18/01/Y+1, đã lưu 500.000                                                   | 500.000                                               | 500.000                                                                              | 500.000                        | trace: `termLimited`, `closes = null` ⟹ `savedMinor`                           |
| 6   | Request seat hết 09/12/Y (đã lưu 0 hoặc null)                                                        | 0: `seatCountsOn` = false, hoặc rơi về theo ngày cuối | 0 (`NO_SEAT`)                                                                        | 0                              | `kept-seats.spec` "holds nothing… a-end/a-close"                               |
| 7   | Seat đóng giữa Y+1 (`valid_until` 01/04)                                                             | 1.500.000 (3 tháng giá lúc duyệt)                     | 1.500.000                                                                            | **6.000.000** (cả Request)     | `kept-seats.spec` "closes 31/03"; **B1**                                       |
| 8   | Nhóm 3 người, _Dùng lâu dài_, 1 cấp lỗi (hoặc rút sau duyệt, hoặc bị thu hồi)                        | **12.000.000**                                        | **12.000.000**                                                                       | **18.000.000**                 | `kept-seats.spec` Prove-It; integration `:127` (2 × 4,8 tr); **B1**            |
| 9   | Nhiều seat                                                                                           | mỗi seat đứng lấy phần của nó                         | như vậy (cộng `keptAmountOf` từng seat)                                              | cả Request                     | trace `yearStartAmountOf`                                                      |
| 10  | Người giữ đã chuyển phòng (seat cá nhân)                                                             | Cost Center của Request                               | phòng của Request (`bearingDepartmentOf`, seat cá nhân `departmentId = null`) ⟹ khớp | Cost Center của Request        | trace `batch.service.ts:255-275`; lệch hiếm ở **M3**                           |
| 11  | Request đã có cam kết `HELD` Y+1                                                                     | 0 nếu cùng Cost Center với người giữ                  | bỏ qua (`withoutCommitment`)                                                         | —                              | `policy.spec.ts` "counts nothing once…"; lệch Cost Center: **M2** (lý thuyết)  |
| 12  | `exceptRequestIds` gồm Request đang xem (R3)                                                         | —                                                     | —                                                                                    | không trừ hai lần              | `next-year-budget-except.service.spec.ts` (đỏ nếu bỏ dòng `:64`)               |
| 13  | K1 không Request (N2)                                                                                | theo ngày cuối, cả Y và Y+1                           | —                                                                                    | như bảng                       | `policy.spec.ts:230,234`; ca năm Y `:239` không phân biệt được (**T2**)        |
| 14  | K1 **có** Request; Request đã duyệt chưa cấp; Request tiếp tục đã áp mà record mới bắt đầu trong Y+1 | **0**                                                 | có khoản                                                                             | có (cả Request)                | có từ trước (**M1**)                                                           |
| 15  | N1 năm Y: seat có cam kết `HELD` cùng Cost Center                                                    | không vào chi phí đang chạy (đúng `QĐ-116af`)         | —                                                                                    | —                              | đây là lý do ca integration bị xóa ra 0 (**T2**)                               |

## Bảng phát hiện

| #   | Mức        | Nhãn                             | Vị trí                                                                                                               | Tóm tắt                                                                                                                                                                                                                                                                                                                                                             |
| --- | ---------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | **Medium** | hiện tại                         | `requests/spend-approval-view/next-year-budget.service.ts:54-65`; `next-year-budget.repo.ts:20-49`                   | Số Y+1 của Người duyệt chi vẫn cộng nguyên `access_requests.next_year_amount_minor` của Request khác. Request đó bị loại hẳn khỏi chi phí đang chạy, nên quy tắc theo từng seat của nhánh không chạm tới màn này. Kết quả: R1 vẫn còn ở đây, và số này khác bảng ngân sách và khác lượt 01/01.                                                                      |
| M1  | Minor      | có từ trước (không phải hồi quy) | `running-uncommitted-facts.service.ts:57,201-223` (`getSeatsInForceOn` chỉ đọc `K2`, chỉ seat đang hiệu lực hôm nay) | Bảng Y+1 thiếu ba thứ: Request `K1`, Request đã duyệt chưa cấp, và Request tiếp tục đã áp mà record mới bắt đầu trong Y+1. Lượt 01/01 có khoản cho cả ba, Người duyệt chi cũng tính cả ba.                                                                                                                                                                          |
| M2  | Minor      | lý thuyết                        | `running-uncommitted.policy.ts:83-92` + `:169-176`                                                                   | Nhánh "đã lưu" cộng vào Cost Center của **Request**. Nhưng chốt `HELD` lại so với Cost Center của **người giữ**. Nếu có cam kết `HELD` Y+1 mà người giữ đã chuyển phòng thì bị đếm hai lần. Trước 01/01 không tạo được cam kết Y+1 (`checkHoldable` chỉ nhận năm hiện tại, `commitment.service.ts:271`), nên hiện không có đường tới.                               |
| M3  | Minor      | hiện tại (hiếm)                  | `year-start-kept-seats.service.ts:44,61` và `year-start-commitments-batch.service.ts:255-275`                        | Phần đã lưu vào `request.costCenterId` (lưu lúc duyệt). Lượt 01/01 thì dùng Cost Center **đang dùng** của phòng chịu seat. Hai bên lệch ở hai ca: tài khoản dịch vụ đã bàn giao sang phòng khác (`owningDepartmentId`), hoặc phòng đổi Cost Center trong năm.                                                                                                       |
| T1  | Minor      | hiện tại (chất lượng test)       | `test/integration/budgets/running-uncommitted-next-year.integration-spec.ts:115-125`, các ca `:157`, `:176`          | `seatOf` tắt **mọi** trigger người dùng của `license_assignments` để sửa `expected_end_date`. Ca `:176` vì vậy dựng được trạng thái API không tạo ra: seat của Request 9 tháng có ngày cuối `NULL`, và seat của nhân viên chính thức duyệt 15/11 có ngày cuối 25/11. Phép tính được kiểm vẫn là đường có thật (dữ liệu bản cũ), nên test không chứng minh điều sai. |
| T2  | Minor      | hiện tại (độ phủ)                | ca đã xóa ở `0ea1407cd`; `policy.spec.ts:239`                                                                        | Tiền đề của ca bị xóa sai, code đúng. N1 năm Y có 3 unit test đỏ khi bỏ thay đổi (mutation đã chạy), nhưng không còn integration nào cho N1 năm Y. Ca K1 năm Y (`:239`, hết 31/12) xanh cả khi có lẫn khi không có thay đổi.                                                                                                                                        |
| N1  | Nit        | hiện tại (hiếm)                  | `next-year-budget.service.ts:64`                                                                                     | R3 loại **mọi** Request trong trang (hàng chờ) khỏi chi phí đang chạy. Hàng chờ chỉ có bước chi đang mở, nên gần như vô hại. Riêng Request nhóm đã cấp một phần mà còn bước chi mở: seat đã cấp của nó biến khỏi số "còn lại" của các Request khác cùng trang.                                                                                                      |
| N2  | Nit        | —                                | `running-uncommitted.policy.ts:171`                                                                                  | `seat.costCenterId === null` kiểm hai lần (`isCountedSeat` đã kiểm).                                                                                                                                                                                                                                                                                                |
| F1  | FYI        | —                                | `budgets.extension-points.ts:132-149`                                                                                | Không ai bind `NextYearKeptContributions` ⟹ lặng lẽ tính theo ngày cuối. API (`RequestsHttpModule` → `RequestsWorkFacadeModule`) và worker đều bind. CLI graph không đọc Y+1. Chấp nhận được.                                                                                                                                                                       |

### Chi tiết và cách sửa

**B1 — Medium.** Kích hoạt: Finance hoặc Người duyệt chi mở `GET /access-requests/{id}/budget-check` (hoặc hàng chờ duyệt chi) của một Request Y+1 trong Cost Center có Request khác đã cấp. Cost Center đó có một trong ba ca sau:

- Request nhóm có người cấp lỗi, rút sau duyệt, hoặc bị thu hồi.
  - `group-spend-hold.service.ts:59-70` chỉ ghi `next_year_amount_minor` lúc duyệt.
  - `grant-settlement.service.ts:173` chỉ `markReleased` dòng của người, không giảm số của Request.
- Seat bị thu hồi trước 01/01 trong khi Request vẫn `COMPLETED`.
- Seat có `valid_until` trong Y+1.

Ví dụ ca #8: `keptByOthers` = 18.000.000, bảng ngân sách và lượt 01/01 = 12.000.000. Màn Người duyệt chi báo _còn lại_ thấp hơn thật 6 triệu, có thể bật cảnh báo mềm sai. Không chặn duyệt, không chạm tiền.

Còn một ca cùng gốc, có từ trước nhưng chưa đóng. Request tiếp tục R2 đã áp và record mới đang hiệu lực. Seat được gán `requestId` = R1 (`assignment-chain.repo.ts:50-61`, SM1-01). R2 nằm trong `kept.requestIds`, còn seat thì vẫn vào chi phí đang chạy theo R1, nên bị đếm hai lần. Cách đếm này đã có trước nhánh; nhánh chỉ làm phần thừa nhỏ đi: trước là 12 tháng, nay là số tháng tới ngày cuối.

Sửa (đề xuất A, nhỏ nhất, cùng một luật với 01/01):

1. `NextYearBudgetRepo.keptByCostCenter` chỉ cộng phần **chưa thành seat đang đứng**:
   - Request `AWAITING_EXECUTION`/`EXECUTING` chưa có seat cấp.
   - Với nhóm: dòng `access_request_line_amounts` năm `year`, `held = false`, của người chưa có seat đang hiệu lực (cùng điều kiện với `unclaimedSeatsOf` của lượt 01/01).
2. `NextYearBudgetService.of`: chỉ truyền `exceptRequestIds: subjects.map(s => s.requestId)`, **bỏ** `kept.requestIds`. Seat đã cấp của Request khác khi đó được tính theo từng seat qua `NextYearKeptContributions`, giống hệt bảng ngân sách.
3. `thisMinor` của Request đang xem (đã cấp) cũng nên lấy theo seat. Gọi `YearStartKeptSeatsService.keptOfSeats` cho các seat của nó, rồi cộng phần chưa cấp.
4. Spec Prove-It: nhóm 3 × 6 tr có 1 cấp lỗi, Request khác cùng Cost Center đọc số Y+1 ⟹ `remaining` = duyệt − 12 tr (hiện tại là − 18 tr). Thêm một integration ở `test/integration/requests/` qua route thật.

Đề xuất B (gọn hơn nhưng rộng hơn): dùng dry run của lượt 01/01 (`YearStartCarriedOverService`, đã có cho `QĐ-111ac`) làm phần "của Request" theo Cost Center, cộng chi phí đang chạy của seat **không** Request. Cách này đóng luôn M1 và M3 cho màn Người duyệt chi.

**M1 — Minor, có từ trước.** Bảng Y+1 = `committed + spent + pending + running`. Running chỉ có seat `K2` đang hiệu lực hôm nay. Trong khi đó lượt 01/01 có khoản cho cả `K1` lẫn `K2` (`YEAR_START_PLAN_KINDS`), cho người chưa cấp (`unclaimedSeatsOf`) và cho record tiếp tục bắt đầu sau 01/01 (`renewalSuccessors`).

Ví dụ: R1 hết 15/01/Y+1, R2 duyệt 20/12/Y tới 15/07/Y+1.

- Bảng Y+1 = 500.000 (tháng 1 của R1).
- Lượt 01/01 = phần của R2, khoảng 3,5 tr.

Sửa: đi chung với đề xuất B của B1, hoặc ghi vào danh sách Prompt 4+6 nếu Owner chấp nhận bảng Y+1 chỉ có seat đang chạy.

**M2 — Minor, lý thuyết.** Sửa một dòng trong `accumulateSeats`: khi `kept !== undefined`, bỏ qua seat nếu `commitmentByRequest.get(seat.requestId)?.state === 'HELD'`, không xét Cost Center. Chốt chặn khi đó đúng với Cost Center mà phần đã lưu được cộng vào.

**M3 — Minor, hiện tại (hiếm).** Có hai cách:

- Owner chốt "cách 3 = Cost Center của Request", và ghi rõ là khác lượt 01/01 ở ca tài khoản dịch vụ đã bàn giao hoặc phòng đổi Cost Center.
- Hoặc `YearStartKeptSeatsService` tính Cost Center như 01/01: phòng chịu = `owningDepartmentId` của seat dịch vụ, nếu không thì `request.departmentId`; rồi `organization.getUnitCostCenterIds`. Khi đó cần đổi kỳ vọng ca "counts it in the Cost Center it was kept in".

**T1 — Minor (quy trình a).**

- **Guard bị bỏ qua.** `license_assignments_expected_end_is_final` (`20261203000300…/migration.sql:86-90`) chặn đổi `expected_end_date` khi giá trị cũ khác NULL, trừ lúc cấp và rút ngắn. `DISABLE TRIGGER USER` còn tắt luôn `license_assignments_immutable`, `license_assignments_rules` (nhà thầu phải có ngày cuối) và `license_assignments_capacity_*`.
- **Đường API thật tới seat có ngày cuối như trong test:**
  - Ngày cuối có thật khi Request có _Thời gian dùng_ (đặt lúc cấp, `assignment.service.ts:622-628`).
  - Ngày cuối cắt ở ngày hết hợp đồng của nhà thầu/thực tập (`QĐ-104a`), đặt riêng cho từng người của nhóm. Đây là đường thật cho 25/11/Y và 18/01/Y+1.
  - Ngày cuối `NULL` chỉ có thật với Request _Dùng lâu dài_. Với Request 9 tháng thì **không có đường nào** (guard chặn).
  - "Request không lưu số năm sau" chỉ có với dữ liệu bản cũ. Server demo có ca này thật, ví dụ seat `c1dcc0af…`.
- **Kết luận:** đường tính được kiểm (không có số đã lưu ⟹ theo tháng tới ngày cuối) là đường có thật, nên test không chứng minh điều sai. Nhưng ca `:176` lấy tiền đề từ trạng thái không có thật. Ca `:157` gọi `seatOf` với 14/08/Y+1; nhiều khả năng đúng bằng ngày cuối app đã đặt, tức là câu `UPDATE` không đổi gì.
- **Sửa:**
  - Dựng ba người bằng API: hai nhà thầu có ngày hết hợp đồng 25/11/Y và 18/01/Y+1, và một Request nhóm _Dùng lâu dài_ riêng cho ca "không ngày cuối".
  - Chỉ giữ lệnh tắt trigger trên `access_request_line_amounts` (mô phỏng bản cũ), kèm comment.
  - Bỏ `seatOf` ở `:157` nếu nó không đổi gì.

**T2 — Minor (quy trình b).**

- **Vì sao test ra 0.** Ca bị xóa dùng `grantedGroup` (Request nhóm 9 tháng, duyệt chi 15/11). Lúc duyệt, `group-spend-hold` giữ một cam kết `HELD` năm Y, ở Cost Center của phòng. Người giữ cùng phòng nên `isUncommittedSeat` trả false (`policy.ts:83-92`). Seat **không bao giờ** vào chi phí đang chạy năm Y, dù có ngày cuối hay không. Vậy `open − after = 0 − 0 = 0` là đúng `QĐ-116af`: chi phí đang chạy chỉ gồm seat **không có cam kết**.
- **Tiền đề "seat có cam kết `HELD` mất tháng 12 khi có ngày cuối 25/11" là sai.** Coder chẩn đoán đúng (commit message nói đúng lý do). Code không sai.
- **Độ phủ hiện tại:** `policy.spec.ts:170,181,192` đỏ khi bỏ thay đổi. Tôi đã chạy mutation `seatLastDay` bỏ `expectedEndOn`. Ba ca này phủ seat Request có cam kết `EXPENSED` và seat không Request.
- **Còn thiếu:**
  - Integration cho N1 năm Y với tiền đề đúng: seat không có cam kết `HELD`. Ví dụ seat nền có `expectedEndDate` qua import nền, nếu DTO nhận trường này (`assignment.dto.ts:41`). Hoặc seat Request ngắn hạn có cam kết đã `EXPENSED` (ca C7 của điều tra).
  - Ca K1 năm Y phân biệt được, ví dụ hôm nay 01/10, hết 15/11 ⟹ 2 tháng, không có thay đổi thì ra 3.

**N1 — Nit.** Nếu sửa B1 theo đề xuất A thì việc này tự hết. Nếu không: chỉ loại chính subject khỏi chi phí đang chạy khi tính số của subject đó, tức là tính chi phí đang chạy cho từng subject đã cấp, thay vì loại cả trang.

## Kiểm từng mục được giao

**1. Caller của hàm đổi.**

- `RunningUncommittedFactsService.ofYear/ofYearWithFlags/totals/totalsWithFlags/ofCostCenterYears` có các nơi gọi sau, và cùng nhận số mới:
  - `BudgetViewNumbersService:45`
  - `BudgetsReadApi:29,47,62`
  - `BudgetsApi:59`
  - `BudgetReviewFiguresService:99` (RV-1, năm Y: N1 làm dự kiến cuối năm nhỏ đi, nên sàn của _Trả lại_ thấp hơn; khớp Owner N1)
  - `NextYearBudgetService:63`
  - AI `analysis-facts.service` qua `yearFacts`
- `seatLastDay` ở `core` là định nghĩa duy nhất. `lastDayOfSeat` của 01/01 gọi lại nó.
- Phần refactor của `year-start-commitments-batch.service.ts` (`approvalPriceOfRequest`, `seatApprovalPrice`, `keptNumberOf`, `keptLinesOfGroups`, `isStalePerpetualGroup`) tương đương từng nhánh với code cũ. Spec batch/flags/currency/k1-annual đều pass.
- `candidatesOfRequests` dùng đúng bộ lọc của `batchAfter`.

**2. Extension point.**

- `NextYearKeptContributions` nằm ở `BudgetsReadFacadeModule`, cùng chỗ với `RunningUncommittedFactsService`.
- `NextYearKeptListener` và `YearStartCommitmentsRepo` được chuyển sang `RequestsWorkFacadeModule`. Module này có trong cả API lẫn worker, và Nest chỉ tạo một instance nên chỉ `add` một lần.
- `static binds` đã khai. Gate `extension-wiring` pass.
- Mục mới trong `module-graph.gate-spec.ts` là một cặp `Module: token` cụ thể, không nới gate. `module-graph.md` 39→42 khớp `arch:docs:check`.

**3. Assertion.**

- Spec cũ chỉ thêm `new NextYearKeptContributions()` hoặc `expectedEndOn: null`.
- Không có assertion nào bị nới. Không có `.skip`/`.only`.

**4. README.**

- `budgets/README.md` giữ CRLF, đổi đúng 1 dòng.
- `requests/README.md` thêm 1 dòng.

**5. Hiệu năng.**

- Mỗi lần tính Y+1 thêm 2–3 câu đọc (`candidatesOfRequests`, `keptNextYearOfLines`, có thể có `keptPerpetualLines`), không có N+1.
- Khi gọi không có `tx`, mỗi lần mở một transaction riêng (`runner.run`) để đọc. Chấp nhận được.

## Việc nên làm (theo thứ tự)

1. **B1** (Medium): cho số Y+1 của Người duyệt chi dùng cùng luật theo seat, theo đề xuất A hoặc B. Kèm spec Prove-It nhóm 18 tr → 12 tr và một integration qua route `budget-check`.
2. **T2 + T1**:
   - Thêm integration N1 năm Y với tiền đề đúng (seat không có cam kết `HELD`).
   - Dựng các ngày cuối bằng nhà thầu và Request _Dùng lâu dài_ thay cho việc tắt trigger trên `license_assignments`.
   - Sửa ca K1 năm Y cho phân biệt được.
3. **M2**: chốt `HELD` theo Request ở nhánh "đã lưu" (1 dòng).
4. **M3, M1**: Owner chọn. Có thể ghi vào Prompt 4+6 nếu không làm trong đợt 8.
5. **N1, N2**: dọn khi sửa B1.
