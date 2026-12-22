> Báo cáo **nguyên văn** của Codex `gpt-6.2-sol`, effort high, chỉ đọc, 22/12/2026. Lượt đọc xác nhận hẹp PLAN 1.2 / SPEC 0.9.2. Job `task-mxyn5bh8-pwl7iw`.

**chưa đạt**. PLAN 1.2 và SPEC 0.9.2 đã xử lý phần lớn các điểm của `egm/16`. Còn ba chỗ cần chốt trước khi giao code: fixture recovery trước migration, dữ kiện `planId` bắt buộc khi carry, và cách dựng unit test VD-15b.

Tôi đối chiếu diff `f70d0a4eb → bee8b8efb` trên đúng hai tài liệu. Các cây `src`, `prisma`, `scripts`, `test` và `package.json` tại HEAD khớp với mốc mã `657c21167`. Ref `origin/dev` cục bộ hiện ở `9cc84ef36`. [PLAN.md](/C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs/docs/reviews/packages/emergency-seat-2026-12-21/PLAN.md) · [SPEC.md](/C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs/docs/reviews/packages/emergency-seat-2026-12-21/SPEC.md)

| Điểm | Đạt / chưa | Bằng chứng |
|---|---|---|
| C1 | đạt | Bỏ facade là hợp lý. H2 gọi `lineFits` từ repo nội bộ, cùng `tx` và dưới khóa dòng. S3 dùng cùng hàm với `p_extra = 0`, H2 dùng `1`. Catalog không cần truy cập bảng quyền từ TypeScript. `PLAN:41,86–87`, `SPEC:89–99,119`, `architecture-boundaries.gate-spec.ts:765–791`. |
| C2 | chưa | Hai dạng recovery, phép so enum dưới dạng text và MUT-49 đã có. E1 còn thiếu cách dựng DB chưa có bảng hoặc chưa có giá trị enum cho VD-22b(a)(c). `SPEC:290–292,362,454`, `PLAN:167–169`. |
| C3 | đạt | `carrySeats` bắt buộc ở hợp đồng nội bộ, bị loại khỏi kiểu input route bằng `Omit`. E4 liệt kê đủ bảy tệp gọi bị ảnh hưởng. `PLAN:95–98,234`, `renewal-outcome.service.ts:39–46`, `subscription-period.service.spec.ts:150–177`. |
| C4 | đạt | Thêm `emergencySeat: moneyView` ngay cạnh `roleRight` tránh cạnh import ngược từ `budget` sang `shared-pool-line`. `PLAN:42,255`, `SPEC:285`, `budget.dto.ts:414–417`, `license-lot-cost.service.ts:5`. |
| C5 | đạt | Chuyển cả seat và usage của hai ca G3/G4 sang hai người HCN, phòng không có trưởng. Quyết định và tuổi dữ liệu fixture đã được ghi. `SPEC:298–299,308`, `DECISIONS.md:477`, `decision-routing.service.ts:57–59,80–85`. |
| C6 | đạt | MF-5 tạo trạng thái ITO không trưởng bằng API trước khi kiểm. Giữ hành vi MF-4 là hợp lý: `appointHead` gọi API thay trưởng hiện hành, và service kết thúc kỳ trưởng cũ trước khi mở kỳ mới. SPEC vẫn yêu cầu cập nhật chú thích. `SPEC:316`, `mf5-rightsizing-no-head.flow-spec.ts:29–37`, `mf4-budget.flow-spec.ts:254–256`, `department-head.service.ts:102–114`. |
| C7 | đạt | HCN có hai seat nền tính phí, nên VD-2 có `annual > 0` cho cả năm phòng. `(313.000 + 500.000) × 12 = 9.756.000`, cộng 10% rồi làm tròn lên nghìn cho ra `10.732.000`. `SPEC:308,313–314`, `seed-rerun.integration-spec.ts:583–589`, `budget-targets.ts:181–219`. |
| R1 | đạt | Cộng ở hai caller là hợp lý. Hai chỗ gọi thật đều được liệt kê, cùng dùng `emergencySeatsOpen`, giữ nhánh kỳ không có dòng và tạo phần tử cho gói chỉ có khoảng. VD-19b phân biệt khoảng mở với đoạn hữu hạn. `PLAN:121–123,217,230`, `SPEC:218,358,411`, `renewal-seats-needed.service.ts:54`, `subscription-renewal-lines-facts.service.ts:99`. |
| R2 | đạt | T2 lấy hợp cặp, dùng tập đó cho nhánh hôm nay và cộng mọi gói trên cùng ngày trước khi lấy đỉnh. VD-28(b) kiểm cả hai map khi thuê bao chỉ có khoảng. `PLAN:179,183`, `SPEC:216,368,455`, `shared-pool-capacity.repo.ts:67–126`. |
| R3 | đạt | `workEmailDomains` chỉ có một caller trực tiếp. `EmployeeRecordService` đã có `ImportLookupRepo`, nên có thể chuyển cả truy vấn và đổi đích gọi trong cùng commit, không thêm file hay dependency. `PLAN:26,118–119,219`, `employee.repo.ts:477–485`, `employee-record.service.ts:35–45,164–165`. |
| R4 | đạt | E3 đã đưa `workspace.policy.ts` và spec vào phạm vi, với `workspaceFlags` dùng chung cho các đường đọc và lọc. `PLAN:193,208`, `SPEC:117`. |
| R5 | đạt | E6 chuyển trọn cụm từ `lineEndExclusiveOf` đến hết `evaluatePeriodCosts`, gồm `PeriodCostInput` và các hàm trung gian. `PLAN:25,255,264`, `shared-pool-line-facts.service.ts:108–263`. |
| R6 | đạt | E6 có đủ ba spec cần sửa, fixture `yearFigures` có ca khác 0, và có lệnh chạy lại `role-right-cost`. `PLAN:262–264`, `role-right-cost.integration-spec.ts:162`. |
| R7 | đạt | E7 có `seed-demo-v5-states.ts`, hai suite `seed` và `seed-calendar`, cùng oracle R58/R59 `COMPLETED`, R53 `CANCELLED`. `PLAN:272`, `SPEC:316`, `test/support/seed-demo-v5-states.ts:12–14`. |
| R8 | đạt | VD-4b tắt đúng guard khi dựng dòng K4, bật lại và xác nhận trước khi thử chèn khoảng. VD-4(d) dùng repo giả để tới được nhánh writer. `PLAN:169,201`, `SPEC:332`, migration `20261203000100_w3_subscription_lines_seat_ledger:271–286`. |
| R9 | chưa | VD-2(a), VD-8, body 409 VD-14, unit VD-10 và VD-33(b) đã được giao đúng tầng. Riêng VD-15b đã có tệp unit nhưng chỉ dẫn mock của SPEC không khớp đầu vào service trong PLAN. `PLAN:100–106,201–203,232,259–261`, `SPEC:350`. |
| R10 | đạt | Hai chiều `autoRenew` có kỳ vọng riêng, phù hợp với việc nhánh hết hạn dùng trạng thái đã khóa và retry chỉ khi thiếu người trong tập khóa. `PLAN:139–147,296–297`, `subscription-renewal-auto.service.ts:73–89`. |
| R11 | đạt | PLAN dùng `locked.adjustment` cho mọi bước sau khóa, trả `false` khi mốc rỗng hoặc chưa đến hạn, và có ca ngày gia hạn bị dời. `PLAN:147,228,298`, `subscription-renewal-auto.service.ts:77–89,146–171`. |
| R12 | chưa | Đã chốt tệp khai kiểu, điểm dựng và điểm truyền. `CarrySeat.planId` vẫn chưa khớp kiểu nguồn `HeldSeat.planId?: string`. `PLAN:95–98,149,216`, `subscription-renewal.types.ts:111–114`. |
| R13 | đạt | `lockForwardPeriods` tái dùng `lockPeriodsAndLines(tx, ids, [])`, đọc lại chuỗi sau khóa và chỉ gọi cho K2 có `subscriptionId`. Danh sách dòng rỗng không phát thêm câu khóa dòng. `PLAN:114–116,195`, `seat-ledger.service.ts:354–362`, `subscription-line.repo.ts:229–239`. |
| R14 | đạt | Allowlist E5 đã có cả facts service và repo, với nguồn người giữ là `workspaces.emergency_holder_employee_id`. `PLAN:242`, `SPEC:271`. |
| R15 | đạt | Một IT Admin phụ trách gửi hai PATCH cùng phiên bản. Luồng hiện tại kiểm người phụ trách trước rồi mới so `expectedUpdatedAt`, nên request thứ hai có thể đi đúng nhánh 409 bản cũ. `PLAN:292`, `workspace.service.ts:187–190`. |
| N1 | chưa | Trần 400 dòng và cách đặt ca mới đã được ghi. Cụm “mỗi unit spec trong `src`” rộng hơn gate thật, vốn chỉ áp cho unit spec trong `src/modules`. `PLAN:13,27`, `module-layout.gate-spec.ts:436–444,1030–1035`, `test-support-structure.gate-spec.ts:13,107`. |
| N2 | đạt | PLAN định nghĩa rõ `SPEC §n` và `mục n`, rồi dùng hai cách dẫn chiếu ở các đoạn sửa. `PLAN:17,37–42,217–234,264,284`. |

