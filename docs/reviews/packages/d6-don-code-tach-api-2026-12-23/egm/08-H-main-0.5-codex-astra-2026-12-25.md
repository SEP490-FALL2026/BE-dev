# Báo cáo EGM — lát H

**Kết luận: CHƯA SẴN SÀNG giao coder AI.**

Đã soát SPEC-D6-H **0.5** và phần H của PLAN-D6-HIJKL **0.6** trên worktree hiện tại. Đã xác nhận `src/`, `prisma/`, `test/` không có diff với `origin/dev` `f40d30661`. Riêng H2 đối chiếu thêm `origin/feat/ai-g4-fix` tại `f1254e6fb`.

Có **19 phát hiện**, gồm **6 Critical, 13 Required**. Ba lỗi đáng chú ý nhất là cờ mới có thể làm hỏng giao dịch ký hóa đơn, migration H4 chưa đủ để gắn tệp và đường gửi lại Request bỏ qua luật H3.

Quy ước trong báo cáo:

- **SPEC** là [SPEC-D6-H.md](docs/reviews/packages/d6-don-code-tach-api-2026-12-23/SPEC-D6-H.md).
- **PLAN** là [PLAN-D6-HIJKL.md](docs/reviews/packages/d6-don-code-tach-api-2026-12-23/PLAN-D6-HIJKL.md).
- Đường dẫn mã nguồn được rút gọn từ `src/modules/`. Bằng chứng ghi **G4** lấy từ nhánh AI nói trên.
- Các đoạn **Chữ thay** là đề xuất sửa tài liệu, chưa phải quyết định nghiệp vụ đã được phê duyệt.

---

# 1. Vai EGM Design — soát thiết kế

## D-01 · Critical — H2 chưa có đường truyền kết quả AI tới preview và lúc nộp

**Vị trí:** SPEC:24–32, PLAN:25,40–41.

IT tải hóa đơn Figma lên, AI đọc được tên, sau đó mở preview của thuê bao Canva. Preview hiện không nhận `documentIds` hay `readingId`. Service lập phương án hóa đơn chỉ có dữ liệu người dùng nhập và đích liên kết. Làm đúng PLAN vẫn thiếu dữ liệu để gọi `sellerNameMatches`.

Ngoài ra, nếu chỉ nhận tên hoặc cờ do FE gửi, IT có thể bỏ trường đó khi nộp.

**Bằng chứng**

- `requests/purchase-invoice/purchase-invoice.dto.ts:116–130` — preview không nhận tệp, submit và resubmit có 1–20 tệp.
- `purchase-invoice-submission.service.ts:49–53,101–118` — preview và nộp cùng đi qua `plans.plan`.
- `ai-assist/invocation/invoice-reading.repo.ts:104–119` (G4) — đã có `completedByDocumentIds`.
- `catalog/public/catalog.api.ts:363` — đã có `getVendorName`.
- `docs/decisions/0019-module-tiers-and-public-api.md:23,34,117` — `requests` không được gọi ngược trực tiếp lên `ai-assist`.

**Chữ thay đề xuất**

> Preview nhận thêm `documentIds?` của các tệp `PURCHASE_DOCUMENT` do chính người gọi tải lên. Submit và resubmit dùng danh sách tệp thực tế của lần nộp. BE tự tra kết quả AI đã hoàn tất, kiểm quyền trên tệp và tính lại cờ trong giao dịch nộp. Không nhận tên người bán hoặc cờ từ client. `requests/public/` khai báo extension point đọc tên, `ai-assist` đăng ký listener. Lấy tên nhà cung cấp bằng `CatalogApi.getVendorName(facts.vendorId, tx)`. Không có kết quả hợp lệ thì không cảnh báo.

Cần ghi tiếp quy tắc chọn kết quả khi nhiều tệp, nhiều provider hoặc AI hoàn tất sau lúc nộp. Hiện chưa có quy tắc để coder thực hiện nhất quán.

## D-02 · Required — H2 chưa chốt nơi lưu tên, thời điểm cố định cờ và cách hiển thị

**Vị trí:** SPEC:28–34, PLAN:11,25.

Một hóa đơn đã nộp có cờ, sau đó nhà cung cấp được đổi tên hoặc kết quả AI thay đổi. Nếu Finance xem bằng cách tính lại từ dữ liệu hiện tại, tên hiển thị có thể không giải thích được cờ đã lưu. PLAN chỉ khai migration H4.

**Bằng chứng**

- `prisma/models/requests.prisma:1051` — `flags` là `String[]`, không có trường tên người bán tương ứng.
- `purchase-invoice.mapper.ts:31,64–70,201` — các đường trả cờ.
- `prisma/migrations/20261203000200_w3_license_lots/migration.sql:670–697` — trigger `purchase_invoices_guard` bảo vệ `flags` và nội dung hóa đơn.
- `ai-assist/invocation/invoice-reading.repo.ts:80–88` (G4) — bản đọc đã hoàn tất vẫn có đường cập nhật `fields`.

**Chữ thay đề xuất**

> Lưu tên người bán đã kiểm nguyên văn trong kết quả đọc AI. Khi nộp, cố định tên dùng để cảnh báo cùng cờ trên hóa đơn. Preview và chi tiết trả `sellerName: string | null`. Nếu thêm cột `purchase_invoices.seller_name`, khai migration H2, cập nhật Prisma, repo và cả hai vế so sánh của `purchase_invoices_guard`. Hóa đơn cũ trả `null`. Resubmit tính riêng theo tệp mới.

Đây là phương án lưu đề xuất. Tài liệu cần chọn rõ trước khi giao.

## D-03 · Critical — H3 dùng cùng một nhánh từ chối cho preview và submit sẽ sai hợp đồng

**Vị trí:** SPEC:40, PLAN:43–44,52.

