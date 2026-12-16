<!-- EGM target 13/12/2026: D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1b-bm10-fb07-2026-12-13 — SPEC, then PLAN + code PROMPT. Relative links resolve against that folder. -->

# SPEC 1.2 — Đợt 1b: đọc tệp BM-10 (FB-04, FB-05) và sàn đệm khi gửi phiên bản ngân sách (FB-07)

> 13/12/2026. 1.0 tách từ SPEC Đợt 1 1.2 (§4.4, §4.8); **1.1** sau EGM gọn 3 reviewer (`D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1b-1.0/compact_review_report.md`); **1.2** sau review của điều phối (D13-60).
> Quyết định: [D12-4, D12-15, D12-19, D13-20, D13-30 → D13-32, D13-40 → D13-43](../../coordinator/2026-12-13/DECISIONS.md). Đối chiếu `origin/dev` `24416dd7f`.
> **Bắt đầu code khi Đợt 1 (SPEC 1.5, `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md`) đã merge `dev`** — cần `carriedOverRowsOf`, `pendingCarriedOver`.

## 0. Thuật ngữ

**BM-10** = mẫu đề nghị ngân sách năm của phòng (`budgets/proposal/budget-proposal-template.policy.ts`; sheet `'BM-10'` do `policies/import-template/import-template.service.ts:74`
sinh: tiêu đề + các dòng trường + dòng trống + hàng tiêu đề cột + dòng mẫu + dòng Tổng). **Mục bỏ / dừng phiên / CI đỏ / lệnh kiểm / MUT**: như SPEC Đợt 1 1.5 §8, §9 (nhánh tạm
MUT là `mut/d1b-<MUT>`). Đường dẫn `budgets/…` = `src/modules/budgets/…`.

## 1. Mục tiêu

| Mã               | Việc                                                                                                                 | Quyết định                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| D (FB-04, FB-05) | Trưởng phòng nộp BM-10: đọc các dòng, kiểm thành tiền và tổng, lệch ⟹ chặn; xem trước khi tải tệp                    | D12-4, D12-19, D13-30 → D13-32, D13-42, D13-43 |
| G (FB-07)        | **Gửi** phiên bản năm Y: chặn khi `base + reserve < carriedOver + pendingCarriedOver`; **ký ban hành**: chỉ cảnh báo | D13-20, D13-40, D13-41                         |

## 2. Hiện trạng (đã đọc code)

- Nộp/nộp lại: `budget-proposals.controller.ts` (`budgetProposalSubmit`, `budgetProposalResubmit`, quyền `RequireRolesOrGrants(['MANAGER'], ['MANAGER'])` dòng 95), body
  `proposalBodySchema`/`resubmissionBodySchema` (`budgets/budget/budget.dto.ts:27-43`, `strictObject`), `ProposalService.submit/resubmit` (`budgets/proposal/proposal.service.ts:39-77`,
  toàn bộ trong `runner.run`), `ProposalSender` (`proposal-sender.service.ts:23-31,73-74`), binder (`budgets/attachment/proposal-attachment-binder.service.ts:30-43`:
  `target === 'PROPOSAL'`, `status === 'UPLOADED'`, `uploadedByEmployeeId === actor`; lỗi `BUDGET_ATTACHMENT.NOT_ATTACHABLE` 422). Tệp sau khi hoàn tất nằm ở `finalObjectKey`
  do server sao chép (`budget-attachment-completion.service.ts:77-88`); bản ghi có `sizeBytes`; không lưu etag.
- `.xlsx`: `data-import/employee-import/preview/employee-import-xlsx.service.ts` — zip guard (`MAX_UNCOMPRESSED_ZIP_BYTES` dòng 8, `assertZipUncompressedSize` dòng 119, ném
  `ImportFileUnreadableError`), `cellText` (dòng 145, đổi mọi ô sang chuỗi), `readSheet` (dòng 177-197, sheet đầu + hằng số import nhân sự). `budgets` không import `data-import`
  (`scripts/arch/tiers.cjs:8,17-23`); `infrastructure` không import module (`.dependency-cruiser.cjs:60-65`).
