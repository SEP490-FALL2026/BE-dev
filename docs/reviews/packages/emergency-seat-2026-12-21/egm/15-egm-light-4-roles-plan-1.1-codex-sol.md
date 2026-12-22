> Báo cáo **nguyên văn** của Codex `gpt-6.2-sol`, effort high, chỉ đọc, 22/12/2026. EGM bốn vai nhẹ trên PLAN 1.1 (`c82acb73d`). Job `task-mxylw78w-d4szni`.

Đối chiếu [PLAN 1.1](<C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs/docs/reviews/packages/emergency-seat-2026-12-21/PLAN.md>) với [SPEC 0.9.1](<C:/Users/Asus/AppData/Local/Temp/claude/s/705335705991/scratchpad/be-docs/docs/reviews/packages/emergency-seat-2026-12-21/SPEC.md>), mã `657c21167` và lượt readiness PLAN 1.0 ở `egm/13`. Tôi đọc persona và thực hiện bốn lượt lần lượt trong cùng phiên. Các bảng ghi những điểm còn sai sau khi đối chiếu bản 1.1.

## 1. Zoom Out

| Vai | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| Zoom Out | Critical | §2, E6 | Đường import DTO tạo vòng capability `budget → shared-pool-line → budget`. SPEC §7, dòng 282 yêu cầu `budget.dto.ts` import schema từ `shared-pool-line`. Chiều ngược đã tồn tại ở `src/modules/budgets/shared-pool-line/license-lot-cost.service.ts:5`, nơi import `CommitmentRepo` từ `budget`. Gate đếm cạnh theo capability, kể cả hai cạnh nằm ở hai tệp khác nhau. `scripts/arch/capability-graph.cjs:102–114`, `test/gates/capability-graph.gate-spec.ts:129–131`. | “Ghi GAP (d) cho vị trí DTO tại SPEC §7. Đặt schema ở một capability lá mà `budget` có thể import. Giữ nguyên hợp đồng `sharedPoolLines.emergencySeat` và cập nhật đường dẫn trong §2/E6.” |
| Zoom Out | Required | §3, E3 — L4 | Điểm gọi mới chưa chốt cách tái dùng câu khóa nhiều kỳ. `AssignmentService` đã có `SeatLedgerApi` ở `src/modules/licensing/assignment/assignment.service.ts:85–94`. Facade này đã có `lockPeriodsAndLines` ở `src/modules/catalog/public/seat-ledger.api.ts:200–201`. Truyền `[]` cho danh sách dòng sẽ chỉ lấy khóa tầng 6, bằng đúng một câu theo thứ tự `id`. `src/modules/catalog/subscription-line/ledger/seat-ledger.service.ts:353–362`, `src/modules/catalog/subscription-line/subscription-line.repo.ts:228–243`. PLAN cũng cần giới hạn điểm gọi ở K2 có `subscriptionId`, vì `subscriptionOf` trả `undefined` cho K1 và một số ca K4. `src/modules/licensing/provisioning/tasks/provisioning-grant-writer.service.ts:281–303`. | “Chỉ gọi `lockForwardPeriods` khi cấp K2 có `subscriptionId`. Trong helper, dùng `SeatLedgerApi.lockPeriodsAndLines(tx, ids, [])`, rồi đọc lại liên kết kỳ để xác nhận tập đã khóa.” |

**Phần chưa kiểm:** đồ thị import sau khi triển khai và lịch khóa hai giao dịch trên PostgreSQL.

**chưa đạt**

## 2. Inventive Catalyst

