# SPEC 1.0 — Đợt 1c: quy định tài liệu từng stage ngân sách (pha 1 `feat/d1c-tai-lieu` Bảo, pha 2 `feat/d1c-van-ban-tran` + AI Neon)

> 14/12/2026. Góp ý mentor 14/12 (NEW-14c): quy định rõ tệp trưởng phòng / Finance nộp ở MF-4 và luồng rà soát / _Chuyển_ — loại tệp, gồm gì, trích gì, đối chiếu gì. Đề xuất +
> phân tích: [`audits/tai-lieu-ngan-sach-2026-12-14/DE-XUAT.md`](../../audits/tai-lieu-ngan-sach-2026-12-14/DE-XUAT.md). Quyết định: D14-6b, D14-13, D14-34 → D14-38, D14-41,
> D14-43 → D14-49 ([DECISIONS](../../coordinator/2026-12-13/DECISIONS.md)). Đối chiếu `origin/dev` `c0f2dbaeb` + nhánh Đợt 1b `feat/d1b-bm10-fb07` (`03c39b404`, nấc 1).
> **Thứ tự (D14-41):** Đợt 1b ⟹ Đợt 2 (A, B) ⟹ **Đợt 1c**. Pha 1 bắt đầu khi Đợt 2 nhánh B merge `dev`; pha 2 sau pha 1 merge.
> Đường dẫn `budgets/…` = `src/modules/budgets/…`. Dẫn **tên hàm**; số dòng chỉ để tìm nhanh. Quy trình kiểm / MUT / CI: [SPEC Đợt 1 bản 1.7 §8](../d1-so-lieu-2026-12-12/SPEC.md).

## 0. Thuật ngữ

- **BM-10**: mẫu đề nghị ngân sách năm của trưởng phòng (Đợt 1b đọc: `readProposalForm`, `checkProposalForm`, `proposal-form.policy.ts`; dòng đã đọc lưu ở
  `budget_proposals.form_lines`).
- **BM-12** (mới): "Bảng chốt ngân sách năm của phòng" — tệp `.xlsx` Finance nộp khi gửi phiên bản ngân sách của một phòng cho Người duyệt chi.
- **Phiên bản**: `budget_versions` của (Cost Center, năm); `base` = số cơ sở, `reserve` = dự phòng. **Gửi** = `POST /budget-versions/{id}/submission` (`VersionService.send`).
- **Số chạy sang** = các dòng `carriedOverRowsOf(year)` (Đợt 1) của Cost Center: nhóm `APPROVED` (đã duyệt chi) và `PENDING_SPEND` (chờ duyệt chi), mỗi dòng có `requestId`,
  `applicationName`, `planName`, `amountMinor`.
- **Đề nghị _Chuyển_ `ASK`** = đề nghị xin nhận ngân sách của trưởng phòng (`budget-adjustment-request.service.ts` `submit`, `direction = 'ASK'`).
- **Văn bản giao Trần** = PDF lãnh đạo giao Trần ngân sách phần mềm năm (ngoài hệ thống). **PDF lớp chữ** = PDF có chữ chọn được (không phải ảnh scan).
- **Chặn** = 422, không lưu. **Cảnh báo** = lưu và hiện, không chặn. `D-n` = mục bỏ (§8).

## 1. Phạm vi

