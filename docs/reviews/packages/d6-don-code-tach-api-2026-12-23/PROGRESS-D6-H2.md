# PROGRESS Đợt 6 Lát H2 — Tên hãng trên hóa đơn khác nhà cung cấp

- **Nhánh:** `feat/d6-h2-seller-name` (tách từ `origin/int/d6` `a63acdeb67f5507c0fa0be3cb944c518bd305018`)
- **SPEC / PLAN:** [SPEC-D6-H.md](SPEC-D6-H.md) 1.0 mục H2, [PLAN-D6-HIJKL.md](PLAN-D6-HIJKL.md) mục H2
- **Migration:** `20261231050000_purchase_invoice_seller_name` (cột `purchase_invoices.seller_name TEXT`, cập nhật cả hai vế hàm `purchase_invoices_guard`)
- **Ràng buộc đã khóa:**
  1. Cờ `SELLER_NAME_DIFFERS` không chặn nộp, ký hay tạo phiếu lệch.
  2. Máy chủ tự tra tên hãng theo tệp; không nhận tên hay cờ từ FE.
  3. `InvoiceSellerNameHook` chỉ inject vào `PurchaseInvoiceSubmissionsController` và `PurchaseInvoicesController` (không inject vào dịch vụ nào của `RequestsModule`).
  4. Một hằng duy nhất `PURCHASE_INVOICE_FLAGS` (`length = 4`) dùng chung tại `requests-invoice-reconciliation.types.ts`, `purchase-invoice-labels.policy.ts`, `purchase-invoice.dto.ts`.

## Bảng VD ⟹ test

| VD | Nội dung | Tệp test | Kết quả |
| --- | --- | --- | --- |
| `VD-H2` | Thuê bao Canva, tệp AI đọc `Figma, Inc.` -> preview 200, submit 201, confirm 201 đều có `SELLER_NAME_DIFFERS` và `sellerName = "Figma, Inc."` | `test/integration/requests/purchase-invoice-h2.integration-spec.ts` | PASS |
| `VD-H2b` | So tên sau chuẩn hóa dấu/dấu câu/hậu tố pháp nhân (`OpenAI OpCo, LLC`, `Inc./LLC`, `Công ty TNHH Zoom`, `Canvas Labs`) | `src/modules/requests/purchase-invoice/seller-name/purchase-invoice-seller-name.policy.spec.ts` | PASS |
| `VD-H2c` | `NOT_FOUND`, `NOT_VERBATIM`, bản đọc cũ thiếu trường tên -> không cờ, `sellerName = null`, ô khác (`quantity: 2`) vẫn dùng được ở reconciliation | `test/integration/requests/purchase-invoice-h2.integration-spec.ts` | PASS |
| `VD-H2d` | Đủ 4 cờ trên detail, reconciliation (`CURRENT` & `AT_CONFIRMATION`) và confirmation snapshot | `test/http/requests/purchase-invoice-confirmation.http-spec.ts`, `test/http/ai-assist/invoice-reconciliation.http-spec.ts` | PASS |
| `VD-H2e` | Đổi tên vendor sau khi nộp -> đọc chi tiết vẫn giữ cờ và `sellerName` lúc nộp | `test/integration/requests/purchase-invoice-h2.integration-spec.ts` | PASS |
| `VD-H2f` | Tệp 1 đọc xong sau khi nộp -> chi tiết và ký vẫn giữ cờ và `sellerName` lúc nộp | `test/integration/requests/purchase-invoice-h2.integration-spec.ts` | PASS |
| `VD-H2g` | Tệp 1 chỉ có bản OCR (đặt sẵn `VERIFIED` trong DB), tệp 2 không có tên, tệp 3 có `Other Corp` -> không cờ, `sellerName = null` | `test/integration/requests/purchase-invoice-h2.integration-spec.ts` | PASS |

## Bảng đột biến (chạy thật trên `feat/d6-h2-seller-name`)

| Mã | Vế đột biến | Test bắt | Kết quả | Dòng đỏ nguyên văn |
| --- | --- | --- | --- | --- |
| `MUT-H2` (1) | Cờ `SELLER_NAME_DIFFERS` chặn nộp (`throw PurchaseInvoiceRefusedError`) | `VD-H2` | **ĐỎ** | `expected 200 "OK", got 409 "Conflict"` |
| `MUT-H2` (2) | Không giữ cờ `SELLER_NAME_DIFFERS` đã chốt khi đọc chi tiết | `VD-H2f` | **ĐỎ** | `Expected value: "SELLER_NAME_DIFFERS"` / `Received array: []` |
| `MUT-H2` (3) | Giữ trần `max(3)` ở `purchaseInvoiceReconciliationSnapshotSchema` | `VD-H2d` | **ĐỎ** | `"Too big: expected array to have <=3 items"` |
| `MUT-H2` (4a) | Bỏ lọc `textSourceOf(row) !== 'OCR'` trong `selectReading` | `VD-H2g` | **ĐỎ** | `Expected value: not "SELLER_NAME_DIFFERS"` / `Received array: ["SELLER_NAME_DIFFERS"]` |
| `MUT-H2` (4b) | Cho `sellerNameOf` nhảy sang tệp sau khi tệp đã chọn không có tên | `VD-H2g` | **ĐỎ** | `Expected value: not "SELLER_NAME_DIFFERS"` / `Received array: ["SELLER_NAME_DIFFERS"]` |
| `MUT-H2b` | Bỏ bước bỏ hậu tố pháp nhân (`let changed = false;`) | `VD-H2b` | **ĐỎ** | `Expected: true` / `Received: false` |

