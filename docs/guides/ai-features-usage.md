# Cách dùng các tính năng AI (dành cho Owner và nhóm FE)

Nguồn: mã trên `origin/dev` (`src/modules/ai-assist`, `src/modules/requests`, `src/modules/budgets`, `openapi.json`), QĐ-102, QĐ-115ae…115al, QĐ-116a/g, QĐ-117d, QĐ-118a/b. Đường dẫn bên dưới tính từ gốc repo BE. Tiền tố API là `/api/v1`. Mọi response thành công có dạng `{ success, message, messageText, data }`.

Nguyên tắc chung: **AI không bao giờ quyết định.** Nó chỉ gợi ý (thẻ đánh giá), điền sẵn (đọc PDF) hoặc hiển thị số đọc từ tệp (phiếu đối chiếu). Người dùng vẫn bấm duyệt, từ chối, nộp hóa đơn và xác nhận.

## 1. Tóm tắt

| # | Tính năng | Vai dùng | Màn và thời điểm | Cách chạy | Công tắc |
| --- | --- | --- | --- | --- | --- |
| 1 | Thẻ đánh giá hồ sơ duyệt và hàng chờ theo mức | Trưởng phòng (bước `1.2`), Người duyệt chi (bước `1.7`) | Danh sách chờ duyệt và màn quyết một Request hoặc phiếu | Tự động nền, FE chỉ GET và poll | `AI_ENABLED` + `AI_APPROVER_ASSIST_ENABLED` (phần luật luôn chạy) |
| 2 | Đối chiếu chính sách khi duyệt (câu `1.2-08`, `1.7-08`) | Trưởng phòng, Người duyệt chi | Lúc bấm duyệt | **Không phải AI**: luật tất định, chạy cả khi AI tắt | Không có |
| 3 | Đọc hóa đơn từ PDF hoặc ảnh (F4) | IT Admin | Form khai hóa đơn mua | IT Admin bấm, FE gọi API rồi poll | `AI_ENABLED` + `AI_INVOICE_READING_ENABLED` |
| 4 | Phiếu đối chiếu hóa đơn (F5), cột "Tệp ghi" | Finance | Màn đối soát và xác nhận hóa đơn | GET, BE tự lấy bản đọc F4 | `AI_ENABLED` + `AI_FINANCE_RECONCILIATION_ENABLED` |
| 5 | Đọc nội dung một lần gọi AI | Super Admin | Kiểm toán | GET theo id lần gọi | Không có |
| 6 | Công tắc và chế độ AI | Super Admin | Màn tham số vận hành | `PUT /operating-parameters/{key}` | Chính nó |
| 7 | Đọc PDF văn bản Trần ngân sách | Finance | Màn kỳ ngân sách sau khi đính kèm văn bản Trần | Finance bấm, BE trả kết quả ngay trong response | `AI_ENABLED`; `CEILING_AI_TRUSTED` điều khiển cách đối chiếu kết quả |

Nhân viên thường, Finance (ngoài mục 4 và 7) và IT Admin (ngoài mục 3) **không có** tính năng AI nào khác. Bốn thứ trông giống AI nhưng không thuộc phần này: collector usage công cụ AI (`aiUsageBatchCreate`, `aiToolStatusSnapshotCreate`, xem `docs/guides/ai-tools.md`), tóm tắt hàng đợi cũ (đã gỡ, 404), `US-15-06` diễn giải báo cáo (hoãn, QĐ-115ae) và gợi ý nhà cung cấp (đã loại, QĐ-69b).

## 2. Cách dùng từng tính năng

### 2.1 Thẻ đánh giá hồ sơ duyệt

**Tự động hay gọi API?** Cả hai nửa. Phần **luật** (mức, điểm vướng, căn cứ, x/y câu đối chiếu) BE tính ngay mỗi lần GET, không cần model. Phần **model** (đọc lý do và đối chiếu với căn cứ) chạy nền: vòng việc trong tiến trình API quét bước đang mở mỗi 30 giây (`decision-analysis-model/analysis-run.job.ts:29`, `analysis-work.service.ts` `scan`) và GET cũng tự xếp việc rồi đánh thức vòng (`analysis-model-view.service.ts:158,207`). FE không có route "tạo phân tích".