| Stage                                     | Hôm nay                   | Sau Đợt 1c                                                                                                                                                           | Quyết định                      |
| ----------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| S0 · Finance tạo/mở kỳ, nhập Trần năm     | Gõ số, không tệp          | **Pha 2:** tùy chọn đính 1 văn bản giao Trần (PDF lớp chữ); Finance bấm kiểm ⟹ AI đọc năm, số tiền, ngày ký; lệch ⟹ cảnh báo. **Không đính vẫn làm như cũ** (gõ tay) | D14-35, D14-38, D14-47          |
| S1 · Trưởng phòng nộp BM-10               | Đợt 1b                    | Không đổi                                                                                                                                                            | —                               |
| S2 · Finance gửi phiên bản phòng          | ≥ 1 tệp bất kỳ, không đọc | **Pha 1:** bắt buộc 1 tệp BM-12 (mẫu hệ thống sinh, điền sẵn); đọc, đối chiếu; lỗi chặn, lệch cảnh báo cho Người duyệt chi                                           | D14-34, D14-43 → D14-45, D14-48 |
| S3, S4 · Duyệt, ký ban hành               | Không tệp                 | Không đổi (Người duyệt chi thấy kết quả kiểm BM-12)                                                                                                                  | —                               |
| R · Rà soát quý, `GIVE`, Finance _Chuyển_ | Không tệp                 | Không đổi                                                                                                                                                            | D14-37                          |
| C2 · Đề nghị `ASK`                        | Số tiền + lý do           | **Pha 1:** bắt buộc 1 tệp BM-10 (+ tối đa 4 tệp minh chứng); đọc bằng bộ đọc Đợt 1b; Tổng ≠ số xin ⟹ chặn                                                            | D14-37, D14-46                  |

**Ngoài phạm vi:** PDF scan / ảnh (D14-36 — không OCR); đọc tệp minh chứng; chữ thông báo; FE; nhập dòng BM-12 thành số liệu ngân sách (phiên bản vẫn là một số cả năm).

## 2. Hiện trạng đã kiểm

- Gửi phiên bản: `budget-versions.controller.ts` `send` (không body), `VersionService.send`: khóa duyệt chi, kỳ, đề xuất, phiên bản, `requireExplained` (≥ 1 tệp `VERSION`, 422
  `BUDGET_VERSION.ATTACHMENT_REQUIRED`), năm, `requireWithinAnnualCeiling`; Đợt 1b nấc 2 thêm sàn FB-07 ở bước này. Tệp `VERSION` gắn thẳng phiên bản lúc khai
  (`budget-attachment-declaration.service.ts`), Finance khai.
- Đợt 1b (nhánh, chưa merge): hạ tầng `src/infrastructure/spreadsheet/` (`openWorkbook`, zip guard), `proposal/form/` (`readProposalForm`, `checkProposalForm`, kiểu `FormProblem`,
  `FormLine`, giới hạn đọc `BM10_MAX_BYTES`), lỗi `BudgetProposalFormInvalidError`, route xem trước `POST /budget-proposals/form-check`, cột `budget_proposals.form_lines`,
  `form_total_minor`, `form_line_count` (codec `proposal-form-lines.json.ts`). Mẫu BM-10 = `BUDGET_PROPOSAL_TEMPLATE` qua `ImportTemplateContributions` (mẫu trống tĩnh).
- Tệp ngân sách: enum `BudgetAttachmentTarget` = `PROPOSAL` | `VERSION`; cột `proposal_id`, `version_id`; CHECK `budget_attachments_target_owner_check`,
  `budget_attachments_proposal_status_check`, `budget_attachments_uploaded_target_check`, `budget_attachments_removed_target_check`, `budget_attachments_attached_at_check`
  (`20261103140100_budget_record_attachments`, coder đọc bản mới nhất của từng CHECK qua `git grep` trong `prisma/migrations`). Loại tệp: `ALLOWED_EXTENSIONS`.
- Đề nghị _Chuyển_: `BudgetAdjustmentRequestService.submit` (số tiền + lý do, không tệp); Finance đọc qua `GET /budget-adjustment-requests`.
- AI: dịch vụ `Code/AI-module-SEP` có `POST /v2/extractions/invoice` (PDF lớp chữ `PDF_TEXT` hoặc OCR); BE gọi qua `ai-assist/ai-service/ai-service-client.service.ts`.

## 3. Thiết kế — pha 1 (Bảo, `feat/d1c-tai-lieu`)

### 3.1. Mẫu BM-12 (D14-43, D14-48)

