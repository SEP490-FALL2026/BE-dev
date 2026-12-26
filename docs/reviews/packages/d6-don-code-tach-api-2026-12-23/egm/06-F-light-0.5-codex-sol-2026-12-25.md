# Soát EGM lát F, bản 0.5

**Chưa sẵn sàng giao coder.** F14 còn ba đường có thể ghi sai cam kết: lượt 01/01 đang chạy dở, cam kết đã được tạo theo giá 01/01, và cam kết có phần tiền tháng của nhiều người. Một đường đọc ngân sách năm sau cũng đang thiếu trong PLAN.

Tôi soát bản 0.5 trong worktree, đối chiếu báo cáo 0.4, bảng xử lý, quyết định Owner và các mục liên quan trong BRD. `src/`, `prisma/`, `test/` không có diff so với `f40d30661`. Trong báo cáo, **SPEC** và **PLAN** là hai tệp dưới đây. [SPEC-D6-F.md](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d6-don-code-tach-api-2026-12-23/SPEC-D6-F.md) · [PLAN-D6-F.md](/D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PLAN-D6-F.md)

## 1. Zoom Out — vấn đề gốc và tái sử dụng

### Z-01 · Critical — Hai đường đọc số năm sau vẫn có thể lệch nhau

**Vị trí** — SPEC F14, dòng 175 và PLAN F14, dòng 133–142.

**Kịch bản** — VD-F14 cấp ngày 10/12. Lượt 01/01 đọc 600.000 đ sau sửa, nhưng bảng ngân sách năm 2027 vẫn có thể dùng 300.000 đ. `spend-approval-view/next-year-budget.service.ts` chỉ là một đường đọc. Tổng quan ngân sách lấy chi phí đang chạy qua `NextYearKeptContributions`, nơi `YearStartKeptSeatsService` tự đọc phần đã lưu. Đường này cũng bỏ qua seat có số gốc `null`, đúng ca VD-F14e. `RenewalBoundaryService` còn đọc số gốc sau khi quyền trước đã cấp để quyết định tháng ranh giới có được tính tiền lần nữa hay không. Nhận định ở PLAN dòng 142 vì vậy sai.

**Bằng chứng** — `src/modules/requests/year-start-commitments/year-start-kept-seats.service.ts:36–61`, `src/modules/budgets/running-uncommitted/running-uncommitted-facts.service.ts:95–109`, `src/modules/budgets/budget-view/budget-view-numbers.service.ts:40–56`, `src/modules/requests/repricing/renewal-boundary.service.ts:63–105`.

**Chữ thay** — “Dùng chung phép đọc phần năm nhận theo Request, người hưởng và năm cho `keptNumbersOf` và `YearStartKeptSeatsService`. Nếu số gốc trống và có dòng đẩy, dùng số đẩy. Giữ điều kiện loại phần đã có cam kết ở nơi đang áp dụng. Rà riêng `RenewalBoundaryService`: với quyền trước đã cấp, kiểm tháng ranh giới theo các tháng đã thực sự định giá hoặc cấp phần cam kết sau F14. Ghi bằng chứng cho từng nơi giữ số gốc.”

### Z-02 · Required — Danh sách chuyển năm cần đọc chi tiết mà không đổi tập dùng để lập ngân sách

**Vị trí** — SPEC F14, dòng 183 và VD-F14f. PLAN F14, dòng 138.

**Kịch bản** — Sau khi Request đã có cam kết 2027, nguồn `rowsOf` hiện loại Request đó trước khi tính dự kiến. Câu “tổng của danh sách vì cam kết đã gồm” mô tả sai tổng endpoint. Nếu coder đưa Request trở lại `rowsOf` để hiện `lateGrantCarries`, nó có thể quay lại tổng dự kiến, sàn phiên bản và cả XLSX BM-12. Nếu coder chỉ gắn chi tiết vào dòng đang có, Finance lại không thấy ca đã tạo cam kết.

