# Tiến độ Đợt 6 lát B — Tách 8 route nộp & xem trước hóa đơn mua (`feat/d6-b-invoice-routes`)

Nhánh `feat/d6-b-invoice-routes` tách từ `origin/int/d6` (`9269b5953`, đã có A, C, D, F, G, I1/I3, L). Mục tiêu tích hợp: `int/d6`.

## Trạng thái từng phần

- **B1 (`PurchaseInvoiceSubmission` DTOs):**
  - Tách `src/modules/requests/purchase-invoice/purchase-invoice.dto.ts` thành trường dùng chung `invoiceFields`, `PurchaseInvoiceLinkInput`, `PurchaseInvoiceFormInput`, `PurchaseInvoiceSubmitInput` (bỏ `purchaseInvoicePreviewSchema`/`purchaseInvoiceSubmitSchema` và `PurchaseInvoicePreviewBodyDto`/`PurchaseInvoiceSubmitBodyDto`).
  - Tạo 8 DTO phẳng theo cặp preview/submit trong `src/modules/requests/purchase-invoice/submission/purchase-invoice-submission.dto.ts` (`request`, `subscription`, `seat-purchase`, `license-lot`), bỏ object lồng `link` và giữ `.strictObject(...)` để từ chối trường chéo (`422 VALIDATION_ERROR`).
- **B2 (Controller tách 8 route & OpenAPI error mapping):**
  - Tạo `submission/purchase-invoice-submissions.controller.ts` với 8 route:
    - `POST /purchase-invoices/request/preview` (`purchaseInvoicePreviewForRequest`) & `POST /purchase-invoices/request` (`purchaseInvoiceSubmitForRequest`)
    - `POST /purchase-invoices/subscription/preview` (`purchaseInvoicePreviewForSubscription`) & `POST /purchase-invoices/subscription` (`purchaseInvoiceSubmitForSubscription`)
    - `POST /purchase-invoices/seat-purchase/preview` (`purchaseInvoicePreviewForSeatPurchase`) & `POST /purchase-invoices/seat-purchase` (`purchaseInvoiceSubmitForSeatPurchase`)
    - `POST /purchase-invoices/license-lot/preview` (`purchaseInvoicePreviewForLicenseLot`) & `POST /purchase-invoices/license-lot` (`purchaseInvoiceSubmitForLicenseLot`)
  - Tạo `submission/purchase-invoice-submission.http-errors.ts` và đăng ký controller trong `src/modules/requests/requests-http.module.ts`.
  - Xóa `POST /purchase-invoices/preview` và `POST /purchase-invoices` khỏi `PurchaseInvoicesController`, giữ nguyên `GET /purchase-invoices`, `GET /purchase-invoices/missing-periods`, `GET /purchase-invoices/:id`, `POST /purchase-invoices/:id/resubmission`.
- **B3 (Seed CLI & unit test):**
  - Cập nhật `src/cli/seed/steps/demo-documents.steps.ts`, `demo-documents.steps.spec.ts`, `src/cli/seed/steps/demo-invoice-period.steps.ts`, `demo-invoice-period.steps.spec.ts` gọi route tách phẳng tương ứng và giữ mock `GET /purchase-invoices?`.
- **B4 (Bộ test HTTP, Flow, Integration):**
  - Cập nhật `test/http/requests/purchase-invoices.http-spec.ts` (`VD-11`, `VD-12` từ chối trường chéo `seatPurchaseId` trên `/subscription`, `VD-22` trả `404` cho 2 route cũ), `test/flows/purchase-invoice.flow-spec.ts`, và 17 file integration specs gọi `POST /purchase-invoices/*` dạng phẳng; bổ sung kiểm tra lưu DB `purchase_invoices.subscription_line_ids` (`VD-13`) trong `purchase-invoice-line-overlap.integration-spec.ts`.
- **B5 (OpenAPI, Coverage manifest, Route codes & Docs):**
  - Cập nhật `test/support/api-coverage-manifest-purchase.ts`, `openapi-example-messages-purchase-invoice.ts`, `openapi-example-route-codes-purchase-invoice.ts`, `test/http/platform/openapi-presentation.http-spec.ts` (528 operations + `FX_OPERATION_IDS`), `src/modules/requests/README.md`, và tái sinh `openapi.json`, `docs/generated/module-graph.md`, `docs/generated/routes.md`.

## Ghi nhận triển khai (GAP)

