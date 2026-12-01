# Review Opus — vòng R2 (`46a8fe8a4..0602e887a`, nhánh `fix/w8-tests`)

Skill đã đọc/dùng: `agent-skills:code-review-and-quality` (quy trình review năm trục, phân mức), `superpowers:verification-before-completion`
(chỉ khẳng định điều đã đọc; không chạy test — review đọc tĩnh, theo memory "no test runs without asking"; trạng thái CI lấy từ
`PROGRESS-w8-tests.md`, tôi không chạy lại). Không có skill review riêng cho test nên không dùng thêm.

Worktree HEAD = `0602e887a` (đã kiểm). Không sửa gì ngoài file này.

## Kết luận

**Merge được vào int, kèm điều kiện.** Không có finding Critical. Hai bản sửa src (S-1, QĐ-118i) đúng theo QĐ, lock order giữ nguyên,
mã lỗi khớp OpenAPI. Nên sửa **I-1** (hai assertion K1 thành vô nghĩa) trước khi merge, việc này khoảng 5 phút. **I-2** có thể làm ngay sau
merge. Ba tên đỏ D-38 không bị skip hay nới. Nếu int đòi CI xanh hết thì phải chờ làm xong đề xuất D-38 ở cuối file.

Đã đối chiếu:
- 13 ca bị xóa khớp đúng danh sách Owner (02/12 tối). Năm ca viết lại [85][86][67][113][127] giữ nguyên luật mà chúng nhận phủ.
- Không có `.skip`/`.only`, không nâng timeout, không tắt trigger, không miễn gate.
- `test/support/**` chỉ thêm tham số hoặc hàm mới. Mặc định cũ (`grantable()`, `answer()`, `registrationOf()`, `departmentInCharge()`) giữ nguyên hành vi.

## Bảng finding

