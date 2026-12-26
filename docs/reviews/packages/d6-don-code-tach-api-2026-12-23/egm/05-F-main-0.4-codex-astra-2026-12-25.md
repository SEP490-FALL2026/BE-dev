# Báo cáo EGM — D6, lát F, bản 0.4

**Kết luận: CHƯA SẴN SÀNG giao coder AI.**

Có những trường hợp coder làm đúng từng bước PLAN vẫn tính sai tiền, bị PostgreSQL từ chối hoặc viết test xanh dù chưa sửa lỗi.

Nghiêm trọng nhất là F14, F9, F3, F5 và F10.

- Đã đối chiếu hai tệp SPEC/PLAN đang sửa trong worktree với `origin/dev` `f40d30661`. Không có diff ở `src/`, `prisma/`, `test/`.
- Đã đọc ba định nghĩa vai EGM và ba persona gốc tương ứng, SPEC-D6 mục 1–3, quyết định liên quan, BRD và mã thực tế.
- Soát lần lượt theo ba vai, không sử dụng kết quả review trước.

Quy ước dẫn chứng bên dưới: `SPEC` và `PLAN` là hai tệp lát F. Đường dẫn mã nguồn được rút gọn từ `src/modules/`. Tên migration được rút gọn từ `prisma/migrations/<tên>/migration.sql`.

---

# 1. EGM Design Critic

## D-01 · Critical — F14 chưa phân biệt tháng lịch với tháng thời hạn

**Vị trí:** SPEC:146–159, VD-F14, VD-F14b, VD-F14c.

Request ba tháng duyệt trong tháng 11 không mặc nhiên có phần định giá là tháng 11, 12, 01.

Ví dụ duyệt ngày 10/11/2026, thời hạn ba tháng kết thúc ngày 09/02/2027. K2 định giá theo tháng lịch, tức bốn tháng. Năm sau đã có **600.000 đ**, không phải 300.000 đ.

Nếu bắt đầu ngày 01/11 thì dữ kiện tiền của VD-F14 mới đúng. Nhưng cấp ngày 10/12, thời hạn ba tháng kết thúc ngày 09/03, chạm cả tháng 3. SPEC:146 đang mô tả thiếu tháng.

**Bằng chứng**

- `src/core/term-limit.ts:20,190–197,263–274`
- `requests/access-request/pricing.policy.ts:192–195,258–265`
- `licensing/provisioning/tasks/provisioning-grant-writer.service.ts:472–486`
- BRD:655,990.

**Chữ thay**

> VD-F14 định giá ngày 01/11/2026, thời hạn 3 tháng, kết thúc dự kiến 31/01/2027, giá 300.000 đ/tháng. Năm 2026 giữ 600.000 đ, năm 2027 lưu 300.000 đ. Khi bắt đầu quyền ngày 10/12/2026, kết thúc 09/03/2027. Quyền chạm 3 tháng lịch năm sau nhưng chỉ đẩy 1 tháng trọn đã trả, số năm sau thành 600.000 đ. Phân biệt số tháng lịch thực tế với số tháng được phép giữ tiền.

Áp dụng tương tự cho VD-F14c. Quyền bắt đầu 05/01 kết thúc 04/04, chạm bốn tháng lịch, trần tiền là ba tháng đã duyệt.

## D-02 · Critical — F14 dùng ngày hoàn tất để suy ra ngày kết thúc mới mà mã không làm vậy

**Vị trí:** SPEC:144–155, PLAN:116.

IT tạo quyền ngày 20/11, hoàn tất tác vụ ngày 10/12. Ngày kết thúc đã được tính khi tạo Assignment. Khi hoàn tất, `recordGranted` chỉ áp trần thời hạn, không cộng lại ba tháng từ ngày 10/12.

Do đó hai ca cùng có `grantedOn = 10/12` có thể có ngày kết thúc khác nhau. VD chưa khóa dữ kiện này.

**Bằng chứng**

- `licensing/provisioning/tasks/provisioning-grant-writer.service.ts:206–215,472–486`
- `licensing/assignment/assignment.service.ts:531–541`
- `src/core/term-limit.ts:23–33`
- `licensing/provisioning/tasks/provisioning-grant-completion.service.ts:195–206`.

**Chữ thay**

> Dùng `facts.grantedOn` để tính ngày hoàn và `facts.expectedEndDate` thực sau khi ghi cấp để giới hạn phần năm sau. Không tự dựng lại ngày kết thúc trong `SeatReleaseService`. VD-F14, F14b, F14c ghi riêng ngày tạo Assignment, ngày hoàn tất và `expectedEndDate` thực tế.

## D-03 · Critical — F14 tăng số năm sau nhưng để nguyên số năm nay trên Request

**Vị trí:** SPEC:150–153, PLAN:116.

VD-F14 ban đầu có `amount=600.000`, `nextYearAmount=300.000`. Nếu chỉ cập nhật trường năm sau thành 600.000 như PLAN, màn chi phí Request sẽ hiển thị **1.200.000 đ** cho Request đã duyệt 900.000 đ.

Hoàn tiền ở bảng commitment không tự sửa `pricing.amount` và `amountMonths`.

**Bằng chứng**

- `requests/request-view/pricing-view.service.ts:170–185`
- `requests/request-view/request-cost-view.service.ts:73–91`
- `requests/group-line-decisions/group-spend-hold.service.ts:57–71`
- `Docs/Decisions/project-decisions.md:575`.

**Chữ thay**

> Chốt lại đồng thời phần định giá năm nay, số tháng năm nay và phần định giá năm sau, bảo toàn tổng đã duyệt. VD-F14 sau chốt hiển thị cơ cấu 300.000 + 600.000 = 900.000 đ. Khoản hoàn 9 ngày là nghiệp vụ giải phóng cam kết riêng. Kiểm cả phản hồi chi phí Request, cam kết còn giữ và số chuyển năm. Với năm cũ đã đóng, ghi rõ nguồn đọc cơ cấu sau chốt, không sửa sổ đã đóng.

## D-04 · Critical — F14c mâu thuẫn về số dòng tăng và bỏ ngỏ trường hợp chưa có cam kết

**Vị trí:** SPEC:157–165,194.

Hai thứ tự có cùng kết quả tiền nhưng có lịch sử khác nhau.

| Thứ tự | Giữ ban đầu | Dòng tăng | Trước hoàn ngày lẻ |
|---|---:|---:|---:|
| Quét trước, cấp sau | 300.000 | 600.000 | 900.000 |
| Cấp trước, quét sau | 900.000 | 0 | 900.000 |

Cột Thì đang đòi đúng một dòng tăng cho cả hai thứ tự. Làm vậy sẽ ghi tăng thừa ở thứ tự thứ hai.

Ngoài ra `nextYearAmountMinor` có thể là `null` khi ban đầu quyền không chạm năm sau. Chỉ kiểm có commitment hay không không đủ phân biệt chưa quét với đã quét nhưng không tạo.

**Bằng chứng**

- `requests/access-request/pricing.policy.ts:258–265`
- `requests/year-start-commitments/year-start-commitments.policy.ts:305–334`
- `requests/year-start-commitments/year-start-commitments.service.ts:75,110–139`.

**Chữ thay**