- **GAP-B1 (Giới hạn 25 tệp thư mục `purchase-invoice/`):** Controller, DTO và HTTP errors mới đặt trong `src/modules/requests/purchase-invoice/submission/` để không vượt trần 25 tệp của thư mục `purchase-invoice/`.
- **GAP-B2 (`openapi-example-route-codes` & `FORBIDDEN`):** Hai route `/request/preview` và `/request` chỉ kiểm vai trò `@RequireRoles('IT_ADMIN')` (không ném `PURCHASE_INVOICE.NOT_RESPONSIBLE`), nên không khai báo `'403'` trong `openapi-example-route-codes-purchase-invoice.ts` theo quy ước `openapi-response-examples` (không liệt kê `AUTHORIZATION.FORBIDDEN`).
- **GAP-B3 (Đồng bộ tạm `requests-need.messages.ts` từ H):** Bổ sung `'ACCESS_REQUEST.PLAN_NOT_OFFERED'` vào `src/app/messages/requests-need.messages.ts` để `user-messages.gate-spec.ts` xanh ngay trên `be-d6-b` trước khi merge `int/d6` đã đồng bộ H.

## Ví dụ nghiệp vụ & Đột biến

| Mã     | Kiểm tra                                                                                                                                             | Tệp                                                                                                                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| VD-11  | 8 route phẳng mới (`request`, `subscription`, `seat-purchase`, `license-lot` preview/submit) chạy thật đúng HTTP contract & PostgreSQL               | `test/http/requests/purchase-invoices.http-spec.ts`, `test/integration/requests/purchase-invoice*.integration-spec.ts` |
| VD-12  | Gửi `seatPurchaseId` sang `/subscription` hoặc `/subscription/preview` và các trường chéo link khác bị chặn `422 VALIDATION_ERROR`                   | `test/http/requests/purchase-invoices.http-spec.ts`                                                                    |
| VD-12b | Recorder của seat purchase nộp/preview được trên `/seat-purchase`, vẫn bị `403 NOT_RESPONSIBLE` nếu gọi `/subscription`                              | `test/integration/requests/purchase-invoice-seat-purchase-recorder.integration-spec.ts`                                |
| VD-13  | `subscriptionLineIds` truyền qua `/subscription` lưu nguyên vẹn vào `purchase_invoices.subscription_line_ids` và chặn trùng `[Standard]` <-> toàn kỳ | `test/integration/requests/purchase-invoice-line-overlap.integration-spec.ts`                                          |
| VD-22  | Hai route cũ `POST /purchase-invoices` và `POST /purchase-invoices/preview` trả `404`                                                                | `test/http/requests/purchase-invoices.http-spec.ts`                                                                    |

| Đột biến                                                                                                                                          | Kết quả lúc thử                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MUT-5` — bỏ truyền `subscriptionLineIds` trong `previewForSubscription` & `submitForSubscription` (`purchase-invoice-submissions.controller.ts`) | Đỏ toàn bộ 3 test trong `purchase-invoice-line-overlap.integration-spec.ts` (`:122` DB `subscription_line_ids` rỗng `[]`, `:138`, `:155`). Đã hoàn nguyên và chạy lại xanh.                 |
| `MUT-5b` — bỏ `seatPurchaseId` trong `previewForSeatPurchase` & `submitForSeatPurchase` (`purchase-invoice-submissions.controller.ts`)            | Đỏ 6 test trong `purchase-invoice-seat-purchase-recorder.integration-spec.ts` (`VD-58`, `VD-59`, `VD-63`, `VD-65`, `VD-66`, `VD-62`, recorder nhận `403`). Đã hoàn nguyên và chạy lại xanh. |

## Kiểm tra

- Unit (`demo-documents`, `demo-invoice-period`, `documents.spec.ts`): 3/3 (25/25) đạt.
- HTTP contract (`purchase-invoices`, `purchase-invoice-confirmation`, `openapi-presentation` 528 ops, `openapi-response-examples`, `openapi-request-rules`, `openapi-export`, `api-inventory`): 7/7 (114/114) đạt.
- Integration PostgreSQL: 16/17 non-serial + `_serial/database-runtime-role-invoice-write` đạt (`purchase-invoice-signing` cần Redis local chưa bật ở `56379`, chạy trên GitHub CI); 2 specs đột biến (`purchase-invoice-line-overlap`, `purchase-invoice-seat-purchase-recorder`) đạt sau khi hoàn nguyên.
- Full pre-CI (`prisma:validate`, `arch:docs:check`, `rules:format`, `format:check`, `rules:check`, `rules:test`, `typecheck`, scoped `eslint`, `arch:check`, `test:gates`, `test:discovery`, `build`): đạt trước khi commit/merge.
- Backend CI `feat/d6-b-invoice-routes` (`944bd4a412a64a1c4c6eb9e62946a8cd01ba8df5`): run `52369047995` **SUCCESS** (8/8 jobs).
- Gộp `--no-ff` vào `int/d6` tại `5993e44fcaaa886262994880c1511244310444cf`.
