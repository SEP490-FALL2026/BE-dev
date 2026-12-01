# Cách dùng các tính năng AI (dành cho Owner và nhóm FE)

Nguồn: code nhánh `int/redesign-w8` (module `src/modules/ai-assist`, `src/modules/requests`, `openapi.json`), QĐ-102, QĐ-115ae…115al, QĐ-116a/g, QĐ-117d, QĐ-118a/b. Đường dẫn bên dưới tính từ gốc repo BE. Tiền tố API là `/api/v1`. Mọi response thành công có dạng `{ success, message, messageText, data }`.

Nguyên tắc chung: **AI không bao giờ quyết định.** Nó chỉ gợi ý (thẻ đánh giá), điền sẵn (đọc PDF) hoặc hiển thị số đọc từ tệp (phiếu đối chiếu). Người dùng vẫn bấm duyệt, từ chối, nộp hóa đơn và xác nhận.

## 1. Tóm tắt

| # | Tính năng | Vai dùng | Màn và thời điểm | Cách chạy | Công tắc |
| --- | --- | --- | --- | --- | --- |
| 1 | Thẻ đánh giá hồ sơ duyệt và hàng chờ theo mức | Trưởng phòng (bước `1.2`), Người duyệt chi (bước `1.7`) | Danh sách chờ duyệt và màn quyết một Request hoặc phiếu | Tự động nền, FE chỉ GET và poll | `AI_ENABLED` + `AI_APPROVER_ASSIST_ENABLED` (phần luật luôn chạy) |
| 2 | Đối chiếu chính sách khi duyệt (câu `1.2-08`, `1.7-08`) | Trưởng phòng, Người duyệt chi | Lúc bấm duyệt | **Không phải AI**: luật tất định, chạy cả khi AI tắt | Không có |
| 3 | Đọc PDF hóa đơn (F4) | IT Admin | Form khai hóa đơn mua | IT Admin bấm, FE gọi API rồi poll | `AI_ENABLED` + `AI_INVOICE_READING_ENABLED` |
| 4 | Phiếu đối chiếu hóa đơn (F5), cột "Tệp ghi" | Finance | Màn đối soát và xác nhận hóa đơn | GET, BE tự lấy bản đọc F4 | `AI_ENABLED` + `AI_FINANCE_RECONCILIATION_ENABLED` |
| 5 | Đọc nội dung một lần gọi AI | Super Admin | Kiểm toán | GET theo id lần gọi | Không có |
| 6 | Công tắc và chế độ AI | Super Admin | Màn tham số vận hành | `PUT /operating-parameters/{key}` | Chính nó |

Nhân viên thường, Finance (ngoài mục 4) và IT Admin (ngoài mục 3) **không có** tính năng AI nào khác. Bốn thứ trông giống AI nhưng không thuộc phần này: collector usage công cụ AI (`aiUsageBatchCreate`, `aiToolStatusSnapshotCreate`, xem `docs/guides/ai-tools.md`), tóm tắt hàng đợi cũ (đã gỡ, 404), `US-15-06` diễn giải báo cáo (hoãn, QĐ-115ae) và gợi ý nhà cung cấp (đã loại, QĐ-69b).

## 2. Cách dùng từng tính năng

### 2.1 Thẻ đánh giá hồ sơ duyệt

**Tự động hay gọi API?** Cả hai nửa. Phần **luật** (mức, điểm vướng, căn cứ, x/y câu đối chiếu) BE tính ngay mỗi lần GET, không cần model. Phần **model** (đọc lý do, câu hỏi gợi ý) chạy nền: vòng việc trong tiến trình API quét bước đang mở mỗi 30 giây (`decision-analysis-model/analysis-run.job.ts:29`, `analysis-work.service.ts` `scan`) và GET cũng tự xếp việc rồi đánh thức vòng (`analysis-model-view.service.ts:158,207`). FE không có route "tạo phân tích".