| # | Mức | Nhãn | File:dòng | Đường kích hoạt | Vấn đề / đề xuất |
| --- | --- | --- | --- | --- | --- |
| I-1 | Important | hiện tại | `test/integration/licensing/provisioning-pool-purchase.integration-spec.ts:40, 205/217, 308/313` | `quantityOf` = `h.seatsBought` → `GET /subscriptions/:id/seat-usage` → `SeatTargetService.find` nhánh K1 trả `ofPlan` (`purchasedQuantity: null`) → `seat-usage-occupancy.service.ts:52` trả `null` | Với K1, `before` và `after` luôn là `null`, nên `toBe(quantityBefore)` lúc nào cũng đúng. Ca G9-04 và ca "K1 … tells nobody" không còn bắt được hồi quy kiểu grant K1 tăng `purchased_quantity` hoặc ghi `seat_changes`. Sửa: với K1, đọc thẳng `subscriptions.purchased_quantity` (như `pool-grant-avoided-cost` S1-04 đang làm). Kèm thêm assert số `seat_changes` của plan không đổi. |
| I-2 | Important | lý thuyết | `src/modules/licensing/assignment/assignment.service.ts:525-533` (caller của `seat-target.service.ts:156-166`) | Kỳ sau P2 của một thuê bao K2 nhiều dòng **không có** dòng của plan B. `carryBehindSavepoint` bị từ chối vì `SEAT_CAPACITY`, rồi `lockSeatTarget({subscriptionId:P2, planId:B})`. | Trước S-1: không có dòng B thì trả `subscriptionLineId=null`, ra 422 `NEXT_PERIOD_SEATS`. Sau S-1: hàm lùi về plan của kỳ nên `subscriptionLineId` thành dòng của plan **khác**, rồi `buyForItems` mua seat trên dòng sai, rồi `carry` thất bại lần nữa (rollback, lỗi mơ hồ). Chưa xác minh trigger capacity có chạy trước trigger plan mismatch không, nên để nhãn lý thuyết. Sửa một dòng: `if (!nextTarget?.subscriptionLineId \|\| nextTarget.planId !== input.planId) throw NEXT_PERIOD_SEATS`, kèm unit test. |
| M-1 | Minor | hiện tại | `test/support/provisioning-real-requests.ts:16-28` (D-34), dùng ở `provisioning-pool-purchase`, `shared-pool-next-period` | `realGrantable` lấy id của một Request K5 miễn phí do người `E-RQ-n` xin, rồi gate giả trả lời như Request K2 của người khác | FK `seat_changes.request_id` được thỏa, nhưng sổ ghi "mua cho Request R" lại trỏ tới Request khác plan, khác người, khác phòng. Hiện không assert nào đọc ngược R nên không đỏ. Một consumer join `seat_changes → access_requests` (phòng chịu, giá) sẽ đọc sai. Nên ghi rõ giới hạn này trong JSDoc. Về lâu dài nên tạo Request thật cùng người và cùng plan (cùng hướng với D-38). |
| M-2 | Minor | hiện tại | `test/integration/licensing/provisioning-revocation-complete.integration-spec.ts:240, 274, 295, 346, 393` | `h.freeSeats(K1)` luôn `null` theo cấu trúc | Đổi `0/1 → null` đúng QĐ-115m. Nhưng ý "vẫn giữ chỗ tới hết kỳ trả" và "đã trả chỗ" giờ không còn assert nào phân biệt; chỉ còn `valid_until`. Nên thêm assert số quyền K1 còn hiệu lực theo `planId` (`assignmentsOf({planId, activeOnly})`). |
| M-3 | Minor | dữ liệu cũ | `test/integration/catalog/contract-link-integrity.integration-spec.ts:82-98` | Liên kết hợp đồng của thuê bao K4 chỉ còn ở dữ liệu cũ (QĐ-115au) | Đã bỏ nhánh K4→K3/K1 của trigger `plans_change_keeps_contract_links`. Ca này thuộc nhóm B nên được chấp nhận, nhưng hàng K4 cũ vẫn còn trong DB. Nếu muốn giữ phủ thì dựng liên kết K4 cũ bằng `insertLegacySubscription` cộng liên kết. |
| M-4 | Minor | lý thuyết | `test/integration/budgets/commitment-release-by-day.integration-spec.ts:204, 254` | Ngày duyệt cố định 15/01 và 15/06 của `h.year`, nhưng `grantedSeat` chạy theo ngày thật | Chạy trước ngày duyệt giả lập (01–14/01 với M-10; trước 15/06 với ca "15/06, 15/07…") thì cấp xảy ra trước ngày duyệt, và kỳ vọng lại phụ thuộc đồng hồ. Nên bọc cả `grantedSeat` bằng `onBusinessDay` như ca R6 ở dòng 292. |
| M-5 | Minor | lý thuyết | `test/integration/licensing/k4-key-pool-grant.integration-spec.ts:152-166` | Mua khóa K4 khi hết khóa | Assert mới chỉ nói `purchased_quantity` của dòng cũ không đổi (3), không assert khóa mua thêm nằm ở đâu (lô mới hoặc `license_count`). Nên thêm một assert dương. 404 `SUBSCRIPTION.NOT_FOUND` khớp doc FE (`provisioning-grant.md`, bảng lỗi: "Gói chưa có thuê bao/lô nào cấp được hôm nay"). |
| F-1 | FYI | — | `src/modules/personnel/it-handover/it-handover-milestone.service.ts:27` | Điều chuyển một IT Admin là admin workspace | QĐ-110k ghi "nghỉ/chuyển … ⟹ cảnh báo", còn nguồn chỉ báo khi nghỉ. Tôi đọc "chuyển" là chuyển phòng mà vẫn là IT Admin đang làm việc, nên không phải bug, nhưng chữ QĐ mở. Cần Owner xác nhận nếu muốn chắc. Ngoài phạm vi diff. |
| F-2 | FYI | — | `test/integration/usage/vendor-account-review-notices.integration-spec.ts:154-231` | Thông báo hàng đợi tài khoản lệch hoặc tool chưa liệt kê, khi không có ứng dụng hay IT phụ trách | Gửi Super Admin là khớp chữ QĐ-118g. Nhưng QĐ-118c(4) cho mọi IT Admin thấy hàng đợi này. Hai QĐ không mâu thuẫn, chỉ cần FE biết thông báo không tới IT. |
| F-3 | FYI | — | xóa [21] `subscription-vendor-admins-http` | — | Cổng admin của lô K4 có trang quản trị (QĐ-117e) không còn ca integration. Ca unit vẫn có (`license-lot-create.service.spec.ts`, `license-lot.policy.spec.ts`) và HTTP mapping (`license-lots.http-spec.ts:222`). Không chặn. |

## 1. Hai bản sửa src

### S-1 `b8acd49e4` — `seat-target.service.ts`, `provisioning-grant-writer.service.ts`

