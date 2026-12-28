# Tiến độ Đợt 6 lát H — Hóa đơn lô K4, gói K1 năm cũ, minh chứng hóa đơn lệch và #12/#13/#19 (`feat/d6-h-invoice`)

Nhánh `feat/d6-h-invoice` tách từ `feat/d6-i2-usage` (`f972911db7b4d76f3055beb76a043c813a7c36a2`, sau I2 và J). Mục tiêu tích hợp: `int/d6-dev`.

## Trạng thái từng phần

- **H1 (`LICENSE_LOT` thiếu hóa đơn & mở lại tác vụ 0đ → có giá):**
  - Tách `UnpaidLotsService` (`src/modules/requests/purchase-invoice/period-coverage/unpaid-lots.service.ts`) với `lotInvoiceStateOf` (thiếu → `NOT_OWED`, đã có hóa đơn → `COVERED`, giá `0n` → `NOT_OWED`, còn lại → `UNPAID`) và `unpaidLots(today, tx)` (quét lô 12 tháng tới `today`, tính hạn 5 ngày làm việc theo `OperatingParametersApi.getNonWorkingDates`).
  - `PurchaseInvoiceMissingPeriodsQueryService.missing` gộp lô quá hạn (`today > dueOn`) lọc theo `InvoiceTaskRecipientService.recipientsOfLots` cho IT Admin (`REQUEST` theo IT Admin đang phụ trách phòng của Request; `STOCK`/`REPLACEMENT` theo `responsibleItAdminEmployeeId`); `unpaidPeriods()` giữ nguyên chỉ `SUBSCRIPTION` / `REQUEST` (không kéo lô sang luồng cũ).
  - `InvoiceTaskPolicy.nextState` mở lại `REOPEN` cho `LICENSE_LOT` khi `state = 'DONE'` với `closedReason IN ('INVOICED', 'ENDED')` và trạng thái mới là `UNPAID`; `InvoiceTaskSweepService.sweep` ghi `before.closedReason` thật vào audit `INVOICE_TASK.REOPENED`.
- **H2 (Hóa đơn AI / cảnh báo `SELLER_NAME_DIFFERS`):** **TẠM DỪNG THEO CỔNG PHỤ THUỘC** — `origin/feat/ai-g4-fix` chưa merge vào `origin/dev` (kiểm bằng `git merge-base --is-ancestor`). Chỉ làm H1, H3, H4, H5.
- **H3 (Khóa gói `K1` cam kết 12 tháng cũ):**
  - `REQUESTABLE_PLAN` (`src/modules/catalog/requestable-software/requestable-software.repo.ts`) loại `(K1, 12)` an toàn `NULL` (`OR` tường minh), giữ `K1` tháng `1` và `null`; ứng dụng chỉ có gói `K1` 12 tháng tự biến mất khỏi `/requestable-applications` và `/requestable-plans`.
  - `RequestFactsService.assess` nhận `continuesHeldGrant: boolean`, ném `409 ACCESS_REQUEST.PLAN_NOT_OFFERED` (sau check `RETIRED`) khi là `(K1, 12)` và `!continuesHeldGrant`; giữ `true` ở `RenewalRequestWriterService` (`VD-H3b`) và bỏ qua tại `RequestResubmissionService` (`VD-H3e`), chặn ở `AccessRequestService`, `RequestPreviewService`, `GroupSubmissionFactsService`, `RequestTicketPrecheckService` (`422 PLAN_NOT_OFFERED`).
  - `PlanService.assertK1CommitmentChangeAllowed` chặn chuyển từ `(K1, 12)` sang bất kỳ kiểu/cam kết nào khác (`K2` hoặc `K1` tháng `1`) khi còn quyền đang chạy (`validUntil > today` hoặc `null`) bằng `409 PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS` (`VD-H3c`).
- **H4 (Minh chứng đóng `INVOICE_DISCREPANCY` + kiểm quyền `EvidenceReadAccess`):**
  - Hai migration kế sau `20261231016000`:
    - `20261231020000_invoice_discrepancy_evidence_values`: thêm `INVOICE_DISCREPANCY` vào `"EvidenceOwnerKind"` và `INVOICE_DISCREPANCY_EVIDENCE` vào `"DocumentPurpose"`.
    - `20261231020100_invoice_discrepancy_evidence_checks`: cập nhật `document_attachments_purpose_fits_owner` và `document_attachments_evidence_purpose` trên `document_attachments`.
  - `ContractPolicy` cho `FINANCE` tải `INVOICE_DISCREPANCY_EVIDENCE`, ánh xạ vào `INVOICE_DISCREPANCY`; `EvidenceFilesController` mở `@RequireRoles` thêm `'FINANCE'` trên `GET /evidence-files` và `POST /evidence-files/:id/links`.
  - `InvoiceDiscrepancyClosureService.close` nhận `evidenceDocumentIds` (`0..3`), gọi `CatalogApi.attachRequiredEvidence` **bên trong** cùng transaction `this.runner.run`; `InvoiceDiscrepancyQueryService` trả `evidenceFiles` trong chi tiết & kết quả đóng.
  - `InvoiceDiscrepancyAccessService` + `InvoiceDiscrepancyEvidenceReadListener` (`EvidenceReadAccess`) chia sẻ `readableRow` ở L0 `invoice-discrepancy` (không import capability có controller `invoice-discrepancy-queue`), trả `404` thống nhất cho người dùng trái vai, IT Admin khác phòng hoặc đọc chéo `ownerKind`.
