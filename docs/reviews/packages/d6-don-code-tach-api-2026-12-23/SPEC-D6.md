# SPEC Đợt 6 — tách API gộp, chia nhóm Swagger, dọn code và DB, trả nợ BE

- **Bản:** 0.12 (26/12/2026). **Trạng thái: Owner đã duyệt trọn thiết kế (`D24-1` → `D24-4`, `D25-36` → `D25-39`); đang soát EGM từng lát, chưa giao code.** Thêm lát **T** (Tool). J5 (`BUG-08`) bỏ theo `D25-43`.
- **Kiểm trên mã:** `origin/dev` `f40d30661` (25/12). Gói khẩn cấp #321 đã vào và có sửa `subscription-renewal/`; lát C đã soát lại theo bản này (C3).
- **Quyết định:** `D22-65` → `D22-68`, `D23-2` → `D23-5`, `D24-1` → `D24-6` (`../../decisions/2026-12-13/DECISIONS.md`).
- **Nguồn việc:** BUG-02, NEW-11, BUG-09, NEW-04, NEW-05, BL-#53, #55, #103, #104, #130, #146 (`../../backlog/TONG-HOP-VIEC.md` mục Đ6).

## 1. Vì sao

Một số API nhận nhiều việc khác nhau trong một thân. Ví dụ `POST /provisioning-tasks/{id}/complete` nhận cả khóa bản quyền lẫn checklist của gói cá nhân, rồi server mới báo sai nếu gửi nhầm. FE phải tự biết ô nào đi với kiểu nào, Swagger không nói rõ, demo khó giải thích. Lớp service bên trong đã tách theo kiểu; chỉ lớp controller và DTO còn gộp.

**Đích:** một route một việc, thân chỉ có ô của việc đó. **Luật nghiệp vụ, dữ liệu lưu, audit, thông báo không đổi**, trừ các chỗ SPEC ghi rõ ở C1 và C3.

## 2. Quyết định Owner

| Mã       | Nội dung                                                                                                                                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `D22-65` | Tách API: **thay luôn, xóa API cũ**. FE đổi cùng lượt.                                                                                                                                                                              |
| `D22-66` | Làm **hết trước demo** (trước 30/12/2026).                                                                                                                                                                                          |
| `D22-67` | Swagger: _Đề xuất phần mềm_ (chỉ Trưởng phòng gửi), _Yêu cầu dừng thu thập_, _Phiếu báo lỗi_ vẫn là luồng có demo. _Hồ sơ mua ngoài quy trình_, _đối chiếu thành viên workspace_, _hóa đơn lệch_ vào nhóm **Luồng phụ**, không xóa. |
| `D22-68` | Danh sách lịch sử gọi AI: **không mở lại**, đóng BL-#53.                                                                                                                                                                            |
| `D23-2` | _(đã thay bằng `D24-49`, `D26-2`)_ Người làm: PLAN-D6 mục 1a. |
| `D25-30` | **Làm trọn Đợt 6, chấp nhận trễ demo**, sau Đợt 5. Thay hạn của `D22-66`, `D23-3`. |
| `D23-3` | _(hạn đã thay bằng `D25-30`)_ Giữ `D22-66`: cả bốn lát xong **trước demo 30/12**. FE phải đổi và test lại 7 màn trong cùng hạn. |
| `D23-4` | Bỏ bước chính sách `1.3` _Đánh giá phần mềm mới_. Phiếu xét khi IT Admin nhận đề xuất `NEW_APPLICATION` đã làm việc này. |
| `D23-5` | `departmentSoftwareProposalAccept` giữ **một** API, chỉ khai rõ Swagger. |
| `D24-1` | Hủy thuê bao nhiều gói: hệ thống tự hiểu mọi gói về 0. |
| `D24-2` | Hóa đơn lần mua thêm seat có API nộp và xem trước riêng. |
| `D24-3` | Khai từ hai gói trở lên mà thiếu giá hoặc số seat: từ chối như hiện nay. |
| `D24-4` | Team FE sửa 7 màn; điều phối soạn tài liệu. |
| `D24-5` | Mọi nợ BE còn mở vào Đợt 6, xong trước 30/12/2026. |
| `D24-6` | Dọn code chết cả trong mã và DB. Tính năng giữ nhưng ẩn phải ghi rõ trong Swagger. |
| `D24-48` | BE làm xong trước rồi giao FE. |
| `D25-2` | Thuê bao nhiều gói, IT hủy hoặc giảm mà hãng vẫn gia hạn khác đi: không làm. |
| `D25-42` | Hai coder làm xong hết rồi mới review. |
| `D26-1` | Khai thuê bao thiếu số ghế: từ chối. |
| `D26-2` | Bảo bắt đầu Đợt 6 ngay, Neon nối sau Đợt 5; gom ở nhánh chung. |
| `D26-3` | H2 và lát K làm cuối, khi AI Gói 4 đã vào `dev`. |

## 3. Phạm vi

**Làm:** lát A (cấp và thu hồi), B (hóa đơn), C (thuê bao, gia hạn), D (Swagger, dọn), E (code chết và DB, mục 7a), F–L (nợ BE, mục 7b).

**Không làm, có lý do:**

| Mục                                                       | Lý do                                                                                                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `outOfProcessCaseClose`                                   | Thuộc _Luồng phụ_, FE không dùng, không demo                                                                                                                             |
| `personnelNoticeRecord`                                   | Một việc duy nhất (ghi nhận tờ trình); loại tờ trình nằm trên bản ghi, thân không có ô chọn loại                                                                         |
| `saasIssueTransition`                                     | Một việc duy nhất (chuyển trạng thái phiếu); tách theo từng trạng thái đích làm thêm nhiều route mà ô gần như giữ nguyên                                                 |
| `purchaseInvoiceResubmit`, `purchaseInvoiceReadingCreate` | Nộp lại không cho chọn liên kết; đọc hóa đơn AI chỉ có một việc, `kind` là đích của việc đó                                                                              |
| Tách `departmentSoftwareProposalAccept` | Owner chọn giữ một API (`D23-5`). Swagger đã khai đủ thân của `NEW_APPLICATION` và ghi rõ `CATALOG` không cần thân; lát D chỉ thêm ví dụ (mục 7, D3) |
| `budgetAdjustmentCreate`                                  | Một việc: Finance chuyển ngân sách; `kind` là chiều chuyển, ba chiều cùng luật tiền và cùng mã xác nhận                                                                  |
| Các route `…Decide` có ô `decision`                       | Một việc: quyết hồ sơ; cùng checklist và cùng người quyết                                                                                                                |
| `pricingModel` ở `planCreate`, `planUpdate`               | Giá trị sai đã bị từ chối; bỏ cột cần migration. Giữ                                                                                                                     |
| Tên tag và `operationId` ngoài các route trong SPEC       | FE sinh thư mục client theo tag ⟹ đổi tên tag làm vỡ mọi `import`                                                                                                        |

**Lát A–D không có migration, không đổi `prisma/`.** Migration chỉ có ở lát E và ở các lát F–L cần đến.

## 4. Lát A — hoàn tất cấp và thu hồi

### 4.1 Route

Tất cả: `POST /provisioning-tasks/{id}/…`, vai `IT_ADMIN`, trả `TaskResponseDto`, cùng `message` với route cũ. Mọi thân có `evidenceDocumentIds` (1–3 tệp `PROVISIONING_EVIDENCE`, cùng schema cũ).

