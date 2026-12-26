**Chưa giao SPEC/PLAN 0.6 cho coder.** Với dữ kiện của VD-F14c, công thức cho đúng **900.000 đ** trước hoàn và **861.290 đ** sau hoàn. Nhưng PLAN chưa bảo đảm ba thứ tự đều tạo ra cùng số đó. Với Request nhóm, mã hiện còn có thể hoàn hoặc áp tiền của người này vào phần cam kết của người khác.

Tôi đối chiếu [SPEC 0.6](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d6-don-code-tach-api-2026-12-23/SPEC-D6-F.md) và [PLAN 0.6](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PLAN-D6-F.md) với mã `f40d30661`. `src/`, `prisma/`, `test/` trong worktree khớp revision này.

## Critical

**R-1 · Critical — Thứ tự quét và cấp vẫn có thể đổi số tiền giữ.**  
**Vị trí** — `SPEC-D6-F.md:155–173`, `PLAN-D6-F.md:129–137,215`. Request duyệt 01/11, giá 300.000 đ, `T=3`, `L=1`. Hợp đồng bị rút tới 31/01 trước lượt quét rồi được gia hạn trước khi IT tạo quyền ngày 05/01. Quét trước thì `S=1`, giữ **300.000 đ**, sau hoàn còn **261.290 đ**. Cấp trước khi batch đọc Request thì quyền hết 04/04, `S=4`, giữ **900.000 đ**, sau hoàn còn **861.290 đ**. Batch bỏ qua Request đã có cam kết nên chênh **600.000 đ** tồn tại sau lượt quét. Còn một mâu thuẫn ngay trong công thức: duyệt 3 tháng ngày 15/11 cho `T=4, L=2`. Nếu hợp đồng sau đó bị cắt tới 31/01 thì `max(2,min(4,1))=2`, trong khi câu “chặn bởi ngày cuối” cho 1.  
**Bằng chứng** — `employee.repo.ts:74`, `provisioning-grant-writer.service.ts:199–217,472–486`, `year-start-commitments-batch.service.ts:199–208,326–338`.  
**Chữ thay** — “Chốt một mốc dữ kiện chung để tính phần giữ đầu năm. Quy định rõ khoản nào được giữ khi giới hạn hợp đồng thay đổi giữa mốc đó và ngày tạo quyền, hoặc khi `S<L`. VD phải chạy cả hai thứ tự với cùng lịch thay đổi hợp đồng và kiểm số giữ sau hoàn. Đánh GAP nếu số đã ghi và số theo ngày cấp có thể lệch mà thiết kế chưa có đường xử lý.”

**R-2 · Critical — Hoàn tiền và chốt tháng của nhóm dùng quota chung, thiếu phần thực giữ của từng người.**  
**Vị trí** — `PLAN-D6-F.md:128,136–137,148–162`. A giữ tháng 1, B giữ tháng 1–3, mỗi tháng 300.000 đ. A được cấp 05/02 thì `afterGrant` có thể hoàn 300.000 đ tháng 1 **và 42.857 đ tháng 2 của B**. Thu hồi hoặc điều chuyển cũng có thể nhắm vào tháng chỉ thuộc B vì giới hạn hiện lấy từ hạn quyền và danh sách tháng chung. Nếu A rút hoặc cấp thất bại, `shareToRelease` chỉ lấy dòng `held=true` lúc duyệt, nên phần `YEAR_START` của A vẫn bị giữ. Khi chốt tháng, dòng thực chi của A cũng có thể dùng quota tháng chỉ dành cho B. Giới hạn số dư của tháng chung vẫn cho phép các sai lệch này.  
**Bằng chứng** — `seat-release.policy.ts:180–230,237–249,278–294`, `group-grant.service.ts:94–109`, `group-withdrawal-aftermath.service.ts:45–59`, `line-allocation.policy.ts:94–104`, `commitment-month.policy.ts:118–137`, `seat-month-plan.policy.ts:106–145`.  
**Chữ thay** — “Mọi đường hoàn và áp thực chi của `YEAR_START` phải xác định phần tháng thực giữ, đơn giá và phần còn lại của đúng người hưởng gốc, theo cùng căn cứ đã tạo cam kết. Áp dụng cho `afterGrant`, thu hồi, điều chuyển, rút và thất bại từng người, cùng chốt seat-tháng. Kiểm A giữ tháng 1, B giữ tháng 1–3, rồi kiểm riêng từng đường và số dư của B. Nếu dữ kiện hiện có không xác định được phần đã giữ của từng người, đánh GAP trước khi giao F14.”