**Bằng chứng** — `src/modules/requests/year-start-commitments/year-start-commitments-batch.service.ts:199–208,326–338`, `src/modules/budgets/carried-over/carried-over.service.ts:27–63`, `src/modules/budgets/budget-forms/version-form-template.service.ts:44–65`, `src/modules/budgets/budget-forms/version-form-template.policy.ts:37–45,93–94`.

**Chữ thay** — “Giữ `items`, phân trang và `totals` theo nguồn dự kiến hiện có. Ở phản hồi `/carried-over`, đọc `lateGrantCarries` của các cam kết đã tạo theo đúng tổ chức, năm và Cost Center của truy vấn. Áp quyền của endpoint trước khi đọc chi tiết. Chi tiết này đứng ngoài `rowsOf`, sàn phiên bản và dữ liệu BM-12. Với khoản chưa tạo cam kết, `rowsOf` lấy số dự kiến đã tính F14 từ lượt quét thử.”

### Z-03 · Required — F12 đã có nguồn liệt kê thuê bao đang phục vụ

**Vị trí** — PLAN F12, dòng 81.

**Kịch bản** — Cụm “thiếu thì mở rộng hàm đó” cho phép coder mở thêm truy vấn dù đã có API liệt kê thuê bao phục vụ theo ngày, kể cả thuê bao chưa có người giữ. Câu đọc ID dòng đang phục vụ là bước riêng. Dùng tồn kho `free` để thay công thức cũng sai vì `free` trừ mọi quyền giữ chỗ, còn F12 chỉ trừ quyền thường có phòng chịu tiền.

**Bằng chứng** — `src/modules/catalog/public/catalog.api.ts:322–325,403–408`, `src/modules/licensing/shared-pool/shared-pool-vacancy.service.ts:21–41`, `src/modules/budgets/shared-pool-line/shared-pool-line-facts.service.ts:307–314`.

**Chữ thay** — “Dùng `CatalogApi.getSubscriptionsGrantingOn(today, tx)` lấy thuê bao `K2`, rồi lấy các dòng còn phục vụ của từng thuê bao. Đọc số seat mua có hiệu lực tại `today` từ sổ số seat và giá theo `lineMonthPrice`. Đếm quyền phòng chịu tiền theo F12 ở từng dòng.”

## 2. Inventive Catalyst — các yêu cầu xung đột

### V-01 · Critical — Cờ hoàn tất cả lượt và trạng thái từng Request không cùng thời điểm

**Vị trí** — SPEC F14, dòng 177–185. PLAN F14, dòng 127–131 và F9, dòng 92.

**Kịch bản** — Batch đầu đã tạo 300.000 đ cho Request của VD-F14c. IT cấp ngày 05/01 trước khi batch cuối đóng lượt. `completed=false` nên PLAN chỉ ghi dòng đẩy. Batch sau đi tiếp qua con trỏ, còn listener F9 chỉ gọi `afterGrant`. Kết quả có thể trả 38.710 đ trên 300.000 đ và còn **261.290 đ**, thiếu **600.000 đ** so với VD.

**Bằng chứng** — `src/modules/requests/year-start-commitments/year-start-commitments.service.ts:110–143`, `src/modules/requests/year-start-commitments/year-start-commitments-batch.service.ts:133–147,326–338`, `src/modules/requests/grant/seat-release.service.ts:228–241`.

**Chữ thay** — “Dưới khóa Request, xét cam kết `(requestId, toYear)` trước. Có cam kết thì xử lý phần đẩy trước `afterGrant`, kể cả khi cả lượt còn chạy. Chỉ để batch xử lý nếu Request chưa được quét. Nếu batch đã đi qua Request hoặc cả lượt đã xong và chưa có cam kết, dùng đường tạo một mục. Thêm VD giữ lượt ở giữa hai batch và kiểm đúng 861.290 đ sau khi lượt hoàn tất.” Chi phí triển khai là thêm một phép đọc tiến độ theo Request và một ca kiểm xen kẽ.