**Người dùng có phải nhập dữ liệu không?** Không. BE tự gom căn cứ qua facade Requests, Licensing, Budgets, chỉ trong phạm vi vai người giữ bước (`facts/analysis-facts.service.ts`, `facts/analysis-visibility.policy.ts`). Model chỉ đọc lý do và căn cứ đã lọc, không viết số (QĐ-115af).

**Chuỗi gọi của FE:**

1. `decisionAnalysisList` `GET /decision-analyses?level=ASK_MORE,CONSIDER&page=1&pageSize=20` (tối đa 20 dòng/trang, lọc theo mức xét trên tối đa 200 bước đầu, `truncated=true` nếu cắt; `decision-analysis.service.ts:20`). Không có hàng thì người gọi không giữ bước nào.
2. Mở một dòng: `accessRequestDecisionAnalysisGet` `GET /access-requests/{id}/decision-analysis` (Request nhóm thêm `?employeeId=`, thiếu thì 422 `DECISION_ANALYSIS.EMPLOYEE_REQUIRED`) hoặc `requestTicketDecisionAnalysisGet` `GET /request-tickets/{id}/decision-analysis` cho phiếu nhiều mục.
3. Nếu `modelStatus = PENDING`: poll cùng route, 3 giây/lần trong 2 phút đầu rồi 15 giây/lần, dừng khi khác `PENDING` hoặc sau 15 phút (khuyến nghị trong `Docs/.../reference/ai-assist.md`; BE không gửi `Retry-After` cho route này).
4. Tùy chọn: `accessRequestDecisionAnalysisFeedback` `POST /access-requests/{id}/decision-analysis/feedback`.
5. Khi quyết định: `accessRequestNeedDecide`, `spendApprovalDecide`, `accessRequestLineNeedDecide`, `spendApprovalLineDecide`, `spendBatchDecide`, `requestTicketNeedDecide`, `requestTicketSpendDecide` có thể gửi thêm `analysisId` (uuid, tùy chọn) để ghi thẻ nào người duyệt đã xem (`access-request.dto.ts:68`, `spend-approval.dto.ts`). Không gửi cũng không sao, nút quyết định không bao giờ bị khóa vì thẻ.

Response mẫu (rút gọn, dữ liệu giả), lần đầu còn `PENDING`:

```json
{
  "success": true, "message": "DECISION_ANALYSIS.FOUND", "messageText": null,
  "data": { "analysis": {
    "analysisId": "3f1c0c52-0a36-4d0e-9d6e-7f6f3b2f1a01", "invocationId": null,
    "level": "CONSIDER", "levelLabel": "Cần cân nhắc",
    "modelStatus": "PENDING", "simulated": false, "provisional": true,
    "sourcesChecked": { "done": 4, "total": 4 }, "policyPassed": { "passed": 0, "total": 1 },
    "requestId": "a1d2…", "stepId": "b7e9…", "stepKind": "NEED",
    "policyChecks": [ { "questionCode": "1.2-08", "result": "FAIL", "factCode": "SAME_GROUP_HELD" } ],
    "findings": [ { "code": "DUP_HELD", "level": "CONSIDER", "confidence": "HIGH",
      "sentence": "Người xin đang giữ Figma Pro cùng nhóm chức năng.", "factCode": "SAME_GROUP_HELD", "aiReading": null } ],
    "facts": [ { "code": "SAME_GROUP_HELD", "label": "Figma Pro", "sourceKind": "requests.policy-cross-check",
      "sourceRoute": null, "computedAt": "2026-12-02T03:10:00.000Z" } ],
    "questions": [ { "findingCode": "DUP_HELD", "text": "Công cụ này đáp ứng công việc cụ thể nào?", "byModel": false } ]
  } }
}
```