Nếu coder thêm `throw AccessRequestPlanNotOfferedError` ngay sau `APPLICATION_RETIRED`, preview cũng ném lỗi. Nó không thể trả `canSubmit = false`.

`continuesHeldGrant` chỉ phân biệt gia hạn với các trường hợp còn lại. Nó chưa phân biệt xem trước với gửi thật.

**Bằng chứng**

- `requests/access-request/request-facts.service.ts:162–179` — kiểm tra target và ném lỗi.
- `requests/request-submission/request-preview.service.ts:54–64,86,127,163–173` — cần kết quả assessment để dựng preview.
- `requests/group-request-submission/group-submission-facts.service.ts:114–145` — đường kiểm nhóm và gửi nhóm dùng chung assessment.
- `test/integration/requests/mobile-employee-requests.integration-spec.ts:261,285` — preview thành công trả HTTP 200.

**Chữ thay đề xuất**

> Trong `assess`, xác định `planNotOffered` từ target K1/12 và `continuesHeldGrant`, ngay sau kiểm ứng dụng đã nghỉ. Đường xem trước tiếp tục dựng assessment và buộc `canSubmit = false`. Đường ghi từ chối bằng lỗi miền trước kiểm thời hạn và trước ghi dữ liệu. Ghi rõ cách trả kết quả của `group-requests/check` và đường gửi nhóm. Không dùng `throw` chung làm mất response preview.

## D-04 · Required — H1 có thể mất tác vụ vĩnh viễn khi sửa giá lô từ 0 thành dương

**Vị trí:** SPEC:15–19, PLAN:33–38.

Lô chưa dùng có tác vụ mở. IT sửa giá thành 0, lượt quét đóng `ENDED`. Sau đó IT sửa lại giá mua thành 1.000.000 đồng. Danh sách sẽ hiện thiếu hóa đơn nhưng không mở được tác vụ.

**Bằng chứng**

- `catalog/license-lot/license-lot.service.ts:59–67,117–125` và `license-lot.policy.ts:51–58` — lô chưa có lịch sử sử dụng, chưa chốt giá thực tế vẫn được sửa giá.
- `requests/invoice-task/invoice-task.policy.ts:16–22` — chỉ mở lại `DONE/INVOICED`.
- `invoice-task.repo.ts:61,80,98–101` — `ENDED` không thuộc tập xét lại, insert trùng bị bỏ qua.
- `prisma/migrations/20261227000200_invoice_tasks/migration.sql:21` — unique theo loại, mã đối tượng và ngày trả.

**Chữ thay đề xuất**

> Khi một lô trong cửa sổ 12 tháng chuyển từ giá 0 sang giá dương và đang `UNPAID`, nếu đã có tác vụ `DONE/ENDED` cùng khóa thì mở lại chính tác vụ đó. Giới hạn ngoại lệ cho `LICENSE_LOT`. Giữ nguyên luật `ENDED` của thuê bao và Request. Thêm ca giá dương → 0 → giá dương, kiểm danh sách và tác vụ sau mỗi lượt quét.

## D-05 · Required — H4 chưa thiết kế đủ quyền đọc chứng từ

**Vị trí:** SPEC:45, PLAN:27,53.

Finance đóng phiếu và nhìn thấy thông tin hai tệp trong chi tiết nhưng gọi API lấy liên kết tải lại nhận 403. Nếu coder mở role ở controller mà không đăng ký reader thì lại nhận 404.

**Bằng chứng**

- `catalog/contract/evidence/evidence-files.controller.ts:45,68` — chỉ có `IT_ADMIN`, `SUPER_ADMIN`.
- `catalog/contract/evidence/contract-evidence-query.service.ts:15–28` — bắt buộc tìm được reader phù hợp.
- `requests/invoice-discrepancy-queue/invoice-discrepancy-query.service.ts:54–63,73–83`.
- `requests/invoice-discrepancy/invoice-discrepancy.repo.ts:36–46,136–138` — IT được đọc theo người nộp hoặc phòng của Request.

**Chữ thay đề xuất**

> Thêm `FINANCE` vào hai endpoint danh sách và cấp link bằng chứng. Đăng ký `InvoiceDiscrepancyEvidenceReadListener` qua `EvidenceReadAccess`, dùng chung scope và `readableBy` của phiếu. Finance đọc mọi phiếu, IT đọc đúng phiếu thuộc phạm vi, các vai khác không được đọc chứng từ phiếu. Không mở quyền Finance cho owner khác. Kiểm cả danh sách tệp và cấp link.

---

# 2. Vai EGM Codebase Details — đối chiếu mã thật

## C-01 · Critical — H2 bỏ sót schema đối soát, có thể làm giao dịch ký rollback

**Vị trí:** SPEC:30–32, PLAN:25.

Chỉ thêm `SELLER_NAME_DIFFERS` vào DTO hóa đơn vẫn làm Finance không ký được. Ngay cả hóa đơn chỉ có duy nhất cờ mới cũng có thể thất bại.

**Bằng chứng**

- `requests/public/requests-invoice-reconciliation.types.ts:24` — enum chỉ nhận ba cờ cũ và `.max(3)`. Nhánh G4 vẫn như vậy.
- `requests/public/requests-purchase-invoice-read.api.ts:192` — chuyển nguyên `invoice.flags`.
- `ai-assist/invoice-reconciliation/invoice-reconciliation.service.ts:35–50` — parse snapshot bằng schema trên.
- `requests/purchase-invoice/confirmation/purchase-invoice-confirmation.service.ts:123–131` — lấy snapshot trong giao dịch trước `markConfirmed`.

**Chữ thay đề xuất**