| Vai | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| Inventive Catalyst | Critical | §1.2, §3, E1–E3 — H2 | Đường kiểm sức chứa trước INSERT chưa có cách lấy dữ kiện quyền qua ranh giới module. SPEC §3.1 yêu cầu writer dùng `CatalogApi.emergencySeatFitsFrom`, còn §4 yêu cầu đếm cả quyền trên dòng. Gọi facade từ trong `workspace` kéo theo cạnh tới `subscription` qua `SeatTargetService`, đúng đường mà PLAN §1.2 cấm. Đọc thẳng `license_assignments` trong repo catalog cũng vướng gate owner. `src/modules/catalog/public/catalog.api.ts:17–18`, `scripts/arch/capability-graph.cjs:116–125`, `test/gates/architecture-boundaries.gate-spec.ts:112,765–791`. | “Chốt ở E1 một hàm SQL nội bộ kiểm các mốc sức chứa dùng chung cho S3 và H2. Writer gọi facts nội bộ cùng `tx`, dưới khóa dòng. `CatalogApi.emergencySeatFitsFrom` chuyển tiếp vào cùng facts. Ghi GAP (d) cho đường gọi nêu tại SPEC §3.1.” Chi phí là thêm một hàm migration với tham số phân biệt phép kiểm trước và sau INSERT. |
| Inventive Catalyst | Required | §3, E4 bước 3 — T6 | PLAN giao T6 cho repo licensing nhưng chưa cấp đường đọc **số khoảng mở**. `emergencySeatsOn` đếm cả khoảng hữu hạn phủ ngày hỏi. `emergencySeatsNotEnded` đếm cả khoảng hữu hạn chưa hết. Dùng một trong hai cho T6 sẽ đưa đoạn hữu hạn vào mục tiêu kỳ kế. SPEC §4 dòng 201–215 quy định ba ngữ nghĩa khác nhau. Hai query T6 hiện chỉ đọc quyền và tác vụ ở `src/modules/licensing/subscription-renewal/subscription-renewal-seat.repo.ts:91–148`. | “Bổ sung ở E4 phép đếm theo kỳ/gói với `valid_until IS NULL` qua CatalogApi hoặc hàm DB công khai của catalog. Ghép vào facts T6 theo kỳ và theo gói, gồm cặp chỉ có khoảng. Giữ `notEndedBy` và `endingAssignmentIds` chỉ chứa quyền.” Chi phí là thêm một hợp đồng đọc và một ca phân biệt khoảng mở với đoạn hữu hạn. |

**Phần chưa kiểm:** truy vấn SQL sau triển khai, kết quả S3 và H2 trên cùng bộ dữ kiện, và VD-19b khi chạy thật.

**chưa đạt**

## 3. Comprehension

| Vai | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| Comprehension | Required | §3 dòng 121–129, E4 — tự gia hạn | “Tính lại `start` từ kỳ đã khóa” vẫn có thể dùng ngày cũ. Với kỳ có `renewalDate`, helper trả `adjustment.end`. Sweep truyền `adjustment` đã đọc trước khi khóa, và luồng ghi tiếp tục dùng nó để chọn ngày đọc số seat, ghi kỳ kế và ghi sự kiện. Nếu ngày gia hạn được dời ra tương lai giữa hai lần đọc, tập người có thể giữ nguyên, `confirm` vẫn qua và job ghi theo mốc cũ. `src/modules/licensing/subscription-renewal/subscription-renewal-sweep.service.ts:125–145`, `src/modules/licensing/subscription-renewal/lines/subscription-renewal-lines.policy.ts:242–247`, `src/modules/licensing/subscription-renewal/lines/subscription-renewal-auto.service.ts:146–171`. `lockPeriod` đã trả facts có `adjustment` tính từ bản ghi khóa. `src/modules/catalog/subscription/period/subscription-period.service.ts:97–103,224–229`. | “Sau `lockPeriod`, kiểm lại điều kiện đến hạn từ `locked.adjustment` trước mọi lần ghi. Dùng cùng adjustment đó cho `confirm`, snapshot, kỳ kế và sự kiện. Nếu kỳ chưa đến hạn hoặc không còn adjustment, trả `false` để sweep đọc lại.” |
| Comprehension | Required | §3 dòng 86–99, E4 bước 2–3 — dữ kiện carry | PLAN khai `CarrySeat.planId` bắt buộc nhưng chưa nói lấy `planId` chuẩn ở đâu, kiểu thuộc tệp nào và bước nào tạo dữ kiện. Luồng hiện tại tính `carry` sau `seatsToCarry` và `carriedPast`, rồi kiểm sức chứa **trước** khi kiểm tác vụ mở. Nếu bước 2 chờ đến bước 3 mới tạo `carrySeats`, `assertPerLineCarryCapacity` chưa có dữ kiện để VD-36b(a) xanh. `src/modules/licensing/subscription-renewal/outcome/renewal-outcome.service.ts:272–315`, `src/modules/catalog/public/subscription-period.types.ts:88–107`, SPEC §5.3 dòng 255–258. | “Ở bước 2, khai `CarrySeat` trong `catalog/public/subscription-period.types.ts`. Dựng dữ kiện từ đúng tập quyền sau `seatsToCarry` và `carriedPast`, dùng gói của quyền để tính đỉnh. Giữ thứ tự kiểm quyền → tác vụ mở. Bước 3 truyền cùng tập dữ kiện vào `recordNextPeriod` để catalog kiểm với khoảng.” |
| Comprehension | Required | §5 dòng 256 — ca đổi `autoRenew` | Oracle “đổi `autoRenew` thì thử lại” gộp hai chiều có kết quả khác nhau. Khi `true → false`, mã đi nhánh hết hạn. Khi `false → true`, điều kiện thử lại của L2 là lần đọc dưới khóa phát hiện người ngoài tập đã khóa. SPEC §3.2 L2 bước 4, `src/modules/licensing/subscription-renewal/lines/subscription-renewal-auto.service.ts:73–89`. | “Tách hai ca. `true → false`: đi nhánh hết hạn nếu còn đến hạn, không ghi kỳ kế. `false → true`: dựng kỳ có ít nhất một người phải khóa theo L2, xác nhận lần đầu rollback và lần sau khóa người trước khi ghi kỳ kế.” |