| Route mới              | `operationId`                       | Tác vụ nhận                        | Ô khác trong thân                                                                                                   |
| ---------------------- | ----------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `personal-completion`  | `provisioningTaskCompletePersonal`  | `GRANT`, `K1`                      | `k1Checklist` **bắt buộc**, `evidence?`                                                                             |
| `seat-completion`      | `provisioningTaskCompleteSeat`      | `GRANT`, `K2` (cả đổi gói tại chỗ) | `evidence?`                                                                                                         |
| `key-completion`       | `provisioningTaskCompleteKey`       | `GRANT`, `K4`                      | `licenseKeyId` **bắt buộc**, `evidence?`                                                                            |
| `internal-completion`  | `provisioningTaskCompleteInternal`  | `GRANT`, `K5`                      | `evidence?`                                                                                                         |
| `extension-completion` | `provisioningTaskCompleteExtension` | `EXTEND`, mọi kiểu                 | `evidence?`                                                                                                         |
| `personal-revocation`  | `provisioningTaskRevokePersonal`    | `REVOKE`, `K1`                     | `paidThroughOn`, `accessState`, `k1Checklist` **bắt buộc**; `accessCutOn?`, `accessEvidence?`, `evidence?`, `note?` |
| `seat-revocation`      | `provisioningTaskRevokeSeat`        | `REVOKE`, `K2`                     | `outcome` **bắt buộc**: `ACCOUNT_REMOVED` hoặc `ALREADY_GONE`; `evidence?`, `note?`                                 |
| `key-revocation`       | `provisioningTaskRevokeKey`         | `REVOKE`, `K4`                     | `keyDisposition?`, `withdrawalReason?`, `evidence?`, `note?`                                                        |
| `internal-revocation`  | `provisioningTaskRevokeInternal`    | `REVOKE`, `K5`                     | `evidence?`, `note?`                                                                                                |

**Xóa:** `POST …/complete`, `POST …/revocation-completion` cùng `completeBodySchema`, `revocationCompletionBodySchema`.

`keyDisposition` để tùy chọn trong schema vì quyền `K4` cấp trước khi có kho khóa không giữ khóa nào, luật hiện tại không hỏi (`planKeyReturn`); còn giữ khóa mà thiếu thì vẫn trả `REVOCATION.KEY_DISPOSITION_REQUIRED`.

### 4.2 Thứ tự kiểm và lỗi

1. Kiểm quyền, tồn tại, `beforeLock`, khóa dòng, đúng người phụ trách: **giữ nguyên**, cùng mã lỗi.
2. Route thu hồi gọi vào tác vụ cấp hoặc ngược lại: **giữ mã cũ** (`NOT_REVOCATION`, `IS_REVOCATION`), kiểm **trước** trạng thái (`nextStatus`) như mã hiện nay: tác vụ thu hồi còn chờ nhận mà gọi `seat-completion` vẫn ra `IS_REVOCATION`.
3. **Mới:** đúng loại tác vụ nhưng sai kiểu cấp ⟹ **422 `PROVISIONING.COMPLETION_ROUTE_MISMATCH`**, `details.expected` là đoạn cuối của route đúng (ví dụ `key-completion`). Kiểm **sau** bước 1–2 (với thu hồi: cả sau `assertNotBefore`), **trước** khi gắn tệp bằng chứng và trước mọi lệnh ghi; tức là ở đầu hàm `write` của `ProvisioningTaskFrame.work`, không ở `check`, vì `check` không đọc được DB.
4. Các kiểm sau đó giữ nguyên thứ tự và mã.

Ô bắt buộc trong bảng thiếu ⟹ 422 `VALIDATION_ERROR` ở schema. Riêng `evidenceDocumentIds` dùng nguyên `evidenceDocumentIdsField`: thiếu tệp hoặc mảng rỗng, với phần còn lại hợp lệ ⟹ vẫn `EVIDENCE_FILE_REQUIRED` ở service. Mã `KEY_REQUIRED`, `KEY_NOT_APPLICABLE`, `K1_CHECKLIST_NOT_ALLOWED`, `COMPLETION_NOT_ALLOWED` **vẫn để** trong policy làm lớp chặn, nhưng chỉ nêu trong OpenAPI ở route trả được. Bảng mã lỗi từng route. Mã viết tắt, tên đầy đủ (ba tiền tố `PROVISIONING.`, `PROVISIONING_TASK.`, `REVOCATION.`) giữ đúng như `test/support/openapi-example-route-codes-provisioning-evidence.ts`; mã mới duy nhất là `PROVISIONING.COMPLETION_ROUTE_MISMATCH`.

- **Chung:** 403 `NOT_IN_CHARGE`; 404 `PROVISIONING_TASK.NOT_FOUND`; 409 `NOT_MANUAL`, `NOT_IN_PROGRESS`, `EMPLOYEE.NOT_STARTED`; 422 `VALIDATION_ERROR`, `EVIDENCE_FILE_REQUIRED`, `EVIDENCE_FILE_INVALID`, `COMPLETION_ROUTE_MISMATCH`. Năm route cấp thêm 409 `IS_REVOCATION`; bốn route thu hồi thêm 409 `NOT_REVOCATION`, `NOT_BEFORE`, `LICENSE_ASSIGNMENT.NOT_OPEN`.

| Route | Mã riêng |
| --- | --- |
| `personal-completion` | 422 `K1_CHECKLIST_INCOMPLETE`, `K1_CHECKLIST_OUT_OF_ORDER`, `K1_CHECKLIST_NOT_ALLOWED` (gửi bước lạ hoặc trùng) |
| `seat-completion` | 409 `SWITCH_SOURCE_BUSY`, `SWITCH_SOURCE_CHANGED` |
| `key-completion` | 404 `LICENSE_KEY.NOT_FOUND`; 409 `LICENSE_KEY.NOT_IN_STORE`, `WITHDRAWN`, `SUBSCRIPTION_MISMATCH`, `PLAN_BOUND_TO_DEVICE`, `LICENSE_LOT.RESERVED_FOR_REQUEST` (route cũ đã trả mà chưa khai) |
| `personal-revocation` | 422 `ACCESS_STATE_REQUIRED` (`CUT` thiếu `accessCutOn`), `ACCESS_STATE_INVALID`, `K1_CHECKLIST_INCOMPLETE`, `K1_CHECKLIST_OUT_OF_ORDER`, `COMPLETION_NOT_ALLOWED` |
| `key-revocation` | 422 `KEY_DISPOSITION_REQUIRED`, `WITHDRAWAL_REASON_REQUIRED`, `COMPLETION_NOT_ALLOWED` |
| `internal-completion`, `extension-completion`, `seat-revocation`, `internal-revocation` | không, ngoài phần chung |

`PAID_THROUGH_REQUIRED`, `KEY_REQUIRED`, `KEY_NOT_APPLICABLE` giữ trong policy, không nêu ở route nào. Bảng này lập bằng cách đọc mã; route thật trả khác bảng ⟹ GAP. Lát trước thêm mã mới cho `complete` hay `revocation-completion` thì mã đó sang đúng route.

### 4.3 Cách gắn vào service

`ProvisioningService.complete` và `RevocationCompletionService.complete` nhận thêm `expected` (kiểu route đang gọi) để làm bước 3; controller thu hồi tự điền `completion` tương ứng (`RENEWAL_CANCELLED`, `outcome`, `KEY_DEACTIVATED`, `OFF_SYSTEM_REVOKED`). Không tạo service mới cho từng route. Route cấp đặt ở **controller mới** trong thư mục mới `provisioning/grant-completion/` (`tasks/` đã đủ 25 tệp); route thu hồi ở `revocation-completion/revocation-tasks.controller.ts`.

Đọc kiểu cấp ở bước 3 bằng hàm sẵn có, không khóa: `SharedPoolService.provisioningTypeOf` (cấp), `RevocationAftermath.planOf` (thu hồi). Đọc trước khi gắn tệp; kết quả dùng lại cho bước sau, không đọc hai lần. Thứ tự, tính cả thay đổi của lát G:

- `GRANT`: `provisioningTypeOf` → kiểm route → gắn tệp → `readSource` → các khóa như cũ.
- `EXTEND`: không đọc kiểu cấp, vì route đúng không phụ thuộc kiểu; kiểm route → gắn tệp → như cũ.
- Thu hồi: `assertNotBefore` → `planOf` → kiểm route → gắn tệp → `BEFORE_WORK` → `lockForCompletion` → phần còn lại như lát G.

Hai hàm đọc không khóa hàng nào nên thứ tự khóa không đổi. Cần khóa thêm hoặc đổi thứ tự khóa ⟹ GAP, dừng.

`K3` còn trong kiểu dữ liệu nhưng không tạo được tác vụ (cấp và thu hồi đều từ chối `K3`), nên không có route. Hàm suy route đúng trả `null` cho `K3`; lỗi mục 4.2 khi đó có `expected: null`.

## 5. Lát B — nộp hóa đơn