> Cập nhật đồng thời `PurchaseInvoiceFlag`, `flagsOfPurchaseInvoice`, enum và trần trong `purchase-invoice.dto.ts`, cùng `purchaseInvoiceReconciliationSnapshotSchema` trong `requests/public/requests-invoice-reconciliation.types.ts`. Kiểm GET đối soát trước và sau ký, kiểm giao dịch ký thật với cờ mới và snapshot chứa đủ bốn cờ.

## C-02 · Critical — H3 bỏ sót đường gửi lại Request

**Vị trí:** SPEC:40, PLAN:26,52.

Request K1 năm đã được trả về cho người gửi sửa. Người gửi gọi `POST /access-requests/{id}/resubmission`. Bốn nơi gọi `assess` sửa đầy đủ vẫn không chặn được đường này.

**Bằng chứng**

- `requests/request-intake/request-resubmission.service.ts:49–64` — khóa Request, kiểm GH-4, ghi reply rồi mở lại bước duyệt.
- `requests/plan-switch/plan-switch-facts.service.ts:136–147` — GH-4 hiện chỉ kiểm `GRANT`, không kiểm kỳ 12 tháng.
- `requests/access-request/access-request.types.ts:92` — có cả `GRANT`, `GROUP_GRANT`, `RENEWAL`.
- `requests/draft/request-draft-submit.service.ts:43–50` — gửi nháp có đi qua luồng submit tương ứng.

**Chữ thay đề xuất**

> Bổ sung `request-intake/request-resubmission.service.ts`. Sau khóa và kiểm chủ thể, trạng thái, trước `recordReply`, kiểm gói hiện tại của `GRANT` và `GROUP_GRANT` bằng cùng policy K1/12. Không áp dụng cho Request `RENEWAL`. Khi từ chối, không tạo reply, bước duyệt hoặc audit gửi lại. Giữ thứ tự khóa hiện có.

## C-03 · Required — H3 chưa xác định hợp đồng lỗi của phiếu nhiều gói

**Vị trí:** SPEC:40, PLAN:26,52.

Phiếu gồm Figma hợp lệ và K1 năm ở vị trí 2. Nếu thêm lỗi vào tập `ItemRefusalError`, API hiện tại sẽ gom lỗi thành 422. Nếu để lỗi thoát khỏi tập này, API có thể trả 409 cho cả phiếu. Hai cách đều có thể được coder hiểu là làm đúng PLAN.

**Bằng chứng**

- `requests/request-intake/access-request.service.ts:76–103,189–202`.
- `requests/request-ticket-submission/request-ticket-precheck.service.ts:47–63,124–148`.
- `requests/request-ticket/request-ticket.http-errors.ts:25–39` — `REQUEST_TICKET.ITEMS_REFUSED` là 422.
- `request-ticket.dto.spec.ts:114–117` — khóa đúng 20 mã lý do.

**Chữ thay đề xuất**

