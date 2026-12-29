# EGM bốn vòng nhẹ, SPEC-D6-M 0.2 và PLAN-D6-M 0.2 (reviewer: Opus)

- **Ngày:** 29/12/2026.
- **Mã đã đọc:** `origin/int/d6` hiện ở `da12508d5`, không còn là `15cc9defb` như gói ghi. R2 phần A và B của Neon đã vào giữa hai mốc. Phần `src` đổi chỉ 13 tệp (budgets, usage, evidence-retention, period-coverage), không chạm các tệp trích dưới đây. AI Gói 4: `origin/feat/ai-g4-fix`.
- **Cách làm:** đọc tĩnh. Không chạy test, không dựng DB.
- **Ký hiệu:** **[mã]** = đã kiểm trên mã. **[suy]** = suy luận từ mã hoặc từ câu chữ, chưa chạy. Đường dẫn tính từ `src/modules/`.
- Viết tắt: `route` = `licensing/seat-purchase/seat-purchase-route.service.ts`; `writer` = `licensing/provisioning/tasks/provisioning-grant-writer.service.ts`.

---

## Vai 1. egm-zoom-out

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| Z-1 | Required | PLAN M2, "Tách writer" | Có cách nhỏ hơn. PLAN chuyển năm hàm riêng tư sang một lớp mới, đổi phụ thuộc của writer, thêm một commit tái cấu trúc ngay giữa vùng tiền, quyền và vùng lát A của Bảo. Phần dùng chung đã nằm liền nhau trong `write`: `lockGrantTarget` → `resolveInPlaceAndE3` → `createGrantAssignment` → `claimInsertedTask` (writer:69-105); chỉ `reserveSeat` là khác. Writer còn khoảng 50 dòng tới trần (đếm được 450). **[mã]** | Thêm một hàm công khai ở writer, ví dụ `openPurchased(tx, actor, { input, planned, claimed, purchase, bySubstitute })`, gọi lại bốn hàm riêng tư đó và bỏ `reserveSeat`. Bỏ `ProvisioningGrantAssignmentService`. Lớp mua gộp còn khoảng 6 phụ thuộc: planner, holders, gate, assignments, writer, otherWorkspaceSeats. Nút _Cấp_ không bị chạm. |
| Z-2 | Required | PLAN M2, `countGrantable` | Phép đếm đã có: `AccessRequestRepo.countApprovedAwaitingGrantOfPlan(planId, tx)` (`requests/access-request/access-request.repo.ts`, khoảng dòng 337-352), đang nối ra licensing qua `RenewalHold.approvedAwaitingGrantOfPlan`. Mô tả của PLAN còn **thiếu lọc loại Request**: "Request đơn `AWAITING_EXECUTION`" gồm cả `RENEWAL`, mà `RENEWAL` cũng đứng ở trạng thái này (`requests/grant/grant.policy.ts`, nhánh `AWAITING_EXECUTION` trả `ENDED` cho `RENEWAL`). Làm đúng chữ thì đếm dư người chờ, cho mua dư. **[mã]** | Ghi: dùng lại truy vấn này, giữ lọc `type in (GRANT, SERVICE_ACCOUNT)` và `GROUP_GRANT`; chỉ thêm điều kiện tài khoản dịch vụ có `boundaryState = 'ACCEPTED'`. Thêm một ca: một Request gia hạn đang chờ không được tính. |
| Z-3 | Nit | SPEC dòng 16; PLAN "Thứ tự" | "Không kịp thì bỏ M6" không có mốc. Bảo vệ từ 08/01/2027. M6 có một migration, chạm luồng hoàn tất việc cấp, và còn nhiều chỗ hở nhất gói (I-1, I-5, I-7, C-5, C-6, C-9). | Ghi ngày cắt cụ thể và ai quyết. Cân nhắc tách M6 thành tệp SPEC riêng để năm mục kia giao được ngay. |
| Z-4 | Nit | SPEC M1 khoản 6 | Phần AI phụ thuộc nhánh khác, phải đo lại bằng bộ công cụ riêng, và không chặn việc nào: FE để trống là nhập tay như nay. | Tách thành một PR nhỏ sau khi AI Gói 4 vào `int/d6`; năm mục kia không chờ. |
| Z-5 | Nit | SPEC M1 khoản 3 và 5; PLAN bảng `periodBillingOf` | Hai định nghĩa "nhiều giá": khoản 3 xét dòng được chọn có ghế, khoản 5 xét mọi dòng chưa gỡ. Khi mọi ghế Standard đã chuyển hết sang Premium, đơn giá bị bắt buộc nhưng không so với gì. Phép so tổng tiền vẫn bắt được sai. **[suy]** | Giữ hai cờ nếu muốn, nhưng thêm một câu nói rõ ca này là chủ ý. |