- **Đúng theo QĐ:**
  - K1 luôn lấy plan của kỳ (QĐ-115m).
  - K4 luôn lấy plan của lô, ở cả ref theo lô lẫn theo thuê bao (QĐ-115n).
  - K2 nhận plan được hỏi khi đó là plan của kỳ hoặc kỳ có `subscription_line` của plan đó; ngược lại trả plan của kỳ để caller đọc ra mismatch (QĐ-115c, QĐ-116ag).
  - `lockTarget` (`provisioning-grant-writer.service.ts:461`) ném `PLAN_MISMATCH` nên trả 422 `PROVISIONING.SUBSCRIPTION_PLAN_MISMATCH`.
  - `requireGrantable` truyền `planId`, nên thuê bao nhiều dòng không bị lọt sang `NOT_GRANTABLE` sai.
- **Lock order:** khóa kỳ (tier 6) → lô (6a) hoặc dòng (6c) → plan `FOR SHARE` (7) giữ nguyên.
  - K2 mismatch: `lockByPeriodAndPlan` trên plan được hỏi không ra hàng nào nên không khóa gì, rồi khóa dòng của plan kỳ. Cả hai đều tier 6c, không đảo thứ tự.
- **Caller (grep `findSeatTarget`/`lockSeatTarget`):**
  - Có truyền `planId`: `assignment-end.service.ts:39` (chỉ khóa thêm dòng hoặc plan của kỳ khi assignment lệch plan, là dữ liệu cũ, vô hại) và `assignment.service.ts:525` (xem I-2).
  - Không truyền `planId` (`seat-usage-occupancy`, `license-key-assignment`, `license-lot-key-import`, `assignment.service:424`, `provisioning-grant-planner`, `shared-pool.service:193`): hành vi không đổi, vì lô có `plan_id` bằng plan của thuê bao cũ (migration `w3_license_lots`).
- **Test:**
  - Unit `seat-target-plan-asked.service.spec.ts` phủ K2 một dòng, K2 nhiều dòng, K2 mismatch, `find` không khóa, K1, K4 (cả ba đường).
  - Integration `provisioning-grant-http` 251-299 assert đúng mã `PROVISIONING.SUBSCRIPTION_PLAN_MISMATCH`, cộng 201 cho dòng thứ hai và 201 cho dòng của chính plan. Ca K4 lô plan khác ra 422 và không tạo task.
- **OpenAPI:** mã có sẵn trong mô tả 422 của controller (`provisioning-tasks.controller.ts:102`) và trong `openapi-example-route-codes-licensing.ts:185`. Không đổi chữ.

### QĐ-118i `12912eda3` — `devices-custody.policy.ts`, `lifecycle.mapper.ts`, controller, `openapi.json`

- **Đúng chữ QĐ-118i:**
  - Thu hoặc đổi người giữ: chỉ IT phụ trách phòng của người đang giữ, hoặc người làm thay tạm.
  - Giao từ kho: theo phòng người nhận.
  - Người chưa xếp phòng chi phối thì cần người được chỉ định theo từng việc (QĐ-118k).
- **Caller của `judgeDeviceActor`:**
  - `initial-record`, `registry`, `collector-installation`, `requireDepartmentActor`: chỉ truyền một phía nên không đổi.
  - `requireLifecycleActor`: holder-change dùng hai phía. Activation, attributes, condition, device-receipt, retirement chỉ có holder. Replacement có holder bằng recipient. Như vậy chỉ holder-change đổi hành vi.
  - Kiểm `EMPLOYEE.NOT_STARTED` vẫn chạy cho cả hai người.
- **Test:**
  - Unit policy có ba ca mới.
  - Mapper có ca holder, ca từ kho, và ca IT chỉ phụ trách phòng người nhận bị 403.
  - `holder-change.service.spec` kiểm thêm `bySubstitute`.
  - Integration H17 assert `DEVICE.NOT_IN_CHARGE`, 201 khi không làm thay, và `bySubstitute: true` khi làm thay tạm phòng người giữ.
- **`openapi.json:64961`:** chuỗi trùng từng ký tự với decorator `lifecycle.controller.ts:111-112`. Không còn chỗ nào giữ chữ cũ (grep `openapi.json`, `docs`, `src`). Tôi không chạy `pnpm openapi:export`; kết luận dựa trên so chữ.

## 2. Kỳ vọng đổi theo QĐ

Đã đọc nguồn từng nhóm trong bảng FIX-TEST R2. Tất cả có QĐ đỡ và nguồn khớp QĐ:
- QĐ-118d/e/g/h: NOT_IN_CHARGE, Super Admin nhận thông báo khi không có IT phụ trách, tự thực thi.
- QĐ-115m: K1 không có thuê bao.
- QĐ-115n: PERPETUAL thành lô.
- QĐ-115o: chu kỳ thành `VALIDATION_ERROR`.
- QĐ-118f: người phụ trách chỉ Super Admin đổi.
- QĐ-115f: seat qua sổ (ledger).
- QĐ-110v/115h: thông báo `SUBSCRIPTION_SEATS_BOUGHT`, có trong `inbox.policy.ts:230`.