> Để giữ đúng 409 đã ghi trong SPEC, `AccessRequestPlanNotOfferedError` đi thẳng đến `toAccessRequestApiException`, không gom vào `ItemRefusalError`. Phiếu có ít nhất một gói K1 năm trả 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED`, không ghi bất kỳ dòng nào. Thêm test phiếu có một dòng hợp lệ và một dòng bị chặn.

Nếu muốn giữ cơ chế gom lỗi 422 của phiếu, cần sửa chính SPEC và bổ sung reason vào types, DTO, mapper và test khóa số lượng. Không để coder tự chọn giữa hai hợp đồng.

## C-04 · Critical — Migration H4 thiếu enum owner và hai CHECK

**Vị trí:** SPEC:45, PLAN:11,27,53.

Sau khi thêm `INVOICE_DISCREPANCY_EVIDENCE` vào `DocumentPurpose`, câu UPDATE gắn chứng từ vẫn vi phạm ràng buộc PostgreSQL.

**Bằng chứng**

- `prisma/models/catalog.prisma:425–445` — `DocumentPurpose` và `EvidenceOwnerKind` là hai enum riêng.
- `prisma/migrations/20261222000100_it_evidence_owner/migration.sql:2–19` — ràng buộc cặp owner.
- `prisma/migrations/20261231010400_licensing_role_right_values/migration.sql:1–4` — tiền lệ thêm enum.
- `prisma/migrations/20261231010500_licensing_role_right_flag/migration.sql:99–124` — hai CHECK đang liệt kê mục đích và cặp owner hợp lệ.
- `catalog/contract/document.repo.ts:163` — ghi cả `evidenceOwnerKind` và `evidenceOwnerId`.

**Chữ thay đề xuất**

> H4 có hai migration theo mẫu role-right. Migration thứ nhất thêm `INVOICE_DISCREPANCY_EVIDENCE` vào `DocumentPurpose` và `INVOICE_DISCREPANCY` vào `EvidenceOwnerKind`. Migration kế tiếp dựng lại `document_attachments_evidence_purpose` và `document_attachments_purpose_fits_owner`, bảo toàn mọi giá trị cũ và thêm đúng cặp mới. Giữ CHECK owner đi đôi. Test DB nhận cặp đúng, từ chối cặp sai và vẫn nhận các cặp cũ.

## C-05 · Critical — VD-H4 ghi sai HTTP thành công

**Vị trí:** SPEC:72.

API đóng phiếu hiện trả 201. Làm theo PLAN không có bước thay status nên VD chắc chắn đỏ nếu assert 200.

**Bằng chứng**

- `requests/invoice-discrepancy-queue/invoice-discrepancies.controller.ts:101–106` — `HttpStatus.CREATED`.
- `test/integration/requests/invoice-discrepancy.integration-spec.ts:281–282,344,395,453` — kiểm 201 và trường hợp cạnh tranh `[201, 409]`.

**Chữ thay đề xuất**

> VD-H4 — Finance đóng phiếu với `outcome = EXPLAINED`, lý do hợp lệ, `differenceAmount = { amount: "0" }` và hai chứng từ hợp lệ. POST closure trả **201** `INVOICE_DISCREPANCY.CLOSED`, response có hai chứng từ. GET chi tiết trả **200**, có đúng hai chứng từ đó.

## C-06 · Required — H4 helper không thực thi giới hạn ba tệp

**Vị trí:** PLAN:27,53.

`evidenceDocumentIdsField(..., 3)` vẫn cho bốn UUID hợp lệ đi qua DTO. Con số 3 được đưa vào mô tả Swagger. Ngoài ra helper mô tả bắt buộc 1–3 tệp, trái với yêu cầu tùy chọn.

**Bằng chứng**

- `src/infrastructure/http/dto/evidence-files.dto.ts:4–12` — `.max(20).optional()`.
- `src/core/evidence/evidence-files.policy.ts:11–20` — kiểm `TOO_MANY`, `DUPLICATE`, chuẩn hóa và sắp UUID.
- `catalog/contract/contract-evidence.service.ts:32–67` — `attach` và `attachRequired` có hành vi khác nhau.
- `src/infrastructure/http/errors/evidence-errors.ts:11–14` — mapping 422.
- `invoice-discrepancy.http-errors.ts:18–28` — chưa xử lý lỗi bằng chứng.

**Chữ thay đề xuất**

> Controller truyền `evidenceDocumentIds: body.evidenceDocumentIds ?? []`. Bỏ qua gắn khi rỗng. Khi có tệp, kiểm `assertEvidenceFileList(ids, 3)` và gọi API gắn chứng từ trong transaction. Ánh xạ lỗi qua `toEvidenceApiException`. Bốn UUID hợp lệ trả 422 `EVIDENCE_FILE_INVALID`, `details.problem = TOO_MANY`. DTO và Swagger mô tả đúng 0–3. Không dùng hàm bắt buộc có tệp cho danh sách rỗng.

## C-07 · Required — H1 chuyển nguyên hàm sẽ thiếu giá và có nguy cơ vòng phụ thuộc

**Vị trí:** PLAN:24,33–38,50–51.

`collectUnpaidLotCandidates` đang gọi `source.periodStates`. Nếu chuyển nguyên vào service được `coverage` sử dụng, có thể tạo vòng `coverage → source → missingPeriods → coverage`. Dữ liệu từ `listLotsPurchasedSince` cũng chưa có giá.

**Bằng chứng**

- `requests/invoice-task/invoice-task-sweep.service.ts:116–146`.
- `catalog/public/license-lot.api.ts:78–91` và `catalog/license-lot/license-lot.repo.ts:253–276` — không chọn `unitPriceMinor`.
- `requests/purchase-invoice/period-coverage/purchase-invoice-period-coverage.service.ts:31–40` — đã đọc `findLotsByIds`.
- `catalog/public/license-lot.types.ts:17` — `LicenseLotView` có giá.
- `purchase-invoice-missing-periods-query.service.ts:372–384` — hiện chỉ nhận `existingIds`, `coveredIds`.

**Chữ thay đề xuất**

> `UnpaidLotsService` dùng `LicenseLotApi`, `PurchaseInvoiceCoverageRepo` và API lịch làm việc, không inject `INVOICE_PERIOD_SOURCE` hoặc `PurchaseInvoiceMissingPeriodsQueryService`. Dùng chung phép phân loại từ lot map và covered IDs. Thứ tự là lô không tồn tại → `NOT_OWED`, đã có hóa đơn → `COVERED`, giá 0 → `NOT_OWED`, còn lại → `UNPAID`. Giữ cả coverage theo `licenseLotId` và theo Request. Lọc ngày mua từ `addMonths(today,-12)` đến `today`. Đăng ký provider trong `requests.module.ts`.

## C-08 · Required — H1 thiếu kiểu dữ liệu và trường trả ra API

**Vị trí:** SPEC:11, PLAN:24,50.

Mở rộng `MissingInvoicePeriod.link` trực tiếp làm `RichUnpaidPeriod` nhận cả lô. Khi đó đoạn ánh xạ trong `unpaidPeriods()` không còn bảo đảm chỉ có hai loại và nhánh còn lại đọc `subscriptionId` trên lô.

Response hiện cũng dùng các trường phẳng, không có đối tượng `link`.

**Bằng chứng**

- `purchase-invoice.types.ts:114–127`.
- `purchase-invoice-missing-periods-query.service.ts:49–68,152–164,535–541`.
- `purchase-invoice.dto.ts:252–275`.
- `purchase-invoice.mapper.ts:210–229`.

**Chữ thay đề xuất**

> Tách kiểu link hai loại dùng riêng cho `RichUnpaidPeriod` và `unpaidPeriods()`. Mở rộng kiểu hiển thị `MissingInvoicePeriod` thêm lô. Response tiếp tục dùng `linkKind`, thêm `licenseLotId: uuid | null` trên mọi dòng. Dòng lô có `linkKind = LICENSE_LOT`, `requestId = subscriptionId = null`, `department = null`, `label = NEW_PURCHASE`. Ghi rõ `periodIndex`, `periodCount` của lô và `servicePeriodMonth = YYYY-MM` của ngày mua. Cập nhật mapper, DTO, sort key và fixture.

Giá trị hai trường kỳ của lô còn thiếu trong tài liệu. Đề xuất `periodIndex = null`, `periodCount = null` vì đây là mua lô một lần.

## C-09 · Required — H2 thiếu schema đọc AI và tương thích dữ liệu G4 cũ

**Vị trí:** SPEC:28–29, PLAN:25.

Trên G4, `sellerName` là span do AI trả. Thêm trường vào kết quả mapper mà không thêm vào schema có thể làm mất cả kết quả đọc. Khai trường bắt buộc lại làm bản đọc cũ không hợp lệ.

**Bằng chứng G4**

- `ai-assist/ai-service/ai-contract-v2.types.ts:156–158`.
- `ai-assist/invoice-reading/invoice-span.policy.ts:177–199,291,504–507` — schema strict, kết quả rỗng và mapping.
- `ai-assist/invoice-reading/invoice-reading.types.ts:98–109` — `fieldsOf` trả `null` nếu parse thất bại.
- `ai-assist/invoice-reading/invoice-reading-invocation.service.ts:123–136` — lưu kết quả.
- `ai-assist/invoice-reconciliation/invoice-reconciliation.service.ts:54–70` — cách hiện tại chọn bản đọc và provider.

**Chữ thay đề xuất**

> Thêm `sellerName: fieldSchema.optional()` vào `invoiceFieldsSchema.fields` để đọc được dữ liệu cũ. Cập nhật `emptyInvoice`, `mapInvoice` và schema response liên quan. Chỉ đưa tên đã xác minh nguyên văn vào phép so. Trường thiếu, null, không xác minh được hoặc bản đọc cũ không phát sinh cờ. Test cả đọc lại JSON cũ và lưu–đọc lại JSON mới.

## C-10 · Required — H5 chỉ sai vị trí sửa và chưa bảo toàn giá lịch sử

**Vị trí:** SPEC:51–52, PLAN:28.

`subjectWhere` nằm trong repo, không nằm trong recipient service. `pricesOfMonth` còn có hành vi trả giá hiện tại khi chưa có lịch sử. Truy vấn `DISTINCT ON` chỉ đọc bảng lịch sử sẽ làm mất các dòng này.

**Bằng chứng**

- `requests/invoice-task/invoice-task.repo.ts:32–34,87–91,159–181`.
- `invoice-task-recipient.service.ts:82–90,222–230`.
- `catalog/public/subscription-period.api.ts:33–37`, `subscription-period.types.ts:170–175` — đã có API batch trả người phụ trách.
- `catalog/subscription-line/subscription-line.repo.ts:85–104`.
- `prisma/migrations/20261227000100_subscription_line_prices/migration.sql:10–15` — giá được bằng 0, unique theo dòng và tháng.

**Chữ thay đề xuất**

> `loadContext` gọi `subscriptionPeriods.getPurchaseFacts(subIds, tx)` một lần với tập mã khác nhau, map theo `subscriptionId`, giữ trường hợp owner null hoặc không dùng được. Sửa `subjectWhere` trong `invoice-task.repo.ts`, nhóm theo `subjectKind`, giữ đúng cặp loại–mã và nhánh danh sách rỗng. `pricesOfMonth` lấy lịch sử bằng `DISTINCT ON (line_id)`, điều kiện `effective_month <= đầu tháng`, `ORDER BY line_id, effective_month DESC`. Giữ giá hiện tại khi không có lịch sử, giữ giá 0, truyền `tx`, trả Map rỗng khi đầu vào rỗng.

## C-11 · Required — H5 #19 đã có đường tái hiện tĩnh, tên trường API ghi sai

**Vị trí:** SPEC:53, PLAN:28.

K2 bắt đầu 15/11/2026, xin hai tháng, hợp đồng hết 14/12/2026. Thời hạn thực tế bị cắt còn một tháng nhưng chi phí vẫn tính tháng lịch 11 và 12. `totalMonths = 2`, `termMonths = 2`, điều kiện `<` trả false. Chi tiết vì vậy có thể mất ngày cắt.

**Bằng chứng**

- `src/core/term-limit.ts:190–197,259–263`.
- `requests/access-request/pricing.policy.ts:192–195,227–232`.
- `requests/request-view/request-cost-view.service.ts:82–91` — suy ra ngày cắt từ số tháng tính tiền.
- `pricing-view.service.ts:184` và `access-request.dto.ts:164` — tên trường HTTP là `termCutAt`.
- `test/integration/requests/request-amount-term.integration-spec.ts:238–268`.

**Chữ thay đề xuất**

> #19 bổ sung VD bắt đầu 15/11/2026, xin hai tháng K2, hợp đồng kết thúc 14/12/2026. Preview và chi tiết đều trả `cost.termCutAt = 2026-12-14`, giữ nguyên tiền của hai tháng lịch. Kiểm thêm trường hợp không bị cắt. Không suy ra ngày cắt chỉ từ số tháng tính tiền. Chỉ đóng nợ khi test trên đường chi tiết thật đã xanh.

---

# 3. Vai EGM Implementation Readiness — khả năng giao coder

## I-01 · Required — Hai đột biến có thể sống sót dù test được ghi đầy đủ

**Vị trí:** SPEC:63,66,77,79.

### MUT-H1b

Thêm lô vào `unpaidPeriods()` làm lượt quét xét cùng một lô hai lần. Tuy nhiên, unique index và `ON CONFLICT DO NOTHING` vẫn giữ đúng một tác vụ. VD-H1e hiện chỉ kiểm kết quả cuối.

**Bằng chứng:** `invoice-task-sweep.service.ts:74–83,95–113`, `invoice-task.repo.ts:44–61`, migration `20261227000200_invoice_tasks/migration.sql:21`.

### MUT-H2b

Bỏ chuẩn hóa hậu tố vẫn cho `OpenAI` khớp `OpenAI OpCo, LLC`, bởi `OpenAI` đã là một từ nguyên vẹn nằm trong tên còn lại.

**Bằng chứng:** chính điều kiện chứa theo từ tại SPEC:29 và dữ liệu VD tại SPEC:66.

**Chữ thay đề xuất**

> VD-H1e kiểm thêm `unpaidPeriods()` không có `LICENSE_LOT`, đồng thời spy `insertIfNone` chỉ nhận một lần thử cho khóa lô trong mỗi lượt quét.  
> VD-H2b giữ ca OpenAI hiện tại và thêm `OpenAI Inc.` so với `OpenAI LLC`. Hai tên khớp sau bỏ hậu tố, bỏ bước này thì không còn tên nào chứa trọn tên kia.

## I-02 · Required — VD-H3b và VD-H3c chưa dựng đủ dữ kiện để bắt MUT

**Vị trí:** SPEC:70–71,80–81.

Lan đang giữ quyền chưa đủ để được gửi tiếp tục. Có thể chưa tới cửa sổ gia hạn hoặc đã có yêu cầu khác chờ xử lý.

Với H3c, nếu fixture chỉ đặt `expectedEndDate = 20/12` và `validUntil = null`, đột biến chỉ xét quyền không có ngày kết thúc vẫn bị chặn như bình thường.

**Bằng chứng**

- `renewal-request.service.ts:57–76,83–94`.
- `renewal-request-writer.service.ts:66–76,111`.
- `licensing/assignment/assignment.repo.ts:19–23,426–439` — predicate `HOLDING` dùng `validUntil > day`.
- `catalog/plan/plan.service.ts:336–351`.
- `prisma/migrations/20261203000300_w3_personal_rights_allocations/migration.sql:16–32` — trigger K1 yêu cầu thông tin kỳ cá nhân và ngày neo.

**Chữ thay đề xuất**

> VD-H3b dùng quyền K1 năm cũ đã cấp xong, có ngày kết thúc, nằm trong cửa sổ gửi, chưa có renewal hoặc switch đang chờ, người giữ đủ điều kiện. Gửi 12 tháng, kỳ vọng 201 và `outcome = RENEWAL_REQUESTED`. Thêm ca gửi sau ngày kết thúc đi vào Request mới và bị chặn.  
> VD-H3c cố định hôm nay 10/12/2026, quyền giữ tới hết 20/12 với `validUntil = 2026-12-21`, `failedAt = cancelledAt = null`. Đổi sang K2 với tier hợp lệ. Phải trả 409. Thêm đối chứng `validUntil = today` không bị chặn bởi lỗi này.

## I-03 · Required — PLAN chưa liệt kê những test cũ chắc chắn bị ảnh hưởng

**Vị trí:** PLAN:24–28,52–53.

Có những test đang xác nhận hành vi ngược trực tiếp với H3. Các test khác phụ thuộc chữ ký và mock cũ.

| Phạm vi | Bằng chứng | Tác động |
|---|---|---|
| H1 | `invoice-period-source.service.spec.ts:35–50` | Gọi API sắp bị bỏ |
| H1 | `invoice-task-sweep.service.spec.ts:66,315–332` | Mock danh sách lô và kiểm việc tính ngày tại sweep |
| H1 | `invoice-task-reconcile.service.spec.ts:62–64` | Tham chiếu type của phương thức bị bỏ |
| H1 | `purchase-invoice-missing-periods-states.service.spec.ts:92,176–178` | Mock coverage thiếu dữ kiện giá |
| H2 | `test/http/requests/purchase-invoices.http-spec.ts:172–174` | Đang yêu cầu preview có tệp phải bị 422 |
| H2 | `purchase-invoice-confirmation.http-spec.ts:242–266` | Test GET theo trần ba cờ |
| H3 | `catalog/plan/plan.service.spec.ts:295–309` | Đang cho đổi K1 năm sang K2 khi còn hai quyền |
| H3 | `request-facts-k1-annual.service.spec.ts:80–98` | Đang cho assessment K1 năm mới thành công hoặc xét lỗi thời hạn |
| H3 | `request-facts.service.spec.ts:95–125` | Input thiếu trường bắt buộc mới |
| H3 | `test/integration/requests/request-single-characterization.integration-spec.ts:77–78` | Đang chờ hai mã lỗi thời hạn |
| H3 | `test/integration/requests/request-ticket-submit.integration-spec.ts:299–305,321–325` | Đang chờ 422 hoặc 201 với K1 năm |
| H3 | `test/integration/personnel/transfer-money-back.integration-spec.ts:285–292` | Dựng quyền lịch sử bằng cách gửi Request năm mới |
| H4 | `test/integration/requests/invoice-discrepancy.integration-spec.ts:344,395` | Khóa status đóng phiếu và hai lần đóng đồng thời |
| H5 | `invoice-task-recipient.service.spec.ts:38,75` | Mock API tra từng thuê bao |
| H5 | `subscription-line.repo.spec.ts:7–38` | Mock và assert `subscriptionLinePrice.findMany` |

**Chữ thay đề xuất**

> Bổ sung danh sách test ảnh hưởng trên vào từng task. Các test nghiệp vụ lịch sử K1 tiếp tục kiểm quyền năm cũ bằng fixture lịch sử hợp lệ, không tạo quyền qua API Request mới. Giữ các test luật thời hạn K1 năm trên đường renewal. Thay kỳ vọng cũ trái với H3 bằng test mới có dẫn chiếu quyết định và ghi lý do. Chuyển test tính hạn lô sang service dùng chung. Giữ test SQL thật cho `DISTINCT ON`.

## I-04 · Required — Các test H1 và H2 thiếu dữ kiện đầu vào quan trọng

**Vị trí:** SPEC:59–68.

- H1f chưa chỉ rõ ngày mua, giá, trạng thái hóa đơn, người thực sự được phân công và thời điểm chạy sweep.
- H2 chưa có bước tạo bản đọc AI, gắn tệp, nộp và ký.
- H2d chưa xác định đây là test HTTP dùng mock hay test nghiệp vụ tính đủ bốn cờ.

**Bằng chứng**

- `prisma/migrations/20261203000200_w3_license_lots/migration.sql:60–68,559–578` — ràng buộc K4, binding và workspace.
- `invoice-task-recipient.service.ts:137–157` — người chính hoặc người thay tạm dùng được.
- `purchase-invoice-decisions.controller.ts:112–142` — xác nhận có kiểm người ký và OTP.
- `purchase-invoice-plan.service.ts:415–436` — cờ cũ được tính từ nhiều nguồn khác nhau.

**Chữ thay đề xuất**

> VD-H1f kế thừa ngày mua, giá và lịch của H1. Dùng lô K4 `ACCOUNT`, purpose `REQUEST`, Request phòng KD hợp lệ, Chi là IT chính dùng được, An không phụ trách phòng đó. Chạy sweep trước khi kiểm người nhận.  
> VD-H2 tạo bản đọc `COMPLETED` chứa span `Figma, Inc.` xuất hiện trong `sourceText`, preview đúng tệp, sửa tay các trường cho phép, submit cùng tệp và Finance khác người nộp ký theo luồng xác nhận hiện hành. Kiểm cờ và tên không mất.  
> VD-H2d là test HTTP hợp đồng với service trả bốn cờ xác định trước. Không dùng kết quả test này để chứng minh thuật toán thực tế sinh đủ bốn cờ.

## I-05 · Required — PLAN chưa đủ ranh giới tệp và phương án vượt gate

**Vị trí:** PLAN:5,18,24–28,40,50–53.

Đã đếm tệp TypeScript trực tiếp trong các thư mục liên quan và rà constructor. Số dòng dưới đây là đếm tĩnh sau khi loại dòng trống và comment.

| Tệp hoặc thư mục | Hiện trạng | Rủi ro |
|---|---:|---|
| `requests/purchase-invoice/` | 25/25 tệp | Không thêm tệp trực tiếp |
| `catalog/public/` | 25/25 | Sửa entry hiện có hoặc đặt đúng cấu trúc con |
| `catalog/contract/` | 25/25 | Không thêm service trực tiếp |
| `requests/group-request/` | 25/25 | Không thêm tệp trực tiếp |
| `ai-assist/invoice-reading/` G4 | 24/25 | Chỉ còn một vị trí trực tiếp |
| `purchase-invoice-missing-periods-query.service.ts` | 477/500, 8/8 tham số | H1 cần kiểm cả hai trần |
| `purchase-invoice-plan.service.ts` | 468/500, 8/8 | H2 không thể thêm dependency thứ chín |
| `invoice-span.policy.ts` G4 | 497/500 | H2 gần như hết chỗ |
| `invoice-discrepancy-closure.service.ts` | 8/8 tham số | H4 không thể thêm `CatalogApi` trực tiếp vào constructor hiện tại |
| `request-resubmission.service.ts` | 8/8 | H3 cần tái sử dụng hoặc tách dependency |
| `request-preview.service.ts` | 8/8 | H3 không thêm dependency trực tiếp |

**Bằng chứng:** `docs/rules/module-structure.md:66–71,249–252,267–273`, `test/gates/module-layout.gate-spec.ts:26,116–125`, `.dependency-cruiser.cjs:108–125`.

Tên `seller-name/seller-name.policy.ts` còn không khớp regex entry của nhóm. Regex yêu cầu phần tiền tố trước `-seller-name`.

**Chữ thay đề xuất**

> Đổi entry H2 thành `purchase-invoice/seller-name/purchase-invoice-seller-name.policy.ts`. H1 chỉ truy cập `unpaid-lots.service.ts` từ bên trong `period-coverage`, bên ngoài đi qua `purchase-invoice-period-coverage.service.ts`. Tách logic xác minh seller khỏi `invoice-span.policy.ts` trước khi vượt 500 dòng. H4 gom phần ghi bằng chứng vào dependency phù hợp hoặc dùng property injection theo mẫu đã có trong `PurchaseInvoiceSubmissionService`. Liệt kê rõ Create/Modify cho source, provider, listener, migration, DTO, mapper, test và fixture. Không thêm suppression.

---

# 4. Kiểm thứ tự khóa, trigger và CHECK

| Luồng | Đối chiếu mã thật | Yêu cầu giữ |
|---|---|---|
| H1 mở tác vụ | `invoice-task-sweep.service.ts:150–168`, `invoice-task.repo.ts:44–61` | Kiểm lại `periodStates` trong transaction trước insert. Giữ unique và cơ chế chống mở trùng |
| H1 đối soát | `invoice-task-reconcile.service.ts:41–59,85–108` | Dùng cùng phân loại trạng thái khi nộp, trả hóa đơn và chạy sweep |
| H1 lô | Migration `20261203000200_w3_license_lots:60–68,559–611` | Giá 0 hợp lệ. Lô Request bắt buộc có Request và binding phù hợp. Không đổi nguồn gốc lô để dựng fixture |
| H2 lưu và ký | `purchase-invoice-submission.service.ts:108–148`, `purchase-invoice-confirmation.service.ts:62–75,118–133` | Tính cờ trước insert. Giữ khóa hóa đơn và challenge khi ký. Không cập nhật lại cờ sau khi ký |
| H2 bản đọc AI | `invoice-reading.repo.ts:44–45,104–119` G4 | Phân biệt khóa advisory của luồng AI với đọc dữ liệu đã hoàn tất. Không tự thêm khóa ngược thứ tự |
| H3 đổi gói | `plan.service.ts:241–271,317–350`, `plan.repo.ts:128–136` | Giữ khóa plan trước kiểm occupancy. Khi khóa nhiều plan, giữ thứ tự ID tăng |
| H3 quyền đang chạy | `assignment.repo.ts:19–23,426–439` | Dùng `HOLDING(day)`, giữ cả quyền có `validUntil` trong tương lai |
| H4 đóng phiếu | `invoice-discrepancy-closure.service.ts:49–76`, `invoice-discrepancy.repo.ts:77–83` | Khóa phiếu → kiểm trạng thái → `markClosed` → khóa và gắn tệp theo UUID tăng → xử lý phần còn lại cùng transaction |
| H4 bất biến | Migration `20261113004530_rc1_invoice_discrepancy_cases:24–31,43–65` | Không UPDATE lần hai vào phiếu đã đóng. Lưu quan hệ ở `document_attachments` |
| H5 lịch sử giá | Migration `20261227000100_subscription_line_prices:10–15` | Đầu tháng, giá không âm, unique `(line_id,effective_month)` |

Với H4, cần thêm test hai giao dịch cùng tranh một chứng từ trên hai phiếu khác nhau. Giao dịch thua phải rollback toàn bộ việc đóng phiếu, không để lại audit hoặc referral dở dang.

---

# 5. Ma trận từng VD

Đánh giá dưới đây là kết quả đối chiếu tĩnh giữa dữ kiện, thiết kế và mã hiện tại.

| VD | Dựng được? | Làm đúng PLAN có ra cột Thì? | HTTP và điểm cần sửa |
|---|---|---|---|
| H1 | Có | Có điều kiện | GET 200. Ghi năm 2026, lịch không nghỉ, cô lập các khoản thiếu khác. Hạn 06/11 đúng |
| H1b | Có | Có | GET 200. Dùng hóa đơn `SUBMITTED`, coverage đã loại `RETURNED` |
| H1c | Có | Có điều kiện | GET 200 cả hai người. Kiểm Bình không phải người nhận hợp lệ |
| H1d | Có | Có điều kiện | DB cho giá 0. Phải bổ sung dữ liệu giá vào hàm phân loại. Kiểm `DONE/ENDED` |
| H1e | Có | Có | GET 200. Một tác vụ và đúng hạn chưa chứng minh chỉ xét một lần |
| H1f | Thiếu dữ kiện | Chưa chắc | GET 200. Cần lô `REQUEST`, binding `ACCOUNT`, hai phạm vi IT độc lập, chạy sweep |
| H2 | Thiếu đường dữ liệu | Không | Preview 200, nộp 201, ký 201. Vướng D-01, C-01 |
| H2b | Có | Có | Unit đúng kỳ vọng, dữ kiện chưa bắt MUT-H2b |
| H2c | Có | Có điều kiện | `sellerNameMatches(string,string)` không nhận null. Test ở bước trước khi gọi hàm so |
| H2d | Có với mock | Có điều kiện | Preview 200. Phải cập nhật enum, max và kiểm serialization |
| H3 | Có bằng fixture lịch sử | Có điều kiện | 409 `ACCESS_REQUEST.PLAN_NOT_OFFERED`. Không tạo K1 năm qua API mới |
| H3b | Thiếu dữ kiện | Chưa chắc | 201 `RENEWAL_REQUESTED` khi đúng cửa sổ và đủ điều kiện |
| H3c | Có | Có điều kiện | 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`. Cần `validUntil` thực trong tương lai |
| H4 | Có sau migration đầy đủ | **Không** | POST **201**, GET 200. Bốn tệp hợp lệ phải có mapping 422 |