**Đã kiểm, không thấy thừa:** M3, M4, M5; việc giữ đường riêng cho mục đã có việc cấp.

**Kết luận vai 1: Chưa đạt** (2 Required, 3 Nit).

---

## Vai 2. egm-inventive-catalyst

| Mã | Mức | Chỗ | Mâu thuẫn và bằng chứng | Cách bỏ mâu thuẫn, và cái giá |
| --- | --- | --- | --- | --- |
| I-1 | Required | SPEC M6 khoản 2, 3 đối với M1 khoản 1 | **Sổ và hãng lệch nhau từ lúc mua tới lúc hoàn tất, và lệch mãi nếu việc cấp thất bại.** Ở hãng, ghế Standard đổi thành Premium ngay khi mua. Sổ lại cộng Premium lúc mua, bớt Standard lúc hoàn tất. Nếu ngày thanh toán rơi vào giữa, M1 kỳ vọng 5 Standard + Premium mới, hãng tính 4 + Premium mới ⟹ hóa đơn đúng bị mở phiếu lệch `QUANTITY`. VD-M6b chốt "Standard vẫn 5" nên mọi kỳ sau đều lệch. Đây chính là loại lỗi M1 định chữa (`D22-13`). **[suy từ luật]** | Khi tính số ghế kỳ vọng, trừ 1 ở dòng cũ cho mỗi lần mua có `replaces_line_id`, `purchasedOn` ≤ ngày thanh toán, chưa có dòng bớt tương ứng. Áp cho cả ghế lẫn tiền. Ghi thêm: việc cấp thất bại thì IT làm gì với sổ dòng cũ (cần Owner chốt). Giá: thêm một phép đọc và một liên kết giữa lần mua với dòng bớt. Thêm hai VD: hoàn tất sau ngày thanh toán; thất bại rồi tới kỳ sau. |
| I-2 | Required | PLAN M2: chú thích `plan`, gạch "Thứ tự", gạch `SeatPurchaseRouteService` | **Mục đã có việc cấp đang mở: không nơi nào kiểm quyền.** `plan` "kiểm quyền mọi mục trước", nhưng "mục đã có việc cấp đang mở không qua `plan`, `claimRequests`, `openTasks`", và route bỏ `ProvisioningTaskFrame`, lớp duy nhất nó dùng để kiểm quyền (route, `authorizeItems`). SPEC khoản 6 đòi kiểm cho mọi mục, 403 gồm mọi người thiếu quyền. Người chưa xếp phòng có việc cấp còn cần truyền `taskId` (`provisioning-task-frame.service.ts`, `requireActingItAdmin`), mà `GrantBatchItem` không có trường này. **[mã]** | Tách một hàm `authorize(tx, actor, items: { requestId, beneficiaryEmployeeId, taskId? }[])`, nhận **toàn bộ** mục, chạy trước mọi bước và chạy lại trong giao dịch. `plan` chỉ còn lo mục đang chờ. |
| I-3 | Required | SPEC M1 khoản 4 đối với PLAN bảng "Nơi phải sửa theo", hàng DTO | SPEC: hóa đơn mua thêm ghế, của Request, của lô khóa thiếu đơn giá ⟹ 422 `PURCHASE_INVOICE.UNIT_PRICE_REQUIRED`. PLAN giữ trường này **bắt buộc** ở DTO của ba loại đó ⟹ bị chặn ở lớp kiểm đầu vào, trả mã lỗi kiểm dữ liệu chung, không bao giờ tới `UNIT_PRICE_REQUIRED`. Các DTO tách theo từng đường: `submission/purchase-invoice-submission.dto.ts` (`requestPair`, `seatPurchasePair`, `licenseLotPair`). **[mã]** | Chọn một. Khuyến nghị: giữ DTO bắt buộc, sửa SPEC khoản 4 thành "`UNIT_PRICE_REQUIRED` cho hóa đơn kỳ một giá và cho **nộp lại**; ba đường kia do lớp kiểm đầu vào từ chối". Thêm VD nộp lại hóa đơn mua thêm ghế, bỏ trống đơn giá. |
| I-4 | Required | PLAN M2: giao diện lớp mua gộp đối với "Thứ tự trong giao dịch" | Thứ tự đòi `lockForwardPeriods` **trước** ghi mua. Hàm này nằm ở `AssignmentService` (`licensing/assignment/assignment.service.ts:95`), route không có lớp đó và PLAN chốt route đủ 8 phụ thuộc. Lớp mua gộp có `AssignmentService` nhưng bốn hàm công khai không hàm nào khóa kỳ. Chú thích `openTasks` ghi "Tầng 6 → 8, **sau khi đã ghi mua**: kỳ kế, gói…", tức khóa kỳ kế sau 6d. Coder theo chữ ký sẽ khóa ngược tầng. **[mã]** | Thêm `lockPeriods(tx, subscriptionId)` vào lớp mua gộp, gọi sau `claimRequests`, trước khi khóa dòng. Sửa chú thích `openTasks` thành "tầng 7 → 8; kỳ và dòng đã khóa sẵn". |
| I-5 | Required | SPEC M6 khoản 4 "Cờ _vượt_ so cùng số này"; PLAN M6 "Tiền" | (a) `CeilingPart` chỉ có `{ quantity, pricing: { monthlyMinor, cycleMonths, renewalDate } }`, và `pooledInvoiceCeilingMinor` nhân với **số tháng nguyên**, không theo ngày (`purchase-invoice-match.policy.ts`, cuối tệp). Không cách nào "dùng cùng số" với kiểu này. (b) Cờ _vượt_ so chặt `net > trần` (`purchase-invoice-charge.policy.ts`, `isOverApprovedInvoice`), không có ngưỡng 5 %: so với số tính theo ngày thì lệch 1 đồng cũng bị cờ, trong khi lần mua thường vẫn so với tháng nguyên. **[mã]** | Hoặc bỏ câu về cờ _vượt_ và đặt `monthlyMinor` = giá mới − giá cũ (giữ cách tính tháng nguyên như lần mua thường; khuyến nghị, nhỏ nhất). Hoặc thêm nhánh `{ amountMinor }` vào `CeilingPart` và nói rõ có ngưỡng hay không. |
| I-6 | Required | SPEC M1 khoản 10 | Trái một vế của `QĐ-117g`: "hóa đơn kỳ mới có hồ sơ `SBF-11a` ⟹ hoãn tới khi hồ sơ đóng". Ca: tờ Standard ký trước, lệch, hồ sơ đang mở; tờ Premium ký sau, khớp ⟹ `ConfirmationSettlementService.settle` ghi tiết kiệm của **cả thuê bao** (`renewal-savings.service.ts`, `computePerLineSaving` cộng mọi dòng) khi hồ sơ kia chưa đóng. `QĐ-120e`(3) chỉ nói gói cam kết 12 tháng trả theo tháng. Không có quyết định 29/12 nào cho điều này, và không có VD. **[mã]** | Đưa Owner chốt thành một D29-n. Hoặc giữ đúng `QĐ-117g`: còn hồ sơ mở của kỳ đó thì chưa ghi, đóng hồ sơ mới ghi (`recordDeferredRealisedSaving` đã có). Thêm một VD cho hai tờ. |
| I-7 | Required | SPEC M6 khoản 2, 3 | Khác `QĐ-115j` và `KHO-17` mà không nói. Hai luật này: **chỉ khi hóa đơn của hãng cho thấy ghế cũ đã mất** mới ghi cặp, theo thứ tự kết thúc quyền cũ → bớt dòng cũ → cộng dòng mới → cấp quyền mới. SPEC cộng dòng mới lúc mua, bớt lúc hoàn tất, căn cứ là lựa chọn của IT chứ không phải hóa đơn. `D29-9` chỉ nói làm trong lát M, không nói đổi luật. | Ghi một câu "M6 thay vế … của `QĐ-115j`, `KHO-17`" kèm mã quyết định của Owner, và ghi việc cập nhật `Docs`. |
| I-8 | Required | SPEC M1 khoản 3 đối với PLAN bảng `periodBillingOf`, hàng 2 | Thuê bao hai giá có một dòng chưa mở sổ ở ngày thanh toán: SPEC khoản 3 coi là nhiều giá, đơn giá bỏ trống được; PLAN ghi `unitPriceOptional` = **sai** ⟹ 422. Đồng thời ghế so với cột của kỳ, còn tiền vẫn lấy cột đó **cho từng dòng** (`seatsOfSelectedLines` lùi về `period.purchasedQuantity`), tức cộng gấp đôi. **[mã]** | Chọn một kết quả, viết vào khoản 1 hoặc 3, thêm VD. Khuyến nghị: đơn giá bỏ trống được theo số giá của các dòng, bất kể sổ; nói rõ tiền kỳ vọng ở ca này xử thế nào. |
| I-9 | Nit | SPEC dòng 16 đối với PLAN "Thứ tự" | SPEC: "M6 làm cuối". PLAN: M6 → rồi mới M1 khoản 6. | Sửa một bên. |