### V-02 · Critical — Số năm sau chưa lưu vẫn có thể đã được giữ đủ theo giá 01/01

**Vị trí** — SPEC F14, dòng 175–180 và VD-F14f. PLAN F14, dòng 125–130.

**Kịch bản** — Request bản hiện hành có hai tháng, giá duyệt 300.000 đ/tháng, chưa nhận tác vụ và chưa lưu phần năm sau. Lượt 01/01 có thể dựng hạn 28/02 và giữ hai tháng theo giá hôm đó. Nếu giá 01/01 là 350.000 đ, cam kết đã có **700.000 đ**. Khi cấp ngày 05/01, công thức cho phần đẩy **600.000 đ**. Cộng thẳng như PLAN đưa cam kết lên **1.300.000 đ**, vượt số đã duyệt. VD-F14f giả định cam kết chưa có chỉ vì số lưu trống.

**Bằng chứng** — `src/modules/requests/year-start-commitments/year-start-commitments.repo.ts:301–331`, `src/modules/requests/year-start-commitments/year-start-commitments-batch.service.ts:431–453`, `src/modules/requests/year-start-commitments/year-start-commitments.policy.ts:301–336`.

**Chữ thay** — “Phân biệt tiền đẩy trên Request với số thực sự cần bổ sung vào cam kết. Kiểm số đã giữ cho seat đó, gồm phần quét 01/01 định giá khi số lưu trống. Bổ sung VD cho ca đã giữ theo giá 01/01 khác giá duyệt. Nếu cam kết cần giảm hoặc phân bổ lại để đạt số sau cấp, ghi GAP ở nhánh đó trước khi giao F14. VD-F14f phải nêu dữ kiện khiến lượt quét thực sự chưa tạo cam kết.” Chi phí triển khai là phải xác định được phần đã giữ của seat trong cam kết chung.

### V-03 · Critical — Quota tháng của cả nhóm không cho biết tháng nào của một người đã được giữ

**Vị trí** — SPEC F14, dòng 179 và 185. PLAN F14, dòng 128–131.

**Kịch bản** — Tháng 2 đã có 300.000 đ của người B. Người A được cấp trễ và cũng cần giữ 300.000 đ cho tháng 2. Điều kiện “tháng đầu tiên chưa đủ một giá tháng” nhìn vào tổng tháng sẽ bỏ qua tháng 2 của A. Với Request đơn cấp sau khi phần tháng 1 đã được trả hết lúc chốt tháng, cam kết có thể đã ở `RELEASED`. Ca này vẫn nằm trong phạm vi ngày của SPEC nhưng phép tăng chỉ nhận `HELD`. Chạy trước và sau lượt quét vì vậy chưa có cùng kết quả xác định.

**Bằng chứng** — `src/modules/requests/year-start-commitments/year-start-commitments.policy.ts:409–432`, `src/modules/budgets/commitment/month/commitment-month.policy.ts:55–95`, `src/modules/budgets/commitment/month/commitment-month-settlement.service.ts:128–136,293–307`, `src/modules/budgets/budget/commitment.repo.ts:218–226,318–338`.

**Chữ thay** — “Lập phần cần giữ theo từng người và tháng từ ngày cấp thực tế. So với phần đã giữ của chính người đó rồi mới gộp delta theo cam kết và tháng. Kiểm cả tiền đã trả, tháng đã chốt và trạng thái cam kết. Thêm ca hai người cùng tháng và ca cấp sau khi chốt tháng 1. Ghi GAP trước khi giao nếu phép tăng chỉ nhận `HELD` chưa biểu diễn được kết quả yêu cầu.” Chi phí triển khai là phải đối soát phần từng người trước khi ghi vào sổ gộp.

### V-04 · Required — Hai guard mới chỉ kiểm phép trừ, chưa kiểm nghiệp vụ tăng