### Phát hiện cần sửa

| Mức | Mục | Bằng chứng và câu sửa đề xuất |
|---|---|---|
| Required | C2 · E1, VD-22b(a)(c) | Suite được giao gọi `h.start()` trên template đã áp toàn bộ migration. Xóa dữ liệu chỉ tạo được ca bảng rỗng, không tạo được schema thiếu bảng hoặc thiếu nhãn enum. **Sửa:** “Chạy ca chưa có bảng và chưa có nhãn enum trên DB cô lập ở mốc `657c21167` trước ba migration E1, gọi probe mới trên DB đó. Chạy các ca bảng rỗng, bảng có khoảng và có `role_flags` mới trên DB đã áp E1.” `PLAN:167–169`, `SPEC:362`, `recovery-target-facts.integration-spec.ts:49–50`, `test/config/integration-global-setup.ts:1–3`. |
| Required | R9 · VD-15b | `subscriptionStatusOf` chạy trong `SubscriptionPeriodService.recordNext`. Unit được giao nằm ở service chuyển khoảng, vốn nhận trạng thái qua `EmergencySeatCarryInput.nextStatus`. Mock hàm tính trạng thái ở unit đó không dựng được nhánh cần kiểm. **Sửa:** “Gọi service chuyển khoảng với `nextStatus: 'DRAFT'`. Assert khoảng cũ kết thúc `NO_NEXT_LINE`, không kiểm sức chứa và không chèn khoảng kỳ kế.” `SPEC:350`, `PLAN:100–106,232`, `subscription-period.service.ts:256–267`. |
| Required | R12 · E4 bước 2 | SQL của `notEndedBy` đã lấy `a.plan_id` từ cột `NOT NULL`, nhưng kiểu trả về `HeldSeat[]` vẫn cho phép thiếu `planId`. Map thẳng sang `CarrySeat[]` không khớp kiểu, còn bỏ hàng thiếu gói có thể làm lệch tập kiểm sức chứa. **Sửa:** “Khai kiểu trả về của `notEndedBy` với `planId: string` bắt buộc, lấy từ `a.plan_id`. Giữ kiểu này qua `seatsToCarry` và `carriedPast`, rồi dựng `carrySeats` từ toàn bộ tập sau lọc.” `PLAN:95–98,149,216`, `subscription-renewal-seat.repo.ts:38–57`, `subscription-renewal.types.ts:111–114`, `prisma/models/licensing.prisma:28–33`. |
| Nit | N1 · Phạm vi gate | **Sửa:** “400 dòng vật lý cho mỗi unit spec trong `src/modules` và mỗi tệp `test/support` thuộc gate.” `PLAN:13`, `module-layout.gate-spec.ts:1030–1035`, `test-support-structure.gate-spec.ts:107`. |
| Nit | SPEC §8 · Usage Google Workspace | SPEC trỏ người triển khai đi tìm dữ liệu usage Google Workspace trong `usage.ts`, trong khi fixture nền ghi rõ Google Workspace không có nguồn usage. **Sửa:** “Giữ Google Workspace không có nguồn usage trong fixture; sau seed, kiểm oracle `NO_ASSIGNMENT` của VD-7/9 như hiện có.” `SPEC:316`, `shared-demo-v5/usage.ts:43`, `seed-rerun.integration-spec.ts:737–742`. |

Các số seed đã đối chiếu tĩnh nhất quán ở các điểm trọng yếu. Google Workspace mua 10, còn 6 quyền và 1 khoảng nên trống 3. HCN có chi phí seat dương và đủ ngân sách năm Y. `git diff --check` trên hai tài liệu không báo lỗi.

**Chưa kiểm:** TypeScript, các gate chạy thực tế, migration và MUT trên PostgreSQL, seed đầy đủ có khoảng khẩn cấp, `--continue`, CI và nightly. Kết quả seed thử và MF-4 là bằng chứng điều phối ghi trong SPEC. Lượt này chỉ đọc cục bộ.

**chưa đạt**
