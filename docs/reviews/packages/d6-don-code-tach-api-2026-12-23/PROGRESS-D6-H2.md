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

## Vòng R2 — Phần B (`fix/d6-h2-r2`, `D30-15` & `R-2` / `O-3`)

- **Phạm vi:**
  - **B1 (`D30-15`, `SPEC-D6-H.md` 1.1 mục H2 khoản 3):** thêm đuôi pháp nhân mới vào `LEGAL_TERMS` theo đúng thứ tự cụm dài trước (`trach nhiem huu han`, `joint stock company`, `mot thanh vien`, `cong ty`, `co phan`, `incorporated`, `corporation`, `limited`, `company`, `tnhh`, `corp`, `gmbh`, `opco`, `inc`, `llc`, `ltd`, `jsc`, `pte`, `pty`, `pbc`, `plc`, `mtv`, `co`, `cp`). Viết test đỏ `VD-H2h` trước khi sửa policy.
  - **B2 (`R-2`):** thêm `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` (strict TS, không `@ts-nocheck`, không `eslint-disable`, không `console.log`) phủ 5 mã `VD-H2i`, `VD-H2j`, `VD-H2k`, `VD-H2l`, `VD-H2d` trên PostgreSQL thật (`127.0.0.1:55432`).
  - **B3 (`O-3`):** cập nhật mục `## Extension point` của `src/modules/requests/README.md` cho `InvoiceSellerNameHook` và `PurchaseInvoiceReconciliationSnapshotHook` (tên, token, nơi gọi, bên đăng ký ở `src/modules/ai-assist/`).

### Bảng VD vòng R2 ⟹ test

| VD | Nội dung | Tệp test | Kết quả |
| --- | --- | --- | --- |
| `VD-H2h` | TDD RED trước khi sửa policy (`Expected: true / Received: false` ở dòng 18), rồi GREEN với đủ cụm pháp nhân `D30-15`; vẫn phân biệt `FPT Software`/`Figma` và `Zoom Communications`/`Zoom Video Communications` | `src/modules/requests/purchase-invoice/seller-name/purchase-invoice-seller-name.policy.spec.ts` | PASS (3/3) |
| `VD-H2i` | Vượt tiền đã duyệt (`1.500.000` > `1.000.000`) **và** khác tên hãng ⟹ cả preview và submit đều có `OVER_APPROVED` và `SELLER_NAME_DIFFERS` | `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` | PASS |
| `VD-H2j` | Nộp lại hóa đơn bị trả cả hai chiều (có cờ ⟹ hết cờ ⟹ có cờ); hóa đơn cũ giữ `sellerName` cũ; danh sách Finance và ký thật đều đúng, 0 phiếu lệch | `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` | PASS |
| `VD-H2k` | Xem trước với trùng tệp (`DUPLICATE`), sai mục đích (`PURPOSE_MISMATCH`), và đã gắn (`ALREADY_ATTACHED`) ⟹ cả 3 đều trả 422 `PURCHASE_INVOICE.DOCUMENT_INVALID` như lúc nộp và không gắn tệp | `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` | PASS |
| `VD-H2l` | Tên khớp (`vendor + ' Pty Ltd'`) ⟹ không có `SELLER_NAME_DIFFERS`, vẫn trả nguyên chữ `sellerName` ở cả preview và submit | `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` | PASS |
| `VD-H2d` | Đủ 4 cờ trên PostgreSQL thật: detail 200 (4 cờ), reconciliation 200 (4 cờ), **ký thật** qua `signPurchaseInvoice` 201, `reconciliation_snapshot` có 4 cờ, 0 phiếu lệch | `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` | PASS |

### Bảng đột biến vòng R2 (chạy thật trên `fix/d6-h2-r2`)