Vai `IT_ADMIN`. Thân = ô liên kết dưới + `invoiceFields` hiện có + `documentIds` khi nộp (1–20); route xem trước **chưa** có `documentIds`. H2 làm sau lát này (`D26-3`) mới thêm ô đó và cảnh báo tên hãng. Ô liên kết nằm **ngay trong thân**, không còn object `link`.

| Route mới                                        | `operationId`                                                            | Ô liên kết                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `POST /purchase-invoices/request`                | `purchaseInvoiceSubmitForRequest`                                        | `requestId`, `provisioningTaskId?`                                                  |
| `POST /purchase-invoices/subscription` | `purchaseInvoiceSubmitForSubscription` | `subscriptionId`, `subscriptionLineIds?` |
| `POST /purchase-invoices/seat-purchase` | `purchaseInvoiceSubmitForSeatPurchase` | `subscriptionId`, `seatPurchaseId` (cả hai bắt buộc) |
| `POST /purchase-invoices/license-lot`            | `purchaseInvoiceSubmitForLicenseLot`                                     | `licenseLotId`                                                                      |
| `POST /purchase-invoices/{một trong bốn}/preview` | `purchaseInvoicePreviewForRequest`, `…ForSubscription`, `…ForSeatPurchase`, `…ForLicenseLot` | như trên |

**Xóa:** `POST /purchase-invoices`, `POST /purchase-invoices/preview`. Giữ `GET /purchase-invoices`, `POST /purchase-invoices/{id}/resubmission`.

Tên `request`, không dùng `personal` như nghiên cứu W5: hóa đơn theo Request có cả gói không phải `K1`.

Controller dựng `link` rồi gọi `preview` / `submit` hiện có; service, luật tiền và mã lỗi không đổi. Gửi `seatPurchaseId` vào route `subscription` ⟹ 422 `VALIDATION_ERROR` (thân không có ô đó). Quyền nộp và xem trước giữ nguyên: hóa đơn thuê bao chỉ IT Admin phụ trách; lần mua thêm seat thêm người đã ghi lần mua; Request là IT đang phụ trách phòng của Request; lô khóa là IT phụ trách lô, hoặc theo Request nếu lô mua cho Request. Hóa đơn `K2` gửi theo Request vẫn bị từ chối `PURCHASE_INVOICE.SEAT_PURCHASE_REQUIRED`; mô tả lỗi chỉ sang route `seat-purchase`. Mã chỉ có ở một vài route: `REQUEST_NOT_PURCHASABLE`, `SEAT_PURCHASE_REQUIRED` ở `request`; `INVALID_LINE_SELECTION` ở `subscription` và `seat-purchase` (lần mua không thuộc thuê bao đã nêu); `LINE_ALREADY_INVOICED` ở `subscription`; `SEAT_PURCHASE_INVOICED` ở `seat-purchase`; `LOT_ALREADY_INVOICED` ở `license-lot` và `request`, cả xem trước lẫn nộp, khi lô đã có `invoiceActualMinor` (hóa đơn đã ký). Khi hóa đơn trực tiếp của lô còn chờ ký thì **riêng** lệnh nộp `license-lot` trả mã này, từ chỉ mục lô đang mở; nộp theo Request giữ hành vi hiện nay; `NUMBER_TAKEN`, `DOCUMENT_INVALID` chỉ khi nộp. `NOT_RESPONSIBLE` không có ở `request`: Request ngoài phạm vi trả `LINK_NOT_FOUND`. `NO_PLACE` không route nào trong tám route trả được ⟹ bỏ khỏi OpenAPI của chúng, giữ ở route ký. Nộp trả 201, xem trước trả 200, như route cũ.

## 6. Lát C — thuê bao và gia hạn

### C1. `POST /subscriptions`: chỉ còn một hình

Hôm nay nhận **một** `planId` **hoặc** `lines[]`, và nhận `kind: PERPETUAL` chỉ để từ chối. Đổi:

- `lines[]` **bắt buộc**, 1 phần tử trở lên (trần 20 vẫn trả `SUBSCRIPTION.LINES_LIMIT`). Mỗi dòng: `planId` bắt buộc; `monthlyUnitPrice`, `quantity` đổi thành **tùy chọn**; `minimumSeats?`.
- **Bỏ** `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` ở cấp ngoài. Ô khác giữ.
- Xóa nhánh khai một gói trong `SubscriptionService` và lỗi `SubscriptionLinesXorPlanError`. Mã `SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT` gỡ khỏi route này nếu không còn nơi nào khác trả.
- Gói không phải `K2` ⟹ 422 `SUBSCRIPTION_LINE.PLAN_NOT_K2` (mã đang có), kể cả `K1` (trước đây `K1_HAS_NO_SUBSCRIPTION`), `K5` và `K4`. Hôm nay khai một gói còn nhận `K4` theo kỳ; `K4` chỉ mua theo lô (`QĐ-115n`) nên đây là chỗ bị đóng có chủ ý.
- `SUBSCRIPTION.PRICE_MISMATCH` không còn sinh ở route này (không còn `unitPrice`) ⟹ gỡ khỏi OpenAPI của nó; `PATCH` giữ.
- Sửa mô tả OpenAPI của route: bỏ câu nói thuê bao `K1` và `perpetual purchase`.

**Khai một dòng phải lưu giống khai một gói trước đây.** Hai nhánh trong mã đang khác nhau ở các chỗ sau; nhánh dòng sửa theo cột phải:

| Chỗ                       | Khai một gói (sẽ xóa)                            | Khai một dòng hôm nay                | Sau Đợt 6, khi có **đúng một dòng**                                                                                    |
| ------------------------- | ------------------------------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Giá bằng 0 hoặc không gửi | Lưu giá trống, nháp, `missing` có `UNIT_PRICE`   | Giá 0 được lưu là 0; không gửi ⟹ 422 | Như khai một gói                                                                                                       |
| Không gửi số ghế, gói tính theo seat | Nháp, `missing` có `QUANTITY`; không route nào điền được số ghế nên nháp kẹt mãi, còn chặn khai lại gói đó | 422 `VALIDATION_ERROR` | **422 `SUBSCRIPTION.STILL_DRAFT`**, `details.missing` có `QUANTITY`; không ghi. (`D26-1`). Gói `K2` khai qua API luôn tính theo seat; `FLAT_RATE` chỉ còn ở dữ liệu cũ: giữ nhánh này theo `missingDataOf`, không cần test riêng |
| Số ghế tối thiểu của hãng | `vendorMinimumSeats` ghi vào cả thuê bao và dòng | Hai ô riêng, có thể lệch             | `lines[0].minimumSeats` ghi vào cả hai                                                                                 |
| Khóa gói | `FOR UPDATE` (`lockExclusive`) | `FOR SHARE` (`lockSharedMany`) | Giữ `FOR SHARE`. Gói `K2` luôn có nhà cung cấp (CHECK `applications_kind_vendor`, trigger `plans_kind_matches_application`) nên luôn có workspace; khóa workspace `FOR UPDATE` đã xếp hàng hai lệnh khai |
| Tạo dòng | Chỉ khi có workspace và giá > 0 | Như vậy | Giữ |
| Gói đã có dòng đang sống trong thuê bao khác cùng workspace | Có giá: 409. Không có giá: 201, nháp trùng | 409 ở cả hai ca | Giữ nhánh dòng: 409 `SUBSCRIPTION.DUPLICATE_PLAN` |
| Trần số | 1.000.000.000 | 1.000.000 | Giữ nhánh dòng |
| Giá theo chu kỳ (`unitPrice`) | Nhận, tự quy ra tháng | Chỉ nhận giá tháng | Bỏ có chủ ý |
| Vừa ngừng dùng vừa sai workspace | Báo lỗi workspace trước | Báo `APPLICATION_RETIRED` trước | Giữ nhánh dòng |

Có **từ hai dòng** trở lên: **bất kỳ** dòng nào thiếu giá hay giá 0 ⟹ `UNIT_PRICE`; **bất kỳ** dòng nào của gói tính theo seat thiếu số ghế ⟹ `QUANTITY`; trả 422 `SUBSCRIPTION.STILL_DRAFT`, `details.missing` gồm các mục đó, không ghi. Kiểm theo **gói của chính dòng đó** (`lockedById`), không theo gói của dòng đầu, và **trước** khi tính tổng: `buildPeriodInsertState` hiện cộng dòng thiếu số ghế là 0. Qua được phép kiểm thì tổng là tổng các dòng có số ghế; không dòng nào có số ⟹ để trống. `details.missing` gồm cả mục thiếu khác của thuê bao (`START_DATE`, `BILLING_CYCLE`) như nay. Trước Đợt 6 thiếu ô là `VALIDATION_ERROR`. `vendorMinimumSeats` của thuê bao để trống.

