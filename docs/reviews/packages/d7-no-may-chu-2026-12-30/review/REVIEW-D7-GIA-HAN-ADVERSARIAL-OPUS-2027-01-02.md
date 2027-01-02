# Soát đối kháng gói 7C phần Bảo, SHA `f3d4248bd` (base `718eb705e`, đối chiếu `origin/dev` `167b668ad`)

**Kết luận:** không có Critical. Không có Required nào do gói gây ra. Tìm được 7 Nit, 1 lỗi có sẵn ngoài gói nên đưa vào sổ nợ, và 4 câu hỏi cần chốt. Đáng chú ý nhất là PH-1, CH-1 và CH-2.

Cách làm: chỉ đọc bằng `git show`, `git diff`, `git grep`. **Không chạy test, không chạy đột biến, không dựng PostgreSQL.** Kết luận về khóa suy từ mã và trigger, chưa quan sát trên DB thật. Đã đọc `doubt-driven-development`; `security-and-hardening` và `code-review-and-quality` đọc phần lớn, đuôi tệp bị cắt. Bước soát chéo model của doubt-driven bỏ qua vì phiên không tương tác.

## Sổ tệp

| Tệp                                                                                     | Mức                                                               |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `subscription/subscription.policy.ts`                                                   | đọc hết                                                           |
| `subscription/subscription-change.service.ts`                                           | đọc hết                                                           |
| `subscription/period/subscription-period.service.ts`                                    | đọc hết                                                           |
| `public/subscription-period.api.ts`                                                     | đọc hết                                                           |
| `subscription-line/subscription-line.service.ts`                                        | đọc hết                                                           |
| `subscription-line/subscription-line.repo.ts`                                           | đọc hết                                                           |
| `contract/contract-subscription.service.ts`, `contract-subscription.repo.ts`            | đọc hết                                                           |
| `budgets/shared-pool-line/shared-pool-line-alert.service.ts`                            | đọc hết                                                           |
| `budgets/stock-idle-task/stock-idle-task-opening.service.ts`, `stock-idle-task.repo.ts` | đọc hết                                                           |
| `renewal-price-and-contract.integration-spec.ts`                                        | đọc hết                                                           |
| `stock-idle-task-reassignment.integration-spec.ts`                                      | đọc hết                                                           |
| `ARCHITECTURE.md`                                                                       | đọc hết                                                           |
| `database-business.md`                                                                  | đọc một phần: bảng khóa, L1 → L4, E1 → E5                         |
| SPEC, PLAN                                                                              | đọc một phần: N8, N11, N12, N15, VD/MUT liên quan, Task 7, Task 8 |

Mã xung quanh đã đọc:

- **Gia hạn:** `subscription-period-lines`, `subscription.service` (complete), `subscription-lines.service`, `renewal-outcome`, `renewal-record`, `subscription-renewal-auto`, `renewal-people-lock`, `assignment-carry.repo`, `emergency-seat-renewal`.
- **Hợp đồng và lô:** `contract.service`, `document.service.attach`, `license-lot.service.update`.
- **Hóa đơn trên dev:** `pool-expectation/*`, `subscription-link/*`, `purchase-invoice-match.policy`.
- **Trigger DB:** `contract_subscription_check`, `subscriptions_renewal_chain`, `license_assignment_check_capacity`, `license_assignment_check_rules`.

## Phát hiện

### PH-1. Có sẵn từ trước, ngoài gói, nên vào sổ nợ. HIỆN TẠI

**Chuyển nháp sang hiệu lực thì ghi đè giá dòng vừa sửa.** `subscription-period-lines.service.ts`, `ensureAndSyncActivationLines` (khoảng dòng 342-348) và `syncDraftUpdate` (239-271).

Đường đi, vai IT Admin phụ trách:

1. `POST /subscriptions` một dòng 100.000 đ, có `quantity`, có `billingCycle`, **thiếu** `startDate`. Kết quả `DRAFT`, dòng được tạo, `subscriptions.monthly_unit_price_minor` = 100.000.
2. `PATCH /subscription-lines/:id` lên 130.000 đ. Route này không chặn `DRAFT`. Chỉ dòng đổi, cột giá của thuê bao vẫn 100.000. Gói này xóa thêm giá gốc.
3. `PATCH /subscriptions/:id {startDate}`. Thuê bao thành `ACTIVE`, `activatePeriod` thấy đúng một dòng nên ghi lại giá dòng bằng 100.000.

Kết quả: giá IT vừa sửa mất, không có nhật ký `SUBSCRIPTION_LINE.UPDATED`. Đúng ra dòng giữ 130.000. Base đã có lỗi này. Gói làm nó thêm hệ quả: giá gốc bị xóa ở bước 2 mà giá VND lại quay về cũ.

### PH-2. Nit, HIỆN TẠI

**Mã lệch câu chữ SPEC về thông báo khi việc quay lại người đầu tiên.** `stock-idle-task-opening.service.ts`, `reassign`.

- Người mở đầu có khóa `stockIdleTaskOpened:<id>`. Khi đổi người, khóa là `stockIdleTaskOpened:<id>:<người>`.
- Chuỗi A → C → A (hai lần `POST /subscriptions/:id/responsible-it-admin`, mỗi lần qua một lượt giờ): lần quay về A dùng khóa chưa từng có, nên **A nhận lại** thông báo mở việc.
- SPEC 0.8 N8 viết "việc quay lại người đã từng nhận thì không gửi lại". `D01-20` chỉ chốt ca B lần hai.
- Hành vi hiện tại vô hại, có lẽ còn tốt hơn. Nên sửa câu SPEC thay vì sửa mã.

### PH-3. Nit, HIỆN TẠI

**Ca `VD-N12c … link` không thể đỏ khi bỏ khóa `FOR KEY SHARE`.** `renewal-price-and-contract.integration-spec.ts`, `it.each(['link', 'edit'])`.

- Ở nhánh `link`, kỳ cũ chưa gắn hợp đồng. `carryTo` đọc `null` thì dừng, không khóa hợp đồng. Nếu link commit trước thì hợp đồng đã nhả. Không xếp hai giao dịch nào thành `40P01`, kể cả khi xóa `lockSubscriptionForLink`.
- Khóa chéo mà dòng này chặn cần ba giao dịch: gia hạn giữ S và đã đọc liên kết C; `unlink` commit; `link(C, S)` lấy C rồi chờ S, trong khi gia hạn chờ C.
- Vậy chưa test nào bảo vệ thứ tự khóa của `link`. Nhánh `link` cũng không kiểm liên kết của kỳ mới.
- Đề nghị một ca quan sát trực tiếp: giữ khóa kỳ, gọi `link`, kiểm `contracts` chưa bị khóa.

### PH-4. Nit, HIỆN TẠI

**API không báo việc xóa giá gốc.** `PATCH /subscription-lines/:id` và `PATCH /subscriptions/:id` giờ xóa `originalPrice` ngầm, nhưng mô tả route, mô tả trường `originalPrice` và `openapi.json` không đổi.

- Hệ quả theo thứ tự gọi: IT sửa `originalPrice` thành 4,2 USD trước, rồi sửa giá dòng 105.000 đ, thì 4,2 USD vừa nhập bị xóa. Phản hồi của route dòng không có `originalPrice` nên FE không biết.
- Mã đúng hợp đồng mục 2. Cần một câu mô tả: sửa giá dòng trước, nhập giá gốc sau.

### PH-5. Nit, HIỆN TẠI