> VD-F14c kiểm riêng hai thứ tự. Quét trước có đúng một dòng tăng 600.000 đ. Cấp trước có 0 dòng tăng, lượt quét tạo trực tiếp 900.000 đ. Chạy lại giữ nguyên cả tiền và số dòng. Quy định riêng trường hợp số năm sau ban đầu null, chưa quét, đã quét không tạo và đã có commitment.

## D-05 · Critical — F9 giả định sai rằng quét sau thu hồi luôn giữ đủ năm

**Vị trí:** SPEC:91–101,185–188.

Khi quyền kết thúc ngày 02/01 trước lượt quét, `keptAmountOf` đã có nhánh cắt theo `validUntil - 1` và giới hạn bằng số đã lưu. Nếu có giá duyệt, lượt quét có thể chỉ giữ một tháng rồi listener trả phần ngày còn lại.

Với quyền đã kết thúc trước 01/01, lượt quét có thể không tạo commitment nào.

Nếu test chỉ so hai số cuối mà không dựng tiền đầu vào và kiểm sổ, hai nhánh cùng sai hoặc cùng không tạo khoản vẫn xanh.

**Bằng chứng**

- `requests/year-start-commitments/year-start-commitments.policy.ts:80–86,211–230`
- `requests/year-start-commitments/year-start-commitments-batch.service.ts:364–369,494–515`
- `licensing/provisioning/open-grants/open-grant-task.repo.ts:218–235`
- `requests/grant/seat-release.policy.ts:180–206`.

**Chữ thay**

> Phân biệt số dự kiến trước sự kiện, số lượt quét thực tạo và số còn giữ sau bù. VD-F9 dùng quyền bắt đầu trước 01/01, còn hạn hết năm, giá duyệt và giá ngày 01/01 đều 100.000 đ/tháng. Thu hồi có `validUntil=02/01`. Cả hai thứ tự còn đúng 3.226 đ. Kiểm số tạo, số trả và số còn giữ của từng thứ tự.

## D-06 · Required — F2 đặt bất biến làm tròn mạnh hơn thuật toán thực tế

**Vị trí:** PLAN:47, SPEC:40–45.

Mã hiện làm tròn chi phí theo từng Assignment. F2 lại làm tròn phần chưa phân bổ một lần trên tổng ngày của dòng.

Phản ví dụ tháng 31 ngày, bốn seat giá 310.015 đ, mỗi người có một ngày thuộc phòng và 30 ngày không phòng.

- Phòng nhận `4 × round(310.015 / 31) = 40.000`.
- Chưa phân bổ nhận `round(120 × 310.015 / 31) = 1.200.058`.
- Tổng 1.240.058 đ, trong khi tiền mua 1.240.060 đ.

Chênh 2 đ, vượt trần 1 đ của PLAN dù cả hai công thức đều đúng.

**Bằng chứng:** `budgets/seat-month/seat-month.policy.ts:62–71`, `budgets/shared-pool-line/shared-pool-line.policy.ts:221–227`, BRD:990.

**Chữ thay**

> Ca đối chiếu tổng dùng dữ kiện chia hết để kiểm bảo toàn tuyệt đối. Với dữ kiện có làm tròn, tính kỳ vọng theo từng Assignment và từng thành phần kho đúng điểm làm tròn của chúng. Không áp trần 1 đ cho mọi dòng có nhiều Assignment.

## D-07 · Required — F7 chưa xác định nơi nhận dự báo kho

**Vị trí:** SPEC:79–81, PLAN:98.

Không tìm thấy trường dự báo kho độc lập trong các hợp đồng hiện tại. `forecast` của review là dự báo Cost Center. `sharedPoolUnallocated` và `sharedPoolLines.total` của tổng quan là tiền các tháng đã kết thúc.

Nếu coder cộng 1.000.000 đ dự báo vào `yearFigures().unallocatedMinor`, số thực chi kho, cảnh báo vượt dự phòng, chênh thời điểm và hạn mức F12 đều sai theo.

**Bằng chứng**

- `budgets/budget/budget.dto.ts:414–446`
- `budgets/budget-view/budget-table-view.service.ts:121–142`
- `budgets/review/live/budget-review-live.service.ts:62`
- `budgets/review/budget-review-pool-watch.service.ts:40–60`
- `budgets/adjustment/budget-adjustment-judge.service.ts:72–78`.

**Chữ thay**

> Ghi rõ API, JSON path và công thức nhận phần dự báo quyền theo vai. Tách phần dự báo còn lại khỏi `unallocatedMinor`, số thực chi, `overReserve`, `spendTimingDifference` và phép kiểm F12. Dùng `seatLastDay` để chuẩn hóa hạn quyền, lấy giá riêng từng tháng dự báo. Nếu chưa xác định được trường đích, đánh GAP F7 trước khi giao.

## D-08 · Required — F6 và F12 chưa xử lý nhất quán seat thường không có phòng

**Vị trí:** SPEC:75–77,125–130.

Một seat có người giữ, không thuộc phòng, không phải theo vai hoặc khẩn cấp. F6 vẫn cộng vào `held` nên không trống, nhưng đẳng thức bốn thành phần ở SPEC thiếu seat này. F12 có thể trừ nhầm nếu coder lấy toàn bộ `held` làm `heldByDepartments`.

**Bằng chứng**

- `budgets/cycle/baseline.policy.ts:104–129`
- `budgets/cycle/baseline.service.spec.ts:386–394`
- `budgets/seat-month/seat-month-seat-facts.service.ts:61–69`.

**Chữ thay**

> F6 chỉ áp đẳng thức bốn nhóm khi mọi seat thường có phòng. Seat thường chưa xếp phòng vẫn là đang giữ, không thành trống. F12 chỉ trừ seat thực có phòng chịu tiền hôm nay, gồm phòng cố định hợp lệ. Không lấy `held` tổng của baseline làm `heldByDepartments`.

---

# 2. EGM Codebase Details

## C-01 · Critical — F14 không thể triển khai với kế hoạch không migration

**Vị trí:** PLAN:13–14,116, SPEC:151–165.

Ba trigger chặn trực tiếp các thao tác cần thiết.

| Dữ liệu cần đổi | Ràng buộc thực tế |
|---|---|
| `budget_commitments.amount_minor` | `20261204000000_w3_final_guards_and_uniques:56–66` từ chối thay đổi số gốc |
| `budget_commitment_months.share_minor`, `seat_count` | `20261201000100_w3_commitment_months_pool_figures:46–84` khóa hai cột, giới hạn applied + released |
| `access_request_line_amounts.amount_minor`, `held` | `20261113003200_rq2_line_amount_guard_held:6–20` từ chối UPDATE bằng SQLSTATE `55000` |

Sổ `budget_commitment_releases` là sổ trả tiền. Nó không cung cấp nghiệp vụ tăng commitment.

**Chữ thay**

> Nhánh `feat/d6-f1-money` có migration F14. Trước khi code phải chỉ rõ schema sổ tăng, khóa duy nhất chống ghi lặp theo Assignment, cách cộng tăng vào commitment gốc và quota từng tháng, cách lưu thay đổi phần năm sau từng người. Giữ các guard bất biến với mọi thao tác ngoài nghiệp vụ tăng hợp lệ. Không dùng dòng release âm hoặc vô hiệu trigger lúc chạy ứng dụng.

## C-02 · Critical — F14 tăng tổng tiền mà không tăng quota theo tháng

**Vị trí:** PLAN:116.