Phần còn lại phải bằng nhau: trạng thái, sổ ghế, giá tháng và giá theo chu kỳ, `commitmentTermMonths` mặc định theo gói, người phụ trách, workspace tự tạo, cờ thuê bao chính, audit. Thấy thêm chỗ khác ⟹ GAP, dừng (vùng tiền).

### C2. `PATCH /subscriptions/{id}`: chỉ điều khoản

- **Bỏ** `purchasedQuantity`, `quantityChangeReason`, `isPrimaryForPlan` (hôm nay gửi là bị từ chối) và `workspaceId`. Các nhánh chỉ chạy khi có `purchasedQuantity` hoặc `isPrimaryForPlan = true` đã không tới được từ trước; nhánh của `workspaceId` **giữ** cho `workspace-change`. Xóa cùng: `assertUpdateWritesNoRetiredField`, `assertVersionForQuantityChange`, `judgeQuantityChange`, `SubscriptionChangeGuard.assertNotBelowOccupied`, `tellSeatReduction`, `tellSeatIncrease` và `notifySeatChange`, `lockForPrimaryChange`, `SubscriptionPoolService.makePrimary`, `SubscriptionRepo.clearPrimaryOfPlan`, cùng lớp lỗi và mã lỗi hết nơi trả. **Giữ** `lockPrimaryCandidates`, `clearPrimary`, `takePrimaryFromPrevious` (hoàn tất bản nháp nối kỳ đang dùng). Trước khi xóa từng hàm, `git grep` nơi gọi; còn nơi gọi khác ⟹ giữ. Hai hàm báo đổi số ghế là nơi gọi duy nhất của `SubscriptionSeatIncreaseService` ⟹ xóa cả service đó cùng policy, `seat-guard.policy.ts`, spec và provider ở `catalog.module.ts`. **Giữ** hai mã thông báo `SUBSCRIPTION_SEATS_INCREASED`, `SUBSCRIPTION_SEATS_REDUCED` cùng câu chữ, vì hộp thư có thể còn thông báo cũ. **Giữ** `SeatOccupancyHook` (nhiều nơi khác dùng).
- **Mới:** `POST /subscriptions/{id}/workspace-change`, `operationId` `subscriptionWorkspaceChange`, vai `IT_ADMIN`, thân `workspaceId` + `expectedUpdatedAt?`. Gọi `SubscriptionChangeService.update` với riêng `workspaceId`; trả **200**, cùng `message` `SUBSCRIPTION.UPDATED`. Lỗi: 404 `NOT_FOUND`; 409 `DUPLICATE_PLAN`, `STALE`; 422 `VALIDATION_ERROR`, `WORKSPACE_NOT_FOUND`, `WORKSPACE_VENDOR_MISMATCH`, `STILL_DRAFT` (dữ liệu cũ giá ngoại tệ). Chuyển về chính workspace đang ở ⟹ 200, không audit, như nay.
- `PATCH` bỏ khỏi OpenAPI: `WORKSPACE_*`, `PRIMARY_*`, `VERSION_REQUIRED`, `QUANTITY_*`, `SEAT_COUNT_VIA_LEDGER`, `MID_TERM_REDUCTION_NOT_ALLOWED`; mô tả `expectedUpdatedAt` bỏ câu nói về `purchasedQuantity`.
- `expectedUpdatedAt` giữ tùy chọn.

### C3. Gia hạn: tách tiếp tục và hủy

