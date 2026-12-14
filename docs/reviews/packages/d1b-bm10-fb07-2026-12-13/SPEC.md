# SPEC 1.4 — Đợt 1b: đọc tệp BM-10 (FB-04, FB-05) và sàn đệm khi gửi phiên bản ngân sách (FB-07)

> 13/12/2026. **1.3** sau EGM đầy đủ 5 stage (`D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1b-1.2/consolidated_review_report.md`) và lựa chọn Owner D13-68 → D13-71.
> Quyết định: [DECISIONS 13/12](../../coordinator/2026-12-13/DECISIONS.md) — D12-4, D12-19, D13-20, D13-30 → D13-32, D13-40 → D13-43, D13-60, D13-68 → D13-71.
> **Hai nấc (D14-1, 14/12):** §3.1 (đọc BM-10, `form-check` — U1 → U5) code ngay song song Đợt 1; §3.2 (sàn FB-07 — U6) chỉ sau khi Đợt 1 (SPEC 1.7, `../d1-so-lieu-2026-12-12/SPEC.md`)
> merge `dev` — cần `carriedOverRowsOf` (Đợt 1 §4.2.1). Điều phối đã kiểm: §3.1 không dùng hàm/tệp nào Đợt 1 tạo.
> Đường dẫn `budgets/…` = `src/modules/budgets/…`. Dẫn **tên hàm**; số dòng chỉ để tìm nhanh (A1, A2, Đợt 1 làm lệch dòng).

## 0. Thuật ngữ

- **BM-10**: mẫu đề nghị ngân sách năm của phòng (`budgets/proposal/budget-proposal-template.policy.ts` `BUDGET_PROPOSAL_TEMPLATE`; sheet `'BM-10'` do
  `policies/import-template/import-template.service.ts` sinh). Cột (nhãn đầy đủ trong mẫu ⟹ trường): `Phần mềm` ⟹ `software` (bắt buộc), `Gói` ⟹ `plan` (tùy chọn), `Số seat` ⟹
  `seats`, `Đơn giá / seat / tháng (VND, chưa thuế)` ⟹ `monthlyPrice`, `Số tháng` ⟹ `months`, `Thành tiền (VND, chưa thuế)` ⟹ `amount`, `Lý do cần` ⟹ `reason` (tùy chọn).
  Dòng Tổng: ô ở cột `Phần mềm` bắt đầu bằng `Tổng cộng`.
- **Số đề nghị** = `requestedAmount` của đề xuất. **Minor** = số nguyên đồng (VND không có đơn vị nhỏ hơn); tiền trong JSON và phản hồi là **chuỗi** thập phân.
- **base**, **reserve** = số cơ sở, dự phòng của phiên bản; **carriedOver** = số Request đã duyệt chi mang sang năm của phiên bản; **khoản chờ** = số Request đang chờ người duyệt
  chi mang sang năm đó — cả hai lấy từ `carriedOverRowsOf(year)` của Đợt 1 (nhóm `APPROVED` / `PENDING_SPEND`), lọc theo Cost Center của phiên bản.
- **Mục bỏ / dừng phiên / CI đỏ / lệnh kiểm / MUT máy-CI**: như SPEC Đợt 1 bản 1.7 §8, §9 (nhánh tạm MUT `mut/d1b-MUT-<n>`).

## 1. Mục tiêu

| Mã               | Việc                                                                                                                                                                 | Quyết định                                                      |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| D (FB-04, FB-05) | Trưởng phòng nộp BM-10: hệ thống đọc các dòng, kiểm Thành tiền và Tổng, so với số đề nghị; lệch ⟹ chặn. Xem trước kết quả kiểm sau khi tệp đã tải lên, trước khi nộp | D12-4, D12-19, D13-30 → D13-32, D13-42, D13-43, D13-68 → D13-70 |
| G (FB-07)        | **Gửi** phiên bản năm Y: chặn khi `base + reserve < carriedOver + khoản chờ`; **ký ban hành**: chỉ cảnh báo                                                          | D13-20, D13-40, D13-41, D13-71                                  |

**Không làm:** nhập dòng BM-10 vào phiên bản ngân sách; cảnh báo số seat vượt số người (D13-32); chặn ở duyệt/ký ban hành; câu thông báo lỗi tiếng Việt (D13-70); chặn tiêm
công thức (không có đường xuất `form_lines`).

## 2. Hiện trạng (đã đọc code)