Khi `DONE`: `findings[].aiReading` có `relation` và `quote` (trích nguyên văn lý do), `questions[].byModel = true`, `provisional = false`. Model chỉ làm mức **nặng lên**, không hạ (`analysis-postcheck.policy.ts`). Ba mức: `NO_ISSUE_FOUND`, `CONSIDER`, `ASK_MORE`; không có mức "khuyến nghị duyệt/từ chối". `levelLabel` và câu `sentence` theo `Accept-Language`.

Feedback (`201`): `{ "verdict": "USEFUL", "findingCode": "DUP_HELD", "note": "Đúng, đã hỏi lại người xin" }` (đúng một trong `findingCode` hoặc `factCode`, `verdict` là `USEFUL` hoặc `WRONG`) trả `{ "feedbackId": "…" }`. Ghi bảng `decision_analysis_feedback` và Audit `AI_FEEDBACK.RECORDED`.

**Lỗi:** 403 `DECISION_ANALYSIS.NOT_STEP_HOLDER` (không giữ bước mở), 404 `DECISION_ANALYSIS.NOT_FOUND`, 422 `DECISION_ANALYSIS.EMPLOYEE_REQUIRED` hoặc `VALIDATION_ERROR` (gửi `employeeId` cho Request một người). AI tắt không phải lỗi: `modelStatus = OFF`, `analysisId = null`, phần luật vẫn đủ. Model lỗi: `modelStatus = FAILED`, giữ mức tạm. 503 chung chỉ khi hạ tầng (DB) hỏng. Mã `DECISION_ANALYSIS.*`, `AI.*`, `INVOICE_READING.*` hiện chưa có câu vi/en từ BE (`error.message` tiếng Anh), FE dùng catalogue lỗi.

### 2.2 Đối chiếu chính sách khi duyệt (không phải AI)

Chỉ chạy khi chính sách đang áp (`POL-MF1`) có câu `1.2-08` hoặc `1.7-08` (`policies/checklist/cross-check-items.policy.ts:2-4`). Luật tất định so Request với quyền người thụ hưởng đang giữ cùng nhóm chức năng (`requests/policy-cross-check/policy-cross-check.service.ts`).

Chuỗi gọi: FE lấy checklist qua `policyStepGet`, gửi quyết định `APPROVE` với `checklist.answers` có `{ "itemCode": "1.2-08", "answer": "YES" }`. Nếu hệ thống thấy người xin đang giữ gói cùng nhóm, BE **không lưu** và trả `422 POLICY.CROSS_CHECK_UNCONFIRMED`:

```json
{ "success": false, "error": { "code": "POLICY.CROSS_CHECK_UNCONFIRMED", "requestId": "req_x",
  "message": "Cross-check mismatches must be confirmed before approval.",
  "details": { "mismatches": [ { "requestId": "a1d2…", "questionCode": "1.2-08",
    "factCode": "SAME_GROUP_HELD", "heldPlanName": "Figma Pro", "groupName": "Thiết kế" } ] } } }
```