Không thấy kỳ vọng nào bị uốn theo nguồn mà trái QĐ.

**D-37 (`departure-vendor-admins`, báo kể cả khi còn 1 admin):** đúng.
- QĐ-110k: "Người giữ nghỉ/chuyển … ⟹ cảnh báo; còn < 2 ⟹ gắn cờ; còn 0 ⟹ cảnh báo IT phụ trách". Vế đầu cảnh báo **mọi** lần một admin nghỉ, không đợi còn 0.
- QĐ-117e và QĐ-115c chuyển danh sách admin và người phụ trách sang workspace.
- Nguồn (`personnel-notifier.service.ts:391-421`, `it-handover-milestone.service.ts:37-53`) gửi IT phụ trách workspace, lùi về Super Admin khi người đó không dùng được hoặc chính là người nghỉ. Mỗi cặp (workspace, admin) chỉ báo một lần (eventKey).
- Test chặt hơn trước: `toEqual([it1])` sau hai lần `announce` phủ cả việc chống trùng, `workingAdminCount` 0 hoặc 1.
- Fixture vẫn ghi SQL thẳng vào `workspace_admins`/`workspaces`. Đây là port của mẫu cũ (`plan_workspace_admins`), không phải mẫu mới. Route `PUT /workspaces/:id/admins` đòi đủ 2 IT Admin nên không dựng được cảnh "admin là người ngoài".
- Điểm còn mở: vế "chuyển" của QĐ-110k, xem F-1.

## 3. Fixture

- Gán IT phụ trách dùng câu UPDATE đã duyệt ở T0: `setItAdminInCharge`, `putInCharge`, và hai chỗ inline ở `devices-stop-request` (có `try/finally` trả lại).
- Làm thay tạm đi qua route Super Admin (`withSubstitute`). Chỉ định người cho người chưa xếp phòng đi qua route `unplaced-work-designations`.
- Kỳ sau dựng bằng `SubscriptionPeriodApi.recordNextPeriod` (API nội bộ, không SQL).
- SQL ghi tay mới chỉ là các mẫu đã có: `UPDATE employees/placements/head_periods` trong `seatGrantedOn` được giữ, chỉ bọc lại; `insertAssignment` thêm hai cột bắt buộc của W3; `subscription-constraints` là ca kiểm trigger.
- Không có id giả ở chỗ FK quan trọng. Riêng `realRequestId` là id thật nhưng sai nghĩa, xem M-1.
- Assertion bị yếu đi: I-1 (vô nghĩa), M-2, M-5.

## 4. Xóa và viết lại

- Số `it(` trước và sau khớp FIX-TEST: seat-guards 12→9, shared-pool 15→11, vendor-admins 13→10, owner-milestone 10→9, software-list 14→13, stock-summary 13→12. Cộng lại là 13 ca, đúng các số [84][87][88][120][123][124][125][21][22][25][26][139][66].
- `access-request-new-software` 43→42 là chuyển một ca sang `access-request-assessor-in-charge` (1 `it`), không phải xóa.
- Viết lại:
  - [85]/[86] giữ ngưỡng đếm qua `seat-corrections`. Trước là occupied 2 và 1; nay cắt xuống còn 1 bị 409 nhưng còn 2 thì 201, cắt về 0 bị 409 nhưng còn 1 thì 201.
  - [67] giữ race: một IT ghi hai lần đồng thời, ra `[200,409]` và đúng 1 dòng.
  - [113] IT khác bị 403 `SAAS_ISSUE.NOT_IN_CHARGE`, IT phụ trách ghi `onBehalfOf: null`. Nhánh `onBehalfOf` của người làm thay vẫn được phủ ở `saas-issue-in-charge.integration-spec.ts:92-142`.
  - [127] assert vắng mặt với ba IT.

## 5. D-38 — ba ca avoided-cost

**Gốc:**
- `GrantSettlementService.recordPoolGrantAvoidedCost` (`grant-settlement.service.ts:90-107`) chỉ chạy khi gate **thật** báo `COMPLETED` (`settleOutcomeEffects:53`). `FakeGrantGate.reportOutcome` (`provisioning-harness.ts:74-77`) chỉ đẩy vào mảng, nên bảng `pool_grant_avoided_costs` luôn rỗng.
- Kỳ vọng cũ "6 tháng × 1500 = 9000" là công thức cũ (số tháng còn lại × giá), đã bị QĐ-116as thay.

