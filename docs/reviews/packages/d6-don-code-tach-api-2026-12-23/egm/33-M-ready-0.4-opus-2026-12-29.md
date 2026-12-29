# Readiness xác nhận lát M, bản 0.4 (reviewer: Opus, chỉ đọc)

- **Ngày:** 29/12/2026. **Mã:** `origin/int/d6` `da12508d5` (không đổi so với lượt trước). Soát SPEC-D6-M 0.4 và PLAN-D6-M 0.4.
- **Cách làm:** đọc tĩnh, không chạy test, không dựng DB. **[mã]** = đã kiểm trên mã, **[suy]** = suy luận. Đường dẫn tính từ `src/modules/`, trừ khi ghi khác.
- **Kết quả:** không còn Critical hay Required. Còn 6 Nit, không cái nào phải chặn việc giao code.

## 1. Đóng điểm bản 0.3

| Mã | Kết quả | Bằng chứng |
| --- | --- | --- |
| R-1 | Đã đóng | SPEC M2 khoản 1, PLAN dòng 157-158, VD-M2u, MUT-M2j. Trường hợp Request một người được tự so mã (`requests/grant/grant.policy.ts:41-51`). Request nhóm sai người thì cổng trả `NOT_FOUND`, vào `refused` qua `GrantRequestRefusedError` (`grant.policy.ts:113-115`). `claimMatchesAnswer` có thật, là hàm xuất (`provisioning-grant.policy.ts`). **[mã]** |
| R-2 | Đã đóng | `SpendHarness` → `BudgetHarness` → `RequestHarness` → `ProvisioningHarness`, nhưng `RequestHarness.start` gọi thẳng `SeatHarness.prototype.start`, bỏ qua chỗ gắn cổng giả (`test/support/request-harness.ts:108-110`). Vậy là cổng thật. **[mã]** |
| R-3 | Đã đóng | VD-M2v, MUT-M2d trỏ đúng. Xem mục 3 |
| R-4 | Đã đóng | SPEC M1 khoản 10, `hasOtherOpenCase` lọc `seatPurchaseId null`, VD-M1v, MUT-M1i |
| R-5 | Đã đóng | PLAN dòng 112 nói đúng mã: đường ký không khóa; `SubscriptionPeriodApi.lockPeriod` có thật (`catalog/public/subscription-period.api.ts:61`); chỗ đặt khóa rõ |
| R-6 | Đã đóng | SPEC khoản 4, 5 và PLAN dòng 161 cùng nghĩa |
| N-1, N-3, N-4, N-5 | Đã đóng | PLAN dòng 160, 166, 86; VD-M1s |
| N-2 | Đóng chưa đủ, vẫn là Nit | Xem F-1 |
| N-6, N-7, N-8 | Đã đóng | VD-M1u, VD-M1n, VD-M2w |
| N-9, N-10, N-11 | Đã đóng | SPEC M1 khoản 2; PLAN dòng 114, 118 |

Không điểm nào sửa sai.

## 2. Lỗi mới do lần sửa này