FE hiện cặp lệch cho người duyệt, rồi gửi lại cùng body kèm `"confirmations": [ { "requestId": "a1d2…", "questionCode": "1.2-08", "note": "Cần thêm gói Dev Mode" } ]`. Lần này BE lưu và ghi cờ Audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` (QĐ-115aj). Trả lời "Không" thì không cần xác nhận. Request nhóm có `details.mismatches[].employeeId`. Refuse/Return không bị đối chiếu.

### 2.3 Đọc hóa đơn từ PDF hoặc ảnh (IT Admin)

**Do IT Admin kích hoạt**, không tự chạy. Người dùng **không điền dữ liệu cho AI**: chỉ chọn PDF, PNG hoặc JPEG đã tải lên; BE tự đọc tệp, gửi dịch vụ AI, và FE nhận các ô đã kiểm để **điền sẵn** vào form. IT Admin kiểm lại rồi mới nộp (`purchaseInvoiceSubmit`); hệ thống không tự nộp.

Chuỗi gọi:

1. Tải PDF hoặc ảnh PNG/JPEG: `documentCreate` (`POST /documents`, `purpose = PURCHASE_DOCUMENT`) rồi `PUT` lên `upload.url` rồi `documentComplete` (`POST /documents/{id}/complete`). Giới hạn 5 MiB. Dịch vụ AI đọc tối đa 3 trang PDF hoặc một ảnh tối đa 50 megapixel (ảnh có cạnh dài trên 4000 px, như ảnh chụp điện thoại, được thu nhỏ còn khoảng 3300 px trước khi OCR).
2. `purchaseInvoiceReadingCreate` `POST /purchase-invoice-readings` (vai `IT_ADMIN`, trả **202**):

```json
{ "documentId": "5c3b8a10-7d4f-4b1e-9a3c-0e2f6a7b8c9d", "kind": "SUBSCRIPTION", "subscriptionId": "e41f…" }
```

`kind` là `REQUEST`, `SUBSCRIPTION` hoặc `LICENSE_LOT`; `subscriptionId` tùy chọn, dùng để gợi ý `subscriptionLineId` cho từng dòng (`invoice-reading-run.service.ts:266`). Response: `{ "readingId": "9a7e…", "status": "PENDING" }`. Cùng tệp đã có bản đọc sống thì trả lại bản đó, **không tính lượt** (`invoice-reading.service.ts:62-75`).
3. Poll `purchaseInvoiceReadingGet` `GET /purchase-invoice-readings/{readingId}` 3 giây/lần, tối đa 5 phút, dừng khi `status` khác `PENDING`/`RUNNING`. Trạng thái: `COMPLETED`, `NOT_READABLE` (không trích được chữ), `FAILED` (có `errorCode`).

```json
{ "success": true, "message": "INVOICE_READING.FOUND", "messageText": null,
  "data": { "reading": { "id": "9a7e…", "documentId": "5c3b…", "status": "COMPLETED", "simulated": false, "errorCode": null,
    "textSource": "PDF_TEXT", "result": { "textTruncated": false, "checks": ["TOTAL_MISMATCH"],
      "fields": {
        "vendorInvoiceNumber": { "status": "VERIFIED", "value": "INV-2026-0412" },
        "issuedOn": { "status": "VERIFIED", "value": "2026-11-28" },
        "servicePeriodMonth": { "status": "VERIFIED", "value": "2026-11" },
        "quantity": { "status": "VERIFIED", "value": "12" },
        "unitPriceOriginal": { "status": "NEEDS_CHECK", "value": null },
        "currency": { "status": "VERIFIED", "value": "VND" },
        "netAmount": { "status": "VERIFIED", "value": "3600000" },
        "deductibleTax": { "status": "MANUAL_ONLY", "value": null },
        "nonDeductibleTax": { "status": "MANUAL_ONLY", "value": null },
        "paymentSource": { "status": "MANUAL_ONLY", "value": null } },
      "lines": [] } } } }