**Vị trí** — PLAN F14, dòng 109–111 và 126–131.

**Kịch bản** — Một cập nhật đồng thời `amount_minor += 300000` và `raised_minor += 300000` qua điều kiện mới dù cam kết không do lượt 01/01 tạo hoặc các dòng tháng không tăng. Hai test cũ nêu trong PLAN chỉ kiểm trường hợp sửa một cột. `reference` trong chữ ký cũng chưa có nơi ghi hay điều kiện sử dụng, trong khi dòng đẩy mới là bằng chứng chạy lại.

**Bằng chứng** — `prisma/migrations/20261204000000_w3_final_guards_and_uniques/migration.sql:56–66`, `prisma/migrations/20261201000100_w3_commitment_months_pool_figures/migration.sql:37–73`, `src/modules/budgets/commitment/commitment.service.ts:375–397`.

**Chữ thay** — “Phép tăng chỉ áp cho cam kết `YEAR_START` đủ điều kiện, dưới khóa quy định. Một giao dịch ghi dòng đẩy, cập nhật cam kết và các dòng tháng, đồng thời kiểm tổng delta tháng bằng delta cam kết. Dùng dòng đẩy theo `assignment_id` làm bằng chứng chống lặp và ghi audit cùng giao dịch. Kiểm từ chối tăng sai nguồn cam kết, tăng thiếu phần tháng và ghi lại cùng Assignment.” Chi phí triển khai là thêm kiểm tra tại đường ghi và các ca thử sửa đồng thời hai cột.

## 3. Comprehension — cách coder đọc tài liệu

**Tài liệu đề xuất gì.** Lát F sửa cách tính và hiển thị tiền kho, nhắc hóa đơn, lọc cam kết, dự phòng và các khoản đầu năm. Với F14, số duyệt là căn cứ gốc, dòng đẩy ghi phần chuyển năm của từng seat, còn sổ cam kết ghi số thực tế đang giữ.

**Theo tài liệu, hệ thống hiện hoạt động thế nào.** Số tháng tại lúc duyệt được lưu trên Request hoặc dòng tiền từng người. Lượt 01/01 tạo cam kết theo batch, từ số đã lưu hoặc từ giá ngày 01/01 khi cần tính lại. Khi cấp trễ, đường hiện có chỉ trả phần ngày trước cấp theo cam kết và phần tháng đã tồn tại.

### H-01 · Critical — `amountMonths` có hai nghĩa trong Request nhóm

**Vị trí** — SPEC F14, dòng 159–162. PLAN F14, dòng 124–125.

**Kịch bản** — Một người được duyệt hai tháng vì hợp đồng ngắn, người kia được duyệt ba tháng. `amountMonths` trên Request nhóm là ba. Nếu hợp đồng người thứ nhất được kéo dài trước ngày cấp, ngày hết quyền thực tế có thể cho phép đẩy hai tháng. Lấy `T` của cả nhóm sẽ đẩy dư một tháng của riêng người này.

**Bằng chứng** — `src/modules/requests/access-request/pricing.policy.ts:310–351`, `src/modules/requests/group-line-decisions/group-spend-hold.service.ts:145–183`, `prisma/models/requests.prisma:394–408`.

**Chữ thay** — “Request đơn lấy số tháng năm duyệt từ bản giá đã duyệt. Request nhóm lấy **cả phần năm duyệt và phần năm nhận** từ `access_request_line_amounts` của đúng `employeeId` và đúng năm, quy ra tháng theo đơn giá đã duyệt. `amountMonths` cấp Request nhóm chỉ mô tả thời hạn dài nhất. Nếu dữ liệu cũ thiếu căn cứ tiền của người hưởng, ghi GAP cho ca đó.”

### H-02 · Critical — Ngày hoàn tất, ngày bắt đầu quyền và ngày dùng để dựng hạn chưa được nối rõ

**Vị trí** — SPEC F14, dòng 166, VD-F14c và VD-F14f. PLAN F14, dòng 118–124.