- Nộp/nộp lại: `budget-proposals.controller.ts` (`budgetProposalSubmit`, `budgetProposalResubmit`, `RequireRolesOrGrants(['MANAGER'], ['MANAGER'])`), body `proposalBodySchema` /
  `resubmissionBodySchema` (`budgets/budget/budget.dto.ts`, cùng dùng đối tượng `proposalFigures`), `ProposalService.submit` / `resubmit` (`budgets/proposal/proposal.service.ts`, toàn
  bộ trong `runner.run`; `resubmit` dùng `ownedUnlocked`, `cycleUnlessEnded`, `ownedLocked`), `ProposalSender.send` (`proposal-sender.service.ts`: `requireHeadedCostCenter`,
  `costCenterInUse`, `yearIsOpen`, `requireOpenCycle` khóa kỳ `SHARE`, `facts.money`, `yearLock`, `proposals.insert`, `binder.bind`). Binder
  (`budgets/attachment/proposal-attachment-binder.service.ts`): `target === 'PROPOSAL'`, `status === 'UPLOADED'`, `uploadedByEmployeeId === actor`; lỗi
  `BUDGET_ATTACHMENT.NOT_ATTACHABLE` 422. Tệp hoàn tất nằm ở `finalObjectKey` do server sao chép; `sizeBytes` đã được kiểm bằng `contentLength` lúc hoàn tất
  (`upload-inspection.ts`).
- `.xlsx`: `data-import/employee-import/preview/employee-import-xlsx.service.ts` — `MAX_UNCOMPRESSED_ZIP_BYTES`, `assertZipUncompressedSize(bytes: Buffer, maxBytes)` (ném
  `ImportFileUnreadableError`), kiểm chữ ký `PK\x03\x04` + bắt lỗi `load` (`INVALID_XLSX`), `cellText`, `readSheet`. `budgets` không import `data-import`; `infrastructure` không import module.
- `ObjectStoragePort.readPrefix(key, length)` đọc cả tệp khi `length = sizeBytes` (tiền lệ `catalog/contract/document.service.ts`); NotFound chỉ nhận biết theo tên ở adapter.
- Lỗi budgets: lớp ở `budgets/budget/budget.errors.ts` (chỉ câu tiếng Anh), ánh xạ + `BUDGET_ERROR_EXAMPLES` ở `budget.http-errors.ts` (`toBudgetApiException`).
- Gửi: `VersionService.send` (`budgets/version/version.service.ts`): khóa `yearLock`, `requireWithinAnnualCeiling`. Ký ban hành: `VersionIssuanceService.issueCode` đọc phiên bản không
  khóa (chỉ phát mã trong giao dịch); `issue` khóa phiên bản + `lockYears` trong cùng giao dịch, trả `VersionWire[]`; controller dựng `{ versions }`
  (`version-issuance.controller.ts`). Phiên bản `origin = 'ADJUSTMENT'` sinh ra đã duyệt (`version-adjustment-creation.service.ts`) ⟹ không qua `send`.
- Cờ đỏ: `belowCarriedOver`, `carriedOverShortfall` (`budgets/budget/budget.policy.ts`), tính ở `BaselineFlags.of`, `version-view.service.ts`; mô tả "never stops a sending or a decision"
  (`budget.dto.ts`, `cycle.dto.ts`, `budget-versions.controller.ts`, `budgets/README.md`).
- Cột JSON phải đi qua codec `nullableJsonColumn` (`src/infrastructure/database/json-column.ts`; `docs/rules/database-business.md`; mẫu `version/version-history-snapshot.json.ts`).
- Route danh sách chỉ đọc trường tóm tắt (`docs/rules/api-contract.md` luật 5, 6).

## 3. Thiết kế

### 3.1. D — đọc BM-10

1. **Hạ tầng `src/infrastructure/spreadsheet/` (mới):** dời **nguyên** `assertZipUncompressedSize` + các hàm đọc central directory + `MAX_UNCOMPRESSED_ZIP_BYTES` sang `zip-guard.ts`
   (tham số đổi thành `Uint8Array`, bên trong `Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength)` — không sao chép); lỗi trung lập `SpreadsheetUnreadableError { reason:
'INVALID_XLSX' | 'UNCOMPRESSED_SIZE_EXCEEDED' }` (`spreadsheet.errors.ts`); `openWorkbook(bytes, maxUncompressedBytes)` (`workbook.ts`) = kiểm chữ ký `PK\x03\x04` + zip guard +
   `exceljs.load` (lỗi `load` ⟹ `INVALID_XLSX`). `data-import` import từ infra, bọc `SpreadsheetUnreadableError` thành `ImportFileUnreadableError` **cùng `reason`** bằng một
   `catch`; `cellText`, `readSheet` ở lại. Spec phần zip của `employee-import-zip-guard.spec.ts` dời sang `src/infrastructure/spreadsheet/zip-guard.spec.ts` (giữ kỳ vọng);
   phần kiểm `ImportFileUnreadableError` ở lại data-import.
2. **Đọc tệp (D13-71):** **không** thêm hàm vào `ObjectStoragePort`. Hằng số `BM10_MAX_BYTES = 1_048_576` và `BM10_MAX_UNCOMPRESSED_BYTES = 5_242_880` ở `budgets/proposal/form/`.
   `sizeBytes > BM10_MAX_BYTES` ⟹ `FILE_UNREADABLE` (không đọc). Đọc `readPrefix(finalObjectKey, sizeBytes)`, rồi `openWorkbook(bytes, BM10_MAX_UNCOMPRESSED_BYTES)`.
   Ánh xạ: đối tượng không tồn tại (lỗi tên `NotFound`) ⟹ `FILE_UNREADABLE`; `SpreadsheetUnreadableError` ⟹ `FILE_UNREADABLE`; `ObjectStorageUnavailableError` ⟹ 503 qua
   `toUnavailableApiException` có sẵn.