**R-3 · Critical — Số cam kết và dòng tháng có thể lệch khi đã đóng quyền sớm hoặc khi nhóm dùng hai mức giá.**  
**Vị trí** — `SPEC-D6-F.md:163–165`, `PLAN-D6-F.md:136–139,146,213`. Test B1A-04 hiện đúng: hai người giữ 8 tháng, người thứ ba đóng 31/03 nên giữ 3 tháng, tổng **11.400.000 đ**. Nếu chỉ thay cách đếm tháng bằng `settled.months`, người thứ ba vẫn qua `seatCountsOn` và có thể nhận 8 dòng tháng dù `keptAmountOf` chỉ tính tiền 3 tháng. Ngoài ra, một nhóm có người thuộc F14 và người phải dùng giá 01/01 vẫn có hai mức giá. Writer hiện nhân số seat với **một** `seatMonthlyMinor` rồi dồn chênh vào các tháng cuối. Tổng có thể đúng và tiền từng tháng vẫn sai.  
**Bằng chứng** — `year-start-commitments.policy.ts:75–86,211–230,301–333,409–431`, `commitment.service.ts:375–397`, `commitment-month.policy.ts:57–98`, `year-start-commitments-kept.integration-spec.ts:219–236,262–297`, `year-start-commitments-batch.service.ts:392–403`.  
**Chữ thay** — “Dùng cùng tập tháng của từng seat để tính tổng tiền và ghi dòng tháng. Áp giới hạn đóng thực tế (`validUntil`) và mốc bàn giao cho Request tiếp tục trước khi cộng. Giữ nguyên B1A-04 ở 11.400.000 đ, với tháng 1–3 có 3 seat và tháng 4–8 có 2. Kiểm tiền tháng bằng tổng giá của các seat trong chính tháng đó, kể cả nhóm có seat F14 và seat dùng cách cũ. Dòng tiền ngoại tệ đi qua đường bỏ qua và audit hiện hành.”

**R-4 · Critical — `afterGrant` không giải phóng cam kết năm duyệt khi hoàn tất vào tháng 1.**  
**Vị trí** — `SPEC-D6-F.md:166–169,220,223`, `PLAN-D6-F.md:136–147`. Với VD-F14c, **600.000 đ năm 2026** có thể còn `HELD` khi lượt quét tạo **900.000 đ năm 2027**. `afterGrant` chỉ tính hoàn cho năm cấp. Job chốt seat-tháng có thể trả hết cam kết 2026 khi không có thực chi và các tháng đủ điều kiện chốt. Nếu tháng 12 còn thiếu lượt tính, job hoãn dọn năm trước. Với quyền tạo tháng 12 và hoàn tất tháng 1, ngày tạo quyền tự nó không làm phát sinh thực chi tháng 12. Vì vậy coder không thể thực hiện chữ “tổng hai năm luôn bằng số đã duyệt” bằng các bước hiện có.  
**Bằng chứng** — `seat-release.service.ts:228–241,279–289`, `seat-release.policy.ts:278–294`, `assignment-seat-month.repo.ts:148–157`, `commitment-month-settlement.service.ts:65–94,213–235,247–269`.  
**Chữ thay** — “Trong VD-F14c/f kiểm riêng năm duyệt trước và sau chốt. `afterGrant` trả phần trước cấp của năm cấp. Cam kết `K2` năm duyệt còn treo được xử lý theo lượt chốt tháng và dọn năm cũ, sau khi tháng 12 đủ điều kiện. Sau chốt, ca không có thực chi năm duyệt phải còn giữ 0 đ. Ghi rõ thời điểm mà bất biến tổng tiền phải đúng. Nếu yêu cầu đúng ngay khi tạo cam kết 01/01, đánh GAP cho đường hoàn năm cũ.”