## Ca soát thêm

| Ca | Kiểm ở | Kết quả |
| --- | --- | --- |
| Hóa đơn mua qua đại lý (`FPT Software` bán `Figma`) | `purchase-invoice-h2.integration-spec.ts` | PASS (có cờ, IT nộp 201, Finance ký 201) |
| Tên nhà cung cấp chỉ gồm cụm pháp nhân (`Công ty TNHH`) | `purchase-invoice-seller-name.policy.spec.ts` | PASS (trả `true`) |
| Xem trước với tệp của người khác | `purchase-invoice-h2.integration-spec.ts` | PASS (422 `PURCHASE_INVOICE.DOCUMENT_INVALID`, không lộ `Secret Reseller`) |
| Tắt công tắc AI giữa preview và submit | `purchase-invoice-h2.integration-spec.ts` | PASS (submit 201, không cờ, `sellerName = null`) |
| Tên hãng 200 ký tự có xuống dòng + trigger `purchase_invoices_guard` | `purchase-invoice-h2.integration-spec.ts` | PASS (lưu nguyên chữ; SQL `UPDATE seller_name` bị chặn) |
| `InvoiceReadingRunService.runOnce` gán `fields.sellerName` sau `mapInvoice` | `invoice-reading-run.service.spec.ts` | PASS |
| `sellerNameField` (VERIFIED, NOT_VERBATIM, NOT_FOUND, OCR) | `invoice-seller-name.policy.spec.ts` | PASS |

## Bảng GAP (luật cứng D16-AC / D16-AF / D22-62)

| Mã | Mục | Tình huống | Quyết định & lý do |
| --- | --- | --- | --- |
| GAP-1 | H2 / depcruise `group-entry-from-capability` | `PLAN-D6-HIJKL.md` ghi đường dẫn `ai-assist/invoice-reading/seller-name/seller-name.policy.ts`, nhưng `.dependency-cruiser.cjs` bắt buộc entry file của group khớp `<tên>-seller-name.policy.ts`. | Đổi tên thành `ai-assist/invoice-reading/seller-name/invoice-seller-name.policy.ts` để tuân đúng luật kiến trúc của repo mà không thêm ngoại lệ. |
| GAP-2 | H2 / `sellerName` khi khớp | `SPEC-D6-H.md` nói "`sellerName` trả nguyên chữ trên hóa đơn" và mục 4 nói không khớp thì gắn cờ kèm `sellerName`. | Khi bản đọc được chọn có `sellerName` `VERIFIED`, luôn trả nguyên `sellerName` (kể cả khi khớp tên nhà cung cấp); chỉ không gắn cờ `SELLER_NAME_DIFFERS`. Giải thích: giữ đúng hành vi trích xuất và không ẩn thông tin trên màn xem trước/chi tiết. |
| GAP-3 | H2 / test `VD-H2g` | Khi dùng `sellerNameField(..., 'OCR')` để dựng fixture, bản thân hàm đã hạ `status` xuống `NEEDS_CHECK` nên đột biến bỏ lọc OCR trong `selectReading` vẫn xanh. | Trong `VD-H2g`, ghi thẳng `status: 'VERIFIED'` vào JSON bản đọc OCR trong DB để khóa riêng lớp lọc `textSourceOf(row) !== 'OCR'` của `selectReading`; đột biến 4a đỏ ngay. |
| GAP-4 | H2 / test cũ & registry OpenAPI | `test/http/requests/purchase-invoices.http-spec.ts` (preview có `documentIds` cũ trả 422), `test/support/api-collection-registry-nested-pi1.ts`, `api-collection-registry-nested-w5a-b8.ts` ghi cứng `maxItems: 3`, `test/support/openapi-example-route-codes-purchase-invoice.ts` chưa khai `PURCHASE_INVOICE.DOCUMENT_INVALID` cho 4 route preview, và `VD-65` (`purchase-invoice-seat-purchase-recorder.integration-spec.ts`) kiểm cứng 8 khóa preview. | Đổi kỳ vọng theo `SPEC H2`: preview kiểm trần 21 tệp, hai registry cập nhật `maxItems: 4` theo `PURCHASE_INVOICE_FLAGS`, đưa `PURCHASE_INVOICE.DOCUMENT_INVALID` vào `PI_COMMON_422`, và thêm `'sellerName'` vào danh sách 9 khóa của `VD-65`. |
| GAP-5 | H2 / test đồng hồ 2027 | Khi chạy CI đồng hồ `2027-01-02` (`52692816482`) và `2027-01-29` (`52692821933`), `test/integration/requests/purchase-invoice-h2.integration-spec.ts` đỏ 6/6 (`expected 200 "OK", got 422 "Unprocessable Entity"`) vì dùng `issuedOn = dayOfTestYear('06-05' / '07-05' / '08-05')` mà không ghim `businessToday`, nên hóa đơn bị coi là ngày tương lai. | Ghim `pretendBusinessToday(h.ctx.app, dayOfTestYear('12-15'))` trong `beforeAll` và gọi `jest.restoreAllMocks()` trong `afterAll` để test ổn định trên mọi ngày chạy trong năm (không sửa code sản xuất). |