- `ObjectStoragePort` (`src/infrastructure/object-storage/object-storage.port.ts:36-50`) chỉ có `readPrefix`; adapter `s3-compatible-object-storage.adapter.ts`; fake `test/support/fake-object-storage.ts`.
- Lỗi budgets: lớp ở `budgets/budget/budget.errors.ts`, ánh xạ + `BUDGET_ERROR_EXAMPLES` ở `budget.http-errors.ts:319-372` (không có tệp messages budgets ở `src/app/messages`).
- Gửi: `version.service.ts:61-90` (khóa `yearLock`, `requireWithinAnnualCeiling` dòng 81). Ký ban hành: `version/issuance/version-issuance.service.ts` — `issueCode` (77-99) đọc phiên bản
  **không khóa** (chỉ phát mã trong giao dịch), `issue` (105-153) khóa phiên bản + năm, không kiểm số; phản hồi `VersionIssueResponseDto` = `{ versions: [...] }` (`version-issuance.dto.ts:31-33`).
  Phiên bản `origin = 'ADJUSTMENT'` sinh ra ở trạng thái **đã duyệt** (`version-adjustment-creation.service.ts:48,62`) ⟹ không bao giờ qua `send`. Cờ đỏ `belowCarriedOver` mô tả "never stops a sending or a decision" (`budget.dto.ts:234`, `cycle.dto.ts:132`, `budgets/README.md:100`).

## 3. Thiết kế

### 3.1. D — đọc BM-10

1. **Hạ tầng chung `src/infrastructure/spreadsheet/` (thư mục mới).** Dời **chỉ** zip guard: `assertZipUncompressedSize(bytes: Uint8Array, maxBytes)` và hằng số giới hạn, ném lỗi trung lập
   `SpreadsheetUnreadableError { reason: 'INVALID_XLSX' | 'UNCOMPRESSED_SIZE_EXCEEDED' }` (tệp `spreadsheet.errors.ts`). Thêm `openWorkbook(bytes)` (zip guard + `exceljs.load`).
   `data-import` gọi lại và **bọc** thành `ImportFileUnreadableError` cùng `reason` (hành vi + test import nhân sự giữ: `employee-import-xlsx.service.spec.ts`, `employee-import-zip-guard.spec.ts`
   chuyển phần kiểm zip sang spec của infra, phần kiểm `ImportFileUnreadableError` giữ ở data-import). `cellText`, `readSheet` **ở lại** data-import.
2. **`ObjectStoragePort.readObject(key, maxBytes): Promise<Uint8Array>`.** Adapter S3: `HeadObject`/`ContentLength` > `maxBytes` ⟹ ném `ObjectTooLargeError` (thêm vào `object-storage.errors.ts`)
   **trước** khi đọc thân; không có ⟹ lỗi NotFound như `readPrefix`. Thêm vào fake (`FakeStorageCall` `'readObject'`), `upload-inspection.spec.ts:12-20` (mock), spec adapter.
   `maxBytes` = `sizeBytes` của bản ghi tệp.
3. **Chọn tệp (D13-30).** `proposalFigures` (`budget.dto.ts:27-33`) thêm `formAttachmentId: z.uuid()` bắt buộc; `superRefine`: phải nằm trong `attachmentIds` ⟹ sai là `422 VALIDATION_ERROR`
   (đường có sẵn). Tệp khác là minh chứng.
4. **Đọc (D13-43).** Nhóm `budgets/proposal/form/` (điểm vào `proposal-form.policy.ts` — luật group của `docs/rules/module-structure.md`): `readProposalForm(workbook)`:
   - Sheet tên `'BM-10'` (nhiều sheet trùng tên ⟹ lấy sheet đầu tiên tên đó). Không có ⟹ `NOT_A_FORM`.
   - Quét tối đa **200 dòng × 20 cột**. Hàng tiêu đề = hàng đầu tiên có ô khớp nhãn `Phần mềm` (khớp sau khi trim, gộp khoảng trắng, không phân biệt hoa/thường); các nhãn cột khác của
     `BUDGET_PROPOSAL_TEMPLATE.columns` khớp cùng cách; không thấy hàng tiêu đề ⟹ `NOT_A_FORM`; thiếu nhãn cột ⟹ `MISSING_COLUMN` (cột = nhãn thiếu).
   - Dòng dữ liệu: từ sau hàng tiêu đề tới dòng có ô cột 1 **bắt đầu bằng** `Tổng cộng` (khớp như trên). Không thấy trong 200 dòng ⟹ `NO_TOTAL_ROW`. Không có dòng dữ liệu ⟹ `NO_LINES`.
     Dòng trống ở giữa ⟹ `BLANK_ROW`. Dòng sau Tổng bỏ qua.
   - Ô số: `number` nguyên ⟹ dùng; chuỗi chỉ gồm chữ số và dấu ngăn nghìn đúng nhóm 3 (`"375.000"`, `"1.234.567"`, `"375,000"`) ⟹ số; chuỗi khác (`"100.5"`, `"1,5"`, `"12.345.6"`, có chữ,
     khoảng trắng giữa, ký hiệu tiền), số thập phân, `Date`, `boolean`, ô lỗi công thức ⟹ `WRONG_TYPE`. Ô công thức: dùng `result` (số); không có `result` ⟹ Thành tiền tự tính
     `seats × giá × tháng`, ô Tổng tự cộng dòng. Tiền dùng `bigint`.
   - Cột bắt buộc theo `required` của mẫu (`Gói`, `Lý do` được trống) ⟹ trống là `REQUIRED_EMPTY`. `seats`, `giá` phải > 0 ⟹ không là `WRONG_TYPE`. `months` ngoài 1–12 ⟹ `MONTHS_OUT_OF_RANGE`.
