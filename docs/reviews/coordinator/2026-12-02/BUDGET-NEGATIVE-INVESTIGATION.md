# Điều tra: FE hiện _Còn lại_ âm trên server demo (01/12/2026)

> Skill đã đọc/dùng: `superpowers:systematic-debugging` (quy trình: bằng chứng → nguyên nhân gốc trước khi đề xuất sửa), `superpowers:verification-before-completion` (mọi con số dưới đây lấy từ SQL chạy thật trên server, đối chiếu tay với code). Không có skill chuyên đề "budget"; phần đối chiếu nghiệp vụ dùng sổ `Docs/Decisions/project-decisions.md`.
>
> Phạm vi: chỉ đọc. Server `13.70.1.20`, container `slm-postgres`, mọi câu SQL chạy với `default_transaction_read_only=on`, chỉ `SELECT`. Code đọc ở `BE-dev-software-license-management` nhánh `dev` @ `45cf66fc` (= `7deb4c24` + docs; `git diff 7deb4c24 45cf66fce -- src` rỗng). Seed v5 đọc bằng `git show origin/feat/w8-seed:…` (`06288921e`). Ngày nghiệp vụ trên server: **2026-12-01** (Asia/Ho_Chi_Minh).

## 1. Kết luận ngắn

- **Năm 2026 có 4 Cost Center âm**: `CC-BOD`, `CC-DES`, `CC-FIN`, `CC-SAL`; thêm `CC-MKT` âm ở mức _còn lại số cơ sở_ (`remainingBase`) nhưng dương khi tính dự phòng. **Năm 2027 có `CC-ENG` âm** (−9,6 triệu).
- **2026: không phải lỗi code.** Thứ đẩy âm là chi phí seat `K2` nền (`BASELINE`, không có Request), tức seat-ngày 19–30/11 đã ghi thực chi và tháng 12 là _chi phí đang chạy không có cam kết_. Hai khoản này không qua kiểm tra ngân sách, đúng thiết kế (`QĐ-109a`, `QĐ-116af`, `QĐ-117i`, `QĐ-103r`/`QĐ-104c`). Ngân sách các phòng lại nhỏ do seed:
  - DES, SAL, MKT được cố ý đặt sát (280–290 nghìn) để demo kiểm tra Request.
  - BOD, FIN được seed ngày 19/11 tính từ mô hình cũ chưa có chi phí seat nền, vì chi phí đang chạy chỉ vào seed từ W3 #97 ngày 28/11.
  - SAL còn có thêm một hóa đơn ngoài quy trình 400.000 do seed cố ý ghi (D-16).
- **2027 (`CC-ENG`): có một lỗi code (lớp b).** `RunningUncommittedFacts` cho năm Y+1 tính trọn 12 tháng cho mọi seat Request không có cam kết năm sau. Nó bỏ qua ngày kết thúc của quyền (`expected_end_date`) và phần năm sau đã lưu lúc duyệt (`next_year_amount_minor`). Kết quả: 10 seat có thời hạn kết thúc trong 12/2026 hoặc 01/2027 bị tính thêm 45,48 triệu vào 2027. Sửa xong thì ENG 2027 thành **+35,88 triệu**.
- **Không thấy** đếm trùng held/spent, pending đếm hai lần, sai năm hay sai dấu. Đã kiểm khớp `applied_minor` của cam kết với seat-month charge và hóa đơn của nó.

## 2. Tái tạo số liệu (Task 1)

Công thức theo `budget-view.mapper.ts:41-65`:

- `used = committed + spent + pendingSpend + runningUncommitted`
- `remaining = total + adjustment − used`
- `remainingBase = base + adjustment − used`

FE hiện `remaining` = `remainingWithReserve` (`budget-table-view.service.ts:35`).

SQL tương đương:

- **pairs/version/adjustment**: chép nguyên `figuresQuery` (`budget-view.repo.ts:23-66`). Không có `budget_adjustments` nào, nên adjustment = 0 ở mọi dòng.
- **held**: `Σ(amount − released − applied)` của cam kết `HELD`, kể cả cam kết chưa gắn version (`commitment.repo.ts:544-572`, `includeUnattached = true`).
- **spent**: `InvoiceRepo.spentOf` (`invoice.repo.ts:245-286`), gồm hóa đơn không phân bổ, `invoice_allocations` COST_CENTER, `license_lot_charges` và `seat_month_charges` có CC. Hai bảng `invoice_allocations` và `license_lot_charges` hiện đang rỗng.
- **pending**: chép nguyên `BudgetCheckRepo.queryPending` (`budget-check.repo.ts:218-264`).
- **runningUncommitted**: viết lại bằng SQL theo `running-uncommitted.policy.ts` và `running-uncommitted-facts.service.ts`:
  - Seat `K2` đang hiệu lực hôm nay. Ngày bắt đầu là `granted_on ?? valid_from`; Request chưa cấp thì loại.
  - Request lấy từ chuỗi `provisioning_tasks` GRANT COMPLETED.
  - CC lấy theo placement hôm nay → phòng → CC `ACTIVE` (SERVICE thì theo phòng sở hữu).
  - Kỳ thuê bao: chỉ `ACTIVE` + `TERM` + plan `K2`. Giá = dòng thuê bao phục vụ plan, hoặc giá kỳ khi kỳ không có dòng nào.
  - Đếm các tháng lịch từ `max(heldFrom, start kỳ, 01/01)` tới `valid_until−1` (mặc định 31/12) **chưa có** `seat_month_runs`.
  - Loại seat có cam kết `HELD` cùng CC trong năm.
  - Kiểm tra seat `K1` không Request: hôm nay chỉ có 3 seat `K5`, nên phần `K1` = 0.
  - **Xấp xỉ**: không chạy hàm TS thật. Đối chiếu tay BOD 2026 = tổng giá tháng 12 của 15 seat = 10.963.332, khớp từng đồng.

### 2.1 Bảng theo (Cost Center, năm), đơn vị đồng

| CC     | Năm  |          base |     reserve | adj | committed (held) |     spent |   pending |          running |   **remaining** | **remainingBase** |
| ------ | ---- | ------------: | ----------: | --: | ---------------: | --------: | --------: | ---------------: | --------------: | ----------------: |
| CC-BOD | 2026 |     5.000.000 |     500.000 |   0 |          633.334 | 4.385.332 | 3.666.667 |       10.963.332 | **−14.148.665** |   **−14.648.665** |
| CC-DES | 2026 |       280.000 |      28.000 |   0 |                0 | 2.042.500 |         0 |        4.450.000 |  **−6.184.500** |    **−6.212.500** |
| CC-ENG | 2026 |   170.000.000 |  17.000.000 |   0 |       16.914.667 | 3.777.723 | 3.180.000 |        7.113.334 |     156.014.276 |       139.014.276 |
| CC-FIN | 2026 |       600.000 |     360.000 |   0 |                0 |   318.667 |   720.000 |          796.667 |    **−875.334** |    **−1.235.334** |
| CC-ITO | 2026 |    33.000.000 |   3.300.000 |   0 |        5.000.000 | 1.240.000 |   560.000 |        2.165.000 |      27.335.000 |        24.035.000 |
| CC-LGL | 2026 | — (NO_BUDGET) |           — |   — |                0 |   240.000 |         0 |          600.000 |            null |              null |
| CC-MKT | 2026 |       240.000 |      24.000 |   0 |          250.000 |         0 |         0 |                0 |          14.000 |       **−10.000** |
| CC-SAL | 2026 |       290.000 |      29.000 |   0 |                0 | 1.288.000 |         0 |        2.010.000 |  **−2.979.000** |    **−3.008.000** |
| CC-ENG | 2027 |   112.000.000 |  11.200.000 |   0 |                0 |         0 |         0 |      132.800.004 |  **−9.600.004** |   **−20.800.004** |
| CC-ENG | 2029 | 1.000.000.000 | 100.000.000 |   0 |                0 |         0 |         0 | 0 (ngoài Y, Y+1) |   1.100.000.000 |     1.000.000.000 |