3. **Chọn tệp (D13-30):** `formAttachmentId: z.uuid()` bắt buộc; thêm `.superRefine` "phải nằm trong `attachmentIds`" vào **cả** `proposalBodySchema` và `resubmissionBodySchema`
   (mẫu `decisionBodySchema`) ⟹ sai là `422 VALIDATION_ERROR`. Tệp khác là minh chứng, không đọc.
4. **Đọc (D13-43)** — `readProposalForm(workbook): ProposalFormRead` (`proposal-form-reader.policy.ts`, chỉ gọi qua `proposal-form.policy.ts`):
   - Sheet tên khớp `'BM-10'` (chuẩn hóa như nhãn; nhiều sheet trùng ⟹ sheet đầu). Không có ⟹ `NOT_A_FORM`.
   - Quét tối đa **200 hàng × 20 cột** tính từ hàng 1, cột A. Khớp nhãn = trim + gộp khoảng trắng + không phân biệt hoa/thường, so với **nhãn đầy đủ** trong
     `BUDGET_PROPOSAL_TEMPLATE.columns` (không viết chuỗi thứ hai). Hàng tiêu đề = hàng đầu có ô khớp `Phần mềm`; không thấy ⟹ `NOT_A_FORM`; thiếu nhãn cột ⟹ `MISSING_COLUMN`.
   - Dòng dữ liệu: từ hàng sau tiêu đề tới hàng có ô cột `Phần mềm` bắt đầu bằng `Tổng cộng` (không gồm). Không thấy trong 200 hàng ⟹ `NO_TOTAL_ROW`; 0 dòng ⟹ `NO_LINES`.
     Hàng mà mọi ô trong các cột mẫu đều trống, nằm giữa hai dòng có dữ liệu ⟹ `BLANK_ROW`. Hàng sau dòng Tổng bỏ qua.
   - **Lỗi cấp tệp** (`FILE_UNREADABLE`, `NOT_A_FORM`, `MISSING_COLUMN`, `NO_TOTAL_ROW`, `NO_LINES`) dừng đọc ngay; không sinh lỗi cấp dòng.
   - Ô số: `number` nguyên ⟹ dùng; chuỗi khớp `^\d{1,3}([.,]\d{3})+$` (một loại dấu), cũng như `^\d+$`, ⟹ số (`"375.000"`, `"375,000"`, `"1.234.567"`); chuỗi khác, số thập phân,
     `Date`, `boolean`, ô lỗi công thức, hyperlink ⟹ `WRONG_TYPE`. Ô công thức (`formula`, `sharedFormula`): dùng `result` nếu là số nguyên; không có `result` ⟹ Thành tiền tự tính
     `seats × monthlyPrice × months`, ô Tổng tự cộng các Thành tiền **tính lại**. Rich text ⟹ ghép chữ như `cellText`. Tiền dùng `bigint`.
   - `software` trống ⟹ `REQUIRED_EMPTY`; `seats` ≤ 0 ⟹ `WRONG_TYPE`; `monthlyPrice` ≤ 0 ⟹ `WRONG_TYPE`; `months` ngoài 1–12 ⟹ `MONTHS_OUT_OF_RANGE`. `plan`, `reason` được trống.