---

# 6. Ma trận từng MUT

| MUT | Test được ghi | Bắt được? | Lý do |
|---|---|---|---|
| H1 — bỏ lọc IT | H1c | Có | Bình sẽ thấy lô |
| H1 — luôn dùng IT trên lô | H1f | Có điều kiện | Phải dựng An và Chi khác phạm vi, kiểm cả tác vụ |
| H1 — bỏ quá hạn | H1 | Có | Ngày 06/11 sẽ xuất hiện dòng sai |
| H1b — thêm lô vào `unpaidPeriods` | H1e | **Không** | Unique và `ON CONFLICT DO NOTHING` che việc xét hai lần |
| H1b — không bỏ lô giá 0 | H1d | Chưa chắc | Tác vụ đã tồn tại và kiểm lại trong `openOne` có thể che lỗi lọc ứng viên. Thêm assert `unpaidLots()` loại lô giá 0 |
| H2 — cờ chặn nộp | H2 | Có điều kiện | Phải thực sự gọi submit và confirmation, không dừng tại preview |
| H2b — bỏ chuẩn hóa hậu tố | H2b | **Không** | `OpenAI` vẫn khớp theo điều kiện chứa nguyên từ |
| H3 — chặn cả tiếp tục dùng | H3b | Có điều kiện | Fixture phải thực sự vào `RenewalRequestWriter.renew` |
| H3b — chỉ xét quyền không có ngày kết thúc | H3c | Chưa chắc | Phải có `validUntil` khác null và lớn hơn hôm nay |