`raiseYearStart(tx, { requestId, year, addMinor, reference })` thiếu dữ liệu phân bổ tháng. Với VD-F14c, tháng 2 và 3 phải có hạn mức tương ứng sau khi tăng.

`monthRowsOf` có thể đã tạo các dòng tháng có `shareMinor=0` do điều chỉnh từ cuối kỳ. Chỉ tăng tổng commitment sẽ khiến tháng 2 và 3 không áp được tiền vào cam kết.

**Bằng chứng**

- `budgets/commitment/month/commitment-month.policy.ts:57–98`
- `budgets/commitment/commitment.service.ts:390–397`
- `budgets/seat-month/seat-month-plan.policy.ts:104–117`
- `budgets/seat-month/seat-month-subscription.service.ts:295–300`.

**Chữ thay**

> `raiseYearStart` nhận thêm phân bổ theo tháng của Assignment, trong đó có tháng, số seat thay đổi và số tiền thay đổi. Dưới khóa commitment và các tháng, cập nhật tổng và quota cùng giao dịch. VD-F14c kiểm tổng share bằng 900.000 đ, tháng 1–3 mỗi tháng 300.000 đ trước hoàn ngày lẻ, sau đó kiểm áp seat-tháng 2 và 3 thành công.

## C-03 · Critical — F14 không hiện trên danh sách chuyển năm sau khi đã tạo commitment

**Vị trí:** SPEC:163, PLAN:116.

`year-start-carried-over.service.ts` dùng `judgeBatch` để dựng danh sách. Hàm này gọi `withoutCommitment` và loại Request đã có commitment năm đó.

Chỉ cập nhật `next_year_amount_minor` không giúp Finance nhìn thấy khoản vừa tăng sau quét.

**Bằng chứng**

- `requests/year-start-commitments/year-start-carried-over.service.ts:68–102`
- `requests/year-start-commitments/year-start-commitments-batch.service.ts:199–208,326–338`
- `requests/carried-over-rows/carried-over-rows.service.ts:58–90`
- `budgets/carried-over/carried-over.service.ts:27–53`.

**Chữ thay**

> Bổ sung đường đọc cho khoản F14 đã có commitment `YEAR_START` vào danh sách chuyển năm. Hợp nhất theo Request và năm, không cộng trùng với kết quả dự tính chưa tạo commitment. Kiểm API `/budget-cycles/2027/carried-over` ở cả hai thứ tự và kiểm riêng tổng dùng khi xây phiên bản ngân sách.

## C-04 · Critical — F3 vẫn làm mất kỳ cũ vì truy vấn Catalog loại nó trước

**Vị trí:** SPEC:53–55, PLAN:52–60.

`RUNS_A_PERIOD` chứa `renewedBy: null`. Sau khi gia hạn, kỳ cũ biến mất khỏi `listPaidTerms`, nên `owedFromOf` không được gọi cho kỳ đó.

Đây là lỗi độc lập với mốc `knownOn`. Có test cũ chủ động yêu cầu loại kỳ trước.

**Bằng chứng**

- `catalog/subscription/subscription.repo.ts:46–62,523,533–554`
- `catalog/subscription/period/subscription-period.service.ts:115–143,246–247,272`
- `test/integration/catalog/subscription-payment-schedules.integration-spec.ts:46–73`.

**Chữ thay**

> Tách điều kiện đọc lịch thanh toán khỏi `RUNS_A_PERIOD` dùng cho danh sách kỳ đang chạy. `listPaidTerms` lấy cả kỳ đã có kỳ nối. Bổ sung `renewedFromId` vào `PaidTermRow`, `select` và `scheduleOf`. Giới hạn kỳ trước theo ngày đóng dòng hoặc ngày trước khi kỳ nối bắt đầu, không sinh khoản sau ranh giới. Cập nhật test Catalog đang loại `continued` và thêm ca hai lần gia hạn liên tiếp.

## C-05 · Critical — F5b không thể sửa bằng cách gọi lại API hiện có theo từng năm

**Vị trí:** SPEC:67–69, PLAN:65–68.

`activeDepartmentIds(year)` luôn lọc `status: 'ACTIVE'`. Phòng đã ngừng sẽ bị loại dù hỏi 2026 hay 2027.

Ngoài ra `approvedYearsOf` hiện đã lọc `effectiveFrom` theo từng năm sau khi đọc danh sách năm lớn nhất. Mô tả nguyên nhân hiện tại thiếu bước này.

`getUnitCostCenterIds` cũng chỉ lấy Cost Center hoạt động hiện giờ.

**Bằng chứng**

- `organization/department/department.repo.ts:255,339–346,380–398`
- `budgets/cycle/cycle-reserve.service.ts:70–94`
- `budgets/cycle/cycle.service.ts:166–176,398–412`.

**Chữ thay**

> Dùng cùng một nguồn đọc lịch sử phòng và Cost Center có hiệu lực trong năm cho kiểm tra đơn kỳ và nhiều kỳ. Xác định khoảng hiệu lực từ `effectiveFrom`, `deactivatedAt` và lịch sử Cost Center tương ứng. Không dùng riêng `getActiveDepartmentIds(year)` hoặc bản đồ Cost Center đang ACTIVE để trả lời năm cũ. Liệt kê thay đổi tại `organization/public`, service và repo.

## C-06 · Critical — F10 backfill sẽ bị trigger append-only từ chối

**Vị trí:** SPEC:109, PLAN:103–111.

Nới CHECK nhận `FINANCE` chỉ giải quyết INSERT mới. UPDATE dữ liệu lịch sử vẫn bị `budget_version_decisions_no_update_delete` chặn.

**Bằng chứng**

- `20261023190000_budgets_decisions_and_commitments:84–98`
- `20261023230200_budgets_substitute_decides_versions:3–7`
- `20261113101800_ad1_budget_adjustments:51–58`
- `test/integration/budgets/budget-constraints.integration-spec.ts:257,267–270`.

**Chữ thay**

> Trong cùng transaction migration, nới CHECK giữ đủ ba vai. Tạm ngưng riêng trigger `budget_version_decisions_no_update_delete` cho bước backfill có điều kiện, khôi phục ngay trong transaction và kiểm lại trạng thái. Nối `budget_adjustments.created_version_id = budget_version_decisions.version_id`, kiểm loại lệnh, trạng thái APPROVED và người quyết thực tế. Không sửa hàng không chứng minh được. Kiểm sau migration UPDATE/DELETE thông thường vẫn bị chặn.

## C-07 · Critical — F1 thêm phụ thuộc thứ chín, đồng thời bỏ sót chính sách ưu tiên giá đã ghi

**Vị trí:** PLAN:22–30, SPEC:26–30.

`SeatMonthSubscriptionService` đang có tám tham số constructor. Thêm `SeatLedgerApi` trực tiếp làm đỏ gate.

Một vấn đề nữa là `planSeatMonth` vẫn lấy `recorded.get(assignmentId) ?? current`. VD-F1 đã có dòng giá 300.000 từ lần tính trước thì mã cũ cũng trả 300.000. Test đó không chứng minh việc sửa.

**Bằng chứng**

- `budgets/seat-month/seat-month-subscription.service.ts:65–74,143–158`
- `budgets/seat-month/seat-month-plan.policy.ts:91–98`
- `budgets/seat-month/seat-month-plan.policy.spec.ts:122–168,363–387`
- `catalog/public/seat-ledger.api.ts:184–185`
- `Docs/Decisions/project-decisions.md:783,930`
- `test/gates/lint-debt.gate-spec.ts:32–35`.