| Mã | Vế đột biến | Test bắt | Kết quả | Dòng đỏ nguyên văn |
| --- | --- | --- | --- | --- |
| `D30-15` | Bỏ các đuôi pháp nhân mới trong `LEGAL_TERMS` | `VD-H2h` | **ĐỎ** (3.7s) | `Expected: true` / `Received: false` (`purchase-invoice-seller-name.policy.spec.ts:18`) |
| `H2` | Xem trước bỏ `assertAttachable(document.status)` | `VD-H2k` | **ĐỎ** (36.4s) | `expected 422 "Unprocessable Entity", got 200 "OK"` (`purchase-invoice-h2-r2.integration-spec.ts:285`) |
| `H3` | Xem trước bỏ `assertPurposeAttachesTo(document.purpose, 'PURCHASE_INVOICE')` | `VD-H2k` | **ĐỎ** (30.0s) | `expected 422 "Unprocessable Entity", got 200 "OK"` (`purchase-invoice-h2-r2.integration-spec.ts:259`) |
| `H4` | Xem trước bỏ `this.assertUniqueDocumentIds(documentIds)` | `VD-H2k` | **ĐỎ** (27.6s) | `expected 422 "Unprocessable Entity", got 200 "OK"` (`purchase-invoice-h2-r2.integration-spec.ts:244`) |
| `H5` | Nộp lại (`resubmissionOfId !== null`) bỏ gọi `withSellerName` | `VD-H2j` | **ĐỎ** (32.9s) | `Expected: "Canva-1-6558fa Pty Ltd"` / `Received: null` (`purchase-invoice-h2-r2.integration-spec.ts:194`) |
| `H6` | `[...plan.flags, 'SELLER_NAME_DIFFERS']` ⟹ `['SELLER_NAME_DIFFERS']` | `VD-H2i` | **ĐỎ** (27.8s) | `Expected value: "OVER_APPROVED"` / `Received array: ["SELLER_NAME_DIFFERS"]` (`purchase-invoice-h2-r2.integration-spec.ts:138`) |
| `H7` | Khớp tên trả `sellerName: null` thay vì giữ nguyên chữ | `VD-H2l` | **ĐỎ** (28.7s) | `Expected: "Atlassian-1-474182 Pty Ltd"` / `Received: null` (`purchase-invoice-h2-r2.integration-spec.ts:323`) |

### Bảng GAP vòng R2

| Mã | Mục | Tình huống | Quyết định & lý do |
| --- | --- | --- | --- |
| GAP-6 | B2 / vị trí test | `purchase-invoice-h2.integration-spec.ts` đã dài 389 dòng, sát mốc 400 dòng. | Tách 5 ca R2 sang `test/integration/requests/purchase-invoice-h2-r2.integration-spec.ts` (giữ `pretendBusinessToday` cho đồng hồ 2027) để dễ đọc và không đụng file cũ. |
| GAP-7 | B2 / ca `VD-H2k` (`attachedSubmit`) | Lần chạy đầu `attachedSubmit` gửi cùng `servicePeriodMonth` (`06-01`) với hóa đơn đã nộp nên bị chặn sớm bởi trùng kỳ hóa đơn (`details.reason` là `undefined`) trước khi tới bước kiểm tệp. | Gửi `attachedPreview` và `attachedSubmit` ở tháng `07-01` (chưa có hóa đơn) và khóa cứng cả `error.code === 'PURCHASE_INVOICE.DOCUMENT_INVALID'` lẫn `details.reason` (`DUPLICATE`, `PURPOSE_MISMATCH`, `ALREADY_ATTACHED`). |
| GAP-8 | B2 / `VD-H2d` & `VD-H2i` | Trong `VD-H2d`, dựng hóa đơn mang đủ 4 cờ bằng `UPDATE` tắt trigger như `rvtmp-h2.integration-spec.ts.txt` vì nghiệp vụ thực tế `OVER_APPROVED`/`OUTSIDE_TERM`/`NO_EXPECTED_AMOUNT` không cùng bật ở một fixture đơn lẻ. Ngoài ra `VD-H2i` đặt `netAmount = 1.500.000` > trần `1.000.000` của thuê bao để bật `OVER_APPROVED` tự nhiên qua API. | Test phụ bổ sung theo đúng hợp đồng SPEC H2 (kiểm 4 cờ đi qua detail, reconciliation, chữ ký thật và snapshot); không nới kỳ vọng nào. |

## Vòng R3 — chỉ sửa test (31/12/2026, `fix/d6-h2-r2` từ `9ebd1a0d4`)

Không đổi mã sản phẩm.

| Việc | Test | Kết quả |
| --- | --- | --- |
| Ca D-87 đỏ khi chạy ngày 31/12: test cấp và thu quyền cùng ngày 31/12 nên quyền (dài ít nhất một ngày, `endFloor`) hết ngày 01/01, không còn gì để hoàn | `transfer-grace-sweep-ledger.integration-spec.ts`, ca `D-87 end to end` | Kỳ vọng cũ: luôn một dòng `REVOKED` ⟹ mới: rỗng khi ngày hết quyền sang năm sau |
| Giữ nhánh 31/12 sau khi qua năm mới | cùng tệp, ca `D-87 pinned to 31 December` | Ghim `h.today` và `businessToday` ở `<năm>-12-31`; kiểm ngày hết 01/01, sổ rỗng, `released_minor = 0` |
| Mỗi đuôi pháp nhân của SPEC H2 có test giữ | `purchase-invoice-seller-name.policy.spec.ts`, `VD-H2m` (`it.each` 24 đuôi và 1 ca ví dụ) | 28/28 |