| Route                                                                    | Thân                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /subscription-renewals` (giữ tên)                                  | như cũ, **bỏ** `closure`; `choice` vẫn tùy chọn, chỉ `RENEW`, `REDUCE`, `INCREASE`; phải có `choice` hoặc `lines`; `lines` mà mọi số bằng 0, hoặc `proposedQuantity` bằng 0 ⟹ 422 `VALIDATION_ERROR` dù `choice` là gì, thông điệp chỉ sang route hủy |
| `POST /subscription-renewals/cancellations`, `subscriptionRenewalCancel` | `subscriptionId`, `outcome`, `closure?` (`dataExported`, `adminsTransferred`), `outcomeNote?`, `note?`, `evidenceDocumentIds?`, `nextPeriod?`                                                                          |

- Chỉ khi `outcome = AS_DECIDED` mới bắt buộc gửi `closure`, cả hai `true`. `VENDOR_REFUSED`, `DIFFERENT`: `nextPeriod` cần có, kiểm ở service như nay, thiếu ⟹ `NEXT_PERIOD_REQUIRED` (`RenewalRecordService`).
- Route hủy: vai `IT_ADMIN`, trả **201**, `SubscriptionRenewalResponseDto`, `message` `SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED` như route ghi gia hạn. Gọi `RenewalRecordService.record` với `choice: 'CANCEL'`.
- Lỗi của route hủy: 403 `NOT_RESPONSIBLE`; 404 `NOT_FOUND`; 409 `NOT_RENEWABLE`, `CONTRACT_DATA_INCOMPLETE`, `BEFORE_ADJUSTMENT_POINT`, `CANCEL_NOT_ALLOWED`, `ALREADY_PROPOSED`, `EXCESS_NOT_REVOKED`, `SEATS_HAVE_OPEN_TASKS`, `PERIOD_REFUSED`, `PLAN_ALREADY_SERVED` (lát G); 422 `VALIDATION_ERROR`, `REDUCTION_AFTER_DEADLINE`, `NEXT_PERIOD_REQUIRED`, `OUTCOME_MISMATCH`, `LINES_REQUIRED` và `QUANTITY_INVALID` (của `nextPeriod.lines`), và bốn mã về chứng từ, tiền đang khai ở `PROPOSE_UNPROCESSABLE` (`FILE_REQUIRED`, `FILE_INVALID`, `MONEY_SCALE_EXCEEDED`, `MONEY_OUT_OF_RANGE`). `closure` tùy chọn trong schema, `superRefine` bắt buộc khi `AS_DECIDED`. Route ghi gia hạn bỏ `CANCEL_NOT_ALLOWED` khỏi OpenAPI.
- **Giới hạn Owner đã chốt (`D25-2`, nợ #159):** thuê bao từ hai dòng, IT hủy mà hãng vẫn gia hạn ⟹ không ghi được đúng số (`nextPeriod.lines` khác 0 bị `QUANTITY_INVALID`). Giữ nguyên, **không** sửa `assertLineQuantitiesFit`, không ghi GAP. Thuê bao một dòng ghi được.
- **Thuê bao có từ hai dòng phục vụ trở lên (`D24-1`).** Hôm nay `checkLegacyOrSingleProposal` ném `LINES_REQUIRED` khi thiếu `lines`, mà thân route hủy không có `lines` ⟹ không hủy được. Sửa trong `RenewalRecordService.check`: `choice = 'CANCEL'`, không có `lines`, từ hai dòng ⟹ tự dựng `lines` gồm **mọi** dòng của `computedLines.lines` với `quantity = 0`, đọc dưới khóa kỳ, rồi đi nhánh theo dòng. Thứ tự kiểm:
  1. tới điểm điều chỉnh chưa (`BEFORE_ADJUSTMENT_POINT`);
  2. trễ hạn theo năm mà dòng còn seat ở hạn chót ⟹ `REDUCTION_AFTER_DEADLINE`, như hiện nay;
  3. gọi `readCounts` rồi `countsRefusal(counts, { choice: 'CANCEL', quantity: null })`; bị chặn, hoặc còn dòng có `otherNeed > 0` ⟹ `CANCEL_NOT_ALLOWED`. Các ô `details` đang có giữ nguyên, thêm `details.lines`: các dòng còn nhu cầu, mỗi dòng `subscriptionLineId` và `need` = `otherNeed` (**không** tính seat khẩn cấp, vì seat đó không chặn hủy). Bị chặn vì còn Request mở hay seat đang chạy mà không dòng nào còn nhu cầu ⟹ `details.lines` rỗng. `details.lines` chỉ có ở thuê bao từ hai dòng;
  4. qua hết mới gọi `validateProposeLines` với mọi dòng bằng 0 để lấy quyết định từng dòng. Lệnh hủy không bao giờ trả `LINE_QUANTITY_NOT_TARGET` hay `VENDOR_MINIMUM_EVIDENCE_REQUIRED`; hôm nay `validateProposeLines` trả hai mã này trước khi tới điều kiện hủy, kể cả khi thuê bao có số tối thiểu tổng.
  Hồ sơ lưu quyết định từng dòng bằng 0, như khi gửi tay mọi dòng bằng 0 trước đây. Thuê bao một dòng hoặc không dòng: giữ nhánh hiện nay. Luật seat khẩn cấp không chặn hủy (`D23-10`) đã có trên `dev` (#321): `cancelProblem` và `droppedLinesApplied`; dùng lại, không viết phép kiểm thứ hai.
- **Hủy sau hạn chót (nợ #156): `dev` đã đúng từ #321.** `assertHeaderCount` nay vẫn gọi `countsRefusal` khi `choice = 'CANCEL'` ở nhánh trễ hạn. VD-40 của gói khẩn cấp (`emergency-seat-cancel.integration-spec.ts`) đã khóa nhánh này bằng số Request giả. Việc còn lại: VD-20e thêm ca Request thật, không seat khẩn cấp; cả hai chạy qua route hủy; không làm mất phép kiểm này khi thêm nhánh hủy nhiều dòng.

### C4. Xóa `POST /subscription-renewals/{id}/outcome`

Route chỉ nhận hồ sơ đang ở trạng thái `DECIDED`. Mã hiện tại không còn để lại hồ sơ như vậy: `RenewalRecordService` và lượt tự gia hạn đều ghi quyết định và kết quả trong cùng một giao dịch. Xóa route, `recordOutcomeBodySchema`, `RenewalOutcomeService.record`, `awaitingOutcome`, tham số `parties` và `peopleLock` nếu hết nơi dùng, mã `NOT_AWAITING_OUTCOME`. **Giữ** `RenewalOutcomeService.recordIn` (hai nơi trên đang gọi), `existingCaseOf`, `decidedCancelOf` và các giá trị enum đã lưu. Mô tả 409 của `subscriptionRenewalAdjustmentGet` và câu lỗi `ALREADY_PROPOSED` bỏ chỗ bảo IT ghi kết quả hồ sơ cũ trước.

**Đã đếm trên VPS 23/12 (chỉ đọc):** 0 hồ sơ `PROPOSED`, 0 hồ sơ `DECIDED`, 2 hồ sơ `OUTCOME_RECORDED` ⟹ xóa được. Đếm lại ngay trước khi phát hành: hồ sơ `DECIDED` còn lại sẽ chặn ghi gia hạn của thuê bao đó (`existingCaseOf`) mà không còn route nào đóng được.

## 7. Lát D — Swagger và dọn

### D1. Nhóm Swagger

Trong `createOpenApiDocument` khai `tags` theo đúng thứ tự bảng dưới, mỗi tag có mô tả mở đầu bằng tên nhóm trong ngoặc vuông, ví dụ `[MF-1] …`; thêm `x-tagGroups` cho công cụ đọc nhóm. Bảng nằm ở một tệp riêng `src/app/openapi-tag-groups.ts`. **Không đổi tên tag.** Có test: mọi tag trong tài liệu nằm ở đúng một nhóm (99 tag ở `f40d30661`; đã đối chiếu đủ, không trùng). Tag mới của các lát trước chưa có trong bảng ⟹ GAP kèm nhóm đề xuất, không tự xếp.

| Nhóm                              | Tag                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MF-1 Yêu cầu, duyệt, cấp quyền    | `access-requests` `group-requests` `request-tickets` `requestable-software` `need-decisions` `budget-checks` `spend-submission` `spend-approvals` `controlled-waits` `step-congestion` `grant-queue` `provisioning-tasks` `evidence-files` `license-assignments`                                                                    |
| MF-1 Hóa đơn                      | `purchase-invoices` `invoice-tasks` `purchase-invoice-readings`                                                                                                                                                                                                                                                                     |
| MF-2 Nghỉ việc                    | `offboarding-cases` `personnel-notices` `device-return-tasks` `it-admin-handover`                                                                                                                                                                                                                                                   |
| MF-3 Chuyển phòng                 | `department-transfers`                                                                                                                                                                                                                                                                                                              |
| MF-4 Ngân sách                    | `budgets` `budget-cycles` `budget-proposals` `budget-versions` `budget-review-periods` `budget-review-figures` `budget-commitments` `budget-adjustments` `budget-adjustment-requests` `cost-centers`                                                                                                                                |
| MF-5 Thu hồi quyền không dùng     | `ghost-seats` `usage-overview` `usage-imports` `usage-sources` `usage-identities` `return-requests`                                                                                                                                                                                                                                 |
| Kho và thuê bao                   | `applications` `plans` `plan-terms` `vendors` `vendor-dictionary` `functional-groups` `workspaces` `subscriptions` `subscription-lines` `subscription-renewals` `license-lots` `license-keys` `contracts` `stock-summary` `stock-reviews` `stock-idle-tasks` `assignment-expiry` `seat-month-charges` `currencies` `exchange-rates` |
| Hỗ trợ có demo                    | `department-software-list` `department-software-proposals` `saas-issues` `device-stop-requests`                                                                                                                                                                                                                                     |
| Máy và thu thập usage             | `devices` `device-credentials` `device-enrollments` `device-session` `my-devices` `ai-usage` `ai-tool-status` `collector-allowlist` `monitoring-notices` `intake-rejections`                                                                                                                                                        |
| AI                                | `ai-assist`                                                                                                                                                                                                                                                                                                                         |
| Nền: tài khoản, tổ chức, cấu hình | `auth` `me` `profile` `app-users` `employees` `employee-imports` `departments` `it-admins` `role-rights` `super-admin-watch` `long-leaves` `notifications` `documents` `dashboards` `reports` `audit` `policies` `operating-parameters` `onboarding` `seat-baseline` `seat-baseline-imports` `import-templates` `health`            |
| Luồng phụ                         | `out-of-process-cases` `vendor-account-discrepancies` `invoice-discrepancies`                                                                                                                                                                                                                                                       |

_Đề xuất phần mềm chỉ Trưởng phòng gửi_: mã đã đúng (`POST /department-software-proposals` chỉ `MANAGER`; IT Admin nhận hoặc từ chối). Không sửa quyền.

### D2. Dọn

| Mã      | Việc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BL-#103 | `redis-client.factory.ts`: đóng **chủ động** thì không ghi cảnh báo `Redis connection … lost`; mất kết nối thật vẫn cảnh báo đúng một lần. Đóng chủ động = process gọi `quit` / `disconnect` khi tắt                                                                                                                                                                                                                                                                                                                                                                                                               |
| BL-#130 | `policies/initial/`: chép lại từ `Docs/Decisions/Bộ chính sách khởi tạo.md` bản hiện hành. Đã thấy lệch ở **bảy** tệp: `pol-gen`, `pol-mf1`, `pol-mf2`, `pol-mf3`, `pol-mf5`, `pol-saas`, `pol-usage`. Chữ **cũ** còn sót trong mã, phải biến mất: (`GH-2`, _Dùng lâu dài_, `K1` 1–9 tháng, ân hạn điều chuyển, ân hạn thu hồi 7 ngày, case B). `policies/checklist/system-guards.policy.ts` `1.2-02` bỏ `GH-2` và case B, còn `GH-1` và `GH-4`. Giữ 14 ngày ân hạn của seat mới. Comment còn nói case B (`git grep "case B" -- src`) sửa cùng lượt. Bỏ bước `1.3`: mục D4. Văn bản mới chỉ vào hệ thống cài mới; bản đang chạy giữ phiên bản chính sách đã xuất bản |
| BL-#146 | Mô tả `from/to` chép 4 nơi ⟹ một hằng dùng chung; sửa JSDoc `MAX_RANGE_DAYS`; `parameter-definitions.policy.spec.ts` tách bớt để không sát trần 400 dòng                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| BL-#104 | Chỉ làm: `form-template` khai thêm 404 `COST_CENTER_NOT_FOUND`; thêm test ca biên mã dòng BM-10 (`cp-`, khoảng trắng, `BM10-`), ngưỡng tiêu đề BM-12, nhánh mọi tra cứu phòng lỗi. Mục đổi hành vi (Finance tráo mã hai dòng cùng số tiền) **không** làm ở đây: giữ backlog, hỏi Owner                                                                                                                                                                                                                                                                                                                             |
| NEW-05  | Xóa `FLOWS-V4-REPORT.md`; `docs/guides/quy-trinh-code-ai.md` ghi đúng vai hiện nay: Neon, Bảo code; điều phối viết SPEC / PLAN / prompt và review                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| BL-#55  | **Đóng, không có việc code.** Đã kiểm trên mã: `ROLE_RIGHT` đang dùng (Đợt 3b); `COLLECTOR_UNLISTED` còn được ghi; `SBF-09` là luồng báo lỗi đang chạy; `SBF-11` chỉ còn loại điều chỉnh cũ giữ để đọc lịch sử, ghi mới bị từ chối (`BudgetAdjustmentKindRetiredError`); cột tài khoản máy trong tệp hiện trạng ghế đã bị bỏ qua (`seat-baseline-import.types.ts`); không còn tóm tắt tháng                                                                                                                                                                                                                        |
| NEW-04  | Múi giờ viết cứng nằm trong migration đã merge, không được sửa (`DB-15`) ⟹ đóng phần này. Danh sách quan hệ Prisma chéo module đã bị gate đóng băng ⟹ để lượt review toàn hệ thống                                                                                                                                                                                                                                                                                                                                                                                                                                 |

### D3. Swagger của `departmentSoftwareProposalAccept` (`D23-5`)

Không đổi route, thân, hành vi. Thêm hai ví dụ có tên trong `requestBody.content`: `CATALOG` (thân rỗng `{}`, cố ý không qua schema của thân, **không** nới schema vì ví dụ này) và `NEW_APPLICATION` (đủ `applicationId`, `planId`, `review`). Mô tả thêm một câu: gửi thiếu với `NEW_APPLICATION` ⟹ 422 `VALIDATION_ERROR`.

### D4. Bỏ bước chính sách `1.3` (`D23-4`)

- `DECISION_STEP_CODES` còn sáu mã; chú thích _seven decision steps_ sửa thành _six_ ở mọi nơi.
- `initial/pol-saas.types.ts`: `steps: []`; bỏ `1.3` khỏi mục _Tham chiếu_. `POL-SAAS` vẫn còn để đọc.
- `system-guards.policy.ts`: bỏ `1.3-01`, `1.3-02`; chú thích _The sixteen questions_ thành _fourteen_. Chỉ `1.3-01` dùng `uncheckedWhenOneStep` ⟹ bỏ luôn trường này và `ChecklistContext.oneStep` cùng chỗ truyền, nếu `git grep` không còn nơi dùng khác.
- `src/cli/seed/steps/checklist-kit.ts`: bỏ nhánh riêng cho `1.3`.
- **Không migration.** CHECK `decision_checklists_step_check` vẫn liệt kê `1.3`: bản ghi cũ, nếu có, vẫn đọc được. Hệ thống đã cài giữ nguyên `POL-SAAS` đã xuất bản (bộ bước cố định theo phiên bản) cho tới khi cài lại dữ liệu. Đọc chính sách không so mã bước với `DECISION_STEP_CODES` nên không lỗi.
- Đã đếm trên VPS 23/12: 0 bản ghi `decision_checklists` của bước `1.3`.
- Làm sau khi `Docs/Decisions/Bộ chính sách khởi tạo.md` đã bỏ bước này (điều phối sửa).

### D5. Ghi rõ tính năng giữ nhưng ẩn (`D24-6`, `QĐ-145a`)

Năm operation dưới đây có `description` mở đầu bằng: `Kept in the code but outside the current product scope (QĐ-145a); not shown in the menus.` Mô tả **tag** chỉ `out-of-process-cases` mang câu này, đặt ngay sau `[Luồng phụ]`; tag `vendors` **không** mang, vì nó còn chứa danh sách nhà cung cấp đang dùng. README của module nêu cùng ý. Có test: đúng tập này mang câu đó.

| Tính năng | Operation |
| --- | --- |
| Hồ sơ ngoài quy trình (`SBF-07a`) | `outOfProcessCaseList`, `outOfProcessCaseClose` |
| Hồ sơ thuế nhà cung cấp | `vendorTaxProfileGet`, `vendorTaxProfileSet`, `vendorTaxProfileHistory` |

Nguồn `COLLECTOR_UNLISTED` (công cụ lạ do bộ thu báo) nằm trong `vendorAccountDiscrepancyList`: route này vẫn thuộc phạm vi, nên chỉ ghi chú ở mô tả giá trị enum. `vendor-account-discrepancies`, `invoice-discrepancies` thuộc nhóm _Luồng phụ_, **không** mang câu trên.

## 7a. Lát E — dọn code chết và DB (`D24-6`)

`BUG-11`, `BL-#50`, `BL-#54` đã xong từ 13–14/12 (#202, #205, #213). Lát này xử lý phần phát sinh ở Đợt 2–5.