**Chữ thay**

> Đưa việc đọc giá theo tháng sang `SeatMonthSeatFactsService` hoặc một service đọc giá trong `seat-month/`, giữ constructor `SeatMonthSubscriptionService` tối đa 8 tham số. Giữ giá đã ghi cho Assignment có dòng trước. Assignment chưa có dòng dùng `lineMonthPrice` của tháng tính. VD-F1 bắt buộc có Assignment chưa có dòng tháng 10, VD bổ trợ kiểm Assignment đã ghi giá không bị thay.

`linesOfSubscription` đã trả `SubscriptionLineRecord` có `id`. Không cần thêm trường này.

## C-08 · Required — F2 thiếu đường đọc hợp lệ cho plan và nhầm ngày khẩn cấp

**Vị trí:** PLAN:37–46.

`seat_month_charges` có `assignmentId`, không có `planId`. Nếu coder JOIN trực tiếp `license_assignments` trong repo budgets thì vi phạm biên module.

`emergencySeatSeatDays` hiện là số ngày khẩn cấp được tính phí sau khi giới hạn theo sức chứa. Giá trị này có thể khác số ngày khẩn cấp thực nằm trong `heldSeatDays`.

**Bằng chứng**

- `prisma/models/budgets.prisma:539–563`
- `licensing/public/licensing-seat-month.types.ts:7–26`
- `budgets/shared-pool-line/shared-pool-line.policy.ts:184–198`
- `budgets/shared-pool-line/shared-pool-line-cost.policy.ts:60–64,119–130`
- `budgets/shared-pool-line/shared-pool-line.repo.ts:98–106`.

**Chữ thay**

> Repo budgets gộp ngày theo `(subscriptionId, assignmentId, month)`. Service ánh xạ sang `planId` bằng `SeatOfMonth` đã đọc qua licensing. Dùng `subscriptionIdsWithRunsForMonth` để phân biệt chưa chốt với đã chốt 0 dòng. Tính ngày chưa phân bổ từ ngày giữ thường đã loại vai và khẩn cấp trong cùng cửa sổ hiệu lực, trừ ngày đã ghi cho phòng. Không lấy ngày khẩn cấp đã giới hạn chi phí để trừ khỏi ngày giữ thô.

## C-09 · Required — F2/F8 bỏ sót DTO tháng và service trung gian chụp số

**Vị trí:** SPEC:47,85–87, PLAN:44–46,109.

Có hai đường bị bỏ sót.

1. `GET /seat-month-charges` không có `roleRight`, `emergencySeat` hay `unplaced` trong DTO hiện tại.
2. `BudgetReviewPoolWatchService.figuresOf` dựng lại object, bỏ `roleRightMinor`, `emergencySeatMinor` và tất nhiên chưa có `unplacedMinor`. Writer không nhận được dữ liệu mới nếu chỉ sửa bốn tệp PLAN nêu.

**Bằng chứng**

- `budgets/seat-month/seat-month.dto.ts:44–81`
- `budgets/seat-month/seat-month-query.service.ts:77–104`
- `budgets/review/budget-review-pool-watch.service.ts:12–22,40–60`
- `budgets/review/budget-review-period-writer.service.ts:99–108`
- `budgets/review/budget-review-query.service.ts:34–46`
- `prisma/models/budgets.prisma:589–616`.

**Chữ thay**

> Sửa thêm `seat-month.dto.ts`, `seat-month-query.service.ts`, `budget-review-pool-watch.service.ts` và `prisma/models/budgets.prisma`. Truyền ba khoản xuyên suốt từ `yearFigures` qua `SharedPoolFigures` tới writer, repo và DTO. Kỳ cũ giữ null từng khoản, kỳ mới có số 0 phải trả tiền 0. Giữ tổng snapshot đã lưu, không cộng lại ba khoản vào tổng lần nữa.

## C-10 · Required — F6 sai tên hàm và thiếu hai lớp kiểu dữ liệu

**Vị trí:** SPEC:77, PLAN:95–97.

Không có `splitUnassigned`. Hàm hiện tại là `poolSeats`. Chính hàm này trả `null` nếu không có seat chưa gán. Chỉ thêm `roleRightByPlan` sẽ làm mất gói có toàn bộ seat đã được gán, trong đó có seat theo vai.

Ngoài ra `AssignmentService` và `SeatHolding` khai báo kiểu trả chưa có `roleRight`.

**Bằng chứng**

- `licensing/assignment/assignment.repo.ts:393–410`
- `licensing/assignment/assignment.service.ts:78–84`
- `licensing/public/licensing.types.ts:129–135`
- `licensing/public/licensing.api.ts:140–145`
- `budgets/cycle/baseline.policy.ts:151–156`
- `budgets/cycle/baseline.service.ts:168–199,205–243`.

**Chữ thay**

> Thay `splitUnassigned` bằng `poolSeats` và `poolRowOf`. Sửa xuyên suốt kiểu `SeatHolding` và `AssignmentService.countHoldingByHolder`. `poolRowOf` chỉ bỏ dòng khi cả trống, khẩn cấp và theo vai đều bằng 0. Chi phí dòng gồm ba khoản; tổng seat vẫn đếm mỗi seat đúng một lần. Giữ quy tắc `hasSuccessor` hiện tại.

## C-11 · Required — F12 có thể bỏ sót cả thuê bao trống hoàn toàn

**Vị trí:** PLAN:115.

`SharedPoolLineFactsService` hiện xây tập ứng viên từ seat, seat khẩn cấp, seat-month charge và chênh lệch hóa đơn. Thuê bao năm seat đang phục vụ nhưng chưa ai giữ, chưa có các bản ghi trên, có thể không nằm trong tập này.

Nếu lấy `linesOfMonth` để tính ước lượng, dòng phải trừ 1.500.000 đ có thể góp 0.

**Bằng chứng**

- `budgets/shared-pool-line/shared-pool-line-facts.service.ts:83–97,166–182,227–252`
- `catalog/public/catalog.api.ts:322–325`
- `catalog/subscription/subscription-granting.repo.ts:334–358`
- `licensing/public/licensing-seat-month.api.ts:61–64`.

**Chữ thay**

> Dựng tập K2 đang phục vụ từ Catalog tại `today`, kể cả dòng không có người giữ. Đọc ledger số seat và giá theo từng dòng tại ngày hiện tại. Dùng `getSeatsInForceOn(today, tx)` và phòng chịu tiền để đếm theo `(subscriptionId, planId)`. Không dùng tập ứng viên báo cáo tháng hoặc giới hạn 100 dòng API. Giới hạn số seat kho chịu tối thiểu 0 và báo dữ liệu vượt sức chứa.

## C-12 · Required — F12 thiếu hợp đồng lỗi và đường truyền dữ liệu

**Vị trí:** SPEC:132, PLAN:115.

Hiện lỗi chỉ nhận `remainingMinor`, `spentMinor`. Không thể thêm trường trả về chỉ bằng sửa `poolPositionOf`.

Cả lúc xin mã xác nhận lẫn khi thực hiện chuyển đều xét điều kiện.

**Bằng chứng**