**Người dùng có phải nhập dữ liệu không?** Không. BE tự gom căn cứ qua facade Requests, Licensing, Budgets, chỉ trong phạm vi vai người giữ bước (`facts/analysis-facts.service.ts`, `facts/analysis-visibility.policy.ts`). Model chỉ đọc lý do và căn cứ đã lọc, không viết số (QĐ-115af).

**Chuỗi gọi của FE:**

1. `decisionAnalysisList` `GET /decision-analyses?level=ASK_MORE,CONSIDER&page=1&pageSize=20` (tối đa 20 dòng/trang, lọc theo mức xét trên tối đa 200 bước đầu, `truncated=true` nếu cắt; `decision-analysis.service.ts:20`). Danh sách rỗng có thể do bộ lọc, phân trang hoặc người gọi không giữ bước nào.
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
    "questions": []
  } }
}
```

Khi `DONE`, điểm vướng có kết quả đọc có thể kèm `aiReading.relation` và đoạn trích trong `aiReading.quote`. BE tạo câu hỏi theo luật (`byModel = false`). Một dòng Request nhóm chưa được model đọc vẫn có `provisional = true`. Kết quả model có thể làm mức nặng lên (`analysis-findings.policy.ts`). Ba mức: `NO_ISSUE_FOUND`, `CONSIDER`, `ASK_MORE`; không có mức "khuyến nghị duyệt/từ chối". `levelLabel` và câu `sentence` theo `Accept-Language`.

Feedback (`201`): `{ "verdict": "USEFUL", "findingCode": "DUP_HELD", "note": "Đúng, đã hỏi lại người xin" }` (đúng một trong `findingCode` hoặc `factCode`, `verdict` là `USEFUL` hoặc `WRONG`) trả `{ "feedbackId": "…" }`. Ghi bảng `decision_analysis_feedback` và Audit `AI_FEEDBACK.RECORDED`.

**Lỗi:** 403 `DECISION_ANALYSIS.NOT_STEP_HOLDER` (không giữ bước mở), 404 `DECISION_ANALYSIS.NOT_FOUND`, 422 `DECISION_ANALYSIS.EMPLOYEE_REQUIRED` hoặc `VALIDATION_ERROR` (gửi `employeeId` cho Request một người). AI tắt không phải lỗi: `modelStatus = OFF`, `analysisId = null`, phần luật vẫn đủ. Model lỗi: `modelStatus = FAILED`, giữ mức tạm. `503 SERVICE_UNAVAILABLE` báo phụ thuộc cần thiết không sẵn sàng. Các lỗi HTTP trong catalogue AI có thông báo theo `Accept-Language` (`src/app/messages/ai-assist.messages.ts`).

### 2.2 Đối chiếu chính sách khi duyệt (không phải AI)

Chỉ chạy khi chính sách đang áp (`POL-MF1`) có câu `1.2-08` hoặc `1.7-08` (`policies/checklist/cross-check-items.policy.ts:2-4`). Luật tất định so Request với quyền người thụ hưởng đang giữ cùng nhóm chức năng (`requests/policy-cross-check/policy-cross-check.service.ts`).

Chuỗi gọi: FE lấy checklist qua `policyStepGet`, gửi quyết định `APPROVE` với `checklist.answers` có `{ "itemCode": "1.2-08", "answer": "YES" }`. Nếu hệ thống thấy người xin đang giữ gói cùng nhóm, BE **không lưu** và trả `422 POLICY.CROSS_CHECK_UNCONFIRMED`:

```json
{ "success": false, "error": { "code": "POLICY.CROSS_CHECK_UNCONFIRMED", "requestId": "req_x",
  "message": "Cross-check mismatches must be confirmed before approval.",
  "details": { "mismatches": [ { "requestId": "a1d2…", "questionCode": "1.2-08",
    "factCode": "SAME_GROUP_HELD", "heldPlanName": "Figma Pro", "groupName": "Thiết kế" } ] } } }