**Phần chưa kiểm:** các lịch song song đổi ngày hoặc `autoRenew`, và kết quả carry hồi tố trên PostgreSQL.

**chưa đạt**

## 4. Structural + Style

| Vai | Mức | Mục PLAN | Phát hiện và bằng chứng | Câu sửa đề xuất |
|---|---|---|---|---|
| Structural | Required | §1, bảng test E3/E4 | Bảng chưa giao đủ ca theo tầng kiểm mà SPEC yêu cầu. VD-2(a) cần luồng cấp qua HTTP. VD-8(a–d) cần PUT qua controller plan nhưng đang nằm trong suite integration writer. VD-14 cần kiểm body HTTP `details.emergencySeats`. VD-15b là unit nhưng nằm trong hàng chỉ liệt kê hai suite integration. SPEC §9 dòng 311,319,329,338,341. Các điểm mở rộng sẵn có ở `test/http/catalog/plan-declaration.http-spec.ts:271–275` và `test/http/licensing/subscription-renewals.http-spec.ts:426–428`. | “Giao VD-2(a) cho suite HTTP provisioning, VD-8(a–d) cho suite HTTP plan, và VD-14 phần body 409 cho suite HTTP renewal. Thêm unit spec của `emergency-seat-renewal.service.ts` cho VD-15b. Gắn `pnpm test:http` với commit đổi DTO hoặc mã lỗi theo SPEC §11.” |
| Structural | Required | E5 dòng 208; E6 dòng 228 | Danh sách tệp còn thiếu ở hai chỗ. E5 chỉ cho sửa `CatalogApi` trong đường đọc người giữ tài khoản, trong khi §2 giao phép đọc đó cho `emergency-seat-facts.service.ts` và SPEC §6 yêu cầu lọc theo `workspaces.emergency_holder_employee_id`. E6 đã thêm fixture HTTP, nhưng hai suite unit của `BudgetTableViewService` vẫn mock `yearFigures` thiếu `emergencySeatMinor`. Khi mapper đưa giá trị mới qua formatter của mock, `undefined.toString()` sẽ lỗi. `src/modules/budgets/budget-view/budget-table-view.service.ts:121–141`, `budget-table-view.service.spec.ts:68–76`, `budget-view.service.spec.ts:67–75`. | “Thêm facts service và repo khẩn cấp vào E5. Thêm `budget-table-view.service.spec.ts` và `budget-view.service.spec.ts` vào E6, cập nhật mọi mock `yearFigures` cùng commit thêm trường.” |
| Structural | Nit | §2 dòng 51–54; E3/E4/E5 | Các dẫn chiếu `§3.1`, `§3.3`, `§5.1`, `§5.2` trong bảng tệp không ghi tên tài liệu. PLAN §5 là `Review Focus`. Quy tắc mà các hàng đang trỏ tới nằm ở SPEC dòng 109,155,229,242. | “Đổi bốn dẫn chiếu thành link tương đối tới đúng mục trong `SPEC.md`.” |
| Style | Required | §5 dòng 252 | **CALIBRATE.** “Hai IT Admin cùng sửa” không xác định được ai được phép sửa. Nếu hai người khác nhau và người phụ trách giữ nguyên, người còn lại bị từ chối quyền trước khi tới kiểm bản cũ, nên oracle 409 sai. `src/modules/catalog/workspace/workspace.service.ts:185–189`. | “Cùng một IT Admin phụ trách gửi hai PATCH với cùng `expectedUpdatedAt`. Sau khi yêu cầu đầu commit, yêu cầu dùng phiên bản cũ nhận 409 và không đổi khoảng.” |

**Phần chưa kiểm:** kết quả render và format bằng tool. Toàn bộ lượt review chỉ đọc cục bộ, không chạy test, sửa hoặc tạo tệp, commit hay gọi mạng.

**chưa đạt**