Chạy thật ngày 31/12/2026: hai tệp integration H2 và tệp ledger 14/14 (Postgres cục bộ cổng 55432); unit so tên 28/28;
gate 379/379; `tsc --noEmit`, eslint và prettier của hai tệp sửa đều sạch. Tệp ledger chạy thêm với đồng hồ Node giả
`2027-03-15` (sửa tạm, đã hoàn nguyên; đồng hồ PostgreSQL vẫn là ngày thật) 3/3.

### Đột biến vòng R3 (chạy thật, hoàn nguyên sau mỗi lần)

| Đột biến | Test đỏ |
| --- | --- |
| Trả lại công thức cũ của D-87 (luôn chờ một dòng `REVOKED`) | `D-87 end to end` và `D-87 pinned to 31 December` (2 đỏ / 3) |
| Bỏ từng dòng của `LEGAL_TERMS`, lần lượt 24 đuôi | ca `VD-H2m` của đúng đuôi đó đỏ ở cả 24 lần; không đuôi nào tương đương |

### Bảng GAP vòng R3

| Mã | Mục | Tình huống | Quyết định & lý do |
| --- | --- | --- | --- |
| GAP-9 | H2 / `VD-H2m` | Hai tên chỉ khác đuôi ở cuối (`Acme Cloud Limited` / `Acme Cloud Plc`) không bắt được việc bỏ đuôi: vế kia rút còn `Acme Cloud` và vẫn nằm trong tên dài. `VD-H2m` cũng chưa có trong bảng VD của SPEC. | `it.each` so `<đuôi> Acme Cloud` với `Acme Cloud <đuôi>` (khớp, theo "đầu hoặc cuối") và `Acme Cloud <đuôi>` với `Beta Soft <đuôi>` (không khớp). Vẫn giữ hai cặp ví dụ được giao trong một ca riêng. |
| GAP-10 | D-87 / kỳ vọng ngoài bảng VD/MUT | Ca ghim 31/12 chờ sổ rỗng và `released_minor = 0`; SPEC không có VD cho ngày cuối năm. | Theo mô tả việc R3; điều phối duyệt. |

## Vòng R4 — chỉ sửa test (31/12/2026, `fix/d6-h2-r2` từ `99ff88aba`, Sonnet 5.6)

Theo `REVIEW-SONNET-R3-OPUS-2026-12-31.md` phần B. Không đổi mã sản phẩm. Commit `41de8bf1d`.

| Việc                                                                                                                                                                   | Test                                                                                           | Đột biến làm đỏ (chạy thật, hoàn nguyên)                                       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| B1: sửa lời giải thích (quyền hết 01/01 vì cấp và thu cùng ngày 31/12, không phải vì quét ngày 31/12); thêm ca quyền cấp từ 01/03, thu 31/12 ⟹ hết 31/12, trả 32.258 đ | `D-87 granted and revoked on 31 December`, `D-87 granted before 31 December and revoked on it` | ngày hết quyền thành hôm sau: ca mới đỏ; bỏ mức sàn một ngày: ba ca còn lại đỏ |
| B2: ghim `BLK-3` vào 15/06                                                                                                                                             | `QĐ-111bg, BLK-3 end to end`                                                                   | bỏ `givenAtTransfer`: đỏ                                                       |
| B3: sửa chú thích _removed from both_; đuôi nhiều từ phải bỏ được ở cuối tên                                                                                           | `VD-H2m removes the multi-word term … from the end of a name` (5 ca)                           | cụm nhiều từ chỉ bỏ ở đầu: 5 đỏ / 33                                           |

Chạy: unit so tên 33/33; tệp ledger 4/4 trên Postgres cục bộ cổng 55432 (ngày thật 31/12/2026).

GAP: các ca trên là kỳ vọng ngoài bảng VD/MUT (mở rộng GAP-9, GAP-10); điều phối duyệt. Đã chạy thêm: gate 379/379, `tsc --noEmit`, ESLint, Prettier. Chưa chạy: CI, nightly, đồng hồ giả 2027.