- **H5 (`#12`, `#13`, `#19`):**
  - `#12`: `InvoiceTaskRecipientService` gộp đọc theo lô (`getPurchaseFacts` một lần, `recipientsOfLots`), `InvoiceTaskRepo.subjectWhere` nhóm `IN` theo `subjectKind`; `slice-h1-unpaid-lots` xác nhận số câu SQL là `O(1)` cho `1` so với `50` thuê bao.
  - `#13`: `SubscriptionLineRepo.pricesOfMonth` viết lại dùng SQL `DISTINCT ON (line_id)` lọc `effective_month <= monthStart` theo `line_id = ANY(...)`, giữ fallback giá dòng hiện hành, `0n`, và chạy được trên `tx`.
  - `#19`: `RequestCostViewService` dùng `termRunWithFlagOf` (`LicensingSeatMonthApi` `grantedOn` → `SpendDecisionRepo` `APPROVED` → `submittedAt`) tính `cost.termCutAt` khớp logic thực cấp.

## GAP ghi nhận

- **GAP-H1 (tạm dừng H2):** `origin/feat/ai-g4-fix` chưa merge vào `origin/dev`, nên phần H2 (`SELLER_NAME_DIFFERS`, `preview` nhận `documentIds`) giữ lại, không sửa ngoài phạm vi chưa có nền AI đã chốt.
- **GAP-H2 (`InvoiceDiscrepancyAccessService` tại L0):** Tách phạm vi đọc (`scopeOf`, `readableRow`) sang `src/modules/requests/invoice-discrepancy/invoice-discrepancy-access.service.ts` để `InvoiceDiscrepancyEvidenceReadListener` không vi phạm gate `capability-graph` (cấm L0/L2 import capability có controller `invoice-discrepancy-queue`).

## Ví dụ nghiệp vụ & Đột biến

| Mã                    | Kiểm tra                                                                                                                                                                                                                       | Tệp                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| VD-H1, H1b, H1c, H1e  | Lô `STOCK` chưa tới hạn không lộ, quá hạn hiện trong `/purchase-invoices/missing-periods`, biến mất sau nộp hóa đơn, lọc IT Admin theo phạm vi, `unpaidPeriods()` không lẫn lô, `sweep` tạo đúng 1 tác vụ `dueOn = 2026-11-06` | `test/integration/requests/slice-h1-unpaid-lots.integration-spec.ts`          |
| VD-H1d, VD-H1g        | Lô `0đ` bị loại và đóng `ENDED`, sau khi sửa giá `0 -> 1M` `sweep` mở lại `OPEN` + ghi `before.closedReason = 'ENDED'`                                                                                                         | `test/integration/requests/slice-h1-unpaid-lots.integration-spec.ts`          |
| VD-H1f                | Lô `REQUEST` định tuyến theo IT Admin đang phụ trách phòng của Request, không theo `lot.responsibleItAdminEmployeeId`                                                                                                          | `test/integration/requests/slice-h1-unpaid-lots.integration-spec.ts`          |
| H5 #12                | `recipientsOf` giữ nguyên `O(1)` số câu SQL cho `1` vs `50` thuê bao                                                                                                                                                           | `test/integration/requests/slice-h1-unpaid-lots.integration-spec.ts`          |
| VD-H3, H3d            | Ẩn `(K1, 12)` và ứng dụng chỉ có gói đó; chặn preview/submit/group `409 ACCESS_REQUEST.PLAN_NOT_OFFERED` và ticket `422 PLAN_NOT_OFFERED`                                                                                      | `test/integration/requests/slice-h3-k1-annual.integration-spec.ts`            |
| VD-H3b, H3f, H3e, H3c | Cho gia hạn trong cửa sổ và gửi lại sau trả về; chặn gia hạn sau hết hạn (`409`); chặn đổi `(K1, 12)` sang `K2` khi còn seat sống (`validUntil > today`)                                                                       | `test/integration/requests/slice-h3-k1-annual.integration-spec.ts`            |
| VD-H5, VD-H5b         | `cost.termCutAt` dùng `termRunWithFlagOf` trên request đã duyệt và cấp (`grantedOn` 10/12 vs `submittedAt` 15/11)                                                                                                              | `test/integration/requests/slice-h3-k1-annual.integration-spec.ts`            |
| H5 #13                | `SubscriptionLineRepo.pricesOfMonth` lấy đúng giá tháng hiệu lực gần nhất, giữ fallback giá hiện hành và `0n`                                                                                                                  | `test/integration/catalog/subscription-line-prices.integration-spec.ts`       |
| VD-H4, H4b, H4c, H4d  | Đính 0–3 tệp khi đóng discrepancy, chặn 4 tệp (`422 TOO_MANY`), trả `404` thống nhất cho IT khác phòng / Finance đọc chéo `ROLE_RIGHT_EVIDENCE`, đua 2 kết nối cùng docId chỉ 1 thắng và bên thua rollback `OPEN`              | `test/integration/requests/slice-h4-discrepancy-evidence.integration-spec.ts` |