- Hằng số `BUDGET_VERSION_FORM_TEMPLATE` (`budgets/version/form/version-form-template.policy.ts`): sheet `BM-12`, tiêu đề "BM-12 — Bảng chốt ngân sách năm của phòng".
  - Khối đầu (hàng 1–4, cột A nhãn / cột B giá trị): `Năm ngân sách:`, `Cost Center:` (mã), `Phòng ban:`, `Phiên bản:` (id phiên bản).
  - Bảng dòng, nhãn cột đúng thứ tự: `Mã dòng`, `Nguồn`, `Phần mềm`, `Gói`, `Số seat`, `Đơn giá / seat / tháng (VND, chưa thuế)`, `Số tháng`, `Số đề nghị (VND)`,
    `Số chốt (VND)`, `Lý do điều chỉnh`.
  - Khối tổng sau dòng cuối, cột `Phần mềm` là nhãn, cột `Số chốt (VND)` là số: `Số cơ sở`, `Dự phòng`, `Tổng ngân sách`.
- **Sinh mẫu** — route mới `GET /budget-versions/{id}/form-template` (`budgetVersionFormTemplate`, `FINANCE`), trả `.xlsx` (`Content-Disposition` tên `BM-12_<mã CC>_<năm>.xlsx`),
  sinh bằng `exceljs` ở `version-form-template.service.ts`:
  - Dòng `Chạy sang`: mỗi dòng `carriedOverRowsOf(year)` nhóm `APPROVED` của Cost Center: `Mã dòng` = `CS-<requestId>`, `Phần mềm`/`Gói` = `applicationName`/`planName`,
    `Số đề nghị` = `Số chốt` = `amountMinor`; `Số seat`, `Đơn giá`, `Số tháng` trống.
  - Dòng `Chờ duyệt chi`: như trên với nhóm `PENDING_SPEND`, `Mã dòng` = `CP-<requestId>`.
  - Dòng `Đề nghị`: mỗi dòng `form_lines` của đề xuất của phiên bản (phiên bản không có đề xuất ⟹ không có): `Mã dòng` = `BM10-<row>` (`row` của dòng BM-10), các ô từ dòng
    BM-10, `Số đề nghị` = `Số chốt` = `amountMinor` của dòng.
  - Khối tổng: `Số cơ sở` = công thức tổng cột `Số chốt` (có `result` = tổng), `Dự phòng` = `reserve` hiện tại, `Tổng ngân sách` = công thức cộng.
  - Đổi số trên màn phiên bản sau khi tải mẫu ⟹ Finance tải lại mẫu (không tự đồng bộ).

### 3.2. Đọc và kiểm BM-12 (D14-34, D14-44, D14-45)

- **Chọn tệp:** body `POST /budget-versions/{id}/submission` mới `{ formAttachmentId: uuid }` (bắt buộc); phải là tệp `VERSION` đang gắn của chính phiên bản, đuôi `.xlsx` ⟹ sai: 422
  `VALIDATION_ERROR` (`formAttachmentId` không thuộc phiên bản) — kiểm trong service, `details.field = 'formAttachmentId'`.
- **Đọc** (`version-form-reader.policy.ts`, cùng cách Đợt 1b): giới hạn kích thước như BM-10; sheet `BM-12`; tìm hàng tiêu đề theo nhãn đầy đủ của hằng số (chuẩn hóa như BM-10);
  dòng dữ liệu tới hàng có ô `Phần mềm` = `Số cơ sở`; ba hàng tổng theo nhãn. Hàm đọc ô số dùng chung với BM-10: **dời** `integerCell`, `amountCell`, `positiveIntegerCell`,
  `formulaCell` từ `proposal/form/proposal-form.policy.ts` sang `budgets/form/form-cell.policy.ts` (export), BM-10 import lại — không đổi hành vi (spec BM-10 xanh nguyên).