5. **Kiểm, gom lỗi (D13-31)** — `checkProposalForm(read, requestedMinor: bigint | null): ProposalFormCheck` (cùng nhóm): `{ problems: Problem[], truncated, lines: FormLine[],
linesTotalMinor: string, formTotalMinor: string | null }`. `linesTotalMinor` = Σ `seats × monthlyPrice × months` tính lại; `formTotalMinor` = giá trị ô Tổng (ô công thức không `result` ⟹ tự cộng), `null` khi
   có lỗi cấp tệp. `lines[]` = `{ row, software, plan, seats, monthlyPriceMinor, months, amountMinor, reason }` (tiền chuỗi; `amountMinor` = tính lại).
   - `Problem = { kind, row | null, column | null, expected | null, actual | null }`; `row` = số hàng Excel (1-based); `column` = nhãn đầy đủ của cột; `expected`, `actual` = chuỗi
     số nguyên đồng không dấu ngăn nghìn cho các kiểu lệch, `actual` = giá trị ô dạng chuỗi (cắt 100 ký tự) cho `WRONG_TYPE` / `REQUIRED_EMPTY` / `MONTHS_OUT_OF_RANGE`, còn lại
     `null`. `LINE_MISMATCH`: ô Thành tiền ≠ tính lại (`expected` = tính lại). `TOTAL_ROW_MISMATCH`: ô Tổng ≠ Σ tính lại (`row` = hàng Tổng). `TOTAL_MISMATCH`: ô Tổng ≠ số
     đề nghị (`row`, `column` null) — bỏ qua khi `requestedMinor = null`. Ba kiểu này có thể cùng xuất hiện (dây chuyền) — ghi tài liệu FE.
   - Thứ tự `problems`: lỗi không `row` trước, rồi `row` tăng dần; tối đa **50**, quá ⟹ `truncated: true`.
   - Lỗi `422 BUDGET.PROPOSAL_FORM_INVALID`, `details: { problems, truncated }` — lớp `BudgetProposalFormInvalidError` ở `budget.errors.ts` (en "The BM-10 file does not match the form or
     the amount asked for."), ánh xạ ở `toBudgetApiException` + `BUDGET_ERROR_EXAMPLES`. Tiền tệ báo cáo ≠ VND ⟹ lỗi có sẵn `BUDGET.CURRENCY_NOT_REPORTING`. Không câu tiếng Việt (D13-70).
6. **Một service kiểm chung `ProposalFormService`** (`budgets/proposal/form/proposal-form.service.ts`, điểm vào nhóm theo `.dependency-cruiser.cjs` `group-entry-from-capability`;
   đăng ký `budgets.module.ts`) dùng cho nộp, nộp lại và `form-check`:
   - `precheck(actor, { year, formAttachmentId, proposalId? })` — một **giao dịch đọc ngắn riêng** (`runner.run`), không khóa: `facts.requireHeadedCostCenter`, `facts.costCenterInUse`,
     `yearIsOpen`, kỳ qua `CycleRepo.findByYear` + `proposalWorkRefusal` (cùng luật `requireOpenCycle`, không `lockByYear`), tiền tệ báo cáo = VND; nộp lại thêm `ownedUnlocked` + trạng
     thái được nộp lại (cùng kiểm của `resubmit`); tệp qua `BudgetAttachmentRepo.find` thỏa điều kiện binder và có `finalObjectKey`. Lỗi giữ đúng lớp lỗi có sẵn của từng kiểm.
   - `read(record): ProposalFormCheck` — §3.1.2 + §3.1.4. **Không** đọc kho trong `runner.run`.
   - `ProposalService.submit` / `resubmit`: (a) schema; (b) `precheck`; (c) `read` + `checkProposalForm(…, requested)`; có lỗi ⟹ 422, không ghi gì; (d) giao dịch như nay —
     `ProposalSendInput` thêm `form: { attachmentId, lines, linesTotalMinor, formTotalMinor }`, `ProposalSender.send` truyền `form` vào `proposals.insert`; binder khóa và kiểm lại
     tệp (đổi trạng thái giữa chừng ⟹ `NOT_ATTACHABLE` có sẵn). `finalObjectKey` do server tạo, không ghi đè được ⟹ dòng đọc ở (c) đúng là nội dung tệp được gắn (không kiểm etag).
7. **`POST /api/v1/budget-proposals/form-check`** (`operationId` `budgetProposalFormCheck`, `@Post('form-check')` đặt **trước** các route `:id`), cùng decorator quyền với nộp +
   `facts.requireHeadOfAnyUnit`. Body `{ attachmentId: uuid, amount?: { amount: string } }` (cùng kiểu `requestedAmount`). Tệp không thuộc người gọi, không thỏa điều kiện binder,
   không có `finalObjectKey` — mọi trường hợp này ⟹ `404 BUDGET_ATTACHMENT.NOT_FOUND` (cố ý giấu tồn tại). Tệp đọc lỗi ⟹ `200` với `problems: [FILE_UNREADABLE]`. Trả `200 { lines, linesTotalMinor,
formTotalMinor, problems, truncated }`; thiếu `amount` ⟹ không có `TOTAL_MISMATCH`. Không ghi, không audit. Khóa trong bộ nhớ `Set<employeeId>`: đang đọc ⟹ ném `HttpException`
   429 (bộ lọc trả `HTTP_TOO_MANY_REQUESTS`, mẫu `license-key.http-errors.ts`); nhả trong `finally`. Khóa chỉ đúng khi chạy **một instance** (ghi chú trong code).
8. **Lưu (D13-42, D13-68, D13-69):** migration `prisma/migrations/20261231004000_budgets_proposal_form_lines/migration.sql`:
   `ALTER TABLE "budget_proposals" ADD COLUMN "form_lines" JSONB, ADD COLUMN "form_total_minor" BIGINT, ADD COLUMN "form_line_count" INTEGER;` — Prisma `formLines Json?`,
   `formTotalMinor BigInt?`, `formLineCount Int?` (`prisma/models/budgets.prisma` model `BudgetProposal`). Codec `budgets/proposal/form/proposal-form-lines.json.ts`
   (`nullableJsonColumn`; schema `{ attachmentId, lines[≤ PROPOSAL_FORM_LINES_MAX = 200]{ row, software, plan, seats, monthlyPriceMinor, months, amountMinor, reason }, linesTotalMinor }`,
   chuỗi `software`, `plan`, `reason` cắt 200 ký tự, tiền chuỗi). `proposal.repo.ts` `insert`/`toRecord` đọc ghi qua codec. Nộp và nộp lại đều ghi mới.
   - **Phản hồi:** `proposalSchema` (chi tiết **và** phản hồi của nộp/nộp lại/rút/trả về — D13-69) thêm `formLines` (null cho đề xuất cũ); danh sách (`proposalSummarySchema`) thêm
     `formTotalMinor: string | null`, `formLineCount: number | null` đọc từ **2 cột**, không đọc `form_lines` (sửa `ProposalRepo.page` select + `proposal-view.service.ts` `summaryOf`).
   - Gate `api-collection`: khóa `budgetProposalGet#proposal.formLines.lines` (`maxItems` 200, `bound` = `PROPOSAL_FORM_LINES_MAX`) ở `test/support/api-collection-registry-nested.ts`;
     sự kiện `added` ở tệp mới `test/support/api-collection-registry-events-d1b.ts` (import từ `api-collection-registry-events-w3.ts`), `finding` = `LD-` + số kế tiếp sau số lớn nhất
     đang có trong các tệp `api-collection-registry-events*.ts`, `item` = thư mục có sẵn `docs/workspace/items/` chứa nhiều mục `budgetProposal*` nhất (coder ghi tên vào PROGRESS).
9. **Chữ:** mẫu BM-10 (`budget-proposal-template.policy.ts` ghi chú đầu tệp, dòng "reads nothing in it", cột Số tháng bỏ "Quyền dùng lâu dài tính đủ 12 tháng") ⟹ "Hệ thống đọc các
   dòng và đối chiếu với số đề nghị"; spec ghim chữ `budget-proposal-template.policy.spec.ts` sửa theo. Mô tả OpenAPI "there are no lines" (`budget-proposals.controller.ts`,
   `budget.dto.ts`, `proposal-sender.service.ts`) ⟹ "The system reads the lines of the BM-10 file and checks them against the requested amount." `budgets/README.md` sửa phần nộp BM-10.