**Cách làm**, giống gói `don-code-2026-12-12`:

1. **Kiểm kê (điều phối, chỉ đọc).** Đầu vào: `research/TRIAGE-NO-2026-12-24.md` mục _Code chết còn lại_. Mỗi mục ghi nơi gọi, test đang khóa, số dòng dữ liệu trên VPS, và một nhãn: _xóa_, _giữ vì test hoặc gate dùng_, _giữ nhưng ẩn_ (mục D5).
2. **Owner duyệt danh sách xóa** trước khi giao code.
3. **E1 — code, không migration:** export, phương thức, nhánh, thông điệp, mô tả không còn nơi dùng. Test chỉ khóa phần bị xóa thì xóa theo.
4. **E2 — DB:** giá trị enum và cột đã bỏ (`K3`, `PERPETUAL`, `QUARTERLY`, `STALE` của `RenewalState`; danh sách chốt ở [SPEC-D6-E](SPEC-D6-E.md) mục E2). Chỉ xóa mục đếm trên VPS ra 0 dòng. Còn dữ liệu ⟹ giữ, báo Owner. Bản code không còn đọc cột phải **lên máy chủ trước** bản xóa cột (`D13-28`).
5. **Gate chống tái phát:** test liệt kê export và phương thức public của `src` không nơi nào gọi; danh sách miễn trừ có lý do từng dòng.

`D12-9` vẫn hiệu lực: không xóa hồ sơ ngoài quy trình, `COLLECTOR_UNLISTED`, hồ sơ thuế nhà cung cấp.

Luật đầy đủ: [SPEC-D6-E](SPEC-D6-E.md). Danh sách từng tên: [KIEM-KE-CODE-CHET](research/KIEM-KE-CODE-CHET-2026-12-24.md).

## 7b. Lát F–L — 88 nợ BE (`D24-5`)

Danh sách từng dòng, mức, và lựa chọn của Owner: [research/TRIAGE-NO-2026-12-24.md](research/TRIAGE-NO-2026-12-24.md).

| Lát | Phạm vi | Số dòng |
| --- | --- | --- |
| F | Tiền và ngân sách | 16 |
| G | Thu hồi, gia hạn, khóa DB | 13 |
| H | Hóa đơn | 11 |
| I | Kho, workspace, số liệu dùng | 10 |
| J | Luồng phụ còn thiếu | 7 |
| K | AI (sau khi Gói 4 đạt) | 10 |
| L | Seed, test, việc vặt | 21 |
| T | Tool: khóa quyền thư mục, mã hóa email lưu trên máy, dọn công cụ bỏ chọn ([SPEC](SPEC-D6-T.md), [PLAN](PLAN-D6-T.md)) | 2 |