- **Chặn** (422 `BUDGET_VERSION.FORM_INVALID`, `details.problems[]` dạng `FormProblem` của Đợt 1b, tối đa 50, `truncated`):

  | Mã vấn đề                                                                     | Khi                                                                                                                                                                                                                                |
  | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `FILE_UNREADABLE`, `NOT_A_FORM`, `MISSING_COLUMN`, `NO_TOTAL_ROW`, `NO_LINES` | Như BM-10 (sheet `BM-12`, nhãn BM-12)                                                                                                                                                                                              |
  | `HEADER_MISMATCH`                                                             | `Năm ngân sách` ≠ năm phiên bản, `Cost Center` ≠ mã CC phiên bản, hoặc `Phiên bản` ≠ id phiên bản (`column` = nhãn ô)                                                                                                              |
  | `WRONG_TYPE`, `REQUIRED_EMPTY`                                                | Ô số sai kiểu (`Số seat`, `Đơn giá`, `Số tháng` **tùy chọn** mọi dòng, có thì phải là số nguyên dương, tháng 1–12); `Phần mềm`, `Nguồn`, `Số chốt` trống; `Nguồn` ngoài `Chạy sang` / `Chờ duyệt chi` / `Đề nghị` / `Finance thêm` |
  | `UNKNOWN_LINE_CODE`                                                           | `Mã dòng` có giá trị không thuộc mẫu của phiên bản (không có trong số chạy sang / chờ duyệt chi / `form_lines`), hoặc trùng                                                                                                        |
  | `REASON_REQUIRED`                                                             | Dòng `Đề nghị` có `Số chốt` ≠ `Số đề nghị`, hoặc dòng `Finance thêm`, mà `Lý do điều chỉnh` trống                                                                                                                                  |
  | `BASE_SUM_MISMATCH`                                                           | Ô `Số cơ sở` ≠ Σ `Số chốt`                                                                                                                                                                                                         |
  | `TOTAL_ROW_MISMATCH`                                                          | Ô `Tổng ngân sách` ≠ `Số cơ sở` + `Dự phòng`                                                                                                                                                                                       |
  | `BASE_MISMATCH`                                                               | Ô `Số cơ sở` ≠ `base` của phiên bản                                                                                                                                                                                                |
  | `RESERVE_MISMATCH`                                                            | Ô `Dự phòng` ≠ `reserve` của phiên bản                                                                                                                                                                                             |

- **Cảnh báo** (không chặn; lưu cùng phiên bản):

  | Mã cảnh báo             | Khi                                                                                                        |
  | ----------------------- | ---------------------------------------------------------------------------------------------------------- |
  | `CARRIED_OVER_CHANGED`  | Dòng `Chạy sang` / `Chờ duyệt chi` có `Số chốt` ≠ số hệ thống của mã đó (`lineCode`, `expected`, `actual`) |
  | `CARRIED_OVER_MISSING`  | Mã `CS-*` / `CP-*` của hệ thống không có trong tệp                                                         |
  | `PROPOSAL_LINE_CUT`     | Mã `BM10-*` của đề xuất không có trong tệp (phần mềm bị cắt hẳn)                                           |
  | `PROPOSAL_LINE_CHANGED` | Dòng `BM10-*` có `Số chốt` ≠ `Số đề nghị` (kèm lý do)                                                      |
  | `FINANCE_ADDED_LINE`    | Dòng `Finance thêm`                                                                                        |

- **Thứ tự trong `send`:** sau `requireExplained`, trước `requireWithinAnnualCeiling`: đọc tệp ⟹ có vấn đề chặn ⟹ ném lỗi; không ⟹ lưu `form_lines` (dòng đã đọc) và
  `form_warnings` (mảng cảnh báo) vào phiên bản (cột mới, codec JSON như `proposal-form-lines.json.ts`) cùng giao dịch gửi. Gửi lại sau `CHANGES_REQUESTED` ⟹ đọc lại, ghi đè.
- **Xem trước:** `POST /budget-versions/{id}/form-check` (`budgetVersionFormCheck`, `FINANCE`), body `{ formAttachmentId }`, đọc không khóa, trả `{ problems, truncated, warnings, lines,
baseMinor, reserveMinor }`, không lưu.
- **Đọc kết quả:** `GET /budget-versions/{id}` thêm `formCheck: { lineCount, warnings[] } | null` (null khi chưa gửi với BM-12, kể cả phiên bản cũ); quyền xem như tệp `VERSION`
  (Finance, Người duyệt chi; trưởng phòng từ khi duyệt). Danh sách phiên bản **không** thêm (luật API-contract 5, 6).
- Phiên bản `origin = 'ADJUSTMENT'` (sinh ra đã duyệt, không qua gửi) không cần BM-12.