Thẻ tổng năm 2026 (`summary`): tổng ngân sách 230.651.000 − đã dùng 72.315.223 = còn **158.335.777**, `overBudgetCount = 4`. LGL không có ngân sách nhưng 840.000 của nó vẫn vào tổng đã dùng, đúng theo `addToSummary`. Năm 2027: chỉ có dòng ENG, nên thẻ tổng là −9.600.004.

## 3. Phân rã và truy nguồn (Task 2)

### CC-BOD 2026 (−14.148.665)

- **Seat nền `K2`** (15 seat, nguồn `BASELINE`, không Request, không kiểm tra ngân sách):
  - Thực chi tháng 11 (seat-ngày 19–30/11, run `seat_month_runs` 2026-11 chạy lúc 30/11 17:07 UTC) = 4.385.332.
  - Đang chạy tháng 12 = 10.963.332, trong đó Adobe CC All Apps 4 × 1.833.333 = 7.333.332; Notion Business 2 × 500.000; Zoom Pro 2 × 360.000; M365 Basic 4 × 150.000; Photoshop 560.000; Zoom Business 433.333; M365 Standard 316.667.
  - Riêng hai khoản này đã là 15,35 triệu, gấp gần 3 lần ngân sách 5,5 triệu.
- **Request đang chờ duyệt chi** `3f0df8be…` (3.666.667): kiểm tra #1 `SUBMISSION` lúc 19/11 00:02 cho `WITHIN_BASE` (spent 0, held 0, `remaining_base` 5.000.000). Tức là đã qua kiểm tra, nhưng theo luật cũ, lúc chưa có chi phí đang chạy.
- **Cam kết đang giữ** `0f436082…` của Request `16e1cf01…` (633.334): kiểm tra `SUBMISSION` và `SPEND_DECISION` đều `WITHIN_BASE` ngày 19/11.
- Không có điều chỉnh, không có hóa đơn nào gắn BOD.

### CC-DES 2026 (−6.184.500)

- Chỉ có seat nền:
  - Thực chi 11/2026: 2.042.500 (Figma 13 seat, Canva 2, Jira 1).
  - Đang chạy 12/2026: 4.450.000 (Figma 10 × 375.000, Canva 2 × 250.000, Jira 200.000). 2 seat đã kết thúc trước 01/12.
- Request duy nhất `71ed19c2…` (300.000, `USES_RESERVE`) đã bị hủy, nên không giữ gì.
- Ngân sách 280.000 nhỏ hơn giá tháng của một seat Figma.

### CC-FIN 2026 (−875.334)

- Seat nền: thực chi 318.667 và đang chạy 796.667 (M365 Standard, M365 Basic × 2, Slack).
- Pending `763637b5…` (720.000): kiểm tra `SUBMISSION` 19/11 cho `USES_RESERVE`, với base 600.000 và reserve 360.000 (dự phòng 60%).
- Riêng phần seat nền (1.115.334) đã vượt 960.000.

### CC-SAL 2026 (−2.979.000)

- Hóa đơn ngoài quy trình 400.000: không gắn cam kết, `cost_center_id` = SAL, service_month 11/2026, ghi ngày 19/11. Seed cố ý ghi để SAL "đỏ": `OUT_OF_PROCESS_SPENT` ở `src/cli/seed/steps/demo.steps.ts:195-249`, commit `5513e920e` (D-16).
- Seat nền: thực chi 888.000 (HubSpot × 3, Postman, Zoom × 2) và đang chạy 2.010.000.
- Request `2dbd76e7…` (400.000) bị `BLOCKED` ngay tại kiểm tra nên không tính.