---

# 7. Kết luận giao việc

| Phần | Mức sẵn sàng | Việc cần đóng trước |
|---|---|---|
| H1 | Chưa đạt | Phân loại giá, vòng phụ thuộc, hợp đồng dòng lô, mở lại tác vụ, MUT |
| H2 | **Chặn giao** | Đường dữ liệu AI, lưu tên, schema đối soát, tương thích G4 |
| H3 | **Chặn giao** | Preview, gửi lại, hợp đồng phiếu nhiều gói, test cũ |
| H4 | **Chặn giao** | Hai enum, hai CHECK, quyền đọc, mapping lỗi, sửa VD 201 |
| H5 | Chưa đạt | Repo chứa `subjectWhere`, fallback giá lịch sử, tái hiện #19 |

**Đề nghị chưa giao nguyên gói H cho coder AI.** Cần sửa SPEC và PLAN trước, ưu tiên D-01, D-03, C-01, C-02, C-04 và C-05. Các phần còn lại có thể hoàn thiện ngay trong cùng lượt sửa tài liệu.

**Phần chưa kiểm:** Không chạy test, lint, architecture gate, mutation, migration hoặc PostgreSQL thực. Chưa xác minh trạng thái merge tương lai của F và G4. Số dòng là kiểm đếm tĩnh, chưa phải kết quả ESLint.

Không sửa tệp, không commit, không gọi mạng, không đọc `.env`.