**R-5 · Critical — Đường đọc năm sau vẫn có thể dùng sai người, sai Cost Center hoặc trả rỗng.**  
**Vị trí** — `SPEC-D6-F.md:177–179`, `PLAN-D6-F.md:127–144,213`. Lookup theo người hưởng gốc nhưng `grantedSeatsOf` nhận `employeeId` ở **đuôi** chuỗi. `RenewalBoundaryService` hiện trả `false` ngay cho `GROUP_GRANT`; nếu chỉ chèn phép tính trước nhánh `nextYearAmountMinor` trống, quyền nhóm vẫn có thể bị tính tiền lại tháng đã giữ. Ở màn kiểm ngân sách, VD-F14e có `L=0` nên bị loại **trước khi gọi** bản quét thử, dù F14 tính ra 300.000 đ. Với `lateGrantCarries`, dùng `resolvePending` sẽ gán chi tiết theo phòng của Request ở thời điểm đọc, trong khi lượt quét chọn phòng chịu tiền và cam kết đã có một Cost Center cụ thể. Sau khi khoản đã tất toán và phòng đổi Cost Center, chi tiết lịch sử có thể lọt vào phạm vi của trưởng phòng khác.  
**Bằng chứng** — `open-grant-task.repo.ts:188–235`, `year-start-commitments-batch.service.ts:265–285,494–515`, `renewal-boundary.service.ts:63–85`, `budget-check-view.service.ts:32–49,55–68`, `next-year-budget.service.ts:42–64`, `carried-over-rows.service.ts:75–95`, `carried-over.service.ts:27–36,66–71`.  
**Chữ thay** — “Mang khóa người hưởng của dòng duyệt gốc từ chuỗi quyền qua cả năm nơi đọc. Khi tiếp tục từ quyền nhóm thuộc F14, xét tháng của đúng người trước nhánh `GROUP_GRANT`; tháng cuối có tiền của cam kết chung không thay được tháng cuối của người đó. Với Request đã duyệt, lấy phần năm sau tính được trước khi lọc `>0` ở `NextYearBudgetService`. `lateGrantCarries` dùng tập seat đủ điều kiện và Cost Center của lượt quét trước khi có cam kết, dùng `cost_center_id` của cam kết sau khi đã tạo, và áp phạm vi đọc trước khi trả dữ liệu. Giữ chi tiết ngoài `rowsOf`.”

## Required

**R-6 · Required — PLAN chưa chỉ ra cách Nest cấp service chung cho cả năm nơi.**  
**Vị trí** — `PLAN-D6-F.md:116–144`. `RenewalBoundaryService` thuộc `RequestsRoutingFacadeModule`. `YearStartKeptSeatsService` thuộc `RequestsWorkFacadeModule`, vốn import Routing. Batch, màn chi phí và listener chuyển năm thuộc `RequestsModule`, vốn import Work. Đăng ký provider chung chỉ ở `RequestsModule` làm Routing và Work thiếu dependency. Đăng ký ở Work rồi cho Routing import ngược tạo vòng. `switchSourceAssignmentId` cũng là dữ kiện của **Assignment**, chưa có trên Request chưa tạo tác vụ. `switchFromAssignmentId` của Request chỉ cho biết có đổi gói, chưa xác định đổi tại chỗ.  
**Bằng chứng** — `requests-routing-facade.module.ts:25–58`, `requests-work-facade.module.ts:55–83,103–113`, `requests.module.ts:288–317,432–441`, `requests.prisma:132–133`, `provisioning-grant-writer.service.ts:199–217`, `lint-debt.gate-spec.ts:32–35`.  
**Chữ thay** — “Đăng ký `SettledNextYearService` và repo dòng tiền trong `RequestsLateGrantReadModule`, export service và import module này từ Routing, Work và Requests. Đọc loại gói qua `CatalogPricingApi`, ngày quyền gốc và cờ đổi tại chỗ qua một API đọc thuộc facade licensing. Facade đọc không phụ thuộc các module Requests. Với Request đổi gói chưa có tác vụ, nêu rõ căn cứ phân loại trước lượt quét. Giới hạn batch ở tham số thứ 8 và chuyển phần dựng dữ kiện sang `late-grant/`.” Batch hiện **473/500 dòng mã**, repo open grant **467/500** theo đếm tĩnh. Chỗ thêm chữ ký trong hai tệp vẫn cần đo lại sau khi viết.