```

FE hiện cặp lệch cho người duyệt, rồi gửi lại cùng body kèm `"confirmations": [ { "requestId": "a1d2…", "questionCode": "1.2-08", "note": "Cần thêm gói Dev Mode" } ]`. Lần này BE lưu và ghi cờ Audit `ACCESS_REQUEST.CROSS_CHECK_OVERRIDDEN` (QĐ-115aj). Trả lời "Không" thì không cần xác nhận. Request nhóm có `details.mismatches[].employeeId`. Với phiếu nhiều mục và duyệt chi theo lô, response trả lý do theo từng mục (`CROSS_CHECK_UNCONFIRMED` hoặc `CROSS_CHECK_PENDING`). Refuse/Return không bị đối chiếu.

### 2.3 Đọc hóa đơn từ PDF hoặc ảnh (IT Admin)

**Do IT Admin kích hoạt**, không tự chạy. Người dùng **không điền dữ liệu cho AI**: chỉ chọn PDF, PNG hoặc JPEG đã tải lên; BE tự đọc tệp, gửi dịch vụ AI, và FE nhận các ô đã kiểm để **điền sẵn** vào form. IT Admin kiểm lại rồi mới nộp (`purchaseInvoiceSubmit`); hệ thống không tự nộp.

Chuỗi gọi:

1. Tải PDF hoặc ảnh PNG/JPEG: `documentCreate` (`POST /documents`, `purpose = PURCHASE_DOCUMENT`) rồi `PUT` lên `upload.url` rồi `documentComplete` (`POST /documents/{id}/complete`). BE giới hạn tệp đọc hóa đơn ở 5 MiB.
2. `purchaseInvoiceReadingCreate` `POST /purchase-invoice-readings` (vai `IT_ADMIN`, trả **202**):

```json
{ "documentId": "5c3b8a10-7d4f-4b1e-9a3c-0e2f6a7b8c9d", "kind": "SUBSCRIPTION", "subscriptionId": "e41f…" }
```

`kind` là `REQUEST`, `SUBSCRIPTION` hoặc `LICENSE_LOT`. Có thể truyền `requestId`, `subscriptionId` hoặc `licenseLotId` tương ứng để BE điền sẵn theo đối tượng. `data` chứa `readingId` và `status`. BE dùng lại bản đọc còn hiệu lực của cùng tệp và chế độ AI, không tính thêm lượt cho bản đọc tìm thấy trước khi xếp việc (`invoice-reading.service.ts`).
3. Poll `purchaseInvoiceReadingGet` `GET /purchase-invoice-readings/{readingId}` 3 giây/lần, tối đa 5 phút, dừng khi `status` khác `PENDING`/`RUNNING`. Trạng thái kết thúc gồm `COMPLETED`, `NOT_READABLE` (không trích được chữ) và `FAILED` (có `errorCode`).

Ví dụ rút gọn:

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

Khi `reading.prefill` có dữ liệu, FE dùng `body` để điền form, `cells` để đánh dấu ô `CHECK`, `missing` cho ô thiếu và `warnings` cho cảnh báo. BE có thể quy đổi ngoại tệ theo bảng tỷ giá và trả căn cứ trong `exchange` (`invoice-prefill.service.ts`, `invoice-prefill.types.ts`). `result` giữ các ô trích xuất và trạng thái kiểm tra; `VERIFIED` cho biết BE xác minh giá trị theo văn bản nguồn. Với `textSource = OCR`, hiện “Đọc từ ảnh — kiểm lại từng ô”. IT Admin kiểm lại trước khi nộp.

**Lỗi tạo:** 403 `AI.DISABLED` (công tắc tắt, ẩn nút), 404 `INVOICE_READING.DOCUMENT_NOT_FOUND`, 422 `INVOICE_READING.FILE_TOO_LARGE` (>5 MiB), 429 `AI.RATE_LIMITED`, 503 `AI.PROVIDER_UNAVAILABLE` (chỉ ở `MODEL` khi chưa cấu hình dịch vụ). **Lỗi trong bản đọc** (`errorCode` khi `FAILED`): `AI.PROVIDER_UNAVAILABLE`, `AI.PROVIDER_TIMEOUT`, `AI.QUEUE_EXPIRED` (BE tự thử lại một lần sau 30 giây, `ai-job-queue.types.ts:5-9`), `AI.SOURCE_STALE`, `AI.INTERNAL_ERROR`. Bản `COMPLETED` với `AI.OUTPUT_INVALID` nghĩa là mọi ô `NOT_FOUND`. Mọi trường hợp lỗi: cho nhập tay.

Lỗi 429 do hết lượt đọc có `details.retryAfterSeconds` và header `Retry-After` (`invoice-reading.http-errors.ts`, `http-exception.filter.ts`):

```json
{ "success": false, "error": { "code": "AI.RATE_LIMITED", "requestId": "req_x",
  "message": "The account has reached its hourly invoice reading limit.", "details": { "retryAfterSeconds": 1840 } } }