### 3.2. G — sàn đệm (D13-20, D13-40, D13-41, D13-71)

- **Một hàm sàn thuần** ở `budgets/budget/budget.policy.ts`: dùng lại `belowCarriedOver(version, floorMinor)` và `carriedOverShortfall(version, floorMinor)` (tham số thứ hai là sàn).
  Cờ đỏ giữ `floor = carriedOver` như Đợt 1 (không đụng `BaselineFlags.of`, `version-view.service.ts`); sửa mô tả cờ (`budget.dto.ts`, `cycle.dto.ts`,
  `budget-versions.controller.ts`, `budgets/README.md`) ⟹ "Flags a version whose base plus reserve is below what approved requests carry into the year. Sending is also refused when
  base plus reserve is below that amount plus what requests still waiting for the spending approver carry; approval and issuance are never refused."
- **Gửi** (`VersionService.send`): sau `requireWithinAnnualCeiling` (vi phạm trần năm thì lỗi trần trả trước, không kiểm sàn), trong cùng giao dịch và khóa: đọc
  `carriedOverRowsOf(version.year, tx)` lọc Cost Center của phiên bản; `floor = Σ APPROVED + Σ PENDING_SPEND`; `belowCarriedOver(version, floor)` ⟹ `409
BUDGET.BELOW_CARRIED_OVER_WITH_PENDING`, `details: { carriedOverMinor, pendingCarriedOverMinor, totalMinor (= floor), shortfallMinor }` (chuỗi). `VersionService` inject
  `CarriedOverContributions`. Lớp lỗi `BudgetBelowCarriedOverWithPendingError` (en "The version is below what the year already carries, pending requests included."). Khoản chờ là
  ảnh chụp lúc gửi; Request đến sau được cờ đỏ và cảnh báo ký ban hành nhắc. Phiên bản điều chỉnh không qua `send` (D13-41); sàn gồm khoản chờ **không** áp ở tạo phiên bản điều
  chỉnh (chỉ sàn `BELOW_CARRIED_OVER` của Đợt 1 §4.2.3).
- **Ký ban hành** (`VersionIssuanceService.issue`): **không chặn**. Trong cùng giao dịch, sau `confirmations.verify` (nhánh `WRONG` không tính): một lần `carriedOverRowsOf(year, tx)`
  mỗi năm có trong lô; mỗi phiên bản có `carriedOverShortfall(version, floor) > 0` thêm `{ versionId, shortfallMinor }`. `issue` trả `{ issued, warnings }`; controller dựng
  `{ versions, warnings }` (`warnings: []` khi không thiếu). `issueCode` không đổi.

## 4. Contract

- **Breaking:** `formAttachmentId` bắt buộc ở `budgetProposalSubmit`, `budgetProposalResubmit` (FE sửa trước deploy; không có cờ chuyển tiếp).
- **Mới:** `POST /budget-proposals/form-check` (`budgetProposalFormCheck`, mã thành công `BUDGET_PROPOSAL.FORM_CHECKED`; 403, 404 `BUDGET_ATTACHMENT.NOT_FOUND`, 422
  `VALIDATION_ERROR`, `BUDGET.CURRENCY_NOT_REPORTING`, 429 toàn cục); lỗi `422 BUDGET.PROPOSAL_FORM_INVALID` ở nộp/nộp lại; `409 BUDGET.BELOW_CARRIED_OVER_WITH_PENDING` ở gửi;
  `formLines` ở `proposalSchema`; `formTotalMinor`, `formLineCount` ở danh sách; `warnings` ở `budgetVersionIssue`.