**Kịch bản** — Tạo Assignment ngày 02/12 rồi hoàn tất ngày 10/12. Mã dựng hạn ở đường tạo Assignment. Khi hoàn tất, mã chỉ giới hạn ngày hết đã có tối đa 12 tháng từ ngày hoàn tất. Vì vậy VD dựng Assignment ngày cấp và VD tạo trước đều có thể được coder gọi là “cấp trễ”, nhưng cho ngày hết khác nhau. F14 bản này chỉ đọc ngày đã ghi nên cần nói rõ giới hạn đó.

**Bằng chứng** — `src/modules/licensing/provisioning/tasks/provisioning-grant-writer.service.ts:467–486`, `src/modules/licensing/assignment/assignment.service.ts:526–541`, `src/core/term-limit.ts:19–34`, `src/modules/licensing/provisioning/tasks/provisioning-grant-completion.service.ts:195–206`.

**Chữ thay** — “Dùng `facts.grantedOn` làm ngày hoàn tất nghiệp vụ và `facts.expectedEndDate` làm ngày cuối đã ghi sau hoàn tất. Ghi riêng ngày tạo Assignment, ngày hoàn tất và ngày hết đã ghi trong VD-F14, F14b, F14c, F14e, F14f. Với tác vụ đã mở từ trước, nếu hạn đã ghi khác hạn mà VD yêu cầu, dừng ca đó ở GAP và ghi hai ngày hết cụ thể.”

### H-03 · Required — Công thức F14 chưa nói rõ ca phần đã lưu dài hơn quyền thực tế

**Vị trí** — SPEC F14, dòng 155–171 và 175.

**Kịch bản** — Phần đã lưu là hai tháng năm sau, nhưng khi cấp, hợp đồng cắt ngày hết còn 31/01. `S=1`, `L=2`, nên `đẩy=0` và hai tháng đã lưu vẫn được đọc nguyên. Câu “chốt lại phần năm nay và năm sau” có thể khiến coder tự giảm tháng; công thức lại chỉ cho tăng. Cũng cần tách **cơ cấu 300.000 + 600.000** trên màn Request khỏi **212.903** thực còn giữ của năm duyệt trong VD-F14.

**Bằng chứng** — `SPEC-D6-F.md:157–175,217–218`, `D:/FPT/FALL2026/Docs/Decisions/project-decisions.md:575`, `src/modules/requests/year-start-commitments/year-start-commitments.policy.ts:211–230`.

**Chữ thay** — “Bảng tháng dùng năm ngân sách trong bản giá đã duyệt. Một tháng lịch được tính khi quyền giao với ít nhất một ngày trong tháng đó. Kết quả `đẩy` là số tháng chuyển trên cơ cấu giá, còn số dư cam kết tính sau các khoản trả. Khi `min(T − N, S) < L`, công thức cho 0 tháng đẩy. Ghi rõ ca này nằm ngoài nghiệp vụ chỉ tăng của F14 hay cần một quy tắc chốt khác trước khi giao coder.”

### H-04 · Required — VD-F3c gộp kỳ có lịch thanh toán với khoản đã quá hạn

**Vị trí** — SPEC F3, dòng 55 và VD-F3c, dòng 199.

**Kịch bản** — IT ghi gia hạn ngày 01/12. Kỳ mới có ngày thanh toán 01/12, nhưng API danh sách thiếu hóa đơn chỉ hiện khi đã qua hạn nộp. “Đọc ngay sau khi ghi” và “đọc ngày 10/12” đang dùng chung một kỳ vọng.

**Bằng chứng** — `src/modules/requests/purchase-invoice/purchase-invoice-missing-periods-query.service.ts:224–231,285–304,464–479`.