### 3.3. Đề nghị `ASK` kèm BM-10 (D14-37, D14-46)

- Enum `BudgetAttachmentTarget` thêm `ADJUSTMENT_REQUEST`; cột `budget_attachments.adjustment_request_id` (FK `budget_adjustment_requests`, `ON DELETE RESTRICT`, index); tạo lại các
  CHECK §2 để `ADJUSTMENT_REQUEST` đi như `PROPOSAL` (tải lên `UPLOADED` chưa gắn ⟹ gắn `ATTACHED` khi gửi đề nghị; không gỡ sau khi gắn).
- Khai tệp `target = 'ADJUSTMENT_REQUEST'`: người khai là trưởng phòng (cùng quyền `RequireRolesOrGrants(['MANAGER'], ['MANAGER'])` như BM-10); hoàn tất / kiểm chữ ký tệp như hiện có.
- Body gửi đề nghị (`CreateAdjustmentRequestBodyDto`): `direction = 'ASK'` ⟹ bắt buộc `attachmentIds` (1–5) + `formAttachmentId` (thuộc `attachmentIds`, `.superRefine` như Đợt 1b);
  `direction = 'GIVE'` ⟹ hai trường đó bị cấm (422 `VALIDATION_ERROR`).
- Gửi `ASK`: đọc tệp form bằng `readProposalForm` + `checkProposalForm(read, amountMinor)` (không viết bộ đọc mới); có vấn đề ⟹ 422 `BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID`
  (`details.problems[]` như BM-10); không ⟹ lưu `form_lines` (cột mới `budget_adjustment_requests.form_lines`, cùng codec BM-10) + gắn tệp, cùng giao dịch `write`.
- Đọc: `GET /budget-adjustment-requests` và chi tiết thêm `attachments[]` (id, tên, đuôi, kích thước) và `formLineCount`; tải tệp qua route tải tệp ngân sách hiện có, quyền: Finance,
  Người duyệt chi, trưởng phòng của phòng gửi.

### 3.4. Migration pha 1

- `20261231007000_budgets_attachment_target_values`: `ALTER TYPE "BudgetAttachmentTarget" ADD VALUE IF NOT EXISTS 'ADJUSTMENT_REQUEST'; … 'CYCLE';` (tệp riêng — giá trị enum mới không dùng
  được trong cùng giao dịch; `CYCLE` thêm luôn cho pha 2).
- `20261231007100_budgets_form_documents`: `SET LOCAL lock_timeout = '5s';` cột `budget_versions.form_lines JSONB`, `form_warnings JSONB`; `budget_adjustment_requests.form_lines JSONB`;
  `budget_attachments.adjustment_request_id` + FK + index; tạo lại các CHECK tệp cho `ADJUSTMENT_REQUEST` (`CYCLE` để pha 2). Không bước dữ liệu.

## 4. Thiết kế — pha 2 (Neon, `feat/d1c-van-ban-tran` ở BE + nhánh cùng tên ở `Code/AI-module-SEP`)

### 4.1. Dịch vụ AI (D14-38)

- Endpoint mới `POST /v2/extractions/ceiling-decision` (cùng xác thực, giới hạn thân, deadline như `/v2/extractions/invoice`): vào `{ document: { contentBase64, mediaType:
'application/pdf' } }`; chỉ đọc **lớp chữ** (đường `PDF_TEXT` của `pdf_text.py`, **không** OCR); PDF không có lớp chữ ⟹ 422 `DOCUMENT_UNREADABLE` (mã có sẵn).
- Ra: `{ year: Field<int>, ceilingAmountVnd: Field<int>, signedOn: Field<date>, textSource: 'PDF_TEXT' }`, `Field` = `{ value, status: 'VERIFIED' | 'NEEDS_CHECK' | 'NOT_FOUND',
span }` (cùng khung trường + `span` nằm trong chữ nguồn như hóa đơn). Prompt mới `ceiling-prompt-v1`.
- **Eval:** bộ ≥ 15 PDF lớp chữ tổng hợp (khác bố cục: quyết định, thông báo, biên bản họp; số viết `1.200.000.000`, `1,2 tỷ`, `1.200 triệu`; có/không năm trong tiêu đề) ở
  `eval/ceiling/`, script `eval/eval_ceiling.py` theo mẫu `eval_invoice_real.py`; **cổng: ≥ 90 % trường `VERIFIED` đúng, 0 trường `VERIFIED` sai năm/số tiền**, báo cáo
  `eval/reports/<ngày>-ceiling-v1.md`. Không đạt cổng ⟹ §6 (D14-49).