```

### 2.4 Phiếu đối chiếu hóa đơn (Finance)

`purchaseInvoiceReconciliationGet` `GET /purchase-invoices/{id}/reconciliation` (vai `FINANCE`). BE tự gom, FE không nhập gì. Bảy hàng cố định (`quantity`, `unitPriceOriginal`, `net`, `deductibleTax`, `nonDeductibleTax`, `issuedOn`, `serviceMonth`), mỗi hàng có `entered` (IT nhập), `approved` (số được duyệt hoặc cam kết), `file` (số đọc từ PDF, `null` nếu không có), `mismatch` và `fileMismatch`. Phiếu có thêm `fileSource` và `flags` (`OVER_APPROVED`, `OUTSIDE_TERM`, `NO_EXPECTED_AMOUNT`). Ví dụ rút gọn:

```json
{ "data": { "reconciliation": { "basis": "CURRENT", "fileSource": "MODEL", "flags": ["OVER_APPROVED"], "rows": [
  { "field": "quantity", "entered": 12, "approved": 10, "file": 12, "mismatch": true, "fileMismatch": false },
  { "field": "net", "entered": { "amount": "3600000", "currency": "VND" }, "approved": { "amount": "3000000", "currency": "VND" },
    "file": { "amount": "3600000", "currency": "VND" }, "mismatch": true, "fileMismatch": false } ] } } }