**Chữ thay** — “Ghi gia hạn ngày 01/12, lịch neo ngày 01, không hoãn hóa đơn và dùng lịch làm việc của fixture. Ngày 01/12, danh sách còn hai khoản cũ 01/10 và 01/11. Đọc lại sau hạn nộp của khoản 01/12, chẳng hạn 10/12 với fixture đó, thì có thêm khoản 01/12 của kỳ mới. Kiểm `subscriptionId` để xác nhận kỳ cũ không sinh khoản 01/12.”

### H-05 · Required — Giá trị `false` của `releasable` chưa có hợp đồng

**Vị trí** — SPEC F4, dòng 61. PLAN F4, dòng 150–152.

**Kịch bản** — FE gửi `releasable=false&state=RELEASED`. Coder có thể bỏ lọc, chọn nhóm không trả được, hoặc trả 422 vì thấy tham số đi cùng `RELEASED`. Ba cách cho kết quả khác nhau.

**Bằng chứng** — `SPEC-D6-F.md:57–61,201`, `src/modules/requests/spend/commitment-release.listener.ts:7,28–32`, `src/modules/budgets/commitment/commitment.service.ts:181–194`.

**Chữ thay** — “Bỏ tham số hoặc truyền `releasable=false` thì giữ hành vi danh sách hiện tại. Chỉ khi `releasable=true` mới ép phạm vi `HELD`, dùng cùng tập trạng thái cuối với `canReleaseRemainder` và trả 422 nếu `state` được truyền khác `HELD`.”

## 4. Structural và Style — bố cục, kiểm chứng và câu chữ

### S-01 · Required — Có ba cách đọc điều kiện bắt đầu

**Vị trí** — SPEC dòng 7, PLAN dòng 5 và PLAN chung.

**Kịch bản** — Khi 5B đã vào `dev` nhưng phần khác của Đợt 5 còn mở, SPEC cho phép bắt đầu mà PLAN lát F thì chưa. Sau khi xong Đợt 5, ghi chú AI Gói 4 ở PLAN chung còn lệch với quyết định đang được viện dẫn.

**Bằng chứng** — `SPEC-D6-F.md:7`, `PLAN-D6-F.md:5`, `PLAN-D6.md:34`, `docs/reviews/decisions/2026-12-13/DECISIONS.md:567,601`.

**Chữ thay** — “Điều kiện mở lát F ở mục Điều kiện bắt đầu của PLAN-D6, dẫn `D24-50` và `D25-30`.” Đồng bộ mục được dẫn với quyết định Owner và bỏ hai bản diễn giải riêng trong gói F.

### S-02 · Required — Hai fixture hiện xanh dù bật đột biến

**Vị trí** — SPEC VD-F2d, VD-F5b, MUT-F2 và MUT-F5. PLAN F5, dòng 76–77.

**Kịch bản** — VD-F2d dùng đơn giá đúng 10.000 đ/ngày. Gộp số ngày của cả dòng rồi làm tròn vẫn ra 160.000 đ như tính từng quyền. VD-F5b đặt chung “không có Cost Center” và “phòng chỉ hiệu lực năm sau”. Nếu bỏ lọc năm nhưng phòng tương lai cũng không có Cost Center, kết quả vẫn `false`.

**Bằng chứng** — `SPEC-D6-F.md:197,203,231,235`, `src/modules/budgets/cycle/cycle-reserve.service.ts:77–93`.

**Chữ thay** — “Giữ VD-F2d để kiểm hai quyền nối nhau. Thêm ca hai quyền thường, mỗi quyền một ngày chưa phân bổ, đơn giá 310.016 đ và tháng 31 ngày. Kỳ vọng tổng là 20.002 đ khi làm tròn từng quyền, phép gộp trước khi làm tròn ra 20.001 đ. Tách VD-F5b thành ca tập xét rỗng và ca phòng chỉ có hiệu lực năm sau **đã có Unit và phiên bản duyệt**, để bắt riêng lỗi lọc năm.”

### S-03 · Required — Điều kiện backfill F10 trỏ tới vai không được lưu trên lệnh