**Công thức hiện hành (QĐ-116as, QĐ-120e(2)), khớp `pool-grant-release.policy.ts:39-56` và `shared-pool-avoided-cost.repo.ts:34-47`:**
- K2: `amount = round(cam kết năm cấp (budget_commitments.amount_minor, year = năm của grantedOn) ÷ số người của Request)`. Với Request cá nhân, số người là 1.
- K4: `amount = round(số tiền Request ÷ số người)`. Riêng lô mua cho chính Request này (`OWN_REQUEST`) thì không ghi.
- Cả hai đều ghi `months = null` và `unit_minor = amount_minor`.
- Số tiền Request K4 lúc gửi là giá tham chiếu của gói; gói không có giá tham chiếu thì lấy giá một license của lô còn tồn mới nhất (QĐ-116am).

**Cách làm thật:** tạo spec mới `pool-grant-avoided-cost-real.integration-spec.ts` trên `RequestHarness`, theo mẫu `transfer-effective-grace`, thay ba ca cũ. Bọc mọi bước trong `onBusinessDay(\`${h.year}-07-14\`)` như `commitment-release-by-day`, gồm gửi, duyệt nhu cầu, duyệt chi, cấp, nhận việc và hoàn tất, để cấp và duyệt cùng năm và không phụ thuộc ngày chạy.

1. **[41] K2 từ kho**
   - Dựng: phòng có IT phụ trách và ngân sách. Plan K2, thuê bao 3 seat còn trống. Request cá nhân đi `waitingForApprover(u, plan, { amount: A })`, rồi `decideSpend APPROVE` ngày 14/07. Sau đó `grant({requestId, subscriptionId})`, `claim`, `complete` qua route.
   - Kỳ vọng:
     - `pool_grant_avoided_costs` bằng `[{K2, months: null, unit_minor: X, amount_minor: X, currency: 'VND'}]`.
     - X bằng `budget_commitments.amount_minor` của Request cho năm `h.year`, và cũng bằng `A` nếu `A` nằm gọn trong năm.
     - Số dòng `budget_commitments` không đổi.
   - Assert cả hai cách: so với hàng commitment, và so với literal `A`. Literal lấy từ số tiền test tự đặt, nên không phải đoán công thức tháng.
2. **[42] mua thêm thì không ghi; hoàn tất hai lần không ghi lại**
   - Thuê bao 1 seat. Request R1 cấp từ kho, rồi Request R2 cấp với `purchase: {}` khi kho đã đầy. Cả hai đều là Request thật, nên `seat_changes.request_id` có ý nghĩa đúng (thay luôn D-34 cho ca này).
   - Kỳ vọng: R1 có đúng 1 hàng, kể cả sau khi `complete` lần hai. R2 có `[]` vì `facts.fromPool = false`.
3. **[97] K4 từ kho**
   - Plan K4 không có giá tham chiếu. Lô cũ (`insertLegacySubscription` PERPETUAL, như builder đang làm) giá 5 000 000, nhập 1 khóa. Request K4 thật được duyệt, giá 5 000 000 theo QĐ-116am. Cấp, nhận việc, hoàn tất với `licenseKeyId`.
   - Kỳ vọng: `[{K4, months: null, amount_minor: '5000000'}]`. Lô không thuộc Request nên kết quả không phải `OWN_REQUEST`, vẫn ghi.
   - Vế "khóa mua thêm thì không ghi": Request thứ hai cấp với `purchase` sinh lô `REQUEST` của chính nó, thành `OWN_REQUEST`, nên ra `[]`.

**Chưa quyết thật (cần Owner):**
- Grant K2 rơi sang **năm sau** năm duyệt: không có commitment của năm cấp nên không ghi gì (`yearCommitment = null`). QĐ-116as nói "phần năm nay" nên hành vi này có vẻ đúng, nhưng chưa có QĐ nêu rõ ca vắt năm. Spec mới nên giữ cấp và duyệt cùng năm, và ghi ca vắt năm thành câu hỏi.
- Số `A` cho Request dài hạn gửi giữa năm do engine giá tự tính (`amount_months`). Nếu muốn assert literal mà không tự đặt `amount`, cần chốt cách đếm tháng của tháng gửi. Tôi chưa đọc engine giá nên không khẳng định ở đây.
- Gate giả của `ProvisioningHarness` vẫn đủ cho các ca K1 và P0-05 đang xanh; không cần đổi cả file.