```

Cột `file` lấy từ tệp có thứ tự nhỏ nhất trong số các tệp có bản đọc `COMPLETED` hợp lệ. BE loại kết quả OCR và dùng ô `VERIFIED`. Với `basis = CURRENT`, tắt `AI_ENABLED` hoặc `AI_FINANCE_RECONCILIATION_ENABLED` thì `file = null` (`invoice-reconciliation.service.ts`). Trong cùng tệp, BE ưu tiên bản đọc `MODEL`. Bản `SIMULATED` chỉ được chọn ở chế độ `SIMULATED` và được ghi trong `fileSource`. Finance lấy OTP và cam kết qua `POST /purchase-invoices/{id}/confirmation-challenges`, rồi ký qua `purchaseInvoiceConfirm` (`POST /purchase-invoices/{id}/confirmation`) với `challengeId`, `code`, `statementVersion` và `statementAccepted: true`. Phiếu tại thời điểm ký trả `basis = AT_CONFIRMATION` khi đọc lại.

### 2.5 Đọc PDF văn bản Trần ngân sách (Finance)

Finance khai tệp bằng `POST /budget-cycles/{year}/attachments` với `purpose = CEILING`, tải lên theo `data.upload`,
rồi hoàn tất qua `POST /budget-attachments/{id}/complete`. Sau khi đính kèm PDF vào kỳ, gọi `budgetCycleCeilingDocumentAiCheck`
`POST /budget-cycles/{year}/ceiling-document-ai-check`. BE đọc tệp đã đính kèm, lưu kết quả vào kỳ và trả `200` ngay trong
response. FE không cần poll. `data` có `attachmentId`, `checkedAt`, `unreadable`, `providerMode` và, khi đọc được,
`year`, `ceilingAmountMinor`, `signedOn` (mỗi ô có `value` và `status` là `VERIFIED`, `NEEDS_CHECK` hoặc `NOT_FOUND`).
Hiện nhãn giả lập khi `providerMode = SIMULATED`.

`AI_ENABLED` cho phép gọi và `AI_PROVIDER_MODE` chọn chế độ. Khi `CEILING_AI_TRUSTED = ON`, BE đối chiếu các giá trị
năm và số tiền `VERIFIED` từ `MODEL` để cảnh báo. Ô năm hoặc tiền chưa xác minh, chế độ giả lập hoặc công tắc tin cậy
đang tắt (mặc định) đều có thể báo `CEILING_NEEDS_CHECK` khi tệp đọc được. Tệp không đọc được báo `CEILING_UNREADABLE`.
Kết quả đọc không đổi Trần đã khai trong kỳ.

Giới hạn 30 lượt/giờ/tài khoản, PDF tối đa 3 MiB, tối đa 30 giây cho lần gọi dịch vụ AI. Tệp quá cỡ hoặc không đọc được
trả `unreadable: true`. API trả 403 `AI.DISABLED` khi tắt, 404 `BUDGET.CYCLE_NOT_FOUND` khi không có kỳ,
409 `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING` khi thiếu PDF, 422 `BUDGET.CYCLE_YEAR_PAST` cho năm đã qua,
429 `AI.RATE_LIMITED` khi hết lượt và 503 `AI.PROVIDER_UNAVAILABLE` khi dịch vụ AI không sẵn sàng.
Đối chiếu XLSX dùng `POST /budget-cycles/{year}/ceiling-document-check`.

## 3. Chế độ OFF, SIMULATED, MODEL

| Trạng thái | Điều kiện | Hành vi |
| --- | --- | --- |
| OFF | `AI_ENABLED = OFF` hoặc công tắc tính năng `OFF` (mặc định cả bốn công tắc là `OFF`, `parameter-definitions.policy.ts`) | Không gọi gì. Thẻ vẫn có phần luật, `modelStatus = OFF`. API đọc hóa đơn trả 403 `AI.DISABLED` khi tắt tính năng hoặc tắt AI toàn cục. API đọc Trần chỉ xét công tắc toàn cục. Cột `file` của phiếu chưa xác nhận rỗng khi tắt đối chiếu hoặc tắt AI toàn cục |
| SIMULATED (mặc định) | công tắc `ON`, `AI_PROVIDER_MODE = SIMULATED` | Không gọi model, BE dựng kết quả mẫu; kết quả giả lập có `simulated: true` hoặc `providerMode = SIMULATED` và FE **luôn hiện nhãn "Giả lập, không phải AI"** (QĐ-102f) |
| MODEL | công tắc `ON`, `AI_PROVIDER_MODE = MODEL`, env `AI_SERVICE_BASE_URL` + `AI_SERVICE_TOKEN` | Gọi dịch vụ AI của nhóm (Qwen trên Modal). Lần đầu có thể chờ GPU khởi động, trong giới hạn timeout của từng tính năng |

**Cách đổi:** Super Admin gọi `operatingParameterSet` `PUT /operating-parameters/{key}` với `{ "value": "ON", "reason": "Bật AI để thử giao diện" }` (`reason` bắt buộc 1–500 ký tự, có Audit). Khóa: `AI_ENABLED`, `AI_APPROVER_ASSIST_ENABLED`, `AI_INVOICE_READING_ENABLED`, `AI_FINANCE_RECONCILIATION_ENABLED` (giá trị `ON`/`OFF`), `CEILING_AI_TRUSTED` (`ON`/`OFF`, xem mục 2.5), `AI_PROVIDER_MODE` (`SIMULATED`/`MODEL`). Env và khởi động: `docs/guides/chay-local.md` mục "Bật AI". Bản phân tích và bản đọc gắn với chế độ lúc tạo. Khi chế độ thay đổi, BE có thể xếp phân tích theo chế độ mới hoặc dùng lại bản cùng chế độ. `MODEL` lỗi **không** tự chuyển sang giả lập.

**Demo dùng gì:** seed bật bốn công tắc nhưng **không bao giờ ghi `AI_PROVIDER_MODE`**, nên demo chạy `SIMULATED` (`cli/seed/steps/ai-analysis.steps.ts:11-14,87,118`). Seed còn thêm `1.2-08`, `1.7-08` vào `POL-MF1` và bước chỉ chạy khi mode là `SIMULATED`.

**Mô phỏng thẻ và đọc hóa đơn:** thẻ giả lập đánh `NO_TASK` cho lý do ngắn hơn 20 ký tự và trích 60 ký tự đầu của lý do (`ai-service-simulated.policy.ts`). Đọc PDF giả lập **chỉ trả số đúng khi PDF mang dấu hiệu**: tiền tố `SLM-SIM-INVOICE:v1:` rồi `base64url(JSON)` trong Info `Keywords` hoặc nội dung PDF, JSON là `{ "outcome": "OK", "parsed": {…} }`, `{ "outcome": "UNAVAILABLE" }` (bản đọc `FAILED`) hoặc `{ "outcome": "UNREADABLE" }` (`NOT_READABLE`). Không có dấu hiệu thì ra hóa đơn rỗng. Mã hóa/giải mã ở `src/core/simulated-invoice-marker.ts`, seed chèn bằng `withSimInvoiceMarker`. Client `MODEL` bỏ qua dấu hiệu này.

## 4. Lịch sử và lưu trữ

**Có ghi, nhưng chỉ cho kiểm toán, không có màn thống kê theo vai.**

| Nơi | Ghi gì | Ai đọc, đọc bằng gì |
| --- | --- | --- |
| `ai_invocations` | Mỗi lần gọi (kể cả mô phỏng): `feature` (`ACCESS_REQUEST_ANALYSIS`, `PURCHASE_INVOICE_READING`, `CEILING_DOCUMENT_READING`, cũ `ACCESS_REQUEST_QUEUE_SUMMARY`), `actor_app_user_id`, `actor_employee_id`, `status`, `provider_mode`, model/prompt version, token, độ trễ, `error_code`, thời điểm (`prisma/models/ai-assist.prisma`) | **Không có API đọc.** Route danh sách `GET /ai/invocations` đã bị cắt (QĐ-118b). Chỉ truy vấn DB |
| `ai_invocation_contents` | Ngữ cảnh gửi đi (đã ẩn danh bằng mã `R001`), prompt, câu trả lời thô, kết quả parse, kết quả sau kiểm | Chỉ Super Admin, qua `aiInvocationContentGet` `GET /ai/invocations/{invocationId}/content`; **người gọi không phải Super Admin cũng không đọc được**. Mỗi lần đọc ghi Audit `AI_INVOCATION.CONTENT_READ` cùng transaction (`invocation-content-query.service.ts`) |
| `request_analyses`, `purchase_invoice_readings` | Hàng việc và kết quả (`readings`, `fields`), gắn `invocation_id` | Không có API riêng; FE thấy qua thẻ và bản đọc |
| `decision_analysis_feedback` | Phản hồi `USEFUL`/`WRONG` | Không có API đọc; có Audit `AI_FEEDBACK.RECORDED` |
| Audit Trail | `AI_INVOCATION.REQUESTED`, `.COMPLETED`, `.FAILED`, `.CONTENT_READ`, `.PURGED`, `AI_FEEDBACK.RECORDED`, sự kiện đổi tham số vận hành (có lý do) khi đổi công tắc hoặc chế độ | Super Admin qua `auditEventList` `GET /audit-events?actionPrefix=AI_INVOCATION.` (lọc thêm `actorAppUserId`, `resourceType=AiInvocation`, `occurredFrom/To`); danh mục hành động ở `auditActionList` |

Cách tìm lần gọi: lấy `invocationId` từ `analysis.invocationId` của thẻ, hoặc từ `resourceId` của sự kiện Audit, rồi mở nội dung.

**Theo từng lần gọi và từng người: có. Theo vai: không có màn.** Với thẻ phân tích, "người" ghi trong lần gọi là **người giữ bước** (assignee), không phải người đang mở màn (`analysis-work.service.ts` `holder`), và `actorRoles` trong Audit của thẻ là **mảng rỗng** (`holder.roles = []`). Với đọc hóa đơn, người là IT Admin gọi và vai có trong Audit. Muốn biết vai của thẻ phải suy từ `request_analyses.step_kind` (`NEED` = trưởng phòng, `SPEND` = Người duyệt chi).

**Nội dung kiểm toán:** lần đọc hóa đơn mới chỉ ghi `documentId`, `sha256`, `sizeBytes` vào lịch sử nội dung lần gọi. Kết quả đã kiểm nằm trong `purchase_invoice_readings` (`invoice-reading-invocation.service.ts`). Lần đọc văn bản Trần có thể lưu prompt, phản hồi thô và kết quả parse trong `ai_invocation_contents`. Audit thông thường chỉ có siêu dữ liệu (QĐ-102g).

**Thời hạn lưu và xóa:** không có lịch tự động. Operator chạy tay `pnpm ops:ai-purge --through YYYY-MM-DD` (mặc định chạy khô) hoặc thêm `--apply --operator <tham chiếu>`; chỉ xóa `ai_invocation_contents` có `created_at` tới hết ngày đó, **giữ** `ai_invocations`, không đụng lần gọi `PENDING`/`RUNNING`; lần gọi `COMPLETED` bị xóa nội dung chuyển `STALE`; ghi Audit `AI_INVOCATION.PURGED` (chỉ số lượng và mốc cắt) (`public/ai-purge.api.ts`, `docs/rules/operational-commands.md:80`). Sau khi xóa, `aiInvocationContentGet` trả 404 `AI.NOT_FOUND`. QĐ-102g: giữ tới hết nghiệm thu rồi xóa có kiểm soát.

**Đề xuất thêm nhỏ nhất nếu Owner cần "lịch sử dùng AI theo vai":** thêm một route chỉ đọc cho Super Admin, `GET /ai/invocations?feature=&status=&providerMode=&actorAppUserId=&from=&to=` (đúng việc QĐ-118b hoãn), đọc thẳng `ai_invocations` (đã có đủ cột, không migration) và trả siêu dữ liệu, không nội dung, kèm `count` gộp theo `feature` và `status`. Vai suy ra từ vai hiện tại của `actor_app_user_id` (một tài khoản một vai, QĐ-95a) nên **không cần cột mới**. Rẻ hơn nữa và không sửa code: dùng `auditEventList` với `actionPrefix=AI_INVOCATION.` như bảng trên. Cần Owner quyết vì QĐ-118b đã cắt route này.

## 5. Giới hạn

| Hạng mục | Giá trị | Nguồn |
| --- | --- | --- |
| Hạn mức đọc hóa đơn mới | 20 lần/giờ/tài khoản, vượt thì 429 `AI.RATE_LIMITED`; lấy lại bản đọc đã có không tính lượt | `invoice-reading.types.ts:7` |
| Đọc thẻ, hàng chờ, phân tích nền | Không có hạn mức riêng; chỉ giới hạn chung của route (429 `HTTP_TOO_MANY_REQUESTS`) | `reference/ai-assist.md` |
| Hóa đơn | tệp PDF, PNG hoặc JPEG tối đa 5 MiB theo BE | `ai-contract-v2.types.ts` |
| Thẻ | tối đa 5 điểm vướng, 24 căn cứ, 2 câu hỏi, 6 cặp so hai lý do, 20 dòng/trang | `decision-analysis.dto.ts` |
| Timeout gọi dịch vụ AI cho thẻ và hóa đơn | `AI_SERVICE_TIMEOUT_MS`, mặc định và tối đa 120000 ms, tính cả lần thử lại; chạy quá 150 giây coi là kẹt | `ai-service-environment.policy.ts`, `ai-job-queue.types.ts` |
| Thử lại | Client thử lại một lần sau 2 giây với 429/500/503/lỗi kết nối; 504 là cuối. Việc lỗi tạm xếp lại **một** lần (attempt 2) sau 30 giây; việc nằm chờ quá 15 phút hết hạn | `ai-service-client.service.ts:21-24`, `ai-job-queue.types.ts` |
| Circuit breaker (chỉ `MODEL`, theo tiến trình API) | 5 lỗi trong 10 phút thì mở mạch, nghỉ 5 phút, sau đó cho đúng một lần thử | `provider-breaker.policy.ts:9-11` |
| Khởi động lạnh | Sau 60 giây không gọi, `MODEL` gọi warm-up trước | `analysis-run.job.ts:31` |
| Vòng nền | Quét 30 giây, nhịp 5 giây; tắt bằng `AI_ANALYSIS_LOOP_ENABLED=0` | `analysis-run.job.ts:29-30` |
| Ngôn ngữ | Lần gọi phân tích gửi model với `locale: 'vi'` cố định (`analysis-run.job.ts:212`); câu của thẻ (`levelLabel`, `sentence`, `questions` luật, nhãn căn cứ) theo `Accept-Language` `vi`/`en`, mặc định `vi`. Đọc hóa đơn gọi `vi` trước, có thể thử thêm `en` khi kết quả đầu cho thấy tiền khác VND. Lần gọi đọc văn bản Trần dùng `locale: 'vi'` | `analysis-rules.policy.ts`, `invoice-reading-run.service.ts` |

## 6. Việc FE cần nhớ

1. `simulated: true` hoặc `providerMode = SIMULATED` thì luôn hiện nhãn "Giả lập, không phải AI".
2. `provisional: true` thì gắn nhãn "mức tạm". Không dùng thẻ để khóa hoặc mở nút quyết định.
3. Chỉ poll khi `PENDING`/`RUNNING`, đúng nhịp ở trên, và có điểm dừng. Không tự gửi lại `POST` sau 503 hoặc timeout: gọi `GET` đọc lại trước.
4. Đọc PDF lỗi ở bất kỳ dạng nào thì để IT Admin nhập tay, form vẫn nộp được.
5. Thẻ chỉ dành cho web (mobile không có), và chỉ người **đang giữ bước** mới gọi được (403 nếu không).
6. Sau timeout khi đọc Trần, đọc lại kỳ qua `GET /budget-cycles/{year}` để xem `data.ceilingDocument.pdf` đã lưu. Cảnh báo nằm trong `data.ceilingDocument.warnings`.