5. **Kiểm, gom lỗi (D13-31).** Một mã `422 BUDGET.PROPOSAL_FORM_INVALID`, `details: { problems[], truncated }`, mỗi `problem`: `{ kind, row (số hàng Excel, 1-based) | null,
column (nhãn cột) | null, expected (chuỗi số) | null, actual (chuỗi) | null }`; tối đa **50** mục, quá ⟹ `truncated: true`. `kind` ∈ `FILE_UNREADABLE` (zip/xlsx hỏng —
   `SpreadsheetUnreadableError`), `NOT_A_FORM`, `MISSING_COLUMN`, `NO_TOTAL_ROW`, `NO_LINES`, `BLANK_ROW`, `REQUIRED_EMPTY`, `WRONG_TYPE`, `MONTHS_OUT_OF_RANGE`,
   `LINE_MISMATCH` (Thành tiền trong tệp ≠ seat × giá × tháng; `expected` = tính lại), `TOTAL_ROW_MISMATCH` (ô Tổng ≠ Σ seat × giá × tháng **tính lại**), `TOTAL_MISMATCH`
   (ô Tổng ≠ số đề nghị, sau khi số đề nghị đổi sang minor VND). Tiền tệ báo cáo ≠ VND ⟹ lỗi có sẵn `BUDGET.CURRENCY_NOT_REPORTING` (kiểm trước khi đọc). Lớp lỗi
   `BudgetProposalFormInvalidError` ở `budget.errors.ts` (câu en "The BM-10 file does not match the form or the amount asked for.", vi "Tệp BM-10 không đúng mẫu hoặc không khớp
   số đề nghị."), ánh xạ + ví dụ ở `budget.http-errors.ts`/`BUDGET_ERROR_EXAMPLES`.
6. **Thứ tự ở nộp/nộp lại (D13-43).** (a) schema (gồm `formAttachmentId ∈ attachmentIds`); (b) **ngoài giao dịch, đọc không khóa**: đầu mối Cost Center của người gọi + kỳ mở + năm mở
   (cùng hàm kiểm như trong giao dịch), với nộp lại: đề xuất thuộc người gọi và ở trạng thái được nộp lại; tệp `formAttachmentId` qua `BudgetAttachmentRepo.find` (`budget-attachment.repo.ts:42`)
   thỏa điều kiện binder và có `finalObjectKey` (null ⟹ coi như không thỏa: nộp ⟹ `BUDGET_ATTACHMENT.NOT_ATTACHABLE` 422, `form-check` ⟹ 404); tiền tệ báo cáo VND; (c) `readObject(finalObjectKey, sizeBytes)` + `openWorkbook` + `readProposalForm` + kiểm; lỗi ⟹ 422, không ghi gì; (d) giao dịch như nay
   (binder khóa và kiểm lại tệp — tệp đổi trạng thái giữa chừng ⟹ `NOT_ATTACHABLE` 422 có sẵn). **Không** kiểm etag (D13-43: khóa cuối do server tạo, không ghi đè được).
7. **Xem trước `POST /api/v1/budget-proposals/form-check`** (`operationId` `budgetProposalFormCheck`, `@Post('form-check')`), cùng decorator quyền với nộp + `requireHeadOfAnyUnit`.
   Body `{ attachmentId: uuid, amount?: chuỗi tiền cùng kiểu với requestedAmount }`. Tệp không thỏa điều kiện binder hoặc không thuộc người gọi ⟹ `404 BUDGET_ATTACHMENT.NOT_FOUND`.
   Mỗi người gọi **một** lần đọc cùng lúc (khóa trong bộ nhớ theo `employeeId`; đang đọc ⟹ ném `HttpException` 429 để bộ lọc trả mã có sẵn `HTTP_TOO_MANY_REQUESTS` — cùng mã của `ThrottlerGuard` toàn cục, `src/infrastructure/http/openapi-rate-limit.ts`).
   Trả `200 { lines[], linesTotalMinor, formTotalMinor | null, problems[], truncated }` (thiếu `amount` ⟹ bỏ `TOTAL_MISMATCH`). Không ghi gì, không audit.
8. **Lưu (D13-42).** Migration `prisma/migrations/20261231004000_budgets_proposal_form_lines/migration.sql`: `ALTER TABLE "budget_proposals" ADD COLUMN "form_lines" JSONB;` — Prisma
   `formLines Json? @map("form_lines")` ở `prisma/models/budgets.prisma` (model `BudgetProposal` dòng ~71). Nội dung `{ attachmentId, lines[{ software, plan, seats, monthlyPriceMinor,
months, amountMinor, reason }], linesTotalMinor, formTotalMinor }`, chuỗi cắt 200 ký tự, tối đa 200 dòng. Chỉ `GET /budget-proposals/:id` (`proposalSchema` `budget.dto.ts:163`)
   trả `formLines`; danh sách (`proposalSummarySchema` `:193`) trả `formTotalMinor`, `formLineCount`. Sửa `ProposalRecord`/`toRecord`/`insert` (`budgets/budget/proposal.repo.ts`),
   `proposal-view.service.ts:78-116`. Gate `api-collection`: thêm khóa `budgetProposalGet#proposal.formLines.lines` (`maxItems` 200) + sự kiện `added` (finding `LD-n` mới, owner
   thư mục `docs/workspace/items/` có sẵn gần nhất — mục bỏ nếu không có).
9. **Chữ, mẫu.** Ghi chú mẫu (`budget-proposal-template.policy.ts:3-9,96`) ⟹ "hệ thống đọc các dòng và đối chiếu với số đề nghị"; cột Số tháng (`:66`) bỏ "Quyền dùng lâu dài tính đủ 12 tháng".
   Mô tả OpenAPI "there are no lines" (`budget-proposals.controller.ts:101,124,160`, `budget.dto.ts:26,174`, `proposal-sender.service.ts:22`) sửa.

### 3.2. G — sàn đệm (D13-20, D13-40, D13-41)

- **Gửi** (`version.service.ts` `send`): sau `requireWithinAnnualCeiling` (dòng 81), trong cùng khóa: phiên bản mà
  `base + reserve < carriedOver + pendingCarriedOver` (Cost Center + năm của phiên bản; số qua `CarriedOverContributions` của Đợt 1 — tổng `APPROVED`, `PENDING_SPEND`) ⟹
  `409 BUDGET.BELOW_CARRIED_OVER_WITH_PENDING`, `details: { carriedOverMinor, pendingCarriedOverMinor, totalMinor, shortfallMinor }` (chuỗi). Vi phạm trần năm báo trước.
  Lớp lỗi ở `budget.errors.ts` (en "The version is below what the year already carries, pending requests included.", vi "Phiên bản thấp hơn số năm này đã mang theo, kể cả yêu cầu đang chờ.").
  **Phiên bản điều chỉnh (D13-41)** không qua `send` (sinh ra đã duyệt) ⟹ **không** thêm nhánh `origin` ở `send`; sàn gồm khoản chờ **không** áp ở tạo phiên bản điều chỉnh
  (chỉ sàn `BELOW_CARRIED_OVER` của Đợt 1 §4.2.3).
- **Ký ban hành** (`issueCode`, `issue`): **không chặn**; phản hồi `issue` thêm `warnings` **cạnh** `versions`: `{ versions: [...], warnings: [{ versionId, shortfallMinor }] }`
  (thêm trường, không phá hình cũ), mỗi phiên bản thiếu một mục, đọc không khóa, sau `confirmations.verify`. `issueCode` không đổi.
- Mô tả cờ `belowCarriedOver` (`budget.dto.ts:234`, `cycle.dto.ts:132`, `budgets/README.md:100`) ⟹ "chặn khi gửi phiên bản (gồm khoản chờ), không chặn khi duyệt/ký ban hành".

## 4. Contract

`formAttachmentId` bắt buộc ở nộp/nộp lại (**breaking** — tài liệu API cho FE, FE sửa trước deploy); route `form-check`; `formLines` (chi tiết), `formTotalMinor`, `formLineCount` (danh sách);
`warnings` ở ký ban hành; mã lỗi mới. Registry: `test/support/openapi-example-route-codes-budgets.ts` (`budgetProposalSubmit` 189-207, `budgetProposalResubmit` 166-183 thêm 422; `budgetVersionSend`
272-283 thêm 409; entry mới `budgetProposalFormCheck`), `test/support/openapi-example-manifest.ts:120-152` (`budgetProposalFormCheck: 'BUDGET_PROPOSAL.FORM_CHECKED'`),
`test/support/api-coverage-manifest.ts:64-71` (route mới).

## 5. Test bị ảnh hưởng và công cụ test

- **Helper mới** `test/support/bm10-file.ts`: dựng `.xlsx` BM-10 hợp lệ (dòng, tổng khớp số đề nghị) bằng `import-template.service` và ghi vào fake/MinIO tại `final_object_key`
  (`budget-files.ts` `uploadedProposalFile` dùng helper này, trả cả `attachmentId` cho `formAttachmentId`).
- Sửa setup (giữ kỳ vọng): `test/support/budget-harness.ts`, `builders/budget.builder.ts`, `flows/flow-budget.ts`, `budget-attachment-harness.ts`, `budget-files.ts`;
  `test/flows/mf4-budget.flow-spec.ts`, `mf1-request-contract.flow-spec.ts`; `test/integration/requests/budget-proposals.integration-spec.ts`; `test/integration/budgets/budget-proposal-attachments`,
  `budget-lifecycle-guards`, `new-department-head-b3`, `budget-attachment-access`, `budget-attachment-expiry`; `identity-access/manager-scope.integration-spec.ts:88`;
  `dashboards/dashboards-http.integration-spec.ts`; `test/http/dashboards/dashboards.http-spec.ts`, `test/http/budgets/budget-bm10-routes.http-spec.ts`, `budget-attachments.http-spec.ts`,
  `test/http/requests/dot-1-removed-fields.http-spec.ts:256-276`; `test/e2e/budget-version.e2e-spec.ts`. Tệp nào ngoài danh sách đỏ vì thiếu `formAttachmentId` ⟹ cùng cách sửa setup.
- Seed: `src/cli/seed/steps/budget.steps.ts:70-89` gửi `formAttachmentId`; `budget-files.ts:35-57` `proposalFile` sinh tệp khớp tổng (bỏ "dòng cân" nếu làm lệch); `budget.steps.spec.ts`,
  `budget-files.spec.ts`, `file-kit.ts`, `bm10-template.fake.ts`.
- Cờ đỏ: test khẳng định gửi không bị chặn khi `belowCarriedOver` ⟹ sửa kỳ vọng theo §3.2 (ghi thân commit).

## 6. Ví dụ (`VD-n`)

| VD     | Đầu vào                                                                                                                   | Kết quả                                                                                           | Loại               |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------ |
| VD-31  | Tệp mẫu: Figma 6 × 375.000 × 12 = 27.000.000; Jira 20 × 180.000 × 12 = 43.200.000; Tổng 70.200.000; số đề nghị 70.200.000 | Nộp được; chi tiết có `formLines` 2 dòng, `formTotalMinor` 70.200.000                             | unit + integration |
| VD-32  | Như VD-31, số đề nghị 70.000.000                                                                                          | 422, `problems` = `[TOTAL_MISMATCH]`; không tạo đề xuất                                           | unit + integration |
| VD-33  | Dòng Figma Thành tiền 27.500.000, ô Tổng 70.700.000                                                                       | `LINE_MISMATCH` hàng Figma (expected 27000000) **và** `TOTAL_ROW_MISMATCH` (expected 70200000)    | unit               |
| VD-34  | Hai dòng đúng, ô Tổng 70.000.000                                                                                          | `TOTAL_ROW_MISMATCH`                                                                              | unit               |
| VD-35  | `formAttachmentId` là PDF                                                                                                 | `FILE_UNREADABLE`                                                                                 | unit               |
| VD-36  | `formAttachmentId` không trong `attachmentIds`                                                                            | `422 VALIDATION_ERROR`, không đọc tệp                                                             | http               |
| VD-37  | Thiếu cột _Số seat_                                                                                                       | `MISSING_COLUMN` (Số seat)                                                                        | unit               |
| VD-38  | Đơn giá `"375.000"`; ô khác `"100.5"`                                                                                     | 375000 hợp lệ; `"100.5"` ⟹ `WRONG_TYPE`                                                           | unit               |
| VD-39  | Thành tiền công thức có `result`; công thức không `result`; ô Tổng không `result`                                         | Dùng `result`; không có ⟹ tự tính / tự cộng                                                       | unit               |
| VD-39a | Dòng trống giữa Figma và Jira                                                                                             | `BLANK_ROW` đúng hàng                                                                             | unit               |
| VD-39b | Số tháng 13                                                                                                               | `MONTHS_OUT_OF_RANGE`                                                                             | unit               |
| VD-39c | Cột _Gói_ trống                                                                                                           | Hợp lệ                                                                                            | unit               |
| VD-39d | Tệp zip giải nén vượt giới hạn                                                                                            | `FILE_UNREADABLE`; import nhân sự vẫn `ImportFileUnreadableError` `UNCOMPRESSED_SIZE_EXCEEDED`    | unit               |
| VD-39e | Không có dòng Tổng trong 200 dòng; bảng có tiêu đề nhưng 0 dòng                                                           | `NO_TOTAL_ROW`; `NO_LINES`                                                                        | unit               |
| VD-39f | 80 dòng đều sai Thành tiền                                                                                                | 50 `problems`, `truncated: true`                                                                  | unit               |
| VD-39g | Nhãn tiêu đề viết `"  phần   MỀM "`, dòng Tổng `"Tổng cộng"` (không phần ngoặc)                                           | Đọc được                                                                                          | unit               |
| VD-40  | `form-check` tệp VD-33                                                                                                    | `200`, `problems` như VD-33; không tạo đề xuất                                                    | integration        |
| VD-40b | `form-check` tệp người khác tải lên                                                                                       | `404 BUDGET_ATTACHMENT.NOT_FOUND`                                                                 | integration        |
| VD-40c | Người không còn là trưởng phòng gọi `form-check`                                                                          | 403 như route nộp                                                                                 | http               |
| VD-41  | Nộp lại với tệp VD-32                                                                                                     | 422 `PROPOSAL_FORM_INVALID`                                                                       | integration        |
| VD-41b | Nộp khi kỳ đã khóa, tệp hợp lệ                                                                                            | Lỗi kỳ khóa có sẵn, **không** đọc tệp (fake ghi nhận 0 lần `readObject`)                          | integration        |
| VD-47  | Cost Center có `carriedOver` 2.000.000, `pendingCarriedOver` 500.000; gửi phiên bản 2027 tổng 2.200.000                   | `409 BELOW_CARRIED_OVER_WITH_PENDING` (shortfall 300.000)                                         | integration        |
| VD-48  | Như VD-47, tổng 2.500.000                                                                                                 | Gửi được                                                                                          | integration        |
| VD-49  | Phiên bản đã duyệt tổng 2.500.000; sau `issueCode` một Request chờ thêm 100.000 phần 2027; `issue`                        | Ký thành công; `warnings` có phiên bản đó, shortfall 100.000                                      | integration        |
| VD-50  | Khoản chờ thuộc Cost Center khác                                                                                          | Không ảnh hưởng                                                                                   | integration        |
| VD-51  | FIN chưa có phiên bản 2027, `carriedOver` 600.000, `pendingCarriedOver` 300.000; điều chỉnh `TRANSFER` 700.000 sang FIN   | Tạo được phiên bản điều chỉnh 700.000 (≥ 600.000, dù < 900.000) — sàn khoản chờ không áp (D13-41) | integration        |

## 7. `MUT-n`

| MUT   | Chỗ          | Đổi                                                        | Chết bởi     | Chạy |
| ----- | ------------ | ---------------------------------------------------------- | ------------ | ---- |
| MUT-1 | kiểm dòng    | bỏ thừa số số tháng                                        | VD-31, VD-33 | máy  |
| MUT-2 | kiểm tổng    | so ô Tổng với số đề nghị bằng tổng dòng tệp thay vì ô Tổng | VD-32, VD-34 | máy  |
| MUT-3 | gom lỗi      | dừng ở lỗi đầu                                             | VD-33        | máy  |
| MUT-4 | đọc          | bỏ qua dòng trống                                          | VD-39a       | máy  |
| MUT-5 | `form-check` | bỏ kiểm người tải                                          | VD-40b       | CI   |
| MUT-6 | sàn đệm      | bỏ `pendingCarriedOver`                                    | VD-47        | CI   |
| MUT-7 | sàn đệm      | áp sàn gồm khoản chờ ở tạo phiên bản điều chỉnh            | VD-51        | CI   |
| MUT-8 | sàn đệm      | không lọc Cost Center                                      | VD-50        | CI   |
| MUT-9 | thứ tự nộp   | đọc tệp trước kiểm kỳ                                      | VD-41b       | CI   |

## 8. Đặt tệp

| Tệp                                                                                                             | Thư mục                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `spreadsheet.errors.ts`, `zip-guard.ts`, `workbook.ts` + spec                                                   | `src/infrastructure/spreadsheet/` (mới)                                                                                                                                                          |
| `readObject`                                                                                                    | `object-storage.port.ts`, `s3-compatible-object-storage.adapter.ts`, `object-storage.errors.ts` (có sẵn)                                                                                         |
| `proposal-form.policy.ts` (điểm vào), `proposal-form-reader.policy.ts`, `proposal-form-check.service.ts` + spec | `src/modules/budgets/proposal/form/` (mới)                                                                                                                                                       |
| route `form-check`                                                                                              | `budget-proposals.controller.ts` (có sẵn)                                                                                                                                                        |
| lỗi, ánh xạ                                                                                                     | `budget.errors.ts`, `budget.http-errors.ts` (có sẵn; **không** thêm tệp vào `budgets/budget/` 25/25)                                                                                             |
| sàn đệm                                                                                                         | `budgets/budget/budget.policy.ts` (hàm thuần, tệp có sẵn) + `version.service.ts`, `version-issuance.service.ts`, `version-issuance.dto.ts` (có sẵn; không thêm tệp vào `budgets/version/` 25/25) |

Đăng ký provider mới ở `budgets.module.ts`.

## 9. Việc đi kèm (điều phối)

Tài liệu API cho FE (breaking `formAttachmentId`, `form-check`, `formLines`, `warnings`, mã lỗi); QĐ mới D13-20, D13-30 → D13-32, D13-40 → D13-43; mẫu BM-10 trong Docs.

## 10. Lịch sử

1.0 (13/12) tách từ Đợt 1. **1.1 (13/12)** sau EGM gọn: ký ban hành chỉ cảnh báo; sàn trừ phiên bản điều chỉnh; `formLines` chỉ chi tiết; bộ mặc định kỹ thuật (giới hạn, `kind` mới,
khớp nhãn, thứ tự kiểm trước khi đọc, bỏ etag, lỗi theo quy ước budgets); helper test BM-10, danh sách test/seed; registry; đặt tệp.
**1.2 (13/12)** — review điều phối (đọc code): phiên bản điều chỉnh sinh ra đã duyệt nên bỏ nhánh `origin` ở `send`, VD-51/MUT-7 viết lại theo đường tạo điều chỉnh; `warnings` cạnh `versions`; `finalObjectKey` null; `budgets/version` 25/25; mô tả `issueCode` đúng code.

## Detailed Implementation Plan

(PLAN.md và PROMPT-NEON.md của gói, nguyên văn)

### PLAN 1.2 — Đợt 1b `feat/d1b-bm10-fb07`

> Theo [SPEC 1.2](SPEC.md). Nhánh từ `origin/dev` **sau khi Đợt 1 merge**. Tuần tự U1 → U8, một phiên. Vòng mỗi task: test `VD-n` (unit thấy đỏ; http/integration viết, chạy CI) ⟹
> code ⟹ lệnh SPEC Đợt 1 1.5 §8 ⟹ MUT "máy" của task ⟹ commit ⟹ một dòng `PROGRESS.md`. Lỗi theo SPEC Đợt 1 1.5 §9. Đặt tệp theo SPEC §8.

| Task | SPEC | Việc | VD | MUT | Xong khi |
| --- | --- | --- | --- | --- | --- |
| U1 | §3.1.1 | `src/infrastructure/spreadsheet/` (zip guard, `openWorkbook`, lỗi trung lập); data-import bọc lỗi | VD-39d | — | typecheck; `arch:check`; spec import nhân sự giữ kỳ vọng |
| U2 | §3.1.2 | `readObject` + `ObjectTooLargeError` + fake + mock `upload-inspection.spec.ts` | — | — | typecheck; spec adapter (đọc đủ, quá cỡ, không có) |
| U3 | §3.1.4–3.1.5 | `budgets/proposal/form/` đọc + kiểm; lỗi `BudgetProposalFormInvalidError` | VD-31 → VD-39g | MUT-1 → 4 (máy) | unit xanh |
| U4 | §5 | Helper `test/support/bm10-file.ts`; sửa setup test + seed theo SPEC §5 | — | — | typecheck; spec seed xanh |
| U5 | §3.1.3, §3.1.6, §3.1.8, §3.1.9, §4 | `formAttachmentId`; thứ tự nộp/nộp lại; migration `20261231004000_budgets_proposal_form_lines`; `formLines`/`formTotalMinor`/`formLineCount`; gate `api-collection`; registry; chữ | VD-36, VD-41, VD-41b | MUT-9 (CI) | typecheck; `test:gates`; `openapi:export` |
| U6 | §3.1.7 | Route `form-check` + registry | VD-40 → VD-40c | MUT-5 (CI) | như U5 |
| — | **Mốc CI 1** | `git push`; `gh workflow run ci.yml --ref feat/d1b-bm10-fb07` | — | — | CI xanh hoặc §9 |
| U7 | §3.2 | Sàn đệm ở gửi; `warnings` ở ký ban hành; mô tả cờ đỏ | VD-47 → VD-51 | MUT-6 → 8 (CI) | typecheck; `openapi:export` |
| U8 | — | MUT CI (`mut/d1b-<MUT>`), `openapi:export` cuối, push, `ci.yml` + `nightly.yml -f ref=$(git rev-parse HEAD)`, `PROGRESS.md` | — | MUT CI | CI + nightly xanh trên SHA cuối; 9 MUT ghi kết quả |

### PROMPT cho Neon — Đợt 1b `feat/d1b-bm10-fb07` (SPEC 1.2, PLAN 1.2)

Bạn code Đợt 1b cho BE SaaS-Sentry: đọc tệp BM-10 khi trưởng phòng nộp đề nghị ngân sách, và sàn đệm khi Finance gửi phiên bản ngân sách (ký ban hành chỉ cảnh báo).

**Chỉ bắt đầu khi** Owner ghi trong tin nhắn giao việc "Đợt 1 đã merge dev" **và** sau `git fetch origin`, lệnh `git grep -n "carriedOverRowsOf" origin/dev -- src` có kết quả. Thiếu một trong hai ⟹ không làm gì, ghi `"D:/FPT/FALL2026/NOTE MD/logs.txt"` dòng `<dd/mm hh:mm> feat/d1b-bm10-fb07 CHƯA-BẮT-ĐẦU <lý do>` rồi dừng.

## Đọc trước

1. SPEC 1.2 + PLAN 1.2: `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1b-bm10-fb07-2026-12-13/` (đọc trên đĩa, không sửa `coord-1204`).
2. SPEC Đợt 1 **1.5** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/d1-so-lieu-2026-12-12/SPEC.md` §8 (lệnh, MUT máy/CI — nhánh tạm `mut/d1b-<MUT>`) và §9 (mục bỏ, dừng phiên, CI đỏ) — áp nguyên.
3. Repo BE: `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/rules/module-structure.md` (tầng module).

## Nhánh

`git fetch origin && git switch -c feat/d1b-bm10-fb07 origin/dev` trong checkout BE của bạn (không `coord-1204`). Tuần tự U1 → U8.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development` (mỗi task); U5 migration: `.claude/skills/create-migration/SKILL.md` — SPEC thắng skill (SQL tay,
không `db:migrate:dev`), agent `prisma-migration-reviewer` được gọi; lệnh kiểm SPEC Đợt 1 §8 thắng `be-quick-check`; `superpowers:verification-before-completion`.

## LUẬT CỨNG

1. Làm đúng SPEC 1.2; điều SPEC chưa nói ⟹ mục bỏ, `D-n`, làm tiếp; **không** tự chọn phương án.
2. `budgets` không import `data-import` (`pnpm arch:check` phải xanh); hạ tầng chung ở `src/infrastructure/spreadsheet/`.
3. Mỗi `VD-n` ≥ 1 test, không sửa kỳ vọng; test import nhân sự giữ kỳ vọng; test/seed thiếu `formAttachmentId` sửa setup theo SPEC §5 (giữ kỳ vọng); đặt tệp theo SPEC §8.
4. Một migration `20261231004000_budgets_proposal_form_lines`; không sửa migration có sẵn, không sửa `merged-migrations.txt`.
5. Không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed, `db:migrate:dev` trên máy.
6. Mốc CI 1 sau U6; cuối U8: `gh workflow run ci.yml --ref feat/d1b-bm10-fb07` và `gh workflow run nightly.yml --ref feat/d1b-bm10-fb07 -f ref=$(git rev-parse HEAD)` (push trước).
7. Push chỉ `feat/d1b-bm10-fb07` và nhánh tạm `mut/d1b-*` (xóa sau khi ghi). Không mở PR, không push/merge `dev`/`main`. Không secret. Commit không attribution AI.

## Báo cáo

`docs/reviews/packages/d1b-bm10-fb07-2026-12-13/PROGRESS.md` trên nhánh: mỗi task một dòng, bảng 9 `MUT-n` (máy/CI), bảng `D-n`, link CI + nightly. Một dòng
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm> feat/d1b-bm10-fb07 <SHA 7> <CI xanh|đỏ> <số D-n>`.
