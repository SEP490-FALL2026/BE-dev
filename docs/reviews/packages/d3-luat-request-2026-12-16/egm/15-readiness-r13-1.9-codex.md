# EGM Đợt 3 — 15-readiness-r13-1.9 (Codex `gpt-6.2-sol` high qua agent bọc Sonnet, SPEC 1.9 §12.17 @ `787e8af0f`) — nguyên văn

Review tĩnh A6 theo SPEC 1.9, ưu tiên §12.17. `HEAD` và `origin/dev` cục bộ cùng ở `787e8af0f`. Các tệp nguồn, test, Prisma và CI đã đối chiếu trùng baseline. Không sửa tệp, không chạy test/build. Phiên này không cung cấp metadata để xác nhận model và effort được yêu cầu.

### Đối chiếu `egm/14`

| Điểm   | Trạng thái   | Bằng chứng                                                                                                                                                                                                                        |
| ------ | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1     | **Đã đóng**  | `SPEC.md:1258–1262` đặt barrier đúng tại `PurchaseInvoiceRepo.insert`, sau kiểm hóa đơn mở và số hóa đơn. `purchase-invoice-submission.service.ts:102–108`, `purchase-invoice.repo.ts:211,249`.                                   |
| M1     | **Đã đóng**  | `SPEC.md:1230–1241` chốt thứ tự, chỉ cấp quyền người nộp cũ khi `RETURNED`, đối chiếu hai ID ở `keep` và dùng capacity của grant cho audit. Vị trí truyền grant khớp `purchase-invoice-submission.service.ts:67–102`.             |
| M2     | **Đã đóng**  | `SPEC.md:1222–1224` chốt 404 và giữ nhánh không có lần mua. Khớp `purchase-invoice.http-errors.ts:13` và `purchase-invoice-subscription-link.service.ts:76–87`.                                                                   |
| M3     | **Đóng sai** | `SPEC.md:1245–1256` đã bổ sung tên cột và hai dạng metadata. Tuy nhiên, biến tên cột thành chuỗi con tìm trong toàn bộ `meta` làm mất ranh giới giữa tên constraint, trường cấu trúc và nội dung khác. `unique-violation.ts:5–9`. |
| M4     | **Đã đóng**  | `SPEC.md:1275–1281` chốt từng thay đổi, gồm bỏ đúng `requireResponsible` cho MUT-31. `ci.yml:54,97–99,264–271` xác nhận dispatch chạy integration.                                                                                |
| M5     | **Đã đóng**  | `SPEC.md:1287–1291` hợp nhất tệp sản phẩm, unit, VD-58–66 và OpenAPI. `PLAN.md:752` và `PROMPT-BAO.md:36–37` cùng đặt CI 1 sau A6.                                                                                                |
| m1     | **Đã đóng**  | `SPEC.md:1266–1267` tách D/T/T2 và chốt tập người nhận. Các thao tác có mẫu tại `purchase-invoice-responsible.integration-spec.ts:99–110` và `purchase-invoice-signing.ts:68–79`.                                                 |
| Điểm 9 | **Đã đóng**  | `SPEC.md:1268–1269` thêm cả list và GET. Quyền đọc hiện dựa vào người nộp và phạm vi phụ trách tại `purchase-invoice.repo.ts:104–113`, `purchase-invoice-query.service.ts:100–105`.                                               |

### Blocker

**B2. Prompt yêu cầu Bảo dừng ngay trên baseline được giao.** `git ls-tree origin/dev` chỉ tìm thấy `ask-form.service.ts` trong ba đường dẫn được dùng làm điều kiện. Thiếu `src/modules/budgets/budget-forms/ceiling-form.policy.ts` khiến điều kiện (a) thất bại. Migration ở (b) cũng vắng trong ref cục bộ. Kết quả này áp dụng cho SHA đã pin. `PROMPT-BAO.md:14–19`.

**Sửa:** Ghim SHA có đủ dependency thật, hoặc cập nhật điều kiện bắt đầu bằng dấu hiệu merge đã được điều phối xác nhận. Ghi rõ quyết định pha 2 nếu dùng ngoại lệ ở (b).

### Major

**M6. Mapping P2002 có thể chọn nhầm constraint và allowlist thiếu tệp cho bản sửa dùng helper.** Ví dụ, metadata báo đúng `purchase_invoices_number_open_normalized_key` nhưng có thêm chuỗi `seat_purchase_id` ở trường khác sẽ bị phân loại thành `SEAT_PURCHASE_INVOICED` theo thứ tự 1.9. Hai fixture "sạch" hiện tại đều có thể xanh. Đây là va chạm suy ra trực tiếp từ `JSON.stringify(meta).includes(...)`. `SPEC.md:1245–1256,1287–1288`, `unique-violation.ts:5–9`, `unique-violation.spec.ts:33–43`, `20261123100000_purchase_invoice_number_normalized/migration.sql:37–39`.