- **Registry:** `test/support/openapi-example-route-codes-budgets.ts` (`budgetProposalSubmit`, `budgetProposalResubmit` thêm 422; `budgetVersionSend` thêm 409; mục mới
  `budgetProposalFormCheck`), `openapi-example-manifest.ts` (`budgetProposalFormCheck: 'BUDGET_PROPOSAL.FORM_CHECKED'`), `api-coverage-manifest.ts` (`'POST /api/v1/budget-proposals/form-check'`);
  ví dụ lỗi ở `budget-proposals.controller.ts` (`SEND_EXAMPLES`), `budget-versions.controller.ts` (409 của gửi).

## 5. Test và công cụ test

- **Helper** `test/support/bm10-file.ts`: `buildBm10File({ lines, totalMinor }): Promise<Uint8Array>` dựng `.xlsx` bằng `ImportTemplateService.build('budget-proposal', …)` (như
  `budget-proposal-template.policy.spec.ts`). `test/support/budget-files.ts` `uploadedProposalFile(sql, storage, employeeId, { requestedMinor })` ghi tệp vào `FakeObjectStorage`
  tại `final_object_key`, `size_bytes` = độ dài thật, trả `attachmentId`; `withProposalFile` điền `formAttachmentId` + `attachmentIds` từ cùng số đề nghị. `BudgetHarness` (và harness
  của `test/http/budgets`, `test/e2e/budget-version.e2e-spec.ts`) ghi đè `OBJECT_STORAGE` bằng `FakeObjectStorage`; fake thêm bộ đếm `readPrefix` cho VD-41b.
- **Chỉ sửa builder trung tâm** (`test/support/budget-harness.ts`, `test/support/builders/budget.builder.ts`, `test/support/flows/flow-budget.ts`, `test/support/budget-files.ts`,
  `test/support/budget-attachment-harness.ts`). Tệp test khác đỏ vì thiếu `formAttachmentId` ⟹ sửa setup (giữ kỳ vọng); danh sách đã biết: `budget-proposals.integration-spec.ts`,
  `budget-proposal-attachments`, `budget-lifecycle-guards`, `new-department-head-b3`, `budget-attachment-access`, `budget-attachment-expiry`, `manager-scope.integration-spec.ts`,
  `dashboards-http.integration-spec.ts`, `dashboards.http-spec.ts`, `budget-bm10-routes.http-spec.ts`, `budget-attachments.http-spec.ts`, `dot-1-removed-fields.http-spec.ts`,
  `budget-version.e2e-spec.ts`, `mf4-budget.flow-spec.ts`, `mf1-request-contract.flow-spec.ts`.
- **Đổi kỳ vọng theo SPEC** (§8 (a) của Đợt 1): `test/integration/budgets/budget-baseline-version.integration-spec.ts` — hai ca gửi phiên bản `belowCarriedOver` mong 200 ⟹ nay 409
  `BUDGET.BELOW_CARRIED_OVER_WITH_PENDING` (ghi thân commit).
- **Seed:** `src/cli/seed/steps/budget.steps.ts` gửi `formAttachmentId` (tệp BM-10 đã sinh); `budget.steps.spec.ts` stub sửa theo. `src/cli/seed/steps/budget-files.ts` `proposalFile`
  và `file-builders.ts` (dòng cân `withBalance`: seats 1, months 1, giá = phần thiếu; ô Tổng = số đề nghị) **giữ nguyên** — đã khớp luật đọc.

## 6. Ví dụ (`VD-n`) — VD-42 → VD-46 thuộc Đợt 1