### CC-MKT 2026 (remaining +14.000, remainingBase −10.000)

- Cam kết 250.000 của `12b942b9…`, kiểm tra `USES_RESERVE` hai lần (19/11 và lúc duyệt chi 25/11), trưởng phòng đã xác nhận dùng dự phòng.
- Âm số cơ sở là kết quả đúng của việc dùng dự phòng (`QĐ-97c`, `QĐ-97f`).

### CC-ENG 2027 (−9.600.004)

- Không có cam kết, thực chi hay pending năm 2027. Toàn bộ là running Y+1 = 132.800.004, gồm:
  - 18 seat nền × 12 tháng = 77.900.004. Đúng luật Owner D-10/F7 (25/11): seat không ngày cuối thì tính 12 tháng.
  - **13 seat có Request × 12 tháng = 54.900.000**. Trong đó 9 seat có `expected_end_date` trong 12/2026 (9/12, 27/12, 29/12, 31/12) đóng góp **42.180.000**. Riêng một seat Adobe CC (`f6096c20…`, Request `a90e25df…`, hết 09/12/2026) đã là 21.999.996.
  - Seat `c1dcc0af…` hết 18/01/2027 bị tính 12 tháng (3.600.000) thay vì 1 tháng (300.000).
  - Các Request này đều có `next_year_amount_minor` = null, tức phần năm sau đã lưu là 0. Lượt 01/01 sẽ không tạo khoản cam kết 2027 cho chúng (`QĐ-104a`), và hệ thống sẽ mở thu hồi sau ngày kết thúc (`ExpiryRevocationService`).

### Các kiểm tra loại trừ lỗi đếm trùng (bằng chứng)

- **Cam kết và charge/hóa đơn không trùng.** Với mọi cam kết, `applied_minor` = `Σ seat_month_charges.applied_minor` + hóa đơn gắn nó. Ví dụ: `e8dc02a1` 144.000 = 144.000; `ef53452e` 500.000 = hóa đơn 500.000; `94f64802` 254.000 = 254.000. Nên phần đã thành thực chi đã bị trừ khỏi held.
- **Pending không trùng held.** Request `16e1cf01` đã duyệt (bước `SPEND_APPROVAL: APPROVED`) không còn trong pending.
- **Running không trùng spent.** Tháng 11 có `seat_month_runs` nên running chỉ còn tháng 12.
- Năm theo `service_month` / `month`: đúng.
- Dấu: đúng.
- Không có điều chỉnh giảm ngân sách sau cam kết (`budget_adjustments` rỗng).

## 4. Phân loại nguyên nhân (Task 3)