**R-7 · Required — Hai test F14 đang khóa kết quả mới nhưng PLAN chưa ghi tên và kỳ vọng thay.**  
**Vị trí** — `PLAN-D6-F.md:24,146`. Các ca này có dữ kiện định giá thật, và khác cả **số tháng giữ** chứ không chỉ đơn giá:

| Tệp và tên ca hiện tại | Kỳ vọng 0.6 theo phép tính |
|---|---|
| `year-start-commitments-kept.integration-spec.ts:167` — `T-RQ2 (K2, 12 months): 375.000 approved on 20/11 ...` | 20/11 + 12 tháng kết thúc 19/11 năm sau, tính được `2+11=13` tháng lịch. Chưa cấp, `S≤12`, nên giữ **12 × 375.000 = 4.500.000 đ**, `seat_monthly_minor=375000`. Số lưu lúc duyệt vẫn là 4.125.000 đ cho năm sau. |
| `year-start-commitments-kept.integration-spec.ts:182` — `T-XY1: a group of three at 600.000 for 9 months from 15/11 ...` | Mỗi người `T=2+8=10`; cả ba chưa cấp nên giữ **18.000.000 đ**, thay kỳ vọng 14.400.000 đ ở cam kết. Các dòng tiền đã duyệt vẫn là 4.800.000 đ/người cho năm sau. |

**Bằng chứng** — `term-limit.ts:184–197,263–274`, `pricing.policy.ts:192–195,213–239`, `group-spend-hold.service.ts:118–141,149–183`, hai test trên.  
**Chữ thay** — “Ghi hai ca tích hợp trên vào mục Test cũ, với kỳ vọng cam kết và kỳ vọng số lưu lúc duyệt riêng. Với `T=13`, ghi rõ lượt này giữ tối đa 12 tháng và phần lịch vượt năm nhận được xét ở lượt nào. Giữ kỳ vọng B1A-04 theo R-3.” Các fixture batch thiếu giá, thiếu căn cứ số tháng, quyền vô hạn và K1 không thuộc hai thay đổi này.

**R-8 · Required — Ba fixture chưa bắt được đột biến được giao.**  
**Vị trí** — `SPEC-D6-F.md:197,202,209–211,235,237,242`. Trong VD-F3c, gia hạn thật đóng dòng cũ ngày 30/11, nên bỏ giới hạn mới theo kỳ kế vẫn có thể xanh. Trong VD-F5c, nếu chỉ đưa kỳ năm nay vào `approvedYearsOf`, câu đọc phòng đã loại phòng bắt đầu năm sau, nên bỏ bộ lọc bên trong vẫn xanh. Trong VD-F9e, kết nối thứ hai chỉ giữ Request nhỏ hơn thì tạo được chờ một chiều, chưa buộc hai cách khóa cho kết quả khác nhau. VD-F9c cũng cần ngày duyệt cụ thể để tránh dựng cam kết `APPROVAL` năm 2027 rồi đi qua nhánh bỏ qua của lượt quét.  
**Bằng chứng** — `subscription-period.service.ts:269–272`, `subscription-line-ends.ts:8–17`, `cycle-reserve.service.ts:77–93`, `department.repo.ts:339–343`, `commitment.repo.ts:147–169`, `year-start-commitments-batch.service.ts:326–338`.  
**Chữ thay** — “F3c thêm ca cấp hàm lịch: kỳ cũ còn dòng chưa đóng, kỳ kế bắt đầu 01/12, lịch cũ tự gia hạn, kiểm kỳ cũ dừng ở 30/11. F5c gọi `approvedYearsOf` với cả hai năm và phòng B có Unit, kiểm riêng kết quả năm nay. F9e dựng hai kết nối với điểm đồng bộ, bên kia giữ mã thấp rồi xin mã cao, và kiểm listener lấy hợp ID một lần theo thứ tự. F9c duyệt 12 tháng ngày 01/12/2026, 100.000 đ/tháng, cấp 02/01/2027; kiểm cam kết có nguồn `YEAR_START`.”