**Vị trí** — PLAN F8/F10, dòng 166. SPEC F10, dòng 114.

**Kịch bản** — Finance xác nhận lệnh _Từ kho sang phòng_ tạo phiên bản đầu tiên rồi sau đó đổi vai. Kiểm vai hiện tại sẽ bỏ sót hàng. Lọc riêng `kind = 'TRANSFER'` cũng bỏ sót `FROM_SHARED_POOL`. Bảng `budget_adjustments` giữ ID người quyết, không giữ vai tại lúc quyết.

**Bằng chứng** — `prisma/models/budgets.prisma:692–712`, `src/modules/budgets/adjustment/budget-adjustment.controller.ts:99–105`, `src/modules/budgets/adjustment/budget-adjustment-create.service.ts:95–122`.

**Chữ thay** — “Nối qua `created_version_id` và đối chiếu cùng người quyết. Chỉ backfill khi có bằng chứng lệnh đi qua đường Finance xác nhận, ví dụ sự kiện `BUDGET_ADJUSTMENT.TRANSFERRED` khớp lệnh, người và phiên bản. Bao gồm các chiều chuyển tạo được phiên bản như `FROM_SHARED_POOL`. Ghi số hàng sửa và số hàng thiếu bằng chứng.”

### S-04 · Nit — Bảng và lời dẫn đang làm mờ phạm vi giao

**Vị trí** — SPEC dòng 140–147, 197–200, 213–242, 252–254. PLAN dòng 4.

**Kịch bản** — Người đọc theo thứ tự gặp đề xuất làm F13 trước khi gặp dòng đóng nợ. Bảng test nhảy `F3 → F3c → F3b`, `F12b → F12d → F12c`, rồi đưa F10 xuống cuối. `Như trên` ở VD-F3b có thể trỏ đến VD-F3c. Cụm “Phần 1, F10” đếm F10 hai lần. “Đủ luật” và “Không còn” cũng mạnh hơn những gì tài liệu chứng minh, nhất là đọc cùng quy tắc GAP ở dòng 6.

**Bằng chứng** — `SPEC-D6-F.md:3–6,141–147,198–200,213–242,252–254`, `PLAN-D6-F.md:4`, `docs/rules/documentation.md:8–18`.

**Chữ thay** — “Phạm vi triển khai gồm F1–F10, F12 và F14. F11 và F13 tra trạng thái ở bảng Phạm vi.” Đưa lịch sử F13 về mục lịch sử hoặc liên kết quyết định. Xếp VD/MUT theo mã, thay `Như trên` bằng mã VD và ngày đọc cụ thể. Đổi “Không còn” thành “Các quyết định phạm vi của F11 và F13 dẫn ở mục 0. GAP phát hiện khi soát hoặc triển khai ghi vào PROGRESS.” Đây là các sửa **DROP**, **RELOCATE** và **CALIBRATE** theo checklist Style.

### Tính lại các ví dụ