| VD     | Đầu vào                                                                                                                                      | Kết quả                                                                                                                                                  | Mức                          |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| VD-31  | Figma 6 × 375.000 × 12 = 27.000.000; Jira 20 × 180.000 × 12 = 43.200.000; ô Tổng 70.200.000; số đề nghị 70.200.000                           | Nộp được; chi tiết `formLines` 2 dòng; danh sách `formTotalMinor` "70200000", `formLineCount` 2                                                          | unit (U3) + integration (U4) |
| VD-32  | Như VD-31, số đề nghị 70.000.000                                                                                                             | 422, `problems` = [`TOTAL_MISMATCH` expected "70000000" actual "70200000"]; không tạo đề xuất                                                            | unit (U3) + integration (U4) |
| VD-33  | Như VD-31 nhưng Thành tiền Figma 27.500.000, ô Tổng 70.700.000; số đề nghị 70.200.000                                                        | `LINE_MISMATCH` (hàng Figma, expected "27000000"), `TOTAL_ROW_MISMATCH` (expected "70200000"), `TOTAL_MISMATCH` (expected "70200000", actual "70700000") | unit                         |
| VD-34  | Hai dòng đúng, ô Tổng 70.000.000; số đề nghị 70.200.000                                                                                      | `TOTAL_ROW_MISMATCH` (expected "70200000"), `TOTAL_MISMATCH` (actual "70000000")                                                                         | unit                         |
| VD-35  | Tệp là PDF                                                                                                                                   | `FILE_UNREADABLE`                                                                                                                                        | unit                         |
| VD-35b | `sizeBytes` 2.000.000 (> `BM10_MAX_BYTES`)                                                                                                   | `FILE_UNREADABLE`, không đọc kho                                                                                                                         | unit                         |
| VD-36  | `formAttachmentId` không trong `attachmentIds`                                                                                               | `422 VALIDATION_ERROR`, 0 lần `readPrefix`                                                                                                               | integration                  |
| VD-37  | Thiếu cột `Số seat`                                                                                                                          | `MISSING_COLUMN` (column "Số seat")                                                                                                                      | unit                         |
| VD-38  | Đơn giá Figma `"375.000"`                                                                                                                    | 375000                                                                                                                                                   | unit                         |
| VD-38b | Đơn giá Jira `"100.5"`                                                                                                                       | `WRONG_TYPE` hàng Jira, actual "100.5"                                                                                                                   | unit                         |
| VD-39  | Thành tiền là công thức có `result` 27.000.000                                                                                               | Dùng 27000000                                                                                                                                            | unit                         |
| VD-39h | Thành tiền là công thức không `result`; ô Tổng công thức không `result`                                                                      | Thành tiền tự tính; ô Tổng = Σ tính lại; không lỗi                                                                                                       | unit                         |
| VD-39a | Dòng trống giữa Figma và Jira                                                                                                                | `BLANK_ROW` đúng hàng                                                                                                                                    | unit                         |
| VD-39b | Số tháng 13                                                                                                                                  | `MONTHS_OUT_OF_RANGE`                                                                                                                                    | unit                         |
| VD-39c | Cột `Gói` trống                                                                                                                              | Hợp lệ                                                                                                                                                   | unit                         |
| VD-39d | Tệp zip giải nén vượt 5 MB                                                                                                                   | `FILE_UNREADABLE` (U3); import nhân sự vẫn `ImportFileUnreadableError` `UNCOMPRESSED_SIZE_EXCEEDED` (U1)                                                 | unit                         |
| VD-39e | Không có dòng Tổng trong 200 hàng                                                                                                            | `NO_TOTAL_ROW`                                                                                                                                           | unit                         |
| VD-39i | Có tiêu đề, ngay sau là dòng Tổng                                                                                                            | `NO_LINES`                                                                                                                                               | unit                         |
| VD-39f | 80 dòng đều sai Thành tiền, số đề nghị khớp ô Tổng                                                                                           | 50 `problems` theo hàng tăng dần, `truncated: true`                                                                                                      | unit                         |
| VD-39g | Nhãn `"  phần   MỀM "` (thay `Phần mềm`), dòng Tổng `"Tổng cộng"`                                                                            | Đọc được                                                                                                                                                 | unit                         |
| VD-39j | Không có sheet `BM-10`                                                                                                                       | `NOT_A_FORM`                                                                                                                                             | unit                         |
| VD-39k | `seats` 0                                                                                                                                    | `WRONG_TYPE`                                                                                                                                             | unit                         |
| VD-40  | `form-check` tệp VD-33, `amount` 70.200.000                                                                                                  | `200`, `problems` như VD-33; không tạo đề xuất                                                                                                           | integration                  |
| VD-40a | `form-check` tệp VD-31, không `amount`                                                                                                       | `200`, `problems` rỗng, `formTotalMinor` "70200000"                                                                                                      | integration                  |
| VD-40b | `form-check` tệp người khác tải lên                                                                                                          | `404 BUDGET_ATTACHMENT.NOT_FOUND`                                                                                                                        | integration                  |
| VD-40c | Người không còn là trưởng phòng gọi `form-check`                                                                                             | 403 như route nộp                                                                                                                                        | http                         |
| VD-41  | Nộp lại với tệp VD-32                                                                                                                        | 422 `BUDGET.PROPOSAL_FORM_INVALID`                                                                                                                       | integration                  |
| VD-41b | Nộp khi kỳ đã khóa, tệp hợp lệ                                                                                                               | Lỗi kỳ khóa có sẵn, 0 lần `readPrefix`                                                                                                                   | integration                  |
| VD-41c | Bản ghi tệp có `finalObjectKey` null                                                                                                         | Nộp: `422 BUDGET_ATTACHMENT.NOT_ATTACHABLE`; `form-check`: 404                                                                                           | integration                  |
| VD-47  | Cost Center có carriedOver 2.000.000, khoản chờ 500.000; gửi phiên bản 2027 tổng 2.200.000                                                   | `409 BUDGET.BELOW_CARRIED_OVER_WITH_PENDING` (shortfall "300000"); cờ đỏ của phiên bản `false`                                                           | integration                  |
| VD-48  | Như VD-47, tổng 2.500.000                                                                                                                    | Gửi được                                                                                                                                                 | integration                  |
| VD-48b | Như VD-47, tổng 2.499.999                                                                                                                    | 409 (shortfall "1")                                                                                                                                      | unit                         |
| VD-49  | carriedOver 2.000.000, khoản chờ 500.000; phiên bản đã duyệt tổng 2.500.000; sau `issueCode` một Request chờ thêm 100.000 phần 2027; `issue` | Ký thành công; `warnings` = [{ phiên bản đó, shortfall "100000" }]                                                                                       | integration                  |
| VD-49b | Như VD-49 nhưng không có Request mới                                                                                                         | `warnings: []`                                                                                                                                           | integration                  |
| VD-50  | Khoản chờ thuộc Cost Center khác                                                                                                             | Không ảnh hưởng                                                                                                                                          | integration                  |
| VD-51  | FIN chưa có phiên bản 2027, carriedOver 600.000, khoản chờ 300.000; điều chỉnh `TRANSFER` 700.000 sang FIN                                   | Tạo được phiên bản điều chỉnh 700.000                                                                                                                    | integration                  |