| Mã | Mức | Chỗ | Vấn đề và bằng chứng | Cách sửa |
| --- | --- | --- | --- | --- |
| F-1 | Nit | PLAN dòng 163, `PlannedGrantBatch.today` | Lần mua chỉ gồm mục đã có việc cấp thì `plan` nhận danh sách rỗng, không có `planned.today` nào để lấy, và lớp mua gộp không có `OrganizationReadApi`. Route thì đã đọc sẵn `today` (`seat-purchase-route.service.ts:63`). **[mã]** | Đảo chiều: route đọc `today` một lần, truyền vào `plan(actor, items, line, today)`; lớp mua gộp ghi đè `planned.today` bằng giá trị đó. |
| F-2 | Nit | PLAN dòng 157, _gói khác `line.planId`_ | Nếu truyền `subscriptionId` cho planner thì Request gói `K5` ném `ProvisioningSubscriptionError('NOT_ALLOWED')` (`provisioning.policy.ts:126-128`) trước khi so được gói. Kết quả là mã của nút _Cấp_, không phải `ITEM_NOT_PENDING` như khoản 1. Request gói `K3` cũng ném trước (`assertGrantableType`). Vẫn bị từ chối, không ghi gì. **[mã]** | Gọi `planner.plan` **không** kèm `subscriptionId`, chỉ thêm vào `GrantInput` khi gọi `openPurchased`. Gom thêm `ProvisioningTypeNotSupportedError` vào `refused`. |
| F-3 | Nit | VD-M2w | `SpendHarness.paidRequest` mặc định xin **1 tháng** (`spend-harness.ts:125`). Quyền hết trước hoặc đúng ngày gia hạn thì không được mang sang kỳ kế (`assignment.service.ts:426-430`, `carriedPast`), nên không có lần mua nào ở kỳ kế và test đỏ khó hiểu. **[mã]** | Thêm vào cột _Cho_: "thời hạn dùng của cả hai kéo qua ngày gia hạn"; test truyền `termMonths` đủ dài. |
| F-4 | Nit | VD-M2k, VD-M2v | _Hôm qua_ rơi vào tháng trước khi test chạy ngày mùng 1, bị từ chối `EFFECTIVE_IN_CLOSED_MONTH` (`seat-ledger.policy.ts:34-39`). | Ghi: đặt ngày giữa tháng bằng `pretendBusinessToday`, như khuôn đang làm với `DAY`. |
| F-5 | Nit | VD-M1v | Không nói mua thêm ngày nào, tổng bao nhiêu. Mua đúng ngày đầu kỳ thì số ghế kỳ mới tăng theo và tiết kiệm đổi (`renewal-savings.service.ts:122-137`). | Ghi: mua thêm 1 Standard **sau** ngày thanh toán; hóa đơn kỳ gộp 9 ghế, 6.000.000 đ; tiết kiệm thực 6.000.000 đ. |
| F-6 | Nit | VD-M1n | Cụm _nộp trước khi sửa mã_ không dựng được bằng API, và trigger cấm sửa số kỳ vọng đã lưu (`purchase_invoices_guard`). | Ghi cách dựng: chèn hóa đơn `SUBMITTED` bằng SQL với kỳ vọng 5 và kết quả lệch, trả lại qua API, rồi nộp lại. |

**Đã soi, không thấy lỗi:**

- **Tách hai loại mục.** Việc cấp đang mở của gói khác không được `findOpenGrantTasksForItems` trả về, mục rơi vào _đang chờ_ rồi bị planner trả `ENDED` ⟹ `refused`. Việc cấp vừa đóng mà còn gửi `taskId` ⟹ `refused`, như nay. Người chưa xếp phòng có việc cấp vẫn qua `authorize` nhờ `taskId`.
- **Khóa ở đường đóng hồ sơ.** Thứ tự: hồ sơ → tệp (3c) → `lockPeriod` của kỳ mới (6) → hàng `subscription_renewals`. Hai lượt đóng cùng lúc xếp hàng ở khóa kỳ, lượt sau đọc thấy hồ sơ kia đã đóng nên ghi được. Luồng ghi kết quả gia hạn cũng khóa kỳ trước, nên không thấy thứ tự ngược. **[mã]** cho thứ tự, **[suy]** cho kết luận không kẹt khóa.
- **Danh sách `refused` và tài khoản dịch vụ.** Planner ném `ProvisioningAccountIdentifierRequiredError` trước phép so mã người, vẫn ra 422 `ITEM_NOT_PENDING`.
- **SPEC và PLAN** không mâu thuẫn ở các chỗ đã sửa.

## 3. Dựng VD của M2 trên `SpendHarness`

| VD | Dựng được không |
| --- | --- |
| M2a, M2c, M2d, M2f, M2i, M2l, M2m, M2n, M2o, M2p, M2q | Được. Nhiều người chờ: tạo thêm người bằng `staff`, truyền `{ ...unit, member }` cho `waitingForApprover`, rồi `decideSpend` |
| M2e | Được, bằng `sentForPeople` hoặc `GroupHarness.groupApproved` |
| M2b, M2g | Được, nối tiếp M2a; có sẵn `grant`, `fail`, `withdrawRequest` |
| M2h, M2s | Được, nhưng trạng thái Request phải chỉnh bằng SQL. **[suy]** |
| M2j | Được. 20 lượt × 3 người là 60 Request đi qua duyệt thật, nên chậm; dựng trước trong `beforeAll` với hạn thời gian dài. Cổng thật khóa hàng Request (`lockById`), nên chứng minh được thứ tự khóa |
| M2k, M2v | Được, với điều kiện F-4 |
| M2r | Được. Đã có test chỉ định người làm thay ở `test/integration/licensing/provisioning-in-charge.integration-spec.ts` |
| M2t | Được, bằng `unplacedStaff` |
| M2u | Được: hai phòng, hai IT, `setItAdminInCharge` |
| M2w | Được, với điều kiện F-3; ghi kỳ kế bằng `SubscriptionPeriodApi.recordNextPeriod` như VD-I1g |