- `budgets/adjustment/budget-adjustment.types.ts:49`
- `budgets/adjustment/budget-adjustment.errors.ts:55–61`
- `budgets/adjustment/budget-adjustment.http-errors.ts:62–66,117`
- `budgets/adjustment/budget-adjustment.controller.ts:63,105,139–149`
- `budgets/adjustment/budget-transfer-confirmation.service.ts:53,124`
- `budgets/adjustment/budget-adjustment-apply.service.ts:38`.

**Chữ thay**

> Truyền `today` đã có từ `require` vào `poolPositionOf`. Giữ `poolSpent` là số các tháng đã kết thúc. Thêm `details.runningMonthEstimate` dạng chuỗi đơn vị nhỏ nhất. `poolRemaining=max(0,reserve-poolSpent-runningMonthEstimate)`. Sửa type, policy, error, mapper, ví dụ lỗi và mô tả Swagger. Hai bước đều trả 422 `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING` khi vượt.

## C-13 · Required — F4 thiếu service nối bộ lọc với truy vấn và có thể vượt gate

**Vị trí:** PLAN:89–91.

`commitment.repo.ts` nằm trong `budgets/budget/`, không nằm cạnh `commitment.dto.ts`. `CommitmentService.list` và `page` hiện chưa xử lý danh sách Request mở.

Có CHECK bảo đảm `HELD` luôn còn tiền. Không thể dựng bản ghi `HELD` còn 0 để thử VD-F4.

**Bằng chứng**

- `budgets/commitment/commitment.service.ts:457–474,497–513`
- `budgets/budget/commitment.repo.ts:510–533`
- `requests/spend/commitment-release.listener.ts:7,28–31`
- `20261108400000_finance_invoices:13–17`
- `20261024010000_budgets_commitment_release:12–18`.

**Chữ thay**

> Sửa `CommitmentService.list/page`, áp phạm vi người đọc trước khi lấy Request phân biệt. Dùng `AccessRequestRepo.findByIds(ids, tx)` và `ENDED` để trả tập mở. Áp cùng điều kiện loại Request mở cho cả `findMany` và `count`, trước phân trang. `HELD` đã bảo đảm còn tiền theo CHECK. Dòng VD-F4 còn 0 dùng `RELEASED` hoặc `EXPENSED`.

---

# 3. EGM Implementation Readiness

## I-01 · Critical — F9 chưa có thứ tự khóa chung với listener đổi gói tại chỗ

**Vị trí:** SPEC:101, PLAN:72–85.

Hai listener chạy trong cùng transaction. Listener hiện có đã khóa commitment rồi khóa các tháng. Listener thứ hai tiếp tục lấy commitment khác, tức có thể quay từ tầng 9b về tầng 9.

Ví dụ listener đổi gói giữ B trước, listener thường cần A. Một giao dịch khác khóa A rồi chờ B. Việc cố định thứ tự đăng ký listener không phá vòng chờ này.

**Bằng chứng**

- `src/core/extension/listeners.ts:13–21`
- `requests/grant/in-place-switch-year-start.listener.ts:25–44`
- `requests/year-start-commitments/year-start-commitments.service.ts:127–139`
- `budgets/budget/commitment.repo.ts:147–149,159–171`
- `budgets/commitment/commitment.service.ts:157–164`
- `docs/rules/database-business.md:106–109,135–137`.

**Chữ thay**

> Trước khi trả bù bất kỳ loại nào, gom phạm vi Request của cả đổi gói tại chỗ, thu hồi thường, cấp muộn và điều chuyển, gồm Request gia hạn trong chuỗi. Khóa tất cả commitment theo thứ tự chung, sau đó khóa các tháng theo `(commitment_id, month)`. Hai phần xử lý dùng cùng phạm vi đã khóa. Thêm integration hai connection có barrier, đảo thứ tự id A/B, kiểm không `40P01` và không trả hai lần.

## I-02 · Critical — F14 sao chép khóa `holdYearStart` có thể vi phạm ngoại lệ E1

**Vị trí:** SPEC:165, PLAN:116.

`holdYearStart` tạo mới dưới khóa CC-year. `afterGrant` đang làm việc với commitment có sẵn, có thể đã khóa commitment chờ ngân sách.

Nếu sau đó lấy CC-year, giao dịch duyệt phiên bản đang giữ CC-year và chờ cập nhật commitment đó sẽ tạo deadlock.

**Bằng chứng**

- `budgets/budget/commitment.repo.ts:230–255`
- `requests/grant/seat-release.service.ts:279–284`
- `budgets/seat-month/seat-month-subscription.service.ts:19–36,107–117`
- `docs/rules/database-business.md:155`.

**Chữ thay**

> Tách đường tạo mới và đường tăng commitment hiện có. Với commitment đã tồn tại, khóa Request, commitment và các tháng theo thứ tự công bố. Không lấy lại khóa CC-year của commitment đang chờ gắn phiên bản. Giữ ngoại lệ E1 khi theo dõi ngưỡng. Kiểm cạnh tranh giữa F14 và duyệt phiên bản gắn commitment chờ.

## I-03 · Critical — F14 thiếu định danh người hưởng và điều kiện loại quyền dùng tới cuối năm

**Vị trí:** SPEC:148–155, PLAN:116.

`GrantOutcomeFacts` không có `employeeId`. `reportOfGroup` đang có `employeeId` nhưng không truyền vào `afterGrant`.

Mặt khác Request để trống thời hạn có thể được biểu diễn bằng `termMonths` khác null và `termUntilYearEnd=true`. Kiểm mỗi `termMonths !== null` sẽ đẩy nhầm tiền.

**Bằng chứng**

- `licensing/public/licensing.types.ts:504–522`
- `requests/grant/access-request-grant.listener.ts:139–153,266–279`
- `requests/year-start-commitments/year-start-commitments.repo.ts:342–357`
- `20261231003000_requests_term_until_year_end:31,86–95`
- `requests/group-line-decisions/group-spend-hold.service.ts:158–171`.

**Chữ thay**

> Truyền người hưởng từ `reportOfGroup` vào nghiệp vụ chốt tiền. Chỉ áp F14 khi K2, `termMonths > 0`, `termUntilYearEnd !== true`. Khóa và đọc dòng theo `(requestId, employeeId, budgetYear)` với đúng cờ `held`. Nếu trước đó người này không có dòng năm sau thì tạo phần lưu phù hợp. Tính tổng Request từ các dòng hợp lệ, không nhân số tháng của một người cho cả nhóm.

## I-04 · Required — F9 chưa chỉ rõ cách lấy dữ kiện gốc và chiều phụ thuộc

**Vị trí:** PLAN:72–84.

`requests → personnel` là cạnh lên tầng, bị cấm ngay từ bảng kiến trúc hiện tại. Không cần đợi coder thử import rồi chạy gate.

Điều chuyển đã lưu ảnh trước khi chuyển. Đọc các quyền hiện còn sau khi chuyển có thể thiếu chính quyền cần trả.

**Bằng chứng**

- `scripts/arch/tiers.cjs:7–9,20–25`
- `personnel/transfer-effect/transfer-effects.service.ts:31–52`
- `personnel/transfer-effect/transfer-snapshot.json.ts:27–37`
- `requests/grant/seat-release.service.ts:99–117,150–167`
- `requests/requests.module.ts:439–440`.

**Chữ thay**