**Cặp đã xét, không thấy mâu thuẫn:** khoản 3 của M2 và phép kiểm `freeToday <= stillWaiting` là tương đương khi người trong lần mua đã được nhận trước đó. `D29-5`, `D29-6`, `D29-10`, `D29-11` được giữ đúng.

**Kết luận vai 2: Chưa đạt** (8 Required, 1 Nit).

---

## Vai 3. egm-comprehension

**Gói này đề xuất.** Sáu sửa đổi ở máy chủ. Hóa đơn kỳ so với sổ ghế ở ngày thanh toán, cho bỏ trống đơn giá khi thuê bao nhiều giá. Mua ghế một lần cho nhiều người đang chờ và mở luôn việc cấp. Từ chối `requestId` thừa ở lô khóa. Siết quyền nhắn trong phiếu lỗi. Báo người giữ máy khi có thông báo theo dõi mới. Nâng loại ghế chỉ tính phần chênh.

**Hệ thống hiện nay, theo gói.** Số ghế kỳ vọng lấy từ cột của kỳ, không đổi khi mua thêm. Mua ghế đòi mỗi người đã có việc cấp đang mở. Nâng loại ghế đòi dòng cũ còn ghế trống.

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| C-1 | Required | SPEC M2 khoản 1, 3; PLAN "Mua tối đa" | **Một lần mua trộn hai loại mục** (người đang chờ và người đã có việc cấp) được phép ngầm, nhưng không nói đếm thế nào. Đường cũ gọi `verifyStock(…, input.items.length)` (route, `validatePurchase`). "Giữ như nay" với tổng số mục: 1 đang chờ + 1 đã có việc cấp, kho 0 ⟹ 2 > 1 việc cấp đang mở ⟹ 409 sai. **[mã]** | Ghi rõ: mỗi phép kiểm chỉ đếm số mục thuộc loại của nó; hoặc cấm trộn, 422. Thêm một VD trộn. |
| C-2 | Required | SPEC M2 khoản 4, 8; PLAN "kiểm dòng" | **Thuê bao đã ghi hủy nhưng còn chạy.** Nút _Cấp_ có nêu thuê bao thì từ chối `NOT_GRANTABLE`, vì `grantableOf` loại thuê bao đang kết thúc (writer:332-347; `shared-pool.service.ts`, `grantableOf`). Mua gộp chỉ có `assertLinePurchasableForPurchase`, không xét việc này, và PLAN không gọi `grantableOf`. Kết quả: mua và cấp ghế trên thuê bao sắp đóng. Trái "giống khi IT bấm _Cấp_". **[mã]** | Thêm vào bước kiểm dòng: thuê bao phải có trong `sharedPool.grantableOf(tx, planId, today)`. Chốt mã lỗi, thêm VD. |
| C-3 | Required | PLAN M2, `lockPeople(): Promise<void>` | SPEC đòi "cùng nhật ký". Nhật ký việc cấp ghi `bySubstitute`, lấy từ `requireActingItAdmin` (writer:57, 103; `provisioning-grant-task.service.ts`, `insertAndClaim`). `lockPeople` trả `void` nên giá trị này mất, `openTasks` không có để ghi. **[mã]** | Cho `lockPeople` trả `bySubstitute` theo từng người, truyền vào `openTasks`. Thêm VD người làm thay IT mua gộp. |
| C-4 | Required | PLAN M2, `plan`: "gom mọi mục không cấp được" | Đọc được hai nghĩa. `ProvisioningGrantPlanner.plan` ném nhiều loại lỗi: `GrantRequestRefusedError`, thiếu định danh tài khoản dịch vụ, `SeatTargetNotFoundError`, loại gói không hỗ trợ. Lỗi nào thành `ITEM_NOT_PENDING`, lỗi nào giữ mã riêng theo khoản 8? **[mã]** | Liệt kê: `GrantRequestRefusedError`, `ProvisioningAccountIdentifierRequiredError`, và gói trả về khác `line.planId` ⟹ `refused`. Mọi lỗi khác ném nguyên. |
| C-5 | Required | SPEC M6 khoản 1, 6; VD-M6c | Mã lỗi không xác định được. (a) Hai mục: hôm nay `assertPurchaseModeValid` ném `SeatPurchaseReplacementOneItemError` ⟹ `VALIDATION_ERROR` trước khi vào luồng, SPEC nói `REPLACEMENT_NOT_MATCHING`. (b) Mục không đang chờ: M2 khoản 1 cho `ITEM_NOT_PENDING`, M6 khoản 1 cho `REPLACEMENT_NOT_MATCHING`. (c) Kỳ kế đã ghi, quyền cũ mới bắt đầu hôm nay…: `ProvisioningSwitchSameSubscriptionError`. (d) Không nói mua tối đa và lý do của M2 (khoản 3, 5) có áp cho M6 không. **[mã]** | Bảng nhỏ: ca → mã, theo thứ tự kiểm. Ghi "M2 khoản 3 → 8 áp cho M6". VD-M6c ghi mã cho từng ca. |
| C-6 | Required | PLAN M6 "Hoàn tất", vế "đã kết thúc trước đó" | Quyền cũ của Lan đã hết từ trước, ghế Standard trống đã cấp cho người khác ⟹ bớt 1 làm sổ thấp hơn số đang giữ, trigger `seat_changes_check_capacity` từ chối. `SeatLedgerBelowOccupancyError` không có trong `toProvisioningApiException` và không có trong `toLicensingApiException` ⟹ hoàn tất trả **500**, việc cấp kẹt. **[mã; kịch bản suy]** | SPEC chốt kết quả. Khuyến nghị 409 `SEAT_LEDGER.BELOW_OCCUPANCY` kèm lời hướng dẫn, nối mã ở route hoàn tất, thêm OpenAPI và VD. |
| C-7 | Required | VD-M6a | **Con số không ra được với tiền đề của bảng.** 150.000 đ cần đúng 15/30 tháng, tức mua ngày 16 của tháng 30 ngày và ngày thanh toán **mùng 1**. Bảng ghi mùng 5. Còn 15 ngày tới mùng 5 thì mua ngày 20: hệ số 11/30 + 4/31, kỳ vọng **148.710 đ**, vì `coverFraction` chia theo số ngày của từng tháng (`core/seat-month-cost.ts`). Ngưỡng 5 % che lệch này, nhưng nếu cờ _vượt_ so cùng số (I-5) thì VD đúng lại bị cờ. **[mã, tính tay]** | Ghi "ngày thanh toán mùng 1, mua ngày 16 của tháng 30 ngày", thêm "kỳ vọng đúng 150.000, không cờ _vượt_". Ghi cho VD-M6d cùng tiền đề. |
| C-8 | Required | VD-M1m | Không tính được: ba ca gộp một dòng, không có số ghế, giá, ngày, tiền. "Thuê bao hãng xuất hóa đơn sau" còn phải cộng phần theo ngày của ghế mua ở tháng trước (`foldedPurchases`), coder phải tự đoán số "đúng". Thuê bao đếm theo thành viên không mua qua route này (`NOT_FIXED_SEAT_COUNTING`), ghế tăng qua nút _Cấp_. **[mã]** | Tách ba VD, mỗi VD có số. Ví dụ hãng xuất sau: 5 Standard, mua thêm 2 ngày 10/T−1 ⟹ 7 × 500.000 + phần từ 10/T−1 tới 04/T, ghi rõ tháng để ra một số. |
| C-9 | Required | PLAN M6 "Mua" | Không nói truyền điều kiện vào đâu. `inPlaceSourceId` chỉ có sau `resolveHolder`, chạy bên trong `openTasks`, mà `openTasks` chỉ nhận `{ reason }`: không biết đây là lần nâng ghế và dòng cũ là dòng nào. Cũng không nói `buyForItems` và `SeatPurchaseRepo.insert` phải nhận `replacesLineId`; bảng `seat_purchases` cấm sửa (trigger `seat_purchases_immutable`) nên phải ghi ngay lúc chèn. **[mã]** | Thêm `replaces?: { lineId, planId }` vào `openTasks` và `replacesLineId?` vào `BuyForItemsOptions`, `NewSeatPurchase`, `SeatPurchaseRecord`. |
| C-10 | Required | Bảng VD và MUT của M2 | Vùng quyền thiếu ca. Khoản 6 (IT phòng khác ⟹ 403 kèm danh sách, trước mọi lỗi khác) chỉ có ca _người chưa xếp phòng_ ở VD-M2h. Không MUT nào cho quyền, cho lý do (khoản 5), hay cho việc hoàn tác khi lỗi xảy ra **sau** khi đã ghi mua: VD-M2f lỗi trước khi ghi. | Thêm VD: ba người, một người thuộc phòng IT khác và Request cũng chưa duyệt ⟹ 403, chỉ nêu người đó. Thêm VD: người thứ ba đang giữ gói ⟹ lỗi, không lần mua, hai người kia vẫn chờ. Thêm MUT bỏ kiểm quyền, MUT kiểm quyền sau trạng thái, MUT bỏ lý do. |
| C-11 | Nit | VD-M1b, c, f, g, j, n, p | Không nói gửi hay bỏ trống đơn giá. Ở VD-M1f, hóa đơn tháng T−1 chỉ có một giá có ghế ⟹ **bắt buộc** đơn giá 500.000, tháng T thì bỏ trống được. Coder bỏ trống cả hai sẽ nhận 422. | Ghi đơn giá trong từng VD, hoặc một câu chung ở đầu bảng. |
| C-12 | Nit | PLAN M1, AI điền sẵn | "Chỉ khác đơn giá" lẫn với "không đọc được đơn giá": `resolveSubscriptionD2` trả `mixed: true` cho cả hai (`prefill/invoice-layout.policy.ts:199-203` ở nhánh AI Gói 4). Cờ còn phải đi qua `resolveQuantityAndPrice`, `LayoutResult` và `layoutOf`, PLAN chỉ nêu hai hàm. **[mã]** | Ghi: mọi dòng đều có đơn giá và có ít nhất hai giá khác nhau mới dùng cờ; còn lại như nay. Nêu thêm ba chỗ chuyển tiếp. |
| C-13 | Nit | SPEC M1 khoản 1; PLAN `BillingLine` | `K1`, `K2`, `K4`, "chưa mở sổ" không giải thích. `ledgerOpen` không có định nghĩa; phải là "`ledgerOpenedOn` khác `null` và ≤ ngày thanh toán". Hàng `K1`, `K4`, hóa đơn mua thêm ghế có trong bảng nhưng chữ ký `periodBillingOf` không nhận thông tin này. | Thêm một dòng chú giải và định nghĩa `ledgerOpen`. Nói `readSubscriptionBilling` tự trả hai hàng đó, không qua `periodBillingOf`. |
| C-14 | Nit | MUT-M1c | VD-M1p cũng đỏ (nộp ngày 12, lùi về mùng 1 ⟹ 10 thay vì 8). | Thêm VD-M1p vào cột _Phải đỏ_. |