## 7. `MUT-n` (máy = unit chạy trên máy; CI = nhánh `mut/d1b-MUT-<n>`) — tổng 9

| MUT   | Chỗ          | Đổi                                             | Chết bởi      | Chạy |
| ----- | ------------ | ----------------------------------------------- | ------------- | ---- |
| MUT-1 | kiểm dòng    | bỏ thừa số `months`                             | VD-31, VD-33  | máy  |
| MUT-2 | kiểm tổng    | so số đề nghị với `linesTotalMinor` thay ô Tổng | VD-34         | máy  |
| MUT-3 | gom lỗi      | dừng ở lỗi đầu                                  | VD-33         | máy  |
| MUT-4 | đọc          | bỏ qua dòng trống                               | VD-39a        | máy  |
| MUT-5 | `form-check` | bỏ kiểm người tải                               | VD-40b        | CI   |
| MUT-6 | sàn ở gửi    | bỏ khoản chờ khỏi sàn                           | VD-47, VD-48b | máy  |
| MUT-7 | sàn          | áp sàn gồm khoản chờ ở tạo phiên bản điều chỉnh | VD-51         | CI   |
| MUT-8 | sàn          | không lọc Cost Center                           | VD-50         | CI   |
| MUT-9 | thứ tự nộp   | đọc tệp trước `precheck`                        | VD-41b        | CI   |

## 8. Đặt tệp

| Tệp                                                                                                                                                                                          | Thư mục                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spreadsheet.errors.ts`, `zip-guard.ts`, `workbook.ts` + spec                                                                                                                                | `src/infrastructure/spreadsheet/` (mới)                                                                                                                                                               |
| `proposal-form.policy.ts` (điểm vào policy), `proposal-form-reader.policy.ts`, `proposal-form.service.ts` (điểm vào service), `proposal-form-lines.json.ts`, `proposal-form.types.ts` + spec | `budgets/proposal/form/` (mới)                                                                                                                                                                        |
| route `form-check`                                                                                                                                                                           | `budgets/proposal/budget-proposals.controller.ts`                                                                                                                                                     |
| lỗi, ánh xạ                                                                                                                                                                                  | `budget.errors.ts`, `budget.http-errors.ts` (không thêm tệp vào `budgets/budget/` — đã 25/25)                                                                                                         |
| sàn                                                                                                                                                                                          | `budgets/budget/budget.policy.ts` (không tệp mới) + `budgets/version/version.service.ts`, `version/issuance/version-issuance.service.ts`, `version-issuance.controller.ts`, `version-issuance.dto.ts` |

## 9. Việc đi kèm (điều phối — coder không làm)

Tài liệu API cho FE (breaking `formAttachmentId`, `form-check`, `formLines`, danh sách, `warnings`, mã lỗi, ba kiểu lệch dây chuyền); `QĐ` mới D13-20, D13-30 → D13-32, D13-40 →
D13-43, D13-68 → D13-71 ở Docs đợt Đ8; mẫu BM-10 trong Docs.

## 10. Lịch sử

1.0, 1.1, 1.2 (13/12) — tách từ Đợt 1, EGM gọn, review điều phối. **1.3 (13/12)** — sau EGM đầy đủ 5 stage (10 reviewer): đọc qua `readPrefix` + trần 1 MB / 5 MB (bỏ `readObject`);
một service kiểm chung `ProposalFormService` với `precheck` trong giao dịch đọc ngắn; hàm sàn dùng chung, cờ đỏ giữ `carriedOver`; 2 cột tóm tắt + codec JSON; `formLines` ở phản
hồi POST; chỉ tiếng Anh; hợp đồng `problems`, thứ tự cắt, lỗi cấp tệp dừng; helper test + ghi đè kho; VD-33/34/49 đủ đầu vào; VD mới 35b, 38b, 39h–39k, 40a, 41c, 48b, 49b;
MUT-2, MUT-6 sửa; D13-68 → D13-71.
**1.4 (14/12)** — chia hai nấc để code song song Đợt 1 (D14-1): §3.1 (U1 → U5) bắt đầu ngay; §3.2 (U6 → U7) sau Đợt 1 merge, rebase. Không đổi nội dung nghiệp vụ.