| #      | Nguyên nhân                                                                                                                                                                                                                                                                                                                                              | Lớp                                                                                                                                                                                                                                                                                            | Ảnh hưởng                                     | Căn cứ                                                                                                                                                                                                                                                                                                                                                      |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1     | Seat `K2` nền không Request ghi thực chi seat-ngày và trừ chi phí đang chạy tháng còn lại; không qua kiểm tra ngân sách                                                                                                                                                                                                                                  | **(a) đúng luật**                                                                                                                                                                                                                                                                              | BOD, DES, FIN, SAL, LGL 2026                  | `QĐ-109a` (seat không Request không có cam kết, chi phí vẫn hiện ở thực chi), `QĐ-116af` + `QĐ-117i` (_còn lại_ trừ chi phí đang chạy, gồm trọn tháng đang chạy), `QĐ-103r`/`QĐ-104c` (K2 tính seat-tháng vào phòng), `QĐ-111ai`                                                                                                                            |
| C2     | Hóa đơn ngoài quy trình 400.000 của SAL                                                                                                                                                                                                                                                                                                                  | **(a) đúng luật**, dữ liệu do seed cố ý tạo (c)                                                                                                                                                                                                                                                | SAL                                           | `QĐ-60a` (hóa đơn không bị chặn; vượt dự phòng thì báo _vượt ngân sách_), `QĐ-34b`; seed `demo.steps.ts:195-249` (D-16)                                                                                                                                                                                                                                     |
| C3     | Ngân sách 2026 quá nhỏ so với seat nền: DES/SAL/MKT cố ý sát (280–290 nghìn) để demo ba kết quả kiểm tra; BOD 5.000.000 và FIN 600.000 do `baseFor` (đèn GREEN/YELLOW) tính ngày 19/11 bằng mô hình seed cũ chưa có chi phí seat nền (forecast = `spentThrough + committed + pending`, mà người được seed xếp phòng từ ngày seed nên `spentThrough` = 0) | **(c) seed**                                                                                                                                                                                                                                                                                   | BOD, DES, FIN, SAL                            | `src/cli/seed/fixture/shared-demo-v4/finance.ts` (`budgets`: DES 280.000, SAL 290.000, MKT 240.000 "tight on purpose"); `src/cli/seed/steps/budget-targets.ts` bản `3cbb26738:253` (forecast không có `runningUncommitted`). `runningUncommitted` chỉ được thêm vào seed ở `be5b24e83` (W3 #97, 28/11), sau ngày seed server (19/11). Server chưa seed lại. |
| C4     | Pending/held của BOD và FIN đã qua kiểm tra (`WITHIN_BASE` / `USES_RESERVE`) lúc 19/11 dưới luật cũ (chưa có running, chưa có seat charge). Kiểm tra không chạy lại cho tới khi Người duyệt chi quyết; lúc đó `SPEND_DECISION` sẽ ra `BLOCKED`                                                                                                           | **(a) đúng luật** (pending vẫn tính tới khi được quyết, `BR-MF1-06f`); dữ liệu cũ (c)                                                                                                                                                                                                          | BOD 3.666.667, FIN 720.000                    | `QĐ-97c`, `QĐ-97g`, `QĐ-117k`(2)                                                                                                                                                                                                                                                                                                                            |
| C5     | `remainingBase` của MKT âm do dùng dự phòng đã xác nhận                                                                                                                                                                                                                                                                                                  | **(a) đúng luật**                                                                                                                                                                                                                                                                              | MKT −10.000 (base)                            | `QĐ-97c`, `QĐ-97f`                                                                                                                                                                                                                                                                                                                                          |
| **C6** | **Running Y+1 tính 12 tháng cho seat có Request mà không có cam kết năm sau, bỏ qua ngày kết thúc quyền (`expected_end_date`) và phần năm sau đã lưu (`next_year_amount_minor`)**                                                                                                                                                                        | **(b) lỗi code**                                                                                                                                                                                                                                                                               | ENG 2027 −9,6 triệu (đúng ra là +35,88 triệu) | Owner D-10/F7 (25/11, `docs/reviews/redesign/w3-2026-11-22/FIX-B1.md:30`): "số tháng lịch của Y+1 **tới ngày cuối của seat**, không ngày cuối ⟹ 12"; `QĐ-104a`: 01/01 chỉ tạo cam kết năm mới bằng đúng phần năm sau đã lưu, quyền có thời hạn tới ngày kết thúc thì bị thu hồi                                                                             |
| C7     | 3 seat Request ngắn hạn của ENG có cam kết `EXPENSED` (`e0ad16f2`, `01b6ce95`, `596017ac`, mỗi cam kết 1 tháng; `LATE_GRANT` giải phóng phần trước ngày cấp) nên tháng 12 rơi vào running (621.667)                                                                                                                                                      | (a) đúng công thức (`isUncommittedSeat`: cam kết không còn `HELD` thì là chưa cam kết). Riêng hai cam kết tạo ngày 27–28/11 chỉ có 1 tháng dù quyền vắt qua 2 tháng lịch (cam kết `c4c67b57` tạo ngày 30/11 thì có 2 tháng kèm `budget_commitment_months`), nên là dữ liệu do image cũ tạo (c) | ENG 2026, không làm âm                        | `QĐ-116ac`, `QĐ-117i`                                                                                                                                                                                                                                                                                                                                       |

### C6: cơ chế chính xác và đề xuất sửa

- `src/modules/licensing/assignment/assignment-seat-month.repo.ts:84-133` (`loadHeldSeats`) chỉ đọc `validFrom` / `grantedOn` / `validUntil`, rồi `seatHeldRange` (`src/core/seat-month-cost.ts:70-81`) đặt `until = validUntil`. Seat có thời hạn được cấp với `valid_until = null` và `expected_end_date` = ngày kết thúc, nên `heldUntil = null`.
- `src/modules/budgets/running-uncommitted/running-uncommitted-facts.service.ts:60-69` chuyển nguyên `heldUntil`, rồi `running-uncommitted.policy.ts:97` đặt `lastHeldDay = yearEnd`. Kết quả: seat hết 09/12/2026 vẫn được tính trọn 12 tháng của năm 2027.
- `running-uncommitted.policy.ts:70-79` (`isUncommittedSeat`): với Y+1, mọi seat Request đều chưa có cam kết năm sau (vì cam kết đó chỉ do lượt 01/01 tạo), nên luôn bị tính. `BudgetViewNumbersService.totals` (`budget-view-numbers.service.ts:112`) không truyền `exceptRequestIds` và không cộng phần năm sau đã lưu. `NextYearBudgetService` (`requests/spend-approval-view/next-year-budget.service.ts:54-75`) thì có làm hai việc này, nhưng cũng chỉ loại các Request có `nextYearAmount > 0`.
- **Đề xuất sửa** (một chỗ, kèm spec Prove-It):
  1. Thêm `expectedEndOn` (`expected_end_date`) vào `SeatInForce` (`licensing-seat-month.types.ts`) và vào select của `loadHeldSeats`.
  2. Trong policy, với **năm > todayYear**, lấy ngày cuối = `min(heldUntil − 1, expectedEndOn)`. Quyền có thời hạn thì dừng ở ngày kết thúc; muốn tiếp thì phải có Request tiếp tục với kiểm tra và phần năm sau riêng (`QĐ-104a`, `QĐ-111l`).
  3. Tốt hơn nữa: cho Y+1, seat có Request thì không tính `price × tháng` mà dùng phần năm sau đã lưu, cùng một định nghĩa với `CarriedOverContribution` hoặc `keptByCostCenter`. Như vậy bảng ngân sách năm sau, lượt 01/01 và cảnh báo của Người duyệt chi nói cùng một số.
  4. Kiểm bằng ca: seat 500.000 hết 09/12/Y thì Y+1 = 0; hết 18/01/Y+1 thì 500.000; không ngày cuối thì 6.000.000.
  - Cần Owner chốt ý (2) hay (3) vì F7 chỉ nói "ngày cuối của seat".

## 5. Dataset v5 và dùng thật (Task 4)

**shared-demo-v5** (`origin/feat/w8-seed`, không đổi code budgets, requests/spend hay licensing so với `7deb4c24`):

- **Năm Y: không lặp lại C3.**
  - `budgets` v5 là ENG 90 tr (cố định), DES 52 tr (`tight`), FIN 14 tr (`tight`), ITO 25 tr (đèn GREEN), và không có BOD/SAL/MKT.
  - `tightPlanFor` và `baseFor` (`steps/budget-targets.ts:354-379, 482-500` trên nhánh v5) tính `base = spentThrough + runningUncommitted + room` theo ngày chạy seed, nên seat nền đã nằm trong ngân sách. CEO thuộc FIN nên seat của CEO cũng được tính.
  - Bước hóa đơn ngoài quy trình của SAL đã bỏ.
  - Kỳ vọng: không CC nào âm ở `remaining` ngay sau seed. DES và FIN chỉ âm ở `remainingBase` khi Request dùng dự phòng, đúng chủ ý.
  - Rủi ro còn lại: mô hình seed chỉ tính seat **nền**, nên seat Request ngắn hạn có cam kết hết tiền (C7) hay seat cấp thêm trong buổi demo có thể đẩy DES/FIN (rất sát) xuống dưới 0. Đó là hành vi đúng luật.
- **Năm Y+1: có thể âm nếu buổi demo duyệt phiên bản Y+1.**
  - v5 để FIN (20 tr) và ITO (25 tr) ở `VERSION_SENT`, ENG ở `PROPOSAL_SUBMITTED`, nên lúc seed chưa có dòng Y+1 nào có `remaining`.
  - Nếu Người duyệt chi duyệt FIN/ITO Y+1 trong demo, running Y+1 = seat nền × 12 tháng theo F7:
    - FIN ≈ 4,5–4,7 tr/tháng × 12 ≈ 54–56 tr, so với 22 tr (20 tr + dự phòng 10%).
    - ITO ≈ 5,9 tr/tháng × 12 ≈ 70 tr, so với 27,5 tr.
    - Cả hai sẽ âm hàng chục triệu: (a) đúng luật cộng (c) số tiền phiên bản Y+1 trong fixture không tính theo số liệu nền.
  - Lỗi C6 cộng thêm phần sai cho seat Request có thời hạn.
- **Dùng thật:**
  - **Năm Y**: âm xảy ra hợp lệ khi seat không Request (nhập nền, chuyển giao), hóa đơn ngoài quy trình hoặc chênh hóa đơn lớn hơn ngân sách. Kiểm tra ngân sách (`budget-check.policy.ts:140-167`, đã trừ `runningUncommittedMinor`) chặn Request mới vượt dự phòng nên Request không tự đẩy âm được, trừ ca `QĐ-117k`(1) đã ghi trong `pending-spend.listener.ts`.
  - **Năm Y+1**: lỗi C6 làm phòng nào có Request `K2` có thời hạn kết thúc trong năm Y đều bị phóng đại chi phí năm sau (12 × giá mỗi seat). Bảng ngân sách năm sau và cảnh báo của Người duyệt chi có thể báo âm sai. Ngoài ra, số liệu nền dùng để lập ngân sách Y+1 phải phủ seat nền × 12, nếu không thì âm là đúng.

## 6. Khuyến nghị

1. **Server demo hiện tại**: các số âm 2026 là thật theo luật trên một bộ seed cũ (seed ngày 19/11 với mô hình chưa có chi phí đang chạy). Không sửa dữ liệu bằng SQL. Cách sạch là **seed lại bằng v5** khi W8 merge. Nếu cần giữ v4 tới buổi demo thì Finance lập điều chỉnh _Bổ sung_ cho BOD/DES/FIN/SAL qua UI (`QĐ-111ag`), hoặc chấp nhận và giải thích: "seat nền không Request trừ vào _còn lại_ (`QĐ-116af`)".
2. **Sửa C6** (lỗi code, mức Medium: sai số hiển thị Y+1, không mất tiền, không ảnh hưởng kiểm tra Request năm Y). Đi qua một prompt code nhỏ theo §4, kèm spec Prove-It, trước khi demo có bước duyệt ngân sách Y+1.
3. **Fixture v5**: hoặc tính `requestedAmount`/`base` của FIN/ITO Y+1 từ seat nền × 12 (như `baseFor` làm cho năm Y), hoặc ghi rõ trong README v5 rằng duyệt Y+1 trong demo sẽ ra âm.
4. Bất thường dữ liệu không ảnh hưởng _còn lại_ nhưng nên biết: có một hóa đơn kho (không CC) với `service_month = 0023-10-01`, ghi ngày 30/11, nhiều khả năng gõ nhầm năm qua UI.