**Sửa:** Ưu tiên tên constraint chính xác từ thông báo adapter. Khi thiếu tên, so khớp phần tử chính xác trong `meta.target` hoặc `cause.constraint.fields`. Ghim ca index số hóa đơn kèm chuỗi gây nhiễu, phải vẫn ra `NUMBER_TAKEN`. Nếu giữ yêu cầu nhận diện qua helper dùng chung, thêm chính `src/infrastructure/database/unique-violation.ts` vào allowlist và giữ tương thích cho caller cũ.

**M7. Chữ ký quyền và nguồn audit còn thiếu một hợp đồng xuyên suốt.** `InvoiceLink` thiếu `state` và `seatPurchaseId`, còn `requireToResubmit` trả `Promise<void>`. Bước 2 nêu `403` cho trường hợp còn lại, trong khi nhánh Request và lô mua cho Request hiện trả `404 NOT_FOUND` cho người khác. Bước 7 cũng viết rộng về "nộp mới" trong khi §12.15.2 chỉ thêm trường audit cho hóa đơn có lần mua. `SPEC.md:1117,1230–1239`, `purchase-invoice-subscription-link.service.ts:34–40,121–143`, `purchase-invoice-plan.service.ts:185–201,425–435`, `purchase-invoice-submission.service.ts:183–204`.

**Sửa:** Ghim `requireToResubmit` nhận hàng có `state` và `seatPurchaseId`, trả `Promise<ResubmissionCapacity | undefined>`. Chỉ áp nhánh mới cho `SUBSCRIPTION` có `seatPurchaseId`; các loại khác giữ cả mã lỗi lẫn thứ tự cũ. Với nộp mới, truyền capacity từ chính lần kiểm quyền qua `LinkFacts → PurchaseInvoicePlan → record`. Với nộp lại, lấy từ grant. Kiểm hai trường audit trên bản ghi `PURCHASE_INVOICE.SUBMITTED` theo ID hóa đơn mới và kiểm chúng vắng mặt ở hóa đơn ngoài phạm vi.

**M8. VD-62 giới hạn thời gian chờ tại spy, còn đường thoát của hai request chưa được ghim.** Cửa sổ 5 giây chỉ bắt đầu khi có lời gọi vào spy. Khi một request lỗi sớm hoặc chậm trước điểm đó, `Promise.all` có thể đưa test vào `finally` trong lúc request kia còn chạy. Sau khi nhả barrier, request thua cũng có thể chạm `lock_timeout` trước khi giao dịch thắng xong, vì bên thắng còn gắn chứng từ, ghi audit, gửi tin và reconcile trước commit. Đây là rủi ro của fixture và CI, chưa được chạy tái hiện. `SPEC.md:1260–1262`, `purchase-invoice-submission.service.ts:136–150`, `transaction-runner.ts:119–135`, `database-environment.ts:45–47`.

**Sửa:** Khởi động cả hai request với deadline HTTP, dùng một gate có timeout được báo từ chính test, đợi cả hai settle trước khi restore spy. Assert hai lần gọi **hàm gốc** với hai transaction, một lần thành công và một lần reject bằng `P2002` của index lần mua, rồi mới kiểm HTTP và số hàng. Ghim timeout DB riêng cho suite nếu cần để việc chờ commit nằm trong ngân sách test.

**M9. Bộ VD/MUT có thể xanh khi bỏ điều kiện `RETURNED` khỏi quyền người nộp cũ.** Nếu người nộp cũ đã mất quyền phụ trách gọi khi hóa đơn còn `SUBMITTED`, bỏ điều kiện này sẽ đổi `403 NOT_RESPONSIBLE` thành `409 NOT_RETURNED`. VD-63(d–f) đều gọi sau khi Finance trả. Unit hiện tại mock `requireToResubmit`, nên cũng không bắt được thay đổi ở policy thật. `SPEC.md:1189,1231–1236,1266,1273–1279`, `purchase-invoice-submission.service.spec.ts:48–61`.

**Sửa:** Trong fixture VD-63(d), ngay sau bàn giao nhưng trước khi Finance trả, assert T nhận `403 NOT_RESPONSIBLE` và T2 nhận `409 NOT_RETURNED`. Sau khi trả, giữ assertion 201 và audit capacity hiện có. Ghim thêm unit thứ tự lỗi ở `factsOf` khi dữ liệu đồng thời sai nhiều điều kiện: thuê bao thiếu trả 404, người ngoài trên thuê bao tồn tại trả 403, người có quyền gặp `NO_VENDOR` trước lỗi liên kết lần mua. `SPEC.md:1155–1157,1222–1224`.

### Minor

**m2. Danh sách đọc và chỉ dẫn dựng fixture còn lệch.** `PROMPT-BAO.md:27` bỏ §12.17 khỏi mục đọc trước. `SPEC.md:1289` nói có thể import helper từ suite responsibility, nhưng các helper dựng form/chứng từ, bàn giao và trả hóa đơn nằm trong callback `describe`, không được export. `purchase-invoice-responsible.integration-spec.ts:22,53–87,99–115`.

**Sửa:** Thêm §12.17 vào mục đọc trước. Ghi rõ dùng mẫu fixture từ suite responsibility trong tệp A6, import các helper đã export từ `test/support`.

Chưa giao code được