**Kết luận vai 3: Chưa đạt** (10 Required, 4 Nit).

---

## Vai 4. egm-structural và egm-style

| Mã | Mức | Chỗ | Vấn đề | Cách sửa |
| --- | --- | --- | --- | --- |
| S-1 | Required | MUT-M2b, cột _Phải đỏ_ | Chứa một ca test không có mã ("thêm ca: 2 việc cấp đang mở, 1 người chờ, kho trống 1 ⟹ 409"). Quy trình: mỗi `VD-n` thành ít nhất một test, kỳ vọng ngoài bảng phải ghi `GAP`. | Đưa thành VD-M2m trong bảng VD, MUT chỉ trỏ mã. |
| S-2 | Nit | PLAN "Trần gate" và M4 | Danh sách lớp đủ 8 tham số thiếu `SaasIssueHandlingService` (runner, organizationReads, identity, calendar, issues, facts, audit, notifier). Lớp này cũng phải nhận `SaasIssueActingService`. **[mã]** | Thêm vào danh sách; ghi "thay `IdentityAccessApi` bằng lớp mới", vì `identity` chỉ dùng ở `assertActingItAdmin`. |
| S-3 | Nit | SPEC dòng 3, 5; PLAN dòng 3, 4 | Mốc `15cc9defb` đã cũ, `int/d6` ở `da12508d5` và đã có R2 phần A, B. | Cập nhật mốc và điều kiện bắt đầu trước khi giao. |
| S-4 | Nit | Tham chiếu chéo | `PLAN-G4-FIX.md` "mục đo" không có tên đó và không có đường dẫn: đúng là `packages/ai-fix-2026-12-18/PLAN-G4-FIX.md` mục 4 "Chấm lại không cần AI". SPEC phần "Đã đúng sẵn" dựa vào `D29-10` nhưng dòng _Quyết định_ không liệt kê. | Sửa hai chỗ. |
| S-5 | Nit | Bảng VD | VD-M1p đứng giữa M1j và M1k. VD-M2d, VD-M2j để trống cột _Khi_. VD-M2h, VD-M1m, VD-M6c gộp ba ca vào một mã, khó trỏ khi MUT đỏ. | Xếp theo chữ cái, điền cột _Khi_, tách ca. |
| S-6 | Nit | Tên gọi | "Kỳ sau", "kỳ kế", "kỳ mới" lẫn nhau, trong đó "kỳ kế" vừa là lần thanh toán sau (VD-M1m) vừa là kỳ thuê bao đã ghi trước (M2 khoản 2). "Giá gốc" và "đơn giá" cũng dễ lẫn. | Dùng "tháng sau" cho lần thanh toán, "kỳ thuê bao kế tiếp" cho bản ghi gia hạn. Thêm một câu: _đơn giá_ là số trên hóa đơn, _giá gốc_ là số khai ở thuê bao. |
| S-7 | Nit | SPEC M6 | Không có mục _Hợp đồng API_ như M1, M2. Hôm nay câu trả lời của cách mua này có hai dòng `changes` (−1 và +1), sau M6 chỉ còn +1. **[mã]** | Thêm mục _Hợp đồng API_ và một dòng ở `FE-HANDOFF.md`. |