> Mở cổng đọc điều chuyển ở `requests/public`, `personnel` bind. Trả `transferId`, `effectiveOn`, `snapshotBefore.rights` gồm `assignmentId` và `provisioningType` của hồ sơ đã áp. Dùng ngày nghiệp vụ tổ chức. Dựng chuỗi Request và khóa trước khi replay. Ghi rõ provider đăng ký trong module, cách loại đổi gói tại chỗ và thứ tự replay điều chuyển trước thu hồi liên quan.

## I-05 · Required — VD-F8 dùng quý không tồn tại

**Vị trí:** SPEC:183–184, PLAN:109–111.

Đóng quý IV bằng tháng 12 bị từ chối ngay. PostgreSQL cũng không nhận bản ghi `QUARTER` tháng 12.

F8 yêu cầu ba khoản, nhưng cả VD-F8 và F8b chỉ kiểm hai khoản.

**Bằng chứng**

- `budgets/review/budget-review.dto.ts:15–18,57–60`
- `budgets/review/budget-review.http-errors.ts:37`
- `20261113101700_rv1_budget_review_periods:30–34`
- `20261201000100_w3_commitment_months_pool_figures:151–183`.

**Chữ thay**

> VD-F8 đóng quý III tháng 09 sau ngày 30/09, có ngân sách hiệu lực. Dựng lũy kế ba khoản 500.000, 100.000 và 200.000 đ, các khoản kho khác 0. POST trả 201, GET trả 200, từng khoản đúng và tổng 800.000 đ. VD-F8b dùng ảnh cũ có `shared_pool_idle_minor` khác null và ba cột mới null. Kiểm thêm UPDATE từng cột mới bị từ chối ngay cả trước ký.

## I-06 · Required — VD-F5b không quan sát được điều kiện cần kiểm

**Vị trí:** SPEC:180,207.

Nếu đọc năm 2026 khi đã sang 2027, `reserveEditable` luôn false do năm đã qua. Chi tiết và danh sách có thể cùng false dù `allDepartmentsApproved` sai.

Ngoài ra chưa yêu cầu có hai kỳ nằm cùng trang. Không có năm lớn hơn thì MUT-F5 không tạo khác biệt.

**Bằng chứng:** `budgets/cycle/cycle.service.ts:166–176,398–412`, `budgets/cycle/cycle-reserve.service.ts:77–94`.

**Chữ thay**

> Dựng hai kỳ LOCKED khác năm trong cùng lần gọi `approvedYearsOf`, không có phiên bản đang review. Kiểm trực tiếp tập năm đã duyệt và kết quả `allDepartmentsApproved` của từng năm. Tách kiểm `reserveEditable` của năm đã qua. Thêm ca 0 phòng đủ điều kiện và ca phòng X có Cost Center khi còn hoạt động.

## I-07 · Required — MUT-F9b không bị bắt bằng cách gọi lượt quét lần hai

**Vị trí:** SPEC:186,212, PLAN:85.

Lượt quét hoàn tất đã đánh dấu `completed`. Lần gọi lại trả `ALREADY_DONE`, không gọi listener. Đổi `reference` bên trong listener vẫn có thể xanh.

**Bằng chứng**

- `requests/year-start-commitments/year-start-commitments.service.ts:75,110–115,127–139`
- `requests/grant/seat-release.service.ts:82,115,238`
- `budgets/budget/commitment.repo.ts:203–211`
- `budgets/commitment/commitment.service.ts:76–94`.

**Chữ thay**

> VD-F9b dựng giao dịch sự kiện đã ghi release sau khi batch tạo commitment nhưng trước khi phát completed event. Chạy catch-up, kiểm `(commitmentId, reason, reasonText)` đúng tham chiếu gốc, một dòng và đúng số tiền. Replay trực tiếp handler lần nữa. Giữ test chạy lại toàn lượt để kiểm `ALREADY_DONE` riêng.

## I-08 · Required — F12b có thể bắt sai đột biến vì hai lệnh nối tiếp

**Vị trí:** SPEC:190,201.

Nếu chuyển 400.000 thành công trước rồi thử 400.001 trên số dư đã giảm, test không còn kiểm ranh giới ban đầu. Cũng cần kiểm tình huống chỉ từ chối khi xin mã xác nhận.

**Bằng chứng**

- `budgets/adjustment/budget-transfer-confirmation.service.ts:53,124`
- `budgets/adjustment/budget-adjustment-create.service.ts:55,96`
- `test/integration/budgets/budget-pool-transfer.integration-spec.ts:112–123`.

**Chữ thay**

> VD-F12b chạy hai ca độc lập cùng số dư ban đầu hoặc thử 400.001 trước. Khoản 400.001 bị từ chối ngay khi xin mã, khoản 400.000 xin mã và chuyển thành công. Kiểm cụ thể `runningMonthEstimate=600000`, `poolRemaining=400000` cả ngày 01/11 và 30/11.

## I-09 · Required — Thiếu danh sách sửa test cũ và giới hạn tệp

**Vị trí:** PLAN:18,30,60,68,91,99,111,115–116.

### Gate đã kiểm

| Thư mục | Tệp trực tiếp | Nhận xét |
|---|---:|---|
| `budgets/cycle/` | 25 | Đầy |
| `budgets/version/` | 25 | Đầy |
| `budgets/budget/` | 25 | Đầy |
| `requests/purchase-invoice/` | 25 | Đầy |
| `requests/spend/` | 25 | Đầy |
| `requests/year-start-commitments/` | 25 | Đầy |
| `licensing/assignment/` | 25 | PLAN bỏ sót |
| `licensing/public/` | 25 | PLAN bỏ sót |
| `catalog/subscription/` | 25 | PLAN bỏ sót |
| `catalog/public/` | 25 | PLAN bỏ sót |
| `budgets/review/` | 24 | Còn 1 |
| `budgets/adjustment/` | 23 | Còn 2 |
| `budgets/seat-month/` | 20 | Còn 5 |
| `budgets/shared-pool-line/` | 21 | Còn 4 |
| `budgets/commitment/` | 12 | Còn 13 |
| `requests/grant/` | 19 | Còn 6 |

Số dòng dưới đây đếm tĩnh sau khi bỏ dòng trắng và chú thích, chưa chạy ESLint.

| Tệp | Dòng mã | Còn tới 500 |
|---|---:|---:|
| `assignment.repo.ts` | 498 | 2 |
| `commitment.repo.ts` | 497 | 3 |
| `subscription.repo.ts` | 491 | 9 |
| `commitment.service.ts` | 482 | 18 |
| `purchase-invoice-missing-periods-query.service.ts` | 477 | 23 |
| `year-start-commitments-batch.service.ts` | 473 | 27 |
| `open-grant-task.repo.ts` | 467 | 33 |
| `shared-pool-line-facts.service.ts` | 360 | 140 |

PLAN gọi `shared-pool-line-facts.service.ts` gần 500 dòng nhưng bỏ sót ba repo sát trần hơn.

`SeatMonthSubscriptionService`, `CommitmentService`, `BaselineService`, `PurchaseInvoiceMissingPeriodsQueryService` đều đã có tám tham số constructor.

**Bằng chứng:** `test/gates/module-layout.gate-spec.ts:26`, `test/gates/lint-debt.gate-spec.ts:32–35,223–229`, `docs/rules/module-structure.md:249–252`.

**Chữ thay**