Mỗi lát có SPEC riêng (`SPEC-D6-<lát>.md`) với bảng VD và MUT, PLAN riêng, EGM riêng, và nhánh riêng. Chúng không đổi route FE đang gọi nên vào `dev` trước được, sau khi review. Thứ tự: PLAN-D6 mục 1a. Số bản hiện hành: phần của Bảo ở bảng _Việc_ của [prompt Bảo](PROMPT-D6-BAO.md); phần còn lại của Neon ở đầu mỗi SPEC (`D29-21`). Các câu nghiệp vụ đã chốt ngày 24/12 (`D24-7` → `D24-20`): đóng hoặc dời bảy dòng, còn **81 dòng** phải làm. Coder: Bảo và Neon, xem PLAN-D6 mục 1a (`D24-49`, `D26-2`).

## 8. Ví dụ nghiệp vụ (VD) và đột biến (MUT)

| Mã     | Cho                                                                                                                                                    | Khi                                                                               | Thì                                                                                                                            | Test                                   |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| VD-1   | Tác vụ cấp `K4` đang làm, kho có khóa trống                                                                                                            | `key-completion` kèm khóa và 1 tệp                                                | 200; khóa `ASSIGNED`; dữ liệu như route cũ                                                                                     | integration                            |
| VD-2   | Tác vụ cấp `K4` đang làm                                                                                                                               | `seat-completion` kèm 1 tệp                                                       | 422 `COMPLETION_ROUTE_MISMATCH`, `expected = key-completion`; không ghi gì, tệp chưa bị gắn                                    | integration                            |
| VD-3   | Tác vụ `EXTEND` của gói `K2`                                                                                                                           | `seat-completion`; rồi `extension-completion`                                     | Lần đầu 422, `expected = extension-completion`; lần sau 200 và quyền kế tiếp được ghi                                          | integration                            |
| VD-4   | Tác vụ cấp `K1`                                                                                                                                        | `personal-completion` thiếu `k1Checklist`                                         | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-5   | Đổi gói tại chỗ `K2`                                                                                                                                   | `seat-completion`                                                                 | 200; quyền cũ đóng, quyền mới mở như trước                                                                                     | integration                            |
| VD-6 | Tác vụ thu hồi `K2`, quyền bắt đầu trước hôm nay | `seat-revocation` `ALREADY_GONE` | 200; quyền hết hôm nay | integration |
| VD-7   | Tác vụ thu hồi `K1`, người nghỉ việc                                                                                                                   | `personal-revocation` đủ checklist, `UNTIL_PAID_END` tới 31/01                    | 200; quyền hết 31/01                                                                                                           | integration                            |
| VD-8   | Tác vụ thu hồi `K4` còn giữ khóa                                                                                                                       | `key-revocation` thiếu `keyDisposition`                                           | 422 `REVOCATION.KEY_DISPOSITION_REQUIRED`                                                                                      | integration                            |
| VD-8b | Tác vụ thu hồi `K4` đang làm | `seat-revocation` `ACCOUNT_REMOVED`, 1 tệp | 422 `COMPLETION_ROUTE_MISMATCH`, `expected = key-revocation`; tác vụ, quyền, khóa không đổi; tệp chưa gắn | integration |
| VD-8c | Tác vụ thu hồi `K2` **đang làm** mà `notBefore` là ngày mai: nhận việc khi còn một lý do không có hạn, rồi rút lý do đó (như ca AC-18 ở `provisioning-revocation-open.integration-spec.ts`) | `key-revocation`, thân hợp lệ | 409 `PROVISIONING_TASK.NOT_BEFORE`, không phải mã mới | integration |
| VD-9 | Tác vụ **thu hồi**, còn chờ nhận; ca hai: đang làm | `seat-completion`, thân hợp lệ | 409 mã cũ `IS_REVOCATION` ở cả hai ca, không phải mã mới | integration |
| VD-9b | Tác vụ **cấp** `K2` | `seat-revocation`, `outcome: ACCOUNT_REMOVED` | 409 `PROVISIONING_TASK.NOT_REVOCATION` | integration |
| VD-10 | IT Admin không phụ trách phòng, gọi **sai** kiểu | `key-completion` cho tác vụ `K2`, có `licenseKeyId` đúng định dạng và 1 tệp | 403 `NOT_IN_CHARGE`; không lộ kiểu cấp | integration |
| VD-11 | Request gói **`K1`** đã duyệt chi | `purchase-invoices/request` | 201; hóa đơn gắn Request như trước | integration |
| VD-12 | Thuê bao có một lần mua thêm seat | `purchase-invoices/subscription` gửi kèm `seatPurchaseId` | 422 `VALIDATION_ERROR` | http |
| VD-12b | IT Admin B ghi lần mua thêm seat trên thuê bao do A phụ trách | B gọi `purchase-invoices/seat-purchase`; B gọi `purchase-invoices/subscription` | 201, nhãn `SEAT_PURCHASE`; lần sau 403 `NOT_RESPONSIBLE` | integration |
| VD-12c | Lần mua đã có hóa đơn đang chờ | `seat-purchase` lần hai | 409 `PURCHASE_INVOICE.SEAT_PURCHASE_INVOICED` | integration |
| VD-12d | Lô khóa do A phụ trách, không gắn Request | A gọi `license-lot/preview` rồi `license-lot`; B gọi cả hai; hóa đơn đầu còn chờ ký, A nộp lần hai với **số hóa đơn khác và tệp mới** | 200, 201; B 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE` ở cả hai; lần hai 409 `PURCHASE_INVOICE.LOT_ALREADY_INVOICED` | integration |
| VD-13 | Thuê bao **hai dòng**; gửi `subscriptionLineIds` chỉ có dòng thứ hai | `subscription/preview` rồi `subscription` | Cùng số tiền, cùng nhãn, cùng cờ; dòng đã lưu đúng một, là dòng thứ hai | integration |
| VD-14  | Gói Canva `K2`, chưa có thuê bao                                                                                                                       | `POST /subscriptions` một dòng, 625.000 đ, 3 ghế                                  | 201 hiệu lực; dòng 3 ghế, giá tháng 625.000; workspace tự tạo như trước                                                        | integration                            |
| VD-14b | Như VD-14 | Một dòng không gửi giá; một dòng giá 0; một dòng không gửi số ghế | Hai ca đầu 201 nháp, `missing = [UNIT_PRICE]`, giá lưu trống, không tạo sổ ghế. Ca ba 422 `SUBSCRIPTION.STILL_DRAFT`, `missing = [QUANTITY]`, không ghi | integration |
| VD-14c | Như VD-14                                                                                                                                              | Một dòng `minimumSeats` 5, 8 ghế                                                  | Thuê bao và dòng cùng lưu tối thiểu 5                                                                                          | integration                            |
| VD-14d | Hai gói cùng bậc | Hai dòng, dòng thứ hai không gửi giá; ca hai: dòng thứ hai không gửi số ghế | 422 `SUBSCRIPTION.STILL_DRAFT`, `missing` lần lượt `[UNIT_PRICE]`, `[QUANTITY]`; không ghi | integration |
| VD-14e | Thuê bao S1 có hai dòng A, B ở workspace W | Khai một dòng gói B vào W, không gửi giá | 409 `SUBSCRIPTION.DUPLICATE_PLAN`; không ghi | integration |
| VD-15 | Hai IT Admin cùng khai Canva vào một workspace | Hai lệnh song song, có giá; ca hai: cả hai không gửi giá (bản nháp không tạo dòng nên chỉ mục DB không chặn) | Một 201, một 409 `DUPLICATE_PLAN`, `details.subscriptionIds` là mã thuê bao đã tạo; đúng một thuê bao, ở cả hai ca | integration |
| VD-16  | Gói `K1`; gói `K4`                                                                                                                                     | `POST /subscriptions` một dòng                                                    | Cả hai 422 `SUBSCRIPTION_LINE.PLAN_NOT_K2`; không ghi                                                                          | integration                            |
| VD-17 | Thuê bao ở workspace A; ca ba: hai **bản nháp** cùng gói ở A và B, có số ghế, chưa có giá, chưa có dòng (chỉ mục DB không chặn) | `workspace-change` sang B cùng hãng; sang B đã có gói đó; ca ba chuyển nháp A sang B | 200 chuyển; ca hai 409, vẫn ở A; ca ba 409 `DUPLICATE_PLAN`, `details.subscriptionIds` có mã nháp B, nháp A vẫn ở A | integration |
| VD-18  | `PATCH /subscriptions/{id}`                                                                                                                            | Gửi `workspaceId` hoặc `purchasedQuantity`                                        | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-19  | Kỳ không còn ai cần ghế                                                                                                                                | `cancellations`, `AS_DECIDED`, đủ hai xác nhận                                    | 201; hồ sơ `CANCEL`, không có kỳ mới                                                                                           | integration                            |
| VD-20  | Như trên                                                                                                                                               | `cancellations` với `adminsTransferred: false`                                    | 422 `VALIDATION_ERROR`                                                                                                         | http                                   |
| VD-20b | Thuê bao Claude hai dòng _Team Standard_, _Team Premium_, không ai cần seat | `cancellations`, `AS_DECIDED`, đủ hai xác nhận, không gửi dòng | 201; hồ sơ `CANCEL`; quyết định cả hai dòng bằng 0; không có kỳ mới | integration |
| VD-20c | Như trên, _Team Premium_ còn 1 người giữ qua kỳ sau; ca hai: thêm `minimumSeatsTotal` 5 | `cancellations` | 409 `CANCEL_NOT_ALLOWED`, `details.lines` chỉ có dòng _Team Premium_; không ghi gì | integration |
| VD-20f | Thuê bao hai dòng; _Team Premium_ chỉ còn một seat khẩn cấp, _Team Standard_ không ai cần | `cancellations`, `AS_DECIDED` | 201; cả hai dòng bằng 0; seat khẩn cấp hết đúng ngày hết kỳ như hủy bằng cách gửi tay | integration |
| VD-20d | Thuê bao năm hai dòng, đã quá hạn chót, còn seat ở hạn chót | `cancellations` | 422 `SUBSCRIPTION_RENEWAL.REDUCTION_AFTER_DEADLINE`, `details.lines` nêu dòng và `minimum` | integration |
| VD-20e | Thuê bao năm một dòng, 0 seat ở hạn chót đã qua, còn một Request đang chờ cấp cho gói | `cancellations` | 409 `CANCEL_NOT_ALLOWED`; không ghi hồ sơ | integration |
| VD-21  | Kỳ đang chạy                                                                                                                                           | `POST /subscription-renewals` mọi dòng 0 ghế                                      | 422, thông điệp chỉ sang route hủy; không ghi                                                                                  | http                                   |
| VD-22  | Năm route cũ: `complete`, `revocation-completion`, `POST /purchase-invoices`, `preview`, `renewals/{id}/outcome`; và `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` ở cấp ngoài của `POST /subscriptions` | Gọi                                                                               | Năm route đầu 404; mỗi ô còn lại ⟹ 422                                                                                              | http                                   |
| VD-23  | Process tắt bình thường; Redis chết giữa chừng                                                                                                         | —                                                                                 | Không cảnh báo; một cảnh báo `lost`                                                                                            | unit                                   |
| VD-24  | `openapi.json`                                                                                                                                         | —                                                                                 | Mọi tag thuộc đúng một nhóm; ba tag _Luồng phụ_ đúng nhóm                                                                      | http                                   |
| VD-25  | Seed đầy đủ trên DB trống, rồi chạy lại                                                                                                                | —                                                                                 | Lượt đầu đủ như trước; lượt hai không đổi gì                                                                                   | nightly `seed-rerun`, không sửa số đếm |
| VD-26 | Cài mới trên DB trống | `GET /policies/POL-SAAS`; `GET /policies/POL-SAAS/steps/1.3` | 200, `steps` rỗng; 404 | integration |
| VD-27 | DB đã có `POL-SAAS` phiên bản cũ còn bước `1.3` | `GET /policies/POL-SAAS`; quyết ở bước `1.2`, `1.7` | 200, vẫn hiện bước cũ; quyết bình thường | integration |
| VD-28 | `openapi.json` | — | `departmentSoftwareProposalAccept` có hai ví dụ; ví dụ `NEW_APPLICATION` qua được schema | http |
| VD-29 | `openapi.json` | — | Đúng năm operation ở mục D5 và tag `out-of-process-cases` mang câu _outside the current product scope_; tag `vendors` không mang | http |

| Mã     | Đột biến                                                        | Test phải bắt            |
| ------ | --------------------------------------------------------------- | ------------------------ |
| MUT-1  | Bỏ kiểm sai kiểu cấp ở `ProvisioningService`                    | VD-2, VD-3               |
| MUT-1b | Bỏ kiểm sai kiểu ở `RevocationCompletionService` | VD-8b |
| MUT-2 | Đưa kiểm sai kiểu lên trước kiểm người phụ trách | VD-10 |
| MUT-2b | Thu hồi: kiểm sai kiểu trước `assertNotBefore` | VD-8c |
| MUT-3  | Kiểm sai kiểu sau khi gắn tệp và nuốt lỗi                       | VD-2                     |
| MUT-4  | `seat-revocation` luôn ghi `ACCOUNT_REMOVED`                    | VD-6 (kiểm giá trị lưu)  |
| MUT-5  | Route hóa đơn thuê bao bỏ `subscriptionLineIds` khi dựng `link` | VD-13 (kiểm dòng đã lưu) |
| MUT-6 | Khai một dòng không khóa workspace | VD-15 ca hai |
| MUT-6c | Một dòng giá 0 lưu là 0                                         | VD-14b                   |
| MUT-6d | Không chép `minimumSeats` lên thuê bao                          | VD-14c                   |
| MUT-6e | Cộng dòng thiếu số ghế là 0 | VD-14d ca hai |
| MUT-7 | Route hủy gửi `choice: 'REDUCE'` | VD-19 |
| MUT-7b | Hủy nhiều dòng chỉ dựng dòng đầu tiên | VD-20b |
| MUT-7c | Bỏ kiểm điều kiện hủy khi tự dựng dòng | VD-20c |
| MUT-7d | Bỏ điều kiện hủy ở nhánh trễ hạn một dòng | VD-20e |
| MUT-7e | Tính cả seat khẩn cấp là nhu cầu khi tự dựng dòng hủy | VD-20f |
| MUT-5b | Route `seat-purchase` chỉ cho người phụ trách thuê bao | VD-12b |
| MUT-8 | `workspace-change` bỏ **cả hai** chỗ kiểm trùng gói (`judgeChange` và `assertLinesFitWorkspace`); bỏ một chỗ thì chỗ kia vẫn chặn | VD-17 ca ba |
| MUT-9 | Đọc chính sách từ chối mã bước lạ | VD-27 |

## 9. Điều kiện giao và phối hợp

| Lát | Bắt đầu khi                                | Vì sao                                    |
| --- | ------------------------------------------ | ----------------------------------------- |
| B   | Lát H (trừ H2) đã vào nhánh gộp | Cùng sửa `purchase-invoice/` |
| A   | Lát G và I1 đã vào nhánh gộp | Cùng sửa đường cấp seat và `revocation-completion/` |
| C   | Lát A đã xong; nhánh gộp đã có F, G, I1, I2 | Cùng sửa thuê bao, gia hạn |
| D1, D5 | A, B, C đã vào nhánh gộp | Bảng tag và OpenAPI phải là bản cuối |
| D2, D3, D4 | Sau lát C | Không chạm tệp của lát B |

- Lát A–D, E1 và H2 gom ở **`int/d6`**; lát khác gom ở `int/d6-dev`. Không lát nào vào `dev` trước khi được review (PLAN-D6 mục 1).
- `int/d6` vào `dev` rồi `main` **cùng lúc** nhánh FE đã đổi. Danh sách màn FE: [FE-HANDOFF.md](FE-HANDOFF.md).
- **Thứ tự làm:** bảng ở PLAN-D6 mục 1a. Không có hạn cứng (`D25-30`); lát nào vướng thì điều phối báo Owner ngay kèm phần còn thiếu.
- Trước khi giao: chạy lại các lệnh tra ở PLAN mục 0 trên `dev` mới, sửa SPEC chỗ lệch, rồi chạy EGM theo `AGENTS.md` §4.

## 10. Câu còn mở cho Owner

1. Đã chốt (`D24-48`): BE làm xong trước, rồi điều phối cập nhật mô tả API và giao [FE-HANDOFF.md](FE-HANDOFF.md) cho ba bạn FE. Trong lúc FE đổi màn, lát A–D nằm ở `int/d6`, chưa vào `dev`.
2. Không còn câu mở ở các lát E–L.