**Văn phong:** không thấy câu khoa trương hay rào đón thừa. Cấp tiêu đề, bảng và liên kết trong hai tệp đúng dạng.

**Kết luận vai 4: Chưa đạt** (1 Required, 6 Nit).

---

## VD đã tính lại

| VD | Tính | Kết quả |
| --- | --- | --- |
| Bảng "Chạy thật" | 5×500.000 + 5×800.000 = 6.500.000; thêm 2 Premium: 8.100.000 | Đúng |
| VD-M1a | 10 ghế, 6.500.000 | Đúng |
| VD-M1b | 5 + 7 = 12; 2.500.000 + 5.600.000 = 8.100.000 | Đúng |
| VD-M1c | Kỳ vọng 12, hóa đơn 10, tiền khớp ⟹ chỉ `QUANTITY` | Đúng |
| VD-M1d | 7×500.000 = 3.500.000 | Đúng |
| VD-M1e | 5×800.000 = 4.000.000 | Đúng |
| VD-M1f | T−1: ngày 05 trước ngày mua 10 ⟹ 5 ghế, 2.500.000. T: 8 ghế, 2.500.000 + 2.400.000 = 4.900.000 | Đúng số; thiếu đơn giá ở tháng T−1 (C-11) |
| VD-M1g | 7.500.000 so với 6.500.000: lệch 15,4 % > 5 % | Đúng |
| VD-M1h | 6.500.000 ÷ 10 = 650.000 | Đúng; không ghi tổng tiền hóa đơn mua thêm |
| VD-M1i | Không có số tiền | Đúng về luật, không có gì để tính |
| VD-M1j | Đọc sổ ngày 15 ở cả hai lần, mua ngày 05 đã tính | Đúng; không ghi số ghế và tiền |
| VD-M1p | 10 − 2 = 8 ở ngày 15 | Đúng; không ghi tiền |
| VD-M1k | 5 + 5 = 10, dòng trả lại không cộng | Đúng |
| VD-M1m | Không đủ dữ kiện | **Không tính được** (C-8) |
| VD-M2a | 0 + 3 ghế − 3 việc cấp = 0 trống | Đúng |
| VD-M2c | Tối đa 3 − 1 = 2: mua 3 bị 409, mua 2 được | Đúng |
| VD-M2g | 3 ghế − 2 đang giữ = 1 trống, sổ vẫn +3 | Đúng |
| VD-M2i | +5 − 1 = 4 trống | Đúng |
| VD-M2k | Hôm nay: 1 chờ − 0 trống ≥ 1 ⟹ 201 | Đúng |
| VD-M2l | Trống 0, một ghế đang thu hồi ⟹ cần lý do | Đúng |
| Ca trong MUT-M2b | 1 chờ − 1 trống = 0 ⟹ 409 | Đúng |
| VD-M6a | (800.000 − 500.000) × 15/30 = 150.000 | **Chỉ đúng khi ngày thanh toán là mùng 1**; theo mùng 5 là 148.710 (C-7). Sổ 5 → 4, Premium +1: đúng |
| VD-M6b | Standard 5, Premium trống 1 | Đúng theo luật đã viết; luật có lỗ hổng (I-1) |
| VD-M6d | 800.000 × 15/30 = 400.000, vượt xa 150.000 | Đúng, cùng tiền đề với VD-M6a |
| Ví dụ Claude ở M6 | 100 × 5 × 16 ÷ 31 = 258,06 | Đúng |