> Ghi danh sách Create/Modify theo đường dẫn đầy đủ trước mỗi task. Tách truy vấn F4 sang repo trong `budgets/commitment/` hoặc nhóm chức năng hợp lệ nếu cần. Không tạo tệp trực tiếp thứ 26. Không thêm dependency thứ 9. Đo lại 500 dòng/tệp, 60 dòng/hàm và complexity 12 sau từng task. Không thêm suppression.

### Test cũ cần cập nhật hoặc xử lý xung đột

| Lát | Bằng chứng | Ảnh hưởng |
|---|---|---|
| F1 | `seat-month-plan.policy.spec.ts:122–168,363–387` | Đang khóa giá ghi trước. Sẽ đỏ nếu bỏ ưu tiên giá cũ |
| F3 | `test/integration/catalog/subscription-payment-schedules.integration-spec.ts:46–73` | Đang yêu cầu loại kỳ đã gia hạn |
| F3 | `purchase-invoice-missing-periods-query.service.spec.ts:46–59`, `missing-periods/*states.service.spec.ts:52`, `*mutations.service.spec.ts:39` | Factory `PaymentScheduleFacts` thiếu trường bắt buộc `renewedFromId` |
| F4 | `commitment-release-residual.service.spec.ts:172`, `commitment-monthly.service.spec.ts:65` | Mock guard thiếu `openRequestIdsOf` |
| F5 | `cycle.policy.spec.ts:46–48` | Đang yêu cầu tập rỗng trả true |
| F6 | `baseline.service.spec.ts:346–394` | Fixture holding thiếu `roleRight` nếu chuyển thành trường bắt buộc |
| F2/F6 | `budget-summary.http-spec.ts:108–113`, `budget-baseline-basis.http-spec.ts:16–33` | Fixture hợp đồng thiếu các trường mới |
| F10 | `budget-constraints.integration-spec.ts:257` | Đang yêu cầu CHECK từ chối `FINANCE` |
| F12 | `budget-pool-transfer.integration-spec.ts:47–53,112–123` | VD-9 cũ tính ranh giới chỉ bằng tháng đã kết thúc |
| F14 | `spend-commitment-lifecycle.integration-spec.ts:250`, `commitment-month-repo.integration-spec.ts:137` | Khóa bất biến UPDATE trực tiếp, phải giữ được phép thử này sau migration |

Với VD cũ có kỳ vọng nghiệp vụ trái luật mới, ghi rõ trường hợp bị thay thế trong SPEC/PLAN trước khi sửa test. Không đổi assertion chỉ để CI xanh.

## I-10 · Required — PLAN thiếu điều kiện bắt đầu và công việc đóng nợ

**Vị trí:** SPEC:7,215–221, PLAN:5,118–126.

Điều kiện bắt đầu ghi thiếu một phần so với `DECISIONS.md:567,601`. Phần kiểm #17 và #14 chưa thành task cụ thể trong PLAN.

**Bằng chứng**

- `budgets/carried-over/carried-over.controller.ts:28–44`
- `budgets/carried-over/carried-over.service.ts:66–70`
- `budgets/public/budgets.extension-points.ts:51–55`
- `SPEC-D6-E.md:24,35–38`.

**Chữ thay**

> Dùng nguyên điều kiện bắt đầu theo D24-50 và D25-30. Thêm bước #17 kiểm Manager đọc Cost Center của mình 200, ngoài phạm vi 403 `BUDGET.NOT_YOUR_COST_CENTER`, thiếu `costCenterId` 422 `VALIDATION_ERROR`. #14 liên kết bằng chứng đếm và CHECK của E2, không tự đánh dấu hoàn tất trước khi đủ bằng chứng. #18 không phát sinh thay đổi mã.

---

# 4. Đối chiếu từng VD

Ký hiệu **Có điều kiện** nghĩa là dựng được khi bổ sung đúng dữ kiện được nêu. **Chưa đạt** nghĩa là làm đúng PLAN 0.4 chưa bảo đảm cột Thì.