```

Với `textSource: "PDF_TEXT"`, FE điền sẵn ô `VERIFIED`. Với `textSource: "OCR"`, FE có thể điền sẵn giá trị `NEEDS_CHECK` và hiện “Đọc từ ảnh — kiểm lại từng ô”. IT Admin kiểm từng giá trị trước khi nộp. Các ô `NOT_FOUND`, `MANUAL_ONLY` cần nhập tay. `checks` (`LINE_AMOUNT_MISMATCH`, `SUBTOTAL_MISMATCH`, `TOTAL_MISMATCH`, `FUTURE_ISSUE_DATE`) là cảnh báo số học BE tự tính. Ô `VERIFIED` nghĩa là cụm chữ model trích **có nguyên văn trong PDF** và BE tự đổi thành số hoặc ngày (`invoice-span.policy.ts:spanToValue`); model không viết số. Tiền chỉ VND tự điền, ngoại tệ là `MANUAL_ONLY` cho `netAmount`.

**Lỗi tạo:** 403 `AI.DISABLED` (công tắc tắt, ẩn nút), 404 `INVOICE_READING.DOCUMENT_NOT_FOUND`, 422 `INVOICE_READING.FILE_TOO_LARGE` (>5 MiB), 429 `AI.RATE_LIMITED`, 503 `AI.PROVIDER_UNAVAILABLE` (chỉ ở `MODEL` khi chưa cấu hình dịch vụ). **Lỗi trong bản đọc** (`errorCode` khi `FAILED`): `AI.PROVIDER_UNAVAILABLE`, `AI.PROVIDER_TIMEOUT`, `AI.QUEUE_EXPIRED` (BE tự thử lại một lần sau 30 giây, `ai-job-queue.types.ts:5-9`), `AI.SOURCE_STALE`, `AI.INTERNAL_ERROR`. Bản `COMPLETED` với `AI.OUTPUT_INVALID` nghĩa là mọi ô `NOT_FOUND`. Mọi trường hợp lỗi: cho nhập tay.

429 mẫu (đợt 8 có `details.retryAfterSeconds` và header `Retry-After`, `invoice-reading.http-errors.ts`, `http-exception.filter.ts:46-54`; tài liệu FE bản cũ ghi là không có):

```json
{ "success": false, "error": { "code": "AI.RATE_LIMITED", "requestId": "req_x",
  "message": "The account has reached its hourly invoice reading limit.", "details": { "retryAfterSeconds": 1840 } } }
```

### 2.4 Phiếu đối chiếu hóa đơn (Finance)

`purchaseInvoiceReconciliationGet` `GET /purchase-invoices/{id}/reconciliation` (vai `FINANCE`). BE tự gom, FE không nhập gì. Bảy hàng cố định (`quantity`, `unitPriceOriginal`, `net`, `deductibleTax`, `nonDeductibleTax`, `issuedOn`, `serviceMonth`), mỗi hàng có `entered` (IT nhập), `approved` (số được duyệt hoặc cam kết), `file` (số đọc từ PDF, `null` nếu không có), `mismatch`, `fileMismatch`; kèm `flags` (`OVER_APPROVED`, `OUTSIDE_TERM`, `NO_EXPECTED_AMOUNT`):

```json
{ "data": { "reconciliation": { "basis": "CURRENT", "flags": ["OVER_APPROVED"], "rows": [
  { "field": "quantity", "entered": 12, "approved": 10, "file": 12, "mismatch": true, "fileMismatch": false },
  { "field": "net", "entered": { "amount": "3600000", "currency": "VND" }, "approved": { "amount": "3000000", "currency": "VND" },
    "file": { "amount": "3600000", "currency": "VND" }, "mismatch": true, "fileMismatch": false } ] } } }