**Sửa giá dòng giờ làm cũ `updatedAt` của thuê bao.** `clearOriginalPrice` ghi `updated_at = now()` đúng PLAN. Thuê bao có giá gốc: sửa giá dòng xong rồi `POST` thêm dòng với `expectedUpdatedAt` đã đọc trước đó thì bị từ chối vì kỳ đã đổi (`SubscriptionLinePeriodStaleError`). Trước gói không bị. FE cần đọc lại thuê bao sau khi sửa giá dòng.

### PH-6. Nit, DỮ LIỆU CŨ

**Giá gốc lệch từ trước gói.** Mã cũ sửa giá dòng không xóa giá gốc. Kỳ đang chạy có thể đã là 105.000 đ mà vẫn 4 USD. Trước đây ghi kỳ kế xóa giá gốc nên sai lệch tự hết. Nay giá gốc được mang sang mọi kỳ sau và hóa đơn đúng giá mới bị `UNIT_PRICE` oan. Không có bước dọn. VPS demo `seed:reset` thì không gặp.

Cùng nhóm: thuê bao K2 cũ **không dòng, `billingCycle = OTHER`**, `PATCH {monthlyUnitPrice}`. `resolveSentPrices` trả `unitMoney = null`, `sameUnitPrice(…, null)` trả `true`, nên giá tháng đổi mà giá gốc còn, trái mục 2. `OTHER` không khai mới được, chỉ dữ liệu cũ mới dính.

### PH-7. Nit

**Mã chết.** `PERIOD_LOCK.SHARE` ở `subscription-line.repo.ts` không còn nơi gọi. Hai lời gọi trong service dòng là `UPDATE` và `NO KEY UPDATE`; `seat-ledger` dùng `UPDATE`.

## Câu hỏi cần chốt (SPEC im lặng)

- **CH-1, HIỆN TẠI.** Điền chu kỳ trả lần đầu có phải _đổi chu kỳ_ không?
  - `POST /subscriptions` một dòng 100.000 đ, 4 USD, **chưa có** `billingCycle` thì thành `DRAFT`. Sau đó `PATCH {billingCycle: 'MONTHLY', startDate}`.
  - `cycleChanged` là `null !== 'MONTHLY'`, tức `true`, nên 4 USD vừa khai bị xóa và hóa đơn 4,2 USD sau đó không bị báo lệch.
  - Lý do của `D01-19` là giá tháng không dùng cho kỳ năm, không khớp ca này. Nếu muốn giữ: chỉ tính đổi khi `current.billingCycle !== null`.
- **CH-2, HIỆN TẠI.** Thuê bao giá gốc USD nhưng nhà cung cấp xuất hóa đơn VND.
  - `matchPurchaseInvoice` coi khác tiền tệ là `UNIT_PRICE`. Trước gói chỉ kỳ đầu bị. Nay mọi kỳ sau cùng bị, vì giá gốc được mang.
  - README seed v5 đã ghi nhận hành vi ở kỳ đầu: hóa đơn VND trên `github-team` bị cờ.
  - Đúng luật hiện có, nhưng nên báo gói _Dữ liệu demo chặng 2_: nếu có chuỗi gia hạn GitHub kèm hóa đơn VND thì sẽ sinh phiếu lệch mới. `demo-invoice-period.steps.ts` đang nộp GitHub bằng VND.
- **CH-3, N8.** Kỳ kế còn `DRAFT` mà ngày bắt đầu đã tới có được tính là _đã bắt đầu_ không? `currentPeriodOwners` không xét `status`. Ví dụ: kỳ tháng 12 đang hiệu lực, kỳ tháng 1 ghi chu kỳ _Khác_ nên là nháp và chép người A. Super Admin đổi kỳ tháng 12 sang C, việc vẫn ở A. N15 trong cùng SPEC chỉ tính kỳ kế `ACTIVE`.
- **CH-4, `LÝ THUYẾT`.** "Số dòng cũ" có tính dòng `REMOVED` không? `lockLinesOf` trả cả dòng đã đóng. Hiện không mã nào ghi `REMOVED`.

## Trả lời từng câu