### 4.2. BE (D14-47)

- Tệp `target = 'CYCLE'` + cột `budget_attachments.cycle_id` (FK `budget_cycles`) — tùy chọn, tối đa 1 tệp gắn mỗi kỳ, chỉ `.pdf`, Finance khai; gắn thẳng kỳ như `VERSION`; gỡ được khi
  kỳ chưa khóa. Không đính ⟹ Finance nhập Trần như hiện có, không cảnh báo gì (Owner 14/12).
- Route `POST /budget-cycles/{year}/ceiling-document-check` (`budgetCycleCeilingDocumentCheck`, `FINANCE`): đọc tệp `CYCLE` của kỳ, gọi `AiServiceClient` endpoint §4.1 (ngoài giao
  dịch), lưu kết quả vào kỳ (cột `budget_cycles.ceiling_document_check JSONB`: các trường AI, `checkedAt`, `attachmentId`) rồi trả. Cảnh báo tính lúc đọc:
  `CEILING_AMOUNT_MISMATCH` (số AI `VERIFIED` ≠ Trần kỳ), `CEILING_YEAR_MISMATCH` (năm ≠ năm kỳ), `CEILING_UNREADABLE` (422 `DOCUMENT_UNREADABLE`), `CEILING_NEEDS_CHECK`
  (trường không `VERIFIED`). AI lỗi / hết ngân sách AI ⟹ 503 có sẵn của `ai-assist`, không lưu, không chặn việc nào khác.
- `GET /budget-cycles/{year}` và gói của Người duyệt chi (`budgetCyclePackage`) thêm `ceilingDocument: { attachmentId, checkedAt, warnings[] } | null`. Đổi Trần sau khi kiểm ⟹ cảnh
  báo tính lại theo Trần mới (lúc đọc), không gọi AI lại.
- Migration `20261231007200_budgets_cycle_ceiling_document`: cột `cycle_id` + FK + index, `ceiling_document_check`; tạo lại CHECK tệp cho `CYCLE`.

## 5. `VD-n` (ngày 2026; mức U unit, I integration, H http, M migration, E eval AI — I/H/M chạy CI)