**R-9 · Required — F7 thiếu bước nối trường mới vào phản hồi tổng quan.**  
**Vị trí** — `PLAN-D6-F.md:54–57`, `SPEC-D6-F.md:204,240`. Làm đúng hai bước ghi trong PLAN tạo được phép tính và trường DTO, nhưng `companySpending` dựng `sharedPoolLines` bằng object riêng và chưa gọi service dự báo. VD-F7 sẽ thiếu trường hoặc lỗi typecheck nếu DTO bắt buộc trường mới.  
**Bằng chứng** — `budget-table-view.service.ts:30–37,111–146`, `budget.dto.ts:414–446`.  
**Chữ thay** — “Đăng ký service dự báo trong module Budgets. Inject vào `BudgetTableViewService` và nối kết quả vào `sharedPoolLines.roleRightForecast` trong `companySpending`. VD-F7 đọc qua API tổng quan, kiểm 1.500.000 đ và kiểm `total` giữ nguyên.”

## Tính tay F14

`L` và `T` dưới đây lấy từ giá đã duyệt. `calendarMonthsIn` đếm cả tháng đầu và tháng cuối nếu có ngày sử dụng. Kết quả là **số tháng giữ theo phép tính**, trước khi áp các điều kiện ghi sổ ở R-1 đến R-5.

| VD | Kết quả |
|---|---|
| F14, F14b | F14 `(T,L,N,S)=(3,1,1,3)` → **2 tháng**, 600.000 đ. Năm duyệt hoàn `300.000 + round(9×300.000/31) = 387.097`, còn **212.903 đ**. F14b `S=1` → **1 tháng**, 300.000 đ. |
| F14c | Chưa tạo quyền tại 01/01: `(3,1,0,12)` → **3 tháng**. Đã hoàn tất 05/01: `(3,1,0,4)` → **3 tháng**. Với đúng ba dòng tháng, hoàn **38.710 đ**, còn **861.290 đ**. Tháng 2 có dòng để áp thực chi. Ba thứ tự còn phụ thuộc R-1, R-3 và R-4. |
| F14d, F14h | F14d A **2 tháng**, B **1 tháng** vì `N=2`, tổng **900.000 đ**. F14h `exactAmounts` đọc hợp đồng tại ngày duyệt: A `T=2,L=0`, B `T=3,L=1`. Gia hạn hợp đồng A trước khi cấp đổi hạn quyền, nên với `N=1`, A **1 tháng**, B **2 tháng**. |
| F14e, F14f | F14e `(2,0,1,2)` → **1 tháng**, 300.000 đ. F14f `(2,0,0,12)` khi quét và `(2,0,0,3)` sau cấp đều → **2 tháng**, hoàn 38.710 đ, còn **561.290 đ**. |
| F14g, F14i | F14g nằm ngoài phạm vi và quyền hết 31/12, nên **0**. F14i `(3,1,0,1)` → **1 tháng**; trước 01/01 khi chưa cấp đọc `L=1`. |
| F14k, F14l | F14k(a) giữ tháng 1 nên kỳ tiếp tục tính từ tháng 2. F14k(b) duyệt và cấp 10/11, hạn 09/02: `(4,2,2,2)` → giữ tháng 1–2, kỳ tiếp tục tính từ tháng 3. F14l `(2,0,2,1)` → **0**; những ngày đầu tháng 1 đi vào thực chi ngoài cam kết. |

Ba phép thử thêm đáng đưa vào fixture:

- **Duyệt và cấp đúng hạn giữa tháng.** Duyệt/cấp 15/11 trong 3 tháng, hết 14/02, có `T=4,L=2,N=2,S=2`. Kết quả vẫn **2 tháng**. Nếu cùng Request cấp 10/12, `N=1,S=3`, kết quả **3 tháng**. Dùng `termMonths=3` làm `T` sẽ hụt 300.000 đ.
- **Cấp ngày 31.** VD-F14c hoàn tất 31/01, quyền 3 tháng hết 29/04 theo cách kẹp ngày của `addMonths`. `S=4`, giữ tháng 1–3, hoàn **290.323 đ** tháng 1, còn **609.677 đ**. Tháng 4 không có quota từ cam kết này. `fiscal-year.ts:15–27`, `term-limit.ts:20`, `seat-month-cost.ts:29–34`.
- **Tạo quyền tháng 12, hoàn tất tháng 1.** Request 2 tháng duyệt 01/11, tạo quyền 01/12, hoàn tất 05/01. Hạn ghi là **31/01**, vì hoàn tất chỉ kẹp hạn đã ghi chứ không dựng lại hai tháng từ 05/01. `(2,0,0,1)` → giữ **300.000 đ**, hoàn **38.710 đ**, còn **261.290 đ**. Fixture dùng hạn 04/03 sẽ không dựng được qua luồng này. `provisioning-grant-writer.service.ts:467–486`, `assignment.service.ts:526–541`.

Bản ghi gốc giữ được nghĩa của `granted_on` và hạn đã chốt khi cấp. Chuyển sang kỳ thuê bao mới và gia hạn tạo bản ghi kế tiếp, còn thu hồi đóng `valid_until`. Vì vậy cần đọc bản gốc để tính F14 và đọc chuỗi hiện hành để biết quyền còn đứng ngày 01/01, ai chịu tiền và phần nào đã đóng. Tác vụ đổi gói tại chỗ phải nhận diện theo liên kết trên Assignment. `assignment-carry.repo.ts:30–46`, `assignment-renewal.service.ts:53–85`, `assignment-end.service.ts:63–96`, `20261231010600_licensing_in_place_plan_switch/migration.sql:79–85`.

## Đối chiếu báo cáo trước

- **05** — D-01/D-02 đã phân biệt tháng lịch, ngày tạo và ngày hoàn tất, nhưng còn ca biên R-1 và R-7. D-03/D-04, C-01/C-02 và I-02 đã bỏ đường tăng cam kết bị trigger chặn, nhưng bất biến tiền và quota còn ở R-2 đến R-4. C-03 và I-03 còn R-5/R-6. F9 đã có một listener và thứ tự khóa chung theo D-05, I-01/I-04/I-07, còn fixture R-8. C-04 đã mở lại kỳ hóa đơn cũ. D-07 còn R-9. I-09 đã ghi các trần và nhiều test cũ, còn thiếu R-6/R-7. Các sửa D-06/D-08, C-06–C-13, I-05/I-08/I-10 đã có trong 0.6. Với C-05/I-06, giữ mức xử lý của bảng tổng hợp cho hành vi hiện tại; R-8 chỉ nêu điểm mù của fixture mới.
- **06** — V-01–V-04 đã bỏ cơ chế cộng thêm của 0.5. Chênh tiền giữa hai thứ tự và thiếu căn cứ theo người vẫn tái hiện được bằng R-1–R-4. Z-01/Z-02 đã liệt kê thêm nơi đọc và tách `lateGrantCarries` khỏi tổng, còn R-5/R-6. H-01 đã lấy hai năm theo từng người, H-02/H-03 còn xung đột về hạn ở R-1. Z-03, H-04/H-05, S-01/S-03 đã có chữ sửa. S-02 đã đóng cho F2e, còn F5c ở R-8. S-04 ngoài ngưỡng báo cáo.

Các VD còn lại của F1–F8, F10 và F12 khớp cột *Thì* khi dựng đúng dữ kiện. Với F9, số **3.226 đ** cho một ngày tháng 1, **1.196.774 đ** còn giữ khi cấp 02/01 và **0 đ** ở phòng cũ khi điều chuyển hiệu lực 01/01 đều khớp phép tính. Kết quả thực tế của listener và các lần xen giữa batch vẫn cần kiểm theo R-2 và R-8.

**Phần chưa kiểm** — Chưa chạy test, lint, mutation, migration hay giao dịch hai kết nối trên PostgreSQL. Chưa kiểm dữ liệu VPS cho nợ #14. Đây là xác nhận tĩnh; các điểm chặn giao việc là số giữ phụ thuộc thứ tự và thiếu căn cứ để hoàn hoặc áp tiền theo từng người.