| VD | Kết quả tính tay |
|---|---|
| F1, F1b, F1c | **300.000 đ** cho tháng 10. Hai seat là **600.000 đ**. Dòng đã ghi giữ **290.000 đ**. |
| F2, F2b, F2c, F2d | `310.000 ÷ 31 = 10.000 đ/ngày`. `21 + 10` ngày cho **210.000 + 100.000 đ**. Tháng chưa chốt và quyền theo vai đều cho `unplaced = 0`. Ca nối hai quyền là `15 + 16` ngày, **150.000 + 160.000 đ**. |
| F3, F3b, F3c | Kỳ nối có mốc trả 01/12. Kỳ khai 15/12 loại các mốc trả từ 01/06 đến 01/12. Kỳ cũ giữ 01/10 và 01/11, dừng trước 01/12. Mốc hiện API phụ thuộc hạn như H-04. |
| F4, F5, F5b, F6, F7, F8, F8b, F10 | F4 khớp **một dòng 200.000 đ**. F5 có **hai phòng** đủ điều kiện đã duyệt, F5b xét **0 phòng**. F6 là `5 = 3 + 1 + 1` và `4 = 3 + 1 + 0`. F7 là `3 × 500.000 = 1.500.000 đ`. F8 là `500.000 + 100.000 + 200.000 = 800.000 đ`, F8b có ba `null`. F10 kiểm vai lưu. |
| F9, F9b, F9c, F9d, F9e | `100.000 ÷ 31` làm tròn thành **3.226 đ**. Thu hồi 02/01 còn **3.226 đ**, và trả **1.196.774 đ** nếu trước đó đã giữ đủ năm. Cấp 02/01 trả **3.226 đ** và còn **1.196.774 đ**. Điều chuyển 01/01 còn **0 đ** ở phòng cũ. F9e kiểm đồng thời và số lần ghi. |
| F12, F12b, F12c, F12d | `(5 − 3) × 300.000 = 600.000 đ`, còn **400.000 đ** cả ngày 01 và 30. **400.001 đ** vượt 1 đ. Năm khác cộng **0 đ**. Dòng trống hoàn toàn là `5 × 300.000 = 1.500.000 đ`. |
| F14, F14b | F14 `(T,N,S,L) = (3,1,3,1)` cho **1 tháng đẩy**. `300.000 + round(9 × 300.000 ÷ 31) = 387.097 đ` trả, còn **212.903 đ**. Cơ cấu **300.000 + 600.000 = 900.000 đ**. F14b có `S=1`, đẩy **0**, năm sau **300.000 đ**. |
| F14c, F14d | F14c `(3,0,4,1)` cho **2 tháng đẩy**. `900.000 − round(4 × 300.000 ÷ 31) = 861.290 đ`. F14d có **600.000 + 300.000 = 900.000 đ** cho hai người. |
| F14e, F14f, F14g | F14e `(2,1,2,0)` cho **1 tháng**, giữ **300.000 đ**. F14f `(2,0,3,0)` cho **2 tháng**. Nếu thực sự chưa có cam kết, **600.000 − 38.710 = 561.290 đ**. F14g bị loại theo điều kiện loại Request. |

**Kiểm chéo các nơi cộng tiền.** `yearFigures` có hai phép cộng năm cho toàn tổ chức và cho một thuê bao. `budget-table-view.service.ts:121–142` dùng tổng kho cho dòng tổng, cờ vượt dự phòng và chênh thời điểm. `budget-review-pool-watch.service.ts:40–60`, `seat-month-query.service.ts:77–104` và `budget-adjustment-judge.service.ts:72–78` là các đầu đọc tiếp theo. Dashboard trưởng phòng dẫn về `budgetMine`, chưa thấy phép cộng độc lập ở dashboard BE đã soát. BM-12 theo phiên bản và theo kỳ đều đọc số chuyển năm qua `CarriedOverContributions`; tab _Kho_ của BM-12 toàn kỳ chỉ ghi dự phòng. Chưa thấy tệp xuất BE tự cộng các dòng tiền kho tháng. `manager-dashboard.service.ts:33–37,73–74`, `version-form-template.service.ts:44–65,90–96`.

**Kết luận giao việc** — Chốt các đường ghi F14 theo trạng thái từng Request và đối soát quota từng người trước. Sau đó khóa đường đọc dùng chung, fixture và câu chữ. Các phép tính của ví dụ cho kết quả nêu trên với dữ kiện tương ứng. V-01 đến V-03 cho thấy PLAN hiện chưa bảo đảm tạo ra đúng các dữ kiện đó.

**Chưa kiểm** — Chưa chạy test, migration, PostgreSQL hay ca đồng thời thực tế. Chưa kiểm dữ liệu VPS cho nợ #14, mã FE hoặc tệp xuất do FE sinh. Phiên này chỉ đọc, không sửa tệp, commit, gọi mạng hay đọc `.env`.