| VD   | Cho                                                                                                                                                                               | Khi                                                                                   | Thì                                                                                                                       | Mức |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | --- |
| C-1  | Phiên bản ENG 2027, đề xuất có 2 dòng BM-10 (row 6 Figma 36.000.000; row 7 Jira 12.000.000), số chạy sang `APPROVED` 1 dòng Slack 6.000.000, `PENDING_SPEND` 0, reserve 5.000.000 | `GET …/form-template`                                                                 | 3 dòng: `CS-<id>` Slack 6.000.000; `BM10-6` Figma; `BM10-7` Jira; `Số cơ sở` công thức = 54.000.000; `Dự phòng` 5.000.000 | U   |
| C-2  | Mẫu C-1 không sửa, phiên bản `base` 54.000.000, `reserve` 5.000.000                                                                                                               | Gửi với `formAttachmentId`                                                            | Gửi được; `form_warnings` rỗng                                                                                            | I   |
| C-3  | Như C-2 nhưng Figma `Số chốt` 30.000.000, lý do "cắt 2 seat", `Số cơ sở` 48.000.000, `base` 48.000.000                                                                            | Gửi                                                                                   | Gửi được; cảnh báo `PROPOSAL_LINE_CHANGED` (`BM10-6`, 36.000.000 ⟹ 30.000.000)                                            | I   |
| C-4  | Như C-3 nhưng lý do trống                                                                                                                                                         | Gửi                                                                                   | 422 `BUDGET_VERSION.FORM_INVALID`, vấn đề `REASON_REQUIRED` hàng Figma                                                    | I   |
| C-5  | Mẫu C-1, ô `Số cơ sở` 54.000.000 nhưng `base` phiên bản 50.000.000                                                                                                                | Gửi                                                                                   | 422, `BASE_MISMATCH`                                                                                                      | I   |
| C-6  | Mẫu C-1 xóa dòng Jira, `Số cơ sở` 42.000.000 = `base`                                                                                                                             | Gửi                                                                                   | Gửi được; cảnh báo `PROPOSAL_LINE_CUT` (`BM10-7`)                                                                         | I   |
| C-7  | Mẫu C-1 sửa Slack `Số chốt` 0                                                                                                                                                     | Gửi (cơ sở khớp)                                                                      | Gửi được; cảnh báo `CARRIED_OVER_CHANGED`                                                                                 | I   |
| C-8  | Mẫu của phiên bản ENG đính vào phiên bản DES; tệp năm 2026; `Mã dòng` `BM10-99`                                                                                                   | `form-check`                                                                          | `HEADER_MISMATCH` (Cost Center, Phiên bản), `HEADER_MISMATCH` (năm), `UNKNOWN_LINE_CODE`                                  | U   |
| C-9  | Dòng `Finance thêm` Notion 2.400.000 có lý do                                                                                                                                     | Gửi (cơ sở khớp)                                                                      | Cảnh báo `FINANCE_ADDED_LINE`                                                                                             | U   |
| C-10 | Gửi không body / `formAttachmentId` của phiên bản khác                                                                                                                            | Gửi                                                                                   | 422 `VALIDATION_ERROR`                                                                                                    | H   |
| C-11 | Phiên bản C-3 đã gửi                                                                                                                                                              | `GET /budget-versions/{id}` Người duyệt chi; trưởng phòng ENG trước duyệt             | `formCheck.warnings` 1 mục; trưởng phòng không thấy `formCheck` (như tệp)                                                 | H   |
| C-12 | Phiên bản `BASELINE_NO_PROPOSAL` (không đề xuất)                                                                                                                                  | `GET …/form-template`                                                                 | Chỉ dòng `CS-*`/`CP-*`                                                                                                    | U   |
| C-13 | Trưởng phòng ENG `ASK` 20.000.000 kèm BM-10 Tổng 20.000.000 + 1 PDF báo giá                                                                                                       | Gửi đề nghị                                                                           | 201; tệp `ATTACHED` với `adjustment_request_id`; `formLineCount` > 0                                                      | I   |
| C-14 | Như C-13 nhưng Tổng BM-10 18.000.000                                                                                                                                              | Gửi                                                                                   | 422 `BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID`, `TOTAL_MISMATCH`                                                            | I   |
| C-15 | `ASK` không tệp; `GIVE` có `attachmentIds`                                                                                                                                        | Gửi                                                                                   | 422 `VALIDATION_ERROR` cả hai                                                                                             | H   |
| C-16 | Sau migration `…7100`                                                                                                                                                             | Chèn tệp `ADJUSTMENT_REQUEST` `UPLOADED` không `adjustment_request_id`; `ATTACHED` có | Cả hai nhận; `VERSION` thiếu `version_id` vẫn `23514`                                                                     | M   |
| C-17 | Spec BM-10 có sẵn                                                                                                                                                                 | Sau khi dời hàm ô sang `form-cell.policy.ts`                                          | Xanh nguyên                                                                                                               | U   |
| C-18 | Bộ eval ≥ 15 PDF lớp chữ                                                                                                                                                          | `eval_ceiling.py` chạy dịch vụ thật                                                   | ≥ 90 % trường `VERIFIED` đúng; 0 `VERIFIED` sai năm/số tiền; báo cáo ghi                                                  | E   |
| C-19 | PDF ảnh scan                                                                                                                                                                      | Gọi endpoint                                                                          | 422 `DOCUMENT_UNREADABLE`, không OCR                                                                                      | U   |
| C-20 | Kỳ 2027 Trần 1.200.000.000, văn bản AI đọc 1.000.000.000 `VERIFIED`, năm 2027                                                                                                     | `ceiling-document-check`; `GET` kỳ                                                    | Lưu kết quả; cảnh báo `CEILING_AMOUNT_MISMATCH`                                                                           | I   |
| C-21 | Như C-20, Finance sửa Trần 1.000.000.000                                                                                                                                          | `GET` kỳ                                                                              | Không cảnh báo (tính lúc đọc), không gọi AI lại                                                                           | I   |
| C-22 | Kỳ không đính văn bản                                                                                                                                                             | Mở kỳ, gửi phiên bản                                                                  | Như hiện có; `ceilingDocument` null; không cảnh báo                                                                       | I   |
| C-23 | AI trả 503                                                                                                                                                                        | `ceiling-document-check`                                                              | 503 có sẵn; kỳ không đổi                                                                                                  | I   |