| Đột biến                                                                                                                 | Kết quả lúc thử                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `MUT-H1-A` — bỏ lọc `DEPARTMENTS` trong `overdueLotsOf` (`purchase-invoice-missing-periods-query.service.ts`)            | `VD-H1c` & `VD-H1f` đỏ (`slice-h1-unpaid-lots.integration-spec.ts:137`, `:248` nhận 1 dòng thay vì `[]`). Đã hoàn nguyên.            |
| `MUT-H1-B` — `resolveLot` luôn lấy `responsibleItAdminEmployeeId` bỏ qua `REQUEST` (`invoice-task-recipient.service.ts`) | `VD-H1f` đỏ (`slice-h1-unpaid-lots.integration-spec.ts:247` nhận `length 0` thay vì `1`). Đã hoàn nguyên.                            |
| `MUT-H1-C` — bỏ `.filter((lot) => today > lot.dueOn)` trong `overdueLotsOf`                                              | `VD-H1` đỏ (`slice-h1-unpaid-lots.integration-spec.ts:112` lộ lô ngay ngày đến hạn `2026-11-06`). Đã hoàn nguyên.                    |
| `MUT-H1b-A` — gộp `LICENSE_LOT` vào `unpaidPeriods()`                                                                    | `VD-H1e` đỏ (`slice-h1-unpaid-lots.integration-spec.ts:143` trả `false`). Đã hoàn nguyên.                                            |
| `MUT-H1b-B` — bỏ `lot.unitPriceMinor === 0n` ở `lotInvoiceStateOf` (`unpaid-lots.service.ts`)                            | `VD-H1d` đỏ (`slice-h1-unpaid-lots.integration-spec.ts:188` nhận 1 dòng lô `0đ` thay vì `[]`). Đã hoàn nguyên.                       |
| `MUT-H1b-C` — bỏ nhánh `LICENSE_LOT && ENDED` trong `nextState` (`invoice-task.policy.ts`)                               | `VD-H1g` đỏ (`slice-h1-unpaid-lots.integration-spec.ts:221` giữ `DONE`/`ENDED` thay vì `OPEN`). Đã hoàn nguyên.                      |
| `MUT-H3` — bỏ `!input.continuesHeldGrant` trong `RequestFactsService.assess`                                             | `VD-H3b` đỏ (`slice-h3-k1-annual.integration-spec.ts:166` trả `409` thay vì `201`). Đã hoàn nguyên.                                  |
| `MUT-H3b` — đảo điều kiện `assertK1CommitmentChangeAllowed` trong `PlanService`                                          | `VD-H3c` đỏ (`slice-h3-k1-annual.integration-spec.ts:151` trả `200` thay vì `409`). Đã hoàn nguyên.                                  |
| `MUT-H4-A` — `InvoiceDiscrepancyEvidenceReadListener.canRead` trả `true` mọi caller                                      | `VD-H4c` đỏ (`slice-h4-discrepancy-evidence.integration-spec.ts:161` trả `200` thay vì `404`). Đã hoàn nguyên.                       |
| `MUT-H4-B` — chuyển `attachRequiredEvidence` ra ngoài transaction đóng (`invoice-discrepancy-closure.service.ts`)        | `VD-H4d` đỏ (`slice-h4-discrepancy-evidence.integration-spec.ts:245` bên thua giữ `CLOSED` thay vì rollback `OPEN`). Đã hoàn nguyên. |
| `MUT-H4-C` — nới giới hạn `3 -> 5` trong `contract-evidence.service.ts` (`attachRequired`)                               | `VD-H4b` đỏ (`slice-h4-discrepancy-evidence.integration-spec.ts:201` trả `500` thay vì `422 TOO_MANY`). Đã hoàn nguyên.              |

## Kiểm tra

- `pnpm openapi:export`, `pnpm arch:graph`, `pnpm arch:routes` và kiểm sạch migration trên CSDL rỗng `d6_h_migcheck` (`prisma migrate deploy` + `prisma migrate diff --exit-code` = `0`): đạt.
- Unit, HTTP, gate và integration chạm tới + full pre-CI: đạt trước khi gộp vào `int/d6-dev`.
- Backend CI `feat/d6-h-invoice` (`1c6a7870d212c14c5346232b462f106387c1badd`): run `52340379959` **SUCCESS** (8/8 jobs; `integration (2)` chạy lại do vắt qua `00:00+07` giữa `seed-rerun`/`seed`).
- Gộp `--no-ff` vào `int/d6-dev` tại `82a74860d958150075fe5ac130e6786eb8095d04`.