| VD | Kết quả | Kiểm lại dữ kiện, số tiền và HTTP |
|---|---|---|
| F1 | Có điều kiện | 300.000 đ. Phải có Assignment chưa có dòng ghi giá tháng 10. Nếu đã ghi 300.000 thì mã cũ cũng xanh |
| F1b | Có điều kiện | 300.000 phòng + 300.000 trống = **600.000**. Dùng ledger hai seat đủ tháng, không có variance |
| F2 | Có điều kiện | 310.000 / 31 = 10.000/ngày. Phòng 21 ngày = **210.000**, chưa phân bổ 10 ngày = **100.000**, trống 0. GET 200, thiếu DTO tháng |
| F2b | Đạt về công thức | Không có run thì chưa phân bổ 0. Cần giữ nguyên dữ kiện có ngày không phòng |
| F2c | Có điều kiện | Phải ghi rõ tháng đã chốt. Nếu cả tháng, 310.000 theo vai, 0 chưa phân bổ. Fixture DB phải có `role_right_origin_id` hợp lệ |
| F3 | Chưa đạt toàn bộ | GET 200. Khoản 01/12 hiện khi lịch neo đúng ngày 01, không hoãn hóa đơn và đã quá hạn. Kỳ cũ vẫn bị truy vấn loại |
| F3b | Đạt về công thức | Neo ngày 01, khai 15/12, không có khoản từ 01/06 đến 01/12. Khoản tiếp theo 01/01 |
| F4 | Có điều kiện | GET 200 một dòng 200.000, POST release 200. Dòng còn 0 phải `RELEASED` hoặc `EXPENSED`. `state=RELEASED&releasable=true` trả 422 `VALIDATION_ERROR` |
| F5 | Có điều kiện | PATCH dự phòng có lý do hợp lệ, kỳ LOCKED chưa qua năm, không có phiên bản đang review. Kỳ vọng 409 `BUDGET_CYCLE.LOCKED` |
| F5b | Chưa đạt | GET 200 nhưng `reserveEditable` không chứng minh đã duyệt đủ. Nguồn lịch sử sai |
| F6 | Có điều kiện | 5 = 3 phòng + 1 vai + 1 trống. GET 200. Cần kiểm cả tổng chi phí và ca không còn seat trống |
| F7 | Chưa đạt | Tháng 11, 12 = **1.000.000 đ**. Công thức đúng khi giá không đổi, chưa có trường API đích |
| F8 | Không dựng được như ghi | Tháng 12 trả **422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`**. Hai khoản hiện ghi cộng 600.000. Cần đổi fixture sang quý hợp lệ và kiểm đủ ba khoản |
| F8b | Có điều kiện | GET 200. Ba trường mới null, tổng cũ giữ nguyên. Cần phân biệt snapshot cũ hoàn toàn chưa có breakdown |
| F9 | Chưa đạt | Nếu kết thúc hiệu lực 02/01, giữ **3.226 đ** cho ngày 01/01. Quét trước 1.200.000 thì trả **1.196.774 đ** |
| F9b | Chưa đạt | Cùng số dư **3.226 đ**. Chạy lại lượt quét không kiểm được chống ghi lặp bên trong listener |
| F9c | Thiếu dữ kiện | Nếu dùng cùng giá và giữ đủ 12 tháng, cấp 02/01 trả 3.226 đ, còn **1.196.774 đ**. Cần chỉ rõ thời hạn và số giữ ban đầu |
| F9d | Có điều kiện | Hiệu lực 01/01 thì phòng cũ còn **0 đ**. Kiểm đúng Assignment trong snapshot và đúng tham chiếu trả |
| F12 | Đúng số, thiếu hợp đồng | `(5−3) × 300.000 = 600.000`. Còn 400.000. Xin chuyển 500.000 trả 422 `BUDGET_ADJUSTMENT.OVER_POOL_REMAINING` |
| F12b | Có điều kiện | Ngày 01/11 vẫn trừ 600.000. 400.000 được, 400.001 bị từ chối. Xin mã và chuyển thành công đều 201 |
| F12c | Đạt về công thức | Năm 2027 so với hôm nay 2026, phần ước tính bằng 0. Unit phải kiểm nhánh năm tại caller |
| F14 | Chưa đạt | Với ngày định giá 01/11, trả `300.000 + round(9 × 300.000 / 31)` = **387.097 đ**. Năm nay còn 212.903, năm sau 600.000 |
| F14b | Có điều kiện | Cắt 31/01 thì không đẩy tháng, năm sau **300.000 đ**. Hoàn năm nay vẫn 387.097 nếu dữ kiện năm nay như F14 |
| F14c | Chưa đạt | Trước hoàn 900.000. Hoàn `round(4 × 300.000 / 31)` = **38.710 đ**. Sau hoàn còn **861.290 đ**. Số dòng tăng khác nhau theo thứ tự |
| F14d | Chưa đạt | Hai người cùng giá và ngày định giá như F14. Một người trễ thì hai dòng năm sau là 600.000 và 300.000, tổng **900.000 đ**. Trigger đang chặn UPDATE |
| F10 | Có điều kiện | Chuyển thành công 201, kiểm DB `FINANCE`. Phòng nhận chưa có phiên bản, không có hồ sơ chờ và số chuyển đủ phủ carried-over. Đường đọc hiện chưa trả `deciderRole` |

---

# 5. Đối chiếu từng MUT

Đây là đánh giá khả năng bắt đột biến bằng đọc mã và điều kiện test. Chưa thực thi mutation testing.

| MUT | Test ghi trong SPEC bắt được? | Điều kiện cần sửa |
|---|---|---|
| F1 | **Chưa chắc** | Assignment chưa có giá ghi trước |
| F12 — bỏ tháng hiện tại | Có | VD-F12 kiểm số còn lại và lỗi cụ thể |
| F12 — chia theo ngày | Có điều kiện | VD-F12b dùng số dư độc lập, kiểm ước tính đủ tháng |
| F14 — không đẩy | Có điều kiện | Khóa ngày định giá 01/11 và số gốc năm sau 300.000 |
| F14 — đẩy ngày lẻ | Có | Assert đúng 600.000, không chỉ assert tăng |
| F14 — bỏ giới hạn ngày kết thúc | Có điều kiện | Hợp đồng thực cắt `expectedEndDate` tại 31/01 |
| F14 — không tăng cam kết | **Chưa chắc** | Tách hai thứ tự, kiểm commitment gốc, quota tháng và số dư sau hoàn |
| F2 | **Chưa chắc** | F2c phải có run và số ngày theo vai dương |
| F2b | Có điều kiện | Không có run nhưng vẫn có ngày giữ thường không phòng |
| F3 | Có | F3b dùng lịch tháng có các khoản thực trước `knownOn` |
| F4 | Có | Dòng Request mở phải HELD và còn tiền |
| F5 | **Không** | Kiểm nguồn lịch sử và hai năm cùng trang, tránh bị che bởi `isPastYear` |
| F6 | Có | Holder theo vai thực thuộc KD, assert KD đúng 3 |
| F6b | Có | Assert seat trống đúng 1 |
| F7 | Có ở unit | Nếu tính tháng 10 sẽ thành 1.500.000. Chưa bắt được việc hàm không được gọi ngoài thực tế |
| F9 | Có điều kiện | Phải kiểm số dư tuyệt đối 3.226 và có khoản cần trả bù |
| F9b | **Không** | Lượt thứ hai không phát listener. Phải kiểm replay và khóa tham chiếu gốc |
| F10 | Có | Đọc trực tiếp `budget_version_decisions.decider_role` |

Hai khoảng trống đặc biệt đáng chú ý là chưa có MUT bắt việc bỏ lịch kỳ cũ của F3 và bỏ cột khẩn cấp khỏi ảnh F8. Các VD hiện tại cũng chưa buộc hai hành vi này được thực hiện.

---

# 6. Kiểm chéo các nơi cộng tiền

| Nơi sử dụng | Kết quả soát |
|---|---|
| Tổng quan công ty | `budget-table-view.service.ts:121–142` dùng `unallocatedMinor` cho tổng và chênh thời điểm. F2 phải vào tổng đúng một lần |
| Dòng kho tháng | `seat-month-query.service.ts:77–104` thiếu các khoản tách riêng |
| Tổng năm, lọc thuê bao | `shared-pool-line-facts.service.ts:331–377` có hai nhánh cộng riêng, đều phải bổ sung F2 |
| Review và cảnh báo | `budget-review-pool-watch.service.ts:40–60` làm mất trường chi tiết trước writer |
| Dự báo phòng | `running-uncommitted-facts.service.ts:268–269` đã loại quyền theo vai, giữ nguyên |
| Chuyển ngân sách | `budget-adjustment-judge.service.ts:72–78` dùng tổng năm. F12 chỉ cộng phần ước tính tại phép xét chuyển |
| Số năm sau | `year-start-kept-seats.service.ts:36–61` đọc số lưu theo Request hoặc người hưởng. Phải khớp F14 |
| Dashboard | `manager-dashboard.service.ts:33–37,73–74` không tự cộng tiền phòng. Dashboard IT/Super Admin đang đọc số đếm. Chưa thấy phép cộng tiền kho độc lập cần sửa |
| Tệp xuất | Chưa tìm thấy đường xuất CSV/XLSX hoặc báo cáo khác trong mã BE tự cộng lại các thành phần tiền kho này |

---

# 7. Kết luận giao việc

**Không giao nguyên PLAN 0.4 cho coder AI.** Cần sửa tài liệu trước theo thứ tự sau.

1. **F14** — chốt cơ cấu tiền, ngày thực tế, migration, quota tháng, Request nhóm và đường đọc sau quét.
2. **F9** — thống nhất thứ tự khóa, nguồn replay và test chống ghi lặp.
3. **F3, F5, F10** — sửa truy vấn kỳ cũ, nguồn lịch sử phòng và thủ tục backfill.
4. **F1, F2, F6, F7, F8, F12** — khóa các đường đọc, hợp đồng API, fixture và giới hạn gate.
5. Đưa danh sách test cũ chịu ảnh hưởng vào PLAN rồi soát lại từng VD/MUT.

**Phần chưa kiểm:** Không chạy test, lint, migration, PostgreSQL hay kiểm đồng thời thực tế. Không truy cập VPS, mạng, `.env` hoặc dữ liệu thật. Các nhận định về test đỏ và deadlock là kết quả soát tĩnh. Chưa thể xác nhận số liệu trên VPS hoặc cổng triển khai đã hoàn tất.

Không sửa tệp, không commit. Rủi ro lớn nhất nếu giao ngay là **F14 ghi sổ không được hoặc làm lệch tổng tiền giữa Request, commitment và quota tháng**.