VD-M2b, d, e, f, h, j, VD-M1l, n, o, VD-M3, M4, M4b, M4c, M5, M5b, M6c không có phép tính; kết quả khớp luật trong SPEC, trừ mã lỗi của VD-M6c (C-5).

**MUT:** mọi MUT đều làm đỏ VD đã ghi (suy luận, chưa chạy), với ba lưu ý: MUT-M2b cần VD riêng (S-1); MUT-M1c còn đỏ thêm VD-M1p (C-14); VD-M6a sẽ bắt được MUT-M6 vì 150.000 cách xa 400.000.

## Điểm bản 0.1 mà 0.2 sửa chưa đủ

- R-1 (gom lỗi của `plan`): chưa liệt kê loại lỗi (C-4).
- R-8 (giao diện tách writer): đã có chữ ký, nhưng thiếu bước khóa kỳ kế (I-4) và mất `bySubstitute` (C-3).
- D-7 (nâng ghế): đã thiết kế lại thành M6, sinh ra I-1, C-6, C-9.
- D-3 (tiết kiệm thực): SPEC tự chọn "tờ đầu tiên" mà chưa có quyết định của Owner (I-6).
- R-9: ca thành viên, trả năm, xuất sau đã thêm nhưng không có số (C-8).

## Tổng kết