Tệp bằng chứng mua ghế: kho tệp của harness mặc định chỉ có loại `PROVISIONING_EVIDENCE`; dùng `insertPendingEvidence` với `SEAT_CHANGE_EVIDENCE`, như test đang có.

## 4. Tính lại VD mới, VD đã đổi

| VD | Tính | Kết quả |
| --- | --- | --- |
| M1n | 7 × 500.000 = 3.500.000 | Đúng; cách dựng ở F-6 |
| M1s | Ghế và tiền kỳ vọng `null`; `isPoolExpectedMissing` ra đúng nên có cờ `NO_EXPECTED_AMOUNT`; mảng trần rỗng nên không có `OVER_APPROVED` | Đúng |
| M1u | Kỳ cũ (2.500.000 + 4.000.000) × 12 − kỳ mới (2.000.000 + 4.000.000) × 12 = 6.000.000. Tờ Standard 5 so với 4 ghế nên mở hồ sơ | Đúng |
| M1v | Kỳ gộp 4 + 5 = 9 ghế, 2.000.000 + 4.000.000 = 6.000.000; tiết kiệm 6.000.000 | Đúng luật; SPEC chưa ghi số, F-5 |
| M2u | Hà có quyền với Minh nên qua 403; Request trả Lan, khác Minh ⟹ 422 | Đúng |
| M2v | Hôm nay trống 1, sau khi nhận Request còn 0 người chờ, 1 > 0 ⟹ 409 | Đúng |
| M2w | Kỳ này một lần mua 2 ghế. Kỳ kế: mỗi người bị từ chối vì hết chỗ rồi mua 1 ghế (`assignment.service.ts:465-484`) ⟹ hai lần mua | Đúng, với điều kiện F-3 |

| MUT | Có đỏ không |
| --- | --- |
| MUT-M1i | Có. Hồ sơ của hóa đơn mua thêm bị tính vào ⟹ hoãn, ký xong không có tiết kiệm thực |
| MUT-M2d | Có. Hỏi ngày hôm qua thì ghế vừa trả vẫn đang giữ (`today < valid_until`, `shared-pool-capacity.repo.ts:49`) ⟹ trống 0 ⟹ 201 thay vì 409 |
| MUT-M2j | Có. Bỏ phép so thì `claimMatchesAnswer` vẫn qua, vì cả hai vế đều là Lan ⟹ 201 và mở việc cấp cho Lan |

## 5. Kết luận

| Mục | Kết luận |
| --- | --- |
| M1 | **Đạt** |
| M2 | **Đạt** |
| M3 | **Đạt** |
| M4 | **Đạt** |
| M5 | **Đạt** |

Nên sửa F-1 → F-6 bằng câu chữ trước khi giao, không cần thêm lượt readiness. Điều kiện bắt đầu (R2 của Neon vào trọn; M1 khoản 6 chờ AI Gói 4) giữ nguyên. PLAN-D6-M6 mục 5 vẫn ghi `realGrantable` là _Request thật_, sai như R-2 cũ; sửa khi soát gói đó.

## Chưa soát được

- Khóa thật và `40P01` khi chạy song song; các VD và MUT mới chưa chạy, kết quả đỏ là suy luận.
- Thời gian chạy của VD-M2j trên CI.
- Hóa đơn seed nào đổi kết quả sau M1.
- Bảng "Chạy thật trên `dev` 29/12": không chạy lại.
- Bộ chấm lại AI Gói 4 và mã FE gọi các route này.
- Phần R2 còn lại của Neon có thể làm lệch số dòng trích trong PLAN.