**1. Đường làm giá gốc cũ sống sót hoặc bỏ sót lệch**

Mọi nơi ghi giá dòng hay chu kỳ:

- `updateLineIn`: xóa đúng.
- `subscription-change`: xóa đúng, trừ ca `OTHER` ở PH-6.
- `syncDraftUpdate`, `activatePeriod`: xem PH-1.

Các thao tác khác:

- **Thêm dòng:** không xóa giá gốc. Dòng khác giá VND thì `comparesOriginalPrice` là `false`, không báo oan. Hai gói cùng giá VND mà khác giá USD thì có thể báo oan: LÝ THUYẾT, có từ trước.
- **Bớt dòng:** chỉ xảy ra lúc gia hạn với 0 ghế. Số dòng lệch nên giá gốc trống.
- **Mua thêm ghế, bậc thang, sửa số ghế:** không chạm giá (`recordTierStep` chỉ đổi `minimumSeats`).
- **Đổi gói tại chỗ:** đòi dòng mới đắt hơn hẳn dòng cũ, nên luôn là nhiều giá, không so.
- **Trùng `subscriptionLineId` trong kết quả gia hạn:** bị `validateOutcomeLineQuantities` từ chối, không lách được điều kiện đếm dòng.
- **Bỏ sót lệch:** CH-1.

**2. Phép so giá trên dev `167b668ad`**

- **Giá đổi giữa kỳ:** `repriced` là `true` cho tháng cũ nên không so. Tháng mới so với giá gốc hiện có. Khớp với việc xóa của gói.
- **Hóa đơn của kỳ cũ:** đọc giá gốc của đúng kỳ đó, hàng cũ không bị gia hạn sửa. Đúng.
- **Kỳ kế:** dòng mới chưa có lịch sử giá nên `pricesOfMonth` trả giá hiện tại, có so. Đúng.
- **Nhiều dòng:** chỉ so khi mọi dòng cùng giá tháng. Đúng.
- **Mua ghế giữa kỳ:** đơn giá nhập là giá chia theo ngày thì lệch với giá cả chu kỳ. Có sẵn ở kỳ đầu, nay kéo sang kỳ sau. SPEC hóa đơn yêu cầu nhập đơn giá tháng in trên hóa đơn, nên không ghi thành lỗi.
- Hai nhánh gộp không xung đột văn bản. Cùng sửa `module-graph.md` và `suite-seconds.json`. Nên chạy lại `arch:docs:check` sau khi gộp.

**3. Nơi khóa và chu trình khóa chéo**

- **`subscriptions` `FOR UPDATE`:**
  - `SubscriptionRepo.lock`, `lockPrimaryCandidates`, `reassignResponsible`;
  - `lockPeriod(UPDATE)`, `lockPeriods`, `EmergencySeatRepo.lockChain`;
  - trigger `subscriptions_renewal_chain`; trigger sức chứa chỉ khi không có dòng.
- **`subscriptions` `FOR NO KEY UPDATE`:** chỉ `updateLineIn`. **`FOR KEY SHARE`:** `link` và các khóa ngoại.
- **`subscription_lines` `FOR UPDATE`:** `lock`, `lockMany`, `lockByPeriodAndPlan`, `lockChain`, và trigger của `seat_changes`, của sức chứa, của ghế khẩn cấp.
- **`contracts` `FOR UPDATE`:** `link`, `unlink`, `carryTo`, `ContractService.update`. **`KEY SHARE` ngầm:** gắn tài liệu (`document_attachments`), tạo hoặc sửa lô (`license_lots.contract_id`), chèn liên kết.

Các cặp đã thử:

- **Gia hạn × sửa hợp đồng / `unlink`:** bên kia chỉ giữ C, không chờ S. Không có vòng.
- **Hai gia hạn khác kỳ, cùng hợp đồng:** xếp hàng ở C. Bên đang giữ C không cần gì của bên kia, vì audit không có khóa chung và người chỉ ở mức `KEY SHARE`/`SHARE`.
- **Gia hạn × sửa lô:** giao dịch lô giữ lô, chờ C. Gia hạn giữ C có đụng `license_lots` qua `role_right_lot_id` không? Không: CHECK buộc cột này `NULL` với ghế có `subscription_id`.
- **Gia hạn × gắn tài liệu hợp đồng:** gia hạn khóa tệp minh chứng trước C. Cùng chiều 3c → 7c.

Đổi `FOR SHARE` thành `FOR NO KEY UPDATE`: thay đổi duy nhất là hai lượt sửa dòng cùng kỳ giờ xếp hàng. Với `FOR UPDATE` thì vẫn chờ như trước; với `KEY SHARE` thì vẫn không chờ. Không còn ai khác dùng `SHARE`. Lấy khóa ghi ngay từ đầu còn tránh được khóa chéo do nâng khóa. Không thấy chu trình mới.

**4. Sau `recordNextPeriod` có lấy khóa tầng trên 7c không**

Có, nhưng không tạo vòng:

- `assignments.carry` chèn quyền, trigger `license_assignment_check_rules` lấy `employees FOR SHARE` (tầng 1) khi ghế không có ngày hết hạn. Những người này đã giữ `KEY SHARE` từ `RenewalPeopleLock`, đây là nâng khóa có sẵn trước gói. Tôi không thấy luồng nào giữ nhân viên rồi chờ hợp đồng.
- Trigger sức chứa khóa dòng (6c): dòng mới của chính giao dịch, hoặc dòng cũ đã khóa.
- Còn lại là `KEY SHARE` của khóa ngoại và `UPDATE subscription_renewals` của chính hồ sơ.

Gói làm khóa hợp đồng bị giữ tới hết giao dịch gia hạn. Gia hạn nhiều kỳ chung hợp đồng sẽ nối tiếp nhau.

**5. Việc rà kho: chạy lần hai, chạy đồng thời, lỗi giữa chừng**

- **Lần hai:** người giao đã đúng nên bỏ qua. Không thêm nhật ký hay thông báo.
- **Hai lượt cùng lúc:** `updateMany` có điều kiện `OPEN` và người cũ. Lượt sau chờ khóa hàng, đọc lại, khớp 0 dòng, trả `false` trước khi ghi nhật ký. Không trùng.
- **Trùng khóa thông báo:** `@@unique([recipientEmployeeId, eventKey])` theo **từng người nhận**, nên việc đổi sang C trong ngày vẫn nhắc được C dù A đã được nhắc.
- **Lỗi giữa chừng:** đổi người, nhật ký, thông báo cùng một giao dịch nên hoàn tác cả ba. Việc đó không bị nhắc trong lượt này, lượt sau thử lại.
- **Đua với B ghi kết quả:** `lockById` rồi kiểm người giao. Việc `DONE` không bị đổi.
- **Ghi sai người:** chỉ khi người phụ trách đổi đúng giữa lúc đọc và lúc ghi. Lượt giờ sau tự sửa. LÝ THUYẾT.
- **Lô:** lúc mở và lúc soát cùng đọc `LicenseLotView.responsibleItAdminEmployeeId`, không bị đổi qua đổi lại.

## Đã soi, không thấy lỗi

- Trigger `contract_subscription_check` không làm hỏng gia hạn: hãng của ứng dụng chỉ ghi lúc tạo, hãng của hợp đồng bị khóa khi còn liên kết, `linked_by_app_user_id` không phải khóa ngoại.
- `carryTo` đọc lại liên kết sau khi khóa, xét hiệu lực ở `startDate`, lấy người gắn đúng hai nhánh IT và hệ thống.
- Vòng lặp chuỗi gia hạn có chặn lặp vô hạn (ngày phải tăng) và mỗi bậc gọi `getPeriods` một lần.