| Vai | Kết luận | Critical | Required | Nit |
| --- | --- | --- | --- | --- |
| zoom-out | Chưa đạt | 0 | 2 | 3 |
| inventive-catalyst | Chưa đạt | 0 | 8 | 1 |
| comprehension | Chưa đạt | 0 | 10 | 4 |
| structural + style | Chưa đạt | 0 | 1 | 6 |
| **Tổng** | **Chưa đạt** | **0** | **21** | **14** |

**Cần Owner chốt:** I-1 (sổ dòng cũ khi việc cấp thất bại sau khi hãng đã đổi ghế), I-6 (tiết kiệm thực khi còn hồ sơ lệch), I-7 (M6 đổi luật `QĐ-115j`, `KHO-17`).

## Chưa soát được

- Khóa thật và `40P01` khi chạy song song; mọi kịch bản sai ở trên chưa chạy thật.
- Hóa đơn seed nào đổi kết quả sau M1.
- M5 và năm nơi khai mã thông báo: không đọc lại, dựa vào bản soát 0.1. M3 cũng vậy.
- Mã FE đang gọi route mua ghế và ô đơn giá.
- Bộ công cụ và bộ mẫu đo AI Gói 4.
- Chuẩn `resources/document_standards/` của EGM không mở; vai 4 soát theo persona và quy ước của repo.