```

Cột `file` lấy từ bản đọc `COMPLETED` của tệp có thứ tự nhỏ nhất; chỉ tô lệch ở ô `VERIFIED`; công tắc `AI_FINANCE_RECONCILIATION_ENABLED` tắt thì `file = null` (`invoice-reconciliation.service.ts:41-65`). `basis = CURRENT` là tính lại lúc xem; sau khi Finance bấm `purchaseInvoiceConfirm` (`POST /purchase-invoices/{id}/confirmation`), phiếu được **đóng băng** và trả `basis = AT_CONFIRMATION`. Ở nhánh này bản đọc `MODEL` được ưu tiên, `SIMULATED` chỉ được lấy khi chế độ hiện tại là `SIMULATED` (`invoice-reading.repo.ts:98-113`; tài liệu FE bản `7deb4c24` ghi "SIMULATED luôn hai cột", đã đổi ở đợt 8).

## 3. Chế độ OFF, SIMULATED, MODEL

| Trạng thái | Điều kiện | Hành vi |
| --- | --- | --- |
| OFF | `AI_ENABLED = OFF` hoặc công tắc tính năng `OFF` (mặc định cả bốn công tắc là `OFF`, `parameter-definitions.policy.ts:438-466`) | Không gọi gì. Thẻ vẫn có phần luật, `modelStatus = OFF`. Đọc PDF trả 403 `AI.DISABLED`. Cột `file` rỗng |
| SIMULATED (mặc định) | công tắc `ON`, `AI_PROVIDER_MODE = SIMULATED` | Không gọi model, BE dựng kết quả mẫu; mọi response có `simulated: true` và FE **luôn hiện nhãn "Giả lập, không phải AI"** (QĐ-102f) |
| MODEL | công tắc `ON`, `AI_PROVIDER_MODE = MODEL`, env `AI_SERVICE_BASE_URL` + `AI_SERVICE_TOKEN` | Gọi dịch vụ AI của nhóm (Qwen trên Modal). Lần đầu có thể chờ tới khoảng 2 phút vì GPU khởi động |

**Cách đổi:** Super Admin gọi `operatingParameterSet` `PUT /operating-parameters/{key}` với `{ "value": "ON", "reason": "Bật AI để thử giao diện" }` (`reason` bắt buộc 1–500 ký tự, có Audit). Khóa: `AI_ENABLED`, `AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED` (giá trị `ON`/`OFF`), `AI_PROVIDER_MODE` (`SIMULATED`/`MODEL`). Env và khởi động: `docs/guides/chay-local.md` mục "Bật AI". Đổi chế độ không soạn lại thẻ cũ; bản phân tích và bản đọc gắn chế độ lúc tạo, đổi mode thì soạn bản mới. `MODEL` lỗi **không** tự chuyển sang giả lập.

**Demo dùng gì:** seed bật bốn công tắc nhưng **không bao giờ ghi `AI_PROVIDER_MODE`**, nên demo chạy `SIMULATED` (`cli/seed/steps/ai-analysis.steps.ts:11-14,87,118`). Seed còn thêm `1.2-08`, `1.7-08` vào `POL-MF1` và bước chỉ chạy khi mode là `SIMULATED`.

**Mô phỏng ở hai tính năng:** thẻ giả lập đánh `NO_TASK` cho lý do ngắn hơn 20 ký tự và trích 60 ký tự đầu của lý do (`ai-service-simulated.policy.ts`). Đọc PDF giả lập **chỉ trả số đúng khi PDF mang dấu hiệu**: tiền tố `SLM-SIM-INVOICE:v1:` rồi `base64url(JSON)` trong Info `Keywords` hoặc nội dung PDF, JSON là `{ "outcome": "OK", "parsed": {…} }`, `{ "outcome": "UNAVAILABLE" }` (bản đọc `FAILED`) hoặc `{ "outcome": "UNREADABLE" }` (`NOT_READABLE`). Không có dấu hiệu thì ra hóa đơn rỗng. Mã hóa/giải mã ở `src/core/simulated-invoice-marker.ts`, seed chèn bằng `withSimInvoiceMarker`. Client `MODEL` bỏ qua dấu hiệu này.

## 4. Lịch sử và lưu trữ

**Có ghi, nhưng chỉ cho kiểm toán, không có màn thống kê theo vai.**

| Nơi | Ghi gì | Ai đọc, đọc bằng gì |
| --- | --- | --- |
| `ai_invocations` | Mỗi lần gọi (kể cả mô phỏng): `feature` (`ACCESS_REQUEST_ANALYSIS`, `PURCHASE_INVOICE_READING`, cũ `ACCESS_REQUEST_QUEUE_SUMMARY`), `actor_app_user_id`, `actor_employee_id`, `status`, `provider_mode`, model/prompt version, token, độ trễ, `error_code`, thời điểm (`prisma/models/ai-assist.prisma`) | **Không có API đọc.** Route danh sách `GET /ai/invocations` đã bị cắt (QĐ-118b). Chỉ truy vấn DB |
| `ai_invocation_contents` | Ngữ cảnh gửi đi (đã ẩn danh bằng mã `R001`), prompt, câu trả lời thô, kết quả parse, kết quả sau kiểm | Chỉ Super Admin, qua `aiInvocationContentGet` `GET /ai/invocations/{invocationId}/content`; **người gọi không phải Super Admin cũng không đọc được**. Mỗi lần đọc ghi Audit `AI_INVOCATION.CONTENT_READ` cùng transaction (`invocation-content-query.service.ts`) |
| `request_analyses`, `purchase_invoice_readings` | Hàng việc và kết quả (`readings`, `fields`), gắn `invocation_id` | Không có API riêng; FE thấy qua thẻ và bản đọc |
| `decision_analysis_feedback` | Phản hồi `USEFUL`/`WRONG` | Không có API đọc; có Audit `AI_FEEDBACK.RECORDED` |
| Audit Trail | `AI_INVOCATION.REQUESTED`, `.COMPLETED`, `.FAILED`, `.CONTENT_READ`, `.PURGED`, `AI_FEEDBACK.RECORDED`, sự kiện đổi tham số vận hành (có lý do) khi đổi công tắc hoặc chế độ | Super Admin qua `auditEventList` `GET /audit-events?actionPrefix=AI_INVOCATION.` (lọc thêm `actorAppUserId`, `resourceType=AiInvocation`, `occurredFrom/To`); danh mục hành động ở `auditActionList` |

Cách tìm lần gọi: lấy `invocationId` từ `analysis.invocationId` của thẻ, hoặc từ `resourceId` của sự kiện Audit, rồi mở nội dung.

**Theo từng lần gọi và từng người: có. Theo vai: không có màn.** Với thẻ phân tích, "người" ghi trong lần gọi là **người giữ bước** (assignee), không phải người đang mở màn (`analysis-work.service.ts` `holder`), và `actorRoles` trong Audit của thẻ là **mảng rỗng** (`holder.roles = []`). Với đọc hóa đơn, người là IT Admin gọi và vai có trong Audit. Muốn biết vai của thẻ phải suy từ `request_analyses.step_kind` (`NEED` = trưởng phòng, `SPEND` = Người duyệt chi).

**Không lưu:** khóa, token, mật khẩu, nội dung PDF (lần đọc hóa đơn mới chỉ lưu `documentId`, `sha256`, `sizeBytes`; `promptText`/`rawResponse`/`parsed` là `null`, `invoice-reading-invocation.service.ts:41-47` và DTO `invocation-content.dto.ts`), và không ghi nội dung vào log thường. Audit chỉ có siêu dữ liệu (QĐ-102g).

**Thời hạn lưu và xóa:** không có lịch tự động. Operator chạy tay `pnpm ops:ai-purge --through YYYY-MM-DD` (mặc định chạy khô) hoặc thêm `--apply --operator <tham chiếu>`; chỉ xóa `ai_invocation_contents` có `created_at` tới hết ngày đó, **giữ** `ai_invocations`, không đụng lần gọi `PENDING`/`RUNNING`; lần gọi `COMPLETED` bị xóa nội dung chuyển `STALE`; ghi Audit `AI_INVOCATION.PURGED` (chỉ số lượng và mốc cắt) (`public/ai-purge.api.ts`, `docs/rules/operational-commands.md:80`). Sau khi xóa, `aiInvocationContentGet` trả 404 `AI.NOT_FOUND`. QĐ-102g: giữ tới hết nghiệm thu rồi xóa có kiểm soát.

**Đề xuất thêm nhỏ nhất nếu Owner cần "lịch sử dùng AI theo vai":** thêm một route chỉ đọc cho Super Admin, `GET /ai/invocations?feature=&status=&providerMode=&actorAppUserId=&from=&to=` (đúng việc QĐ-118b hoãn), đọc thẳng `ai_invocations` (đã có đủ cột, không migration) và trả siêu dữ liệu, không nội dung, kèm `count` gộp theo `feature` và `status`. Vai suy ra từ vai hiện tại của `actor_app_user_id` (một tài khoản một vai, QĐ-95a) nên **không cần cột mới**. Rẻ hơn nữa và không sửa code: dùng `auditEventList` với `actionPrefix=AI_INVOCATION.` như bảng trên. Cần Owner quyết vì QĐ-118b đã cắt route này.

## 5. Giới hạn

| Hạng mục | Giá trị | Nguồn |
| --- | --- | --- |
| Hạn mức đọc PDF mới | 20 lần/giờ/tài khoản, vượt thì 429 `AI.RATE_LIMITED`; lấy lại bản đọc đã có không tính lượt | `invoice-reading.types.ts:7` |
| Đọc thẻ, hàng chờ, phân tích nền | Không có hạn mức riêng; chỉ giới hạn chung của route (429 `HTTP_TOO_MANY_REQUESTS`) | `reference/ai-assist.md` |
| Hóa đơn | tối đa 5 MiB, 3 trang PDF hoặc một ảnh PNG/JPEG tối đa 50 megapixel (cạnh dài trên 4000 px được thu nhỏ) | `ai-contract-v2.types.ts` |
| Thẻ | tối đa 5 điểm vướng, 24 căn cứ, 2 câu hỏi, 6 cặp so hai lý do, 20 dòng/trang | `decision-analysis.dto.ts` |
| Timeout một lần gọi dịch vụ AI | `AI_SERVICE_TIMEOUT_MS`, mặc định và tối đa 120000 ms, tính cả lần thử lại; chạy quá 150 giây coi là kẹt | `ai-service-environment.policy.ts`, `ai-job-queue.types.ts` |
| Thử lại | Client thử lại một lần sau 2 giây với 429/500/503/lỗi kết nối; 504 là cuối. Việc lỗi tạm xếp lại **một** lần (attempt 2) sau 30 giây; việc nằm chờ quá 15 phút hết hạn | `ai-service-client.service.ts:21-24`, `ai-job-queue.types.ts` |
| Circuit breaker (chỉ `MODEL`, theo tiến trình API) | 5 lỗi trong 10 phút thì mở mạch, nghỉ 5 phút, sau đó cho đúng một lần thử | `provider-breaker.policy.ts:9-11` |
| Khởi động lạnh | Sau 60 giây không gọi, `MODEL` gọi warm-up trước | `analysis-run.job.ts:31` |
| Vòng nền | Quét 30 giây, nhịp 5 giây; tắt bằng `AI_ANALYSIS_LOOP_ENABLED=0` | `analysis-run.job.ts:29-30` |
| Ngôn ngữ | Lần gọi phân tích gửi model với `locale: 'vi'` cố định (`analysis-run.job.ts:212`); câu của thẻ (`levelLabel`, `sentence`, `questions` luật, nhãn căn cứ) theo `Accept-Language` `vi`/`en`, mặc định `vi`. Đọc hóa đơn chọn `vi` hoặc `en` theo tiền tệ đọc được (khác VND thì `en`). Mã lỗi AI chưa có bản dịch của BE | `analysis-rules.policy.ts`, `invoice-reading-run.service.ts` |

## 6. Việc FE cần nhớ

1. `simulated: true` thì luôn hiện nhãn "Giả lập, không phải AI".
2. `provisional: true` thì gắn nhãn "mức tạm". Không dùng thẻ để khóa hoặc mở nút quyết định.
3. Chỉ poll khi `PENDING`/`RUNNING`, đúng nhịp ở trên, và có điểm dừng. Không tự gửi lại `POST` sau 503 hoặc timeout: gọi `GET` đọc lại trước.
4. Đọc PDF lỗi ở bất kỳ dạng nào thì để IT Admin nhập tay, form vẫn nộp được.
5. Thẻ chỉ dành cho web (mobile không có), và chỉ người **đang giữ bước** mới gọi được (403 nếu không).