## 6. Eval không đạt cổng (D14-49)

Eval C-18 không đạt cổng trước khi merge pha 2 ⟹ vẫn nối: BE coi **mọi** trường AI là `NEEDS_CHECK` (hằng số `CEILING_AI_TRUSTED = false` ở `budgets/cycle/`, đặt `true` chỉ khi
báo cáo eval đạt cổng — ghi trong `PROGRESS-1C-P2.md`); khi `false` không sinh `CEILING_AMOUNT_MISMATCH` / `CEILING_YEAR_MISMATCH`, chỉ `CEILING_NEEDS_CHECK`.

## 7. `MUT-n`

| MUT   | Đột biến                                              | Test bắt | Chạy |
| ----- | ----------------------------------------------------- | -------- | ---- |
| MUT-1 | Bỏ kiểm `BASE_MISMATCH`                               | C-5      | CI   |
| MUT-2 | Không bắt lý do khi `Số chốt` ≠ `Số đề nghị`          | C-4      | CI   |
| MUT-3 | Bỏ kiểm `HEADER_MISMATCH` Cost Center                 | C-8      | máy  |
| MUT-4 | `ASK` không so Tổng với số xin                        | C-14     | CI   |
| MUT-5 | Cảnh báo `PROPOSAL_LINE_CUT` bỏ                       | C-6      | CI   |
| MUT-6 | Cảnh báo Trần so với Trần lúc kiểm thay Trần hiện tại | C-21     | CI   |

## 8. Kiểm, mục bỏ, dừng phiên, CI đỏ

Như SPEC Đợt 2 bản 0.8 §9 (thay `PROGRESS-A.md` bằng `PROGRESS-1C-P1.md` / `PROGRESS-1C-P2.md`). Thêm: AI-module chạy `uv run pytest` + `ruff` theo `Code/AI-module-SEP/AGENTS.md`;
eval C-18 chạy trên Modal theo hướng dẫn repo AI (ngân sách API trả phí = 0 — chỉ dùng dịch vụ của nhóm).

## 9. Quyết định

D14-34 BM-12 riêng · D14-35 văn bản giao Trần tùy chọn, cảnh báo · D14-36 chỉ Excel + PDF lớp chữ · D14-37 `ASK` kèm BM-10, R/GIVE/_Chuyển_ không tệp · D14-38 AI endpoint chỉ PDF lớp
chữ · D14-41 thứ tự 1b ⟹ 2 ⟹ 1c · D14-43 hệ thống sinh mẫu BM-12 điền sẵn · D14-44 `formAttachmentId` ở body gửi, route `form-check`, lưu dòng + cảnh báo vào phiên bản · D14-45 khóa
dòng = cột `Mã dòng` · D14-46 đích tệp `ADJUSTMENT_REQUEST` (1 BM-10 + tối đa 4 minh chứng) · D14-47 văn bản giao Trần gắn kỳ, Finance bấm kiểm; không đính vẫn gõ tay như cũ ·
D14-48 Bảo code pha 1, Neon pha 2 · D14-49 eval không đạt ⟹ vẫn nối, mọi trường "cần kiểm" · D14-50 EGM đầy đủ 8 reviewer trước khi giao.

## 10. Lịch sử

**1.0 (14/12)** — bản đầu sau DE-XUAT và D14-34 → D14-48.
