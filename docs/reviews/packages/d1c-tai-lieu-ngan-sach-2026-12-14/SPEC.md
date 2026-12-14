# SPEC 1.3 — Đợt 1c: quy định tài liệu từng stage ngân sách (pha 1 `feat/d1c-tai-lieu` Bảo, pha 2 `feat/d1c-van-ban-tran` Neon)

> 15/12/2026. **1.3** = 1.2 + điều phối soi lại trên `origin/dev` `7017592db` (D15-1 → D15-3): cột `form_attachment_id`, luật kỳ khóa của tệp kỳ ở service, tên sheet
> theo mã dài, sửa tên mã lỗi / C-26 / danh sách tệp, test `budget-cycle-reserve-after-lock` viết lại theo D14-61. **1.2** = 1.1 + Owner rà lại (D14-58 → D14-61): BM-12 một phòng hoặc chung cả kỳ; trả đủ dòng để đọc trên hệ thống; tệp Trần dạng Excel mẫu (pha 1) bên
> cạnh PDF (pha 2); khóa sửa dự phòng kho khi đang chờ Người duyệt chi. **1.1** = 1.0 sau EGM đầy đủ (8 reviewer Sonnet, `D:/FPT/FALL2026/.dev/docs/egm-2026-12-14/d1c-1.0/`) và Owner D14-51 → D14-56. Đề xuất gốc:
> [`DE-XUAT.md`](../../audits/tai-lieu-ngan-sach-2026-12-14/DE-XUAT.md). Quyết định: [DECISIONS](../../coordinator/2026-12-13/DECISIONS.md) (tóm tắt §9).
> Đối chiếu `origin/dev` `c0f2dbaeb` + nhánh Đợt 1b `feat/d1b-bm10-fb07-nac-2` (`75d413f7c`) + `Code/AI-module-SEP` (`ea2ad51`).
> **Thứ tự (D14-41):** Đợt 1b ⟹ Đợt 2 (A, B) ⟹ Đợt 1c. Pha 1 bắt đầu khi Đợt 2 nhánh B merge `dev`. Pha 2 bắt đầu khi pha 1 merge; **pha 1 chưa merge trước 22/12 ⟹ bỏ pha 2**
> (D14-54, Owner báo mentor). Đường dẫn `budgets/…` = `src/modules/budgets/…`; `ai/…` = `Code/AI-module-SEP/src/ai_service/…`. Dẫn **tên hàm**; số dòng chỉ để tìm nhanh.

## 0. Thuật ngữ

- **Vai:** trưởng phòng = `MANAGER` (đang làm trưởng phòng của phòng); Finance = `FINANCE`; Người duyệt chi = `SPENDING_APPROVER`.
- **Kỳ** = `budget_cycles` của một năm (Finance tạo; Trần năm = `annual_ceiling_minor`). **Kỳ khóa** = từ ngày sau hạn nộp (`cycleStateOf` = khóa). Phiên bản chỉ gửi được khi kỳ khóa.
- **Đề xuất** = `budget_proposals` (trưởng phòng nộp kèm **BM-10**, mẫu đề nghị ngân sách năm). **Đề nghị _Chuyển_** = `budget_adjustment_requests`: `GIVE` (cho đi phần dư) hoặc
  `ASK` (xin nhận). **Phiên bản** = một dòng `budget_versions` (`base` = số cơ sở, `reserve` = dự phòng; id dạng uuid).
- **Tiền:** mọi số tiền là **đồng VND nguyên** (`…Minor` = đồng, không nhân 100). Trong JSON là chuỗi số.
- **BM-10 (Đợt 1b):** đọc bằng `readProposalFormBytes` / `checkProposalForm` (`budgets/proposal/form/proposal-form.policy.ts`); vấn đề kiểu `FormProblem`
  `{ kind, row, column, expected, actual }`; mã `FILE_UNREADABLE`, `NOT_A_FORM`, `MISSING_COLUMN`, `NO_TOTAL_ROW`, `NO_LINES`, `BLANK_ROW`, `REQUIRED_EMPTY`, `WRONG_TYPE`,
  `MONTHS_OUT_OF_RANGE`, `LINE_MISMATCH`, `TOTAL_ROW_MISMATCH`, `TOTAL_MISMATCH` (tổng ≠ số đề nghị); dòng `FormLine`; tối đa 50 vấn đề + `truncated`.
- **BM-12** (mới) = "Bảng chốt ngân sách năm của phòng", `.xlsx` Finance nộp khi gửi phiên bản. **Mã dòng** = cột khóa do hệ thống điền: `CS-<requestId>` (chạy sang, nhóm
  `APPROVED`), `CP-<requestId>` (chờ duyệt chi, nhóm `PENDING_SPEND`), `BM10-<row>` (dòng BM-10 của đề xuất); trống = dòng Finance thêm.
- **Số chạy sang** = `carriedOverRowsOf(year)` lọc Cost Center của phiên bản (`requestId`, `group`, `applicationName`, `planName`, `amountMinor`).
- **BM-12 chung** = một tệp BM-12 cho cả kỳ: mỗi phòng một sheet + sheet `Kho`. **BM-13** (mới) = mẫu Excel nhỏ "Trần ngân sách năm" (Năm, Trần năm, Dự phòng kho).
- **Tệp kỳ** = tệp gắn vào kỳ (không vào phiên bản): đích `CYCLE` (văn bản Trần: BM-13 `.xlsx` hoặc PDF) và `CYCLE_FORM` (BM-12 chung).
- **Chặn** = 422, không lưu. **Cảnh báo** = lưu, hiện, không chặn. **Văn bản giao Trần** = PDF lãnh đạo giao Trần năm; **PDF lớp chữ** = có chữ chọn được (không phải ảnh scan).
- `VD-n` ví dụ → test; `MUT-n` đột biến phải bị test bắt; `D-n` mục bỏ của coder (§7).

## 1. Stage và phạm vi

| Stage                                                | Hiện tại                                               | Sau Đợt 1c                                                                                                                                                                                                                                               | Quyết định                                      |
| ---------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| S0 · Finance tạo/mở kỳ, nhập Trần năm + dự phòng kho | Gõ số, không tệp                                       | Vẫn gõ tay như cũ. **Tùy chọn** đính tài liệu Trần: **BM-13 Excel** (pha 1, đọc tất định) và/hoặc **PDF lớp chữ** (pha 2, AI đọc); Finance bấm kiểm ⟹ lệch chỉ cảnh báo                                                                                  | D14-35, D14-38, D14-47, D14-60                  |
| S1 · Trưởng phòng nộp BM-10                          | Đợt 1b                                                 | Không đổi                                                                                                                                                                                                                                                | —                                               |
| S2 · Finance chốt từng phòng + kho, gửi phiên bản    | Gửi cần ≥ 1 tệp `VERSION`; hệ thống không đọc nội dung | **Pha 1:** bắt buộc BM-12 (mẫu hệ thống sinh) — **một tệp cho từng phòng hoặc một tệp chung cả kỳ**; đọc, đối chiếu; vấn đề chặn, lệch cảnh báo; Người duyệt chi đọc các dòng ngay trên hệ thống. Dự phòng kho khóa khi có phiên bản đang chờ / đã duyệt | D14-34, D14-43 → D14-45, D14-58, D14-59, D14-61 |
| S3 · Người duyệt chi quyết; S4 · Finance ký          | Không tệp                                              | Không đổi; Người duyệt chi thấy kết quả kiểm BM-12                                                                                                                                                                                                       | —                                               |
| R · Rà soát quý; đề nghị `GIVE`; Finance _Chuyển_    | Không tệp                                              | Không đổi                                                                                                                                                                                                                                                | D14-37                                          |
| C2 · Đề nghị `ASK`                                   | Số tiền + lý do                                        | **Pha 1:** bắt buộc 1 BM-10 (+ tối đa 4 tệp minh chứng); Tổng ≠ số xin ⟹ chặn                                                                                                                                                                            | D14-37, D14-46                                  |

**Ngoài phạm vi:** PDF scan / ảnh (D14-36, không OCR); đọc tệp minh chứng; FE; nhập dòng BM-12 thành số liệu ngân sách (phiên bản vẫn là một số cả năm).

## 2. Hiện trạng đã kiểm

- **Gửi phiên bản** (`VersionService.send`, `budget-versions.controller.ts` `send`, không body): khóa duyệt chi `FOR SHARE` ⟹ kỳ `FOR UPDATE` ⟹ đề xuất ⟹ phiên bản ⟹
  `requireExplained` (≥ 1 tệp `VERSION`, 422 `BUDGET_VERSION.ATTACHMENT_REQUIRED`) ⟹ khóa năm ⟹ `requireWithinAnnualCeiling` ⟹ (Đợt 1b) sàn gồm khoản chờ
  `carriedOverFloorOf` (409 `BUDGET.BELOW_CARRIED_OVER_WITH_PENDING`). Đọc đề xuất: đề xuất không đổi được sau khi kỳ khóa.
- **Tệp ngân sách:** enum `BudgetAttachmentTarget` = `PROPOSAL` | `VERSION`; cột `proposal_id`, `version_id`; 5 CHECK + **trigger `budget_attachment_guard()`** (chèn, bất biến,
  ghi một lần, chuyển trạng thái, khóa theo đích) — tất cả ở `20261103140100_budget_record_attachments` (không migration sau nào sửa). Khai tệp theo route riêng mỗi đích
  (`budget-versions/:id/attachments` FINANCE; `budget-proposals/attachments` MANAGER), hoàn tất chung `budget-attachments/:id/complete`. Mã hai đích cứng ở:
  `budget-attachment.types.ts`, `budget-attachment.dto.ts` (`z.enum` ×2), `budget-attachment-completion.service.ts` (`completeVersion` ternary, `assertTargetRole`),
  `budget-attachment-link.service.ts` (`assertCanRead`), `budget-attachment.repo.ts`, `budget-attachment.mapper.ts`, `budget-attachment-expiry.service.ts`,
  `budget-attachment-removal.service.ts`, `prisma/models/budgets.prisma`. Đề xuất gắn tệp qua `ProposalAttachmentBinder` (`lockManyAsc`, `markAttachedProposal`).
  Quyền xem tệp phiên bản: `budgetRecordView` (`FULL` Finance/Người duyệt chi; trưởng phòng `AS_LAST_SENT` từ khi phiên bản được gửi).
- **Đề nghị _Chuyển_:** `BudgetAdjustmentRequestService.submit` ⟹ `write` (khóa kỳ ⟹ kiểm đề nghị mở); DTO `CreateAdjustmentRequestBodyDto` `strictObject` + `superRefine`;
  `GET` `RequireRoles('FINANCE','MANAGER')`; wire `strictObject`.
- **Mẫu Excel có sẵn:** `ImportTemplateService.workbookOf` (exceljs ⟹ bytes), controller dùng `@RawResponse()`, `StreamableFile`, `attachmentDisposition`
  (`infrastructure/object-storage/content-disposition.ts`).
- **Đợt 1b:** hàm ô `integerCell`, `amountCell`, `positiveIntegerCell`, `formulaCell` (riêng tư, `proposal-form.policy.ts`); `cellText`, `normalizeLabel` (riêng tư,
  `proposal-form-reader.policy.ts`); `BM10_MAX_BYTES` 1 MiB, `BM10_MAX_UNCOMPRESSED_BYTES` 5 MiB (riêng tư); `ProposalFormService.read(form, requestedMinor)` (kiểm cỡ + đọc kho
  ngoài giao dịch), `uploadedForm` chỉ nhận `PROPOSAL` / `UPLOADED` / người tải = người gọi; `requireVnd` riêng tư; codec `proposal-form-lines.json.ts` qua token
  `PROPOSAL_FORM_LINES_CODEC`; mã lỗi `BUDGET.PROPOSAL_FORM_INVALID`.
- **AI:** `AiServiceClient` riêng tư trong `AiAssistModule` (chỉ có `readInvoice`, `analyzeAccessRequest`; `classify` nhận `DOCUMENT_UNREADABLE` chỉ cho đường hóa đơn); hóa đơn
  đi qua ghi invocation + ngân sách + breaker (`invoice-reading-run.service.ts`); `ai-assist` (tầng 6) được import `budgets` (tầng 5), ngược lại thì không. Dịch vụ AI
  `read_document` (`ai/pdf_isolated.py`, `pdf_worker.py`) thử lớp chữ rồi **tự rơi sang OCR**; hợp đồng trả `Span = { text }` mỗi trường, BE tự chấm `VERIFIED`
  (`ai-assist/invoice-reading/invoice-span.policy.ts`). Tham số hệ thống có kiểu `int`, `enum`, `int-list` (`parameter-definitions.policy.ts`).

## 3. Pha 1 (Bảo)

### 3.1. Mẫu BM-12 (D14-43)

- **Tên sheet** (D15-3): `BM-12 <mã CC>`; mã > 25 ký tự ⟹ `BM-12`, một dấu cách, rồi 25 ký tự đầu của mã; trùng tên trong cùng tệp ⟹ thêm `~2`, `~3`… (cắt thêm để ≤ 31 ký tự).
  Tên sheet chỉ để người đọc; bộ đọc chọn sheet theo ô `Cost Center:` (§3.3).
- **Bố cục** (hằng số `BUDGET_VERSION_FORM_TEMPLATE`, `budgets/version/form/version-form-template.policy.ts`), mỗi sheet:
  - `A1`: "BM-12 — Bảng chốt ngân sách năm của phòng".
  - `A3:B6` (nhãn cột A, giá trị cột B): `Năm ngân sách:` (số năm), `Cost Center:` (mã CC), `Phòng ban:` (tên), `Phiên bản:` (id phiên bản, chuỗi uuid).
  - Hàng 8 = tiêu đề bảng, cột `A`…`J`: `Mã dòng`, `Nguồn`, `Phần mềm`, `Gói`, `Số seat`, `Đơn giá / seat / tháng (VND, chưa thuế)`, `Số tháng`, `Số đề nghị (VND)`,
    `Số chốt (VND)`, `Lý do điều chỉnh`.
  - Từ hàng 9: các dòng, theo thứ tự `CS-*` (theo tên phần mềm), `CP-*`, `BM10-*` (theo `row`).
  - Ngay sau dòng cuối, ba hàng tổng (nhãn ở cột `C`, số ở cột `I`): `Số cơ sở` (công thức `SUM` cột `I` các dòng, ghi kèm `result`), `Dự phòng` (= `reserve`), `Tổng ngân sách`
    (công thức cộng hai ô trên, kèm `result`). Cột `A` khóa không sửa (sheet bảo vệ cột `A`, mật khẩu trống).
- **Giá trị dòng:** `CS-*`/`CP-*`: `Nguồn` "Chạy sang"/"Chờ duyệt chi", `Phần mềm` = `applicationName`, `Gói` = `planName`, `Số đề nghị` = `Số chốt` = `amountMinor`, cột E–G
  trống. `BM10-*`: `Nguồn` "Đề nghị", `Phần mềm` = `software`, `Gói` = `plan`, `Số seat` = `seats`, `Đơn giá` = `monthlyPriceMinor`, `Số tháng` = `months`, `Số đề nghị` = `Số chốt`
  = `amountMinor` (các trường của `FormLine` đã lưu ở `budget_proposals.form_lines`). Phiên bản không có đề xuất ⟹ không có dòng `BM10-*`.
- **Route** `GET /budget-versions/{id}/form-template` (`budgetVersionFormTemplate`, `RequireRoles('FINANCE')`): sinh bằng exceljs theo mẫu `ImportTemplateService.workbookOf`, trả
  `@RawResponse()` + `StreamableFile`, tên `BM-12_<mã CC>_<năm>.xlsx` qua `attachmentDisposition`. Lỗi: 404 không có phiên bản; 409 `BUDGET.VERSION_NOT_EDITABLE` khi phiên bản
  không ở `DRAFT`/`CHANGES_REQUESTED` (mã có sẵn, lỗi `BudgetVersionNotEditableError`); 409 `BUDGET_VERSION.FORM_TOO_MANY_LINES` (mới) khi số dòng > 200.
- **Mẫu chung cả kỳ** (D14-58) — route `GET /budget-cycles/{year}/form-template` (`budgetCycleFormTemplate`, `FINANCE`): một tệp, mỗi phiên bản ở `DRAFT` / `CHANGES_REQUESTED`
  của năm một sheet (tên theo luật trên; bố cục và giá trị y như mẫu một phòng), cộng sheet `Kho` (`A1` "Dự phòng kho dùng chung", `A3` nhãn `Dự phòng kho:`, `B3` = dự phòng kho
  của kỳ). Tên tệp `BM-12_<năm>_ca-ky.xlsx`. Mẫu một phòng dùng cùng bố cục sheet để một bộ đọc dùng cho cả hai.
- Hệ thống **không** cập nhật tệp đã tải; Finance đổi số thì tải lại mẫu.

### 3.2. Quy trình của Finance (D14-51)

1. Đặt `base`, `reserve` trên phiên bản (route sửa có sẵn `PUT /budget-versions/{id}`).
2. Tải mẫu (§3.1); sửa `Số chốt`, `Lý do điều chỉnh`; xóa dòng (cắt hẳn); thêm dòng mới (để trống `Mã dòng`).
3. Tải tệp lên: **tệp một phòng** làm tệp `VERSION` của phiên bản (route khai + hoàn tất có sẵn), hoặc **tệp chung** một lần làm tệp `CYCLE_FORM` của kỳ (§3.7).
4. Xem trước `POST /budget-versions/{id}/form-check` (§3.3) ⟹ vấn đề, cảnh báo, `suggestedBaseMinor` (= Σ `Số chốt`). Nếu khác `base`: FE có nút "Áp số từ BM-12" gọi route sửa có
   sẵn với `base = suggestedBaseMinor`, `baseReason = "Theo BM-12"` (BE không thêm đường ghi mới). Rồi xem trước lại.
5. Gửi `POST /budget-versions/{id}/submission` với `{ formAttachmentId }`.

### 3.3. Đọc và kiểm BM-12 (D14-34, D14-44, D14-45, D14-52, D14-53)

- **Đọc ô:** export tại chỗ `integerCell`, `amountCell`, `formulaCell` (`proposal-form.policy.ts`) và `cellText`, `normalizeLabel` (`proposal-form-reader.policy.ts`); export
  `BM10_MAX_BYTES`, `BM10_MAX_UNCOMPRESSED_BYTES` — BM-12 dùng cùng giới hạn. Không đổi hành vi BM-10 (spec Đợt 1b xanh nguyên).
- **Reader** `readVersionForm(workbook, costCenterCode)` (`budgets/version/form/version-form-reader.policy.ts`): chọn sheet (D15-3) trong các sheet tên bắt đầu `BM-12`
  (sheet `Kho` bỏ qua) — đúng **một** sheet như vậy ⟹ lấy nó (mã sai báo `HEADER_MISMATCH`, C-13); **nhiều** ⟹ lấy sheet có ô cạnh nhãn `Cost Center:` = mã CC phiên bản (so
  nguyên văn sau `trim`), không có ⟹ `NOT_A_FORM`; **không** có ⟹ `NOT_A_FORM`. Ô `B3`…`B6` đọc theo nhãn ở `A3`…`A6`
  (chuẩn hóa `normalizeLabel`); hàng tiêu đề = hàng đầu (tìm trong 20 hàng) có ô khớp `Mã dòng` (không có ⟹ `NOT_A_FORM`; thiếu nhãn ⟹ `MISSING_COLUMN`); dòng = các hàng sau tiêu
  đề tới hàng có ô cột `C` = `Số cơ sở` (không thấy trong 210 hàng ⟹ `NO_TOTAL_ROW`); hàng trống giữa các dòng bỏ qua; > 200 dòng ⟹ `TOO_MANY_LINES`; hàng `Dự phòng` ngay sau.
  Chỉ đọc cột `A` (mã), `C` (phần mềm), `D` (gói), `I` (số chốt), `J` (lý do) và ô `Dự phòng` cột `I`; cột `B`, E–H, ô `Số cơ sở`, `Tổng ngân sách` **không đọc** (chỉ để xem).
  Kiểu `VersionFormLine` = `{ lineCode: string | null, software, plan: string | null, finalMinor: bigint, reason: string | null }`.
- **Vấn đề chặn** (`BudgetVersionFormProblemKind`, kiểu riêng, không sửa union BM-10; `{ kind, row, column, expected, actual }`; sắp theo `row` rồi `kind`; tối đa 50 + `truncated`):

  | Mã                  | Khi                                                                                                                                    |
  | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
  | `FILE_UNREADABLE`   | Tệp > 1 MiB, không phải xlsx, vượt giới hạn giải nén, không đọc được trong kho                                                         |
  | `NOT_A_FORM`        | Không có sheet `BM-12` hoặc không thấy hàng tiêu đề                                                                                    |
  | `MISSING_COLUMN`    | Hàng tiêu đề thiếu một nhãn (`column` = nhãn thiếu)                                                                                    |
  | `NO_TOTAL_ROW`      | Không thấy hàng `Số cơ sở` hoặc hàng `Dự phòng` ngay sau                                                                               |
  | `TOO_MANY_LINES`    | > 200 dòng                                                                                                                             |
  | `HEADER_MISMATCH`   | Mỗi ô sai một vấn đề (`column` = nhãn ô): `Năm ngân sách` ≠ năm phiên bản; `Cost Center` ≠ mã CC phiên bản; `Phiên bản` ≠ id phiên bản |
  | `REQUIRED_EMPTY`    | Dòng có `Số chốt` trống hoặc `Phần mềm` trống                                                                                          |
  | `WRONG_TYPE`        | `Số chốt` hoặc `Dự phòng` không phải số nguyên ≥ 0 (0 hợp lệ)                                                                          |
  | `UNKNOWN_LINE_CODE` | `Mã dòng` có giá trị không có trong tập mã của phiên bản lúc kiểm, hoặc xuất hiện ≥ 2 lần                                              |
  | `REASON_REQUIRED`   | Dòng `BM10-*` có `Số chốt` ≠ `amountMinor` của dòng BM-10 đó, hoặc dòng `Mã dòng` trống, mà `Lý do điều chỉnh` trống                   |
  | `BASE_MISMATCH`     | Σ `Số chốt` (hệ thống tự cộng) ≠ `base` của phiên bản (`expected` = `base`, `actual` = Σ)                                              |
  | `RESERVE_MISMATCH`  | Ô `Dự phòng` ≠ `reserve`                                                                                                               |

- **Cảnh báo** (D14-52; dạng chung `{ code, lineCode, expected, actual, reason }`, trường không áp dụng = `null`; sắp theo `code` rồi `lineCode`; không giới hạn số lượng):

  | Mã                      | Khi                                                                                                 | `expected` / `actual` / `reason`        |
  | ----------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------- |
  | `CARRIED_OVER_CHANGED`  | Dòng `CS-*`/`CP-*` có `Số chốt` ≠ `amountMinor` hiện tại                                            | số hệ thống / số chốt / lý do trong tệp |
  | `CARRIED_OVER_MISSING`  | Mã `CS-*`/`CP-*` hiện có của hệ thống không có trong tệp (kể cả dòng mới xuất hiện sau khi tải mẫu) | số hệ thống / `null` / `null`           |
  | `PROPOSAL_LINE_CUT`     | Mã `BM10-*` của đề xuất không có trong tệp                                                          | `amountMinor` / `null` / `null`         |
  | `PROPOSAL_LINE_CHANGED` | Dòng `BM10-*` có `Số chốt` ≠ `amountMinor`                                                          | `amountMinor` / số chốt / lý do         |
  | `FINANCE_ADDED_LINE`    | Dòng `Mã dòng` trống                                                                                | `null` / số chốt / lý do                |

- **Thứ tự trong gửi** (D14-53; đọc tệp **ngoài** giao dịch):
  1. Ngoài giao dịch: đọc phiên bản (không khóa); tìm tệp `formAttachmentId` — phải là tệp `VERSION` của **chính** phiên bản **hoặc** tệp `CYCLE_FORM` của kỳ cùng năm, `ATTACHED`, chưa gỡ, đuôi `.xlsx`; sai ⟹ 422
     `VALIDATION_ERROR` `details: { field: 'formAttachmentId' }` (cùng một thông báo "The form must be an .xlsx file attached to this version or to its budget cycle."). Đọc byte (`readPrefix` theo
     `finalObjectKey`, như `ProposalFormService.read`; kho không dùng được ⟹ 503 có sẵn `toUnavailableApiException`), mở workbook, `readVersionForm`.
  2. Trong giao dịch có sẵn, đúng thứ tự: khóa duyệt chi ⟹ kỳ ⟹ đề xuất ⟹ phiên bản ⟹ `requireExplained` (tệp `CYCLE_FORM` được tính là tệp giải thích của phiên bản) ⟹ kiểm lại tệp vẫn `ATTACHED` cùng id (đã gỡ ⟹ 422 như bước 1) ⟹ khóa
     năm ⟹ `requireWithinAnnualCeiling` ⟹ sàn Đợt 1b ⟹ đọc số chạy sang (một lần `carriedOverRowsOf`, dùng chung cho sàn và BM-12) + `form_lines` của đề xuất ⟹ kiểm BM-12
     (hàm thuần `checkVersionForm(read, facts)`) ⟹ có vấn đề ⟹ 422 `BUDGET_VERSION.FORM_INVALID` `details: { problems, truncated }` ⟹ không ⟹ lưu `form_lines`, `form_warnings` ⟹
     `setReviewed`, `setSent` như cũ.
- **Lưu** (cột mới `budget_versions.form_lines`, `form_warnings`, `form_attachment_id` — D15-1; codec `version-form.json.ts` qua token mới `VERSION_FORM_CODEC`, `schemaVersion: 1`): `form_lines` = mảng
  `VersionFormLine` (tiền chuỗi); `form_warnings` = `{ checkedAt, items: Warning[] }` — "tại lúc gửi"; `form_attachment_id` = id tệp đã dùng khi gửi (`VERSION` của phiên bản hoặc
  `CYCLE_FORM` của kỳ). Sửa phiên bản (`PUT`) ở `CHANGES_REQUESTED` ⟹ đặt ba cột `null`; gửi lại ⟹ đọc, ghi lại. `formCheck.attachmentId` (đọc) = cột này.
- **Xem trước** `POST /budget-versions/{id}/form-check` (`budgetVersionFormCheck`, `FINANCE`), body `{ formAttachmentId }`: bước 1 + kiểm thuần với số đọc không khóa; trả
  `{ problems, truncated, warnings, lines, suggestedBaseMinor, baseMinor, reserveMinor }`; không lưu. Kết quả có thể khác lúc gửi nếu số đổi giữa hai lần.
- **Đọc** (D14-59) `GET /budget-versions/{id}` thêm `formCheck: { checkedAt, attachmentId, lines, warnings } | null` — `lines` = các dòng đã đọc (`lineCode`, `source` suy từ tiền
  tố mã, `software`, `plan`, `requestedMinor` (số hệ thống của mã, `null` với dòng Finance thêm), `finalMinor`, `reason`) để Finance / Người duyệt chi đọc ngay, không tải tệp; hiện khi `budgetRecordView` ≠ `NONE` (Finance, Người duyệt chi; trưởng phòng từ khi
  gửi — D14-55); `NONE` hoặc chưa gửi với BM-12 ⟹ `null`. Danh sách phiên bản không thêm.
- Phiên bản `origin = 'ADJUSTMENT'` không qua gửi ⟹ không có BM-12.

### 3.4. Đề nghị `ASK` kèm BM-10 (D14-37, D14-46, D14-55)

- **Khai tệp:** route mới `POST /budget-adjustment-requests/attachments` (`budgetAdjustmentRequestAttachmentDeclare`, `RequireRolesOrGrants(['MANAGER'], ['MANAGER'])`), như khai
  tệp đề xuất; hoàn tất qua route chung (thêm nhánh `assertTargetRole`: `ADJUSTMENT_REQUEST` ⟹ người tải là trưởng phòng); `UPLOADED` chưa gắn hết hạn 7 ngày như đề xuất.
- **Body gửi:** `ASK` ⟹ bắt buộc `attachmentIds` (1–5, không trùng) + `formAttachmentId` ∈ `attachmentIds` (dùng helper `formAttachmentId` của `budget.dto.ts` Đợt 1b);
  `GIVE` ⟹ hai trường bị cấm (422 `VALIDATION_ERROR`). Tệp BM-10 phải `.xlsx`; tệp minh chứng theo `ALLOWED_EXTENSIONS`.
- **Gửi `ASK`:** ngoài giao dịch: `ProposalFormService.uploadedForm` nhận thêm tham số đích (`'PROPOSAL' | 'ADJUSTMENT_REQUEST'`), `requireVnd` đổi thành công khai, đọc bằng
  `ProposalFormService.read(form, amountMinor)` ⟹ có vấn đề ⟹ 422 `BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID` `details: { problems, truncated }` (vấn đề BM-10, gồm `TOTAL_MISMATCH`).
  Trong giao dịch `write` có sẵn (sau khóa kỳ và kiểm đề nghị mở): binder mới `AdjustmentRequestAttachmentBinder` (mẫu `ProposalAttachmentBinder`: `lockManyAsc`, tất cả `UPLOADED`,
  người tải = người gọi, đích `ADJUSTMENT_REQUEST`, sai ⟹ 422 `BUDGET_ATTACHMENT.NOT_ATTACHABLE` có sẵn) gắn `adjustment_request_id`; lưu `budget_adjustment_requests.form_lines`
  (codec BM-10).
- **Đọc:** wire đề nghị thêm `attachments[]` (`id`, `fileName`, `extension`, `sizeBytes`; đọc theo lô) và `formLines` (các dòng BM-10 đã đọc, cùng dạng `formLines` của đề xuất Đợt 1b; `null` cho đề nghị cũ / `GIVE`) — đọc ngay trên hệ thống (D14-59). Tải tệp: thêm nhánh
  `assertCanRead`: Finance; trưởng phòng của Cost Center gửi. Người duyệt chi **không**. Tệp `ADJUSTMENT_REQUEST` không gỡ được.

### 3.4a. Tệp kỳ: BM-12 chung và tài liệu Trần BM-13 (D14-58, D14-60)

- **Đích tệp kỳ** (pha 1): `CYCLE` (tài liệu Trần, tùy chọn: tối đa **1 `.xlsx` BM-13 + 1 `.pdf`**) và `CYCLE_FORM` (BM-12 chung, tối đa 1 tệp `.xlsx` `ATTACHED`). Route
  `POST /budget-cycles/{year}/attachments` (`budgetCycleAttachmentDeclare`, `FINANCE`, body thêm `purpose: CEILING | FORM`), hoàn tất qua route chung, gỡ
  `DELETE /budget-cycles/{year}/attachments/{id}` (`budgetCycleAttachmentRemove`). Khai, hoàn tất, gỡ tệp kỳ đều **khóa kỳ `FOR UPDATE` trước** (cùng khóa
  bước gửi phiên bản dùng) rồi mới kiểm. Luật (service kiểm bằng `cycleStateOf`, không ở trigger — D15-2): `CYCLE` khai / gắn / gỡ chỉ khi kỳ chưa khóa (khóa ⟹ 409
  `BUDGET_CYCLE.LOCKED` có sẵn); tối đa 1 `.xlsx` + 1 `.pdf` `ATTACHED` (thêm cái thứ hai cùng đuôi ⟹ 409 `BUDGET_ATTACHMENT.LIMIT_REACHED` (mới)); chỉ nhận `.xlsx`, `.pdf`
  (khác ⟹ 422 `VALIDATION_ERROR`). `CYCLE_FORM` gỡ được khi không phiên bản nào của năm có `form_attachment_id` = tệp này ở `SENT` / `APPROVED_AWAITING_ISSUE` / `APPROVED`
  (đang dùng ⟹ 409 `BUDGET_ATTACHMENT.IN_USE` (mới)). Đọc / tải tệp kỳ: Finance, Người duyệt chi (trưởng phòng **không** — tệp chung chứa số mọi phòng; trưởng phòng đọc
  `formCheck.lines`).
- **BM-13** (`budgets/cycle/form/ceiling-form-template.policy.ts`, mẫu tĩnh qua `ImportTemplateContributions`, kind `budget-ceiling`): sheet `BM-13`, `A3:B5` =
  `Năm ngân sách:`, `Trần ngân sách phần mềm năm (VND):`, `Dự phòng kho dùng chung (VND):`; ô số nguyên ≥ 0.
- **BM-13 vào thư viện mẫu:** listener mới `budgets/cycle/form/ceiling-form-template.listener.ts` theo mẫu `budget-proposal-template.listener.ts`
  (`ImportTemplateContributions`, `static binds`), đăng ký ở `budgets.module.ts`.
- **Kiểm tài liệu Trần** `POST /budget-cycles/{year}/ceiling-document-check` (`budgetCycleCeilingDocumentCheck`, `FINANCE`): pha 1 đọc tệp BM-13 (ngoài giao dịch, cùng giới hạn
  BM-10); kỳ không có tệp `.xlsx` `CYCLE` `ATTACHED` ⟹ 409 `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING` (mã mới, tạo ở pha 1, pha 2 dùng lại); sai mẫu ⟹ lưu
  `{ xlsx: { attachmentId, checkedAt, unreadable: true } }`; đọc được ⟹ lưu `{ xlsx: { attachmentId, checkedAt, year, ceilingMinor, reserveMinor } }` vào `budget_cycles.ceiling_document_check`.
  Pha 2 thêm phần PDF (§4.2) vào cùng cột (`pdf: {…}`). Gỡ / thay tệp ⟹ xóa phần tương ứng.
- **Cảnh báo tính lúc đọc** (theo Trần và dự phòng kho **hiện tại**; không chặn): `CEILING_FILE_YEAR_MISMATCH`, `CEILING_FILE_AMOUNT_MISMATCH`, `CEILING_FILE_RESERVE_MISMATCH`,
  `CEILING_FILE_UNREADABLE`. `GET /budget-cycles/{year}` và `budgetCyclePackage` thêm `ceilingDocument: { xlsx, pdf, warnings } | null`. Không đính gì ⟹ `null`, Finance gõ như cũ.
- **Sheet `Kho` của BM-12 chung:** khi gửi phiên bản bằng tệp `CYCLE_FORM`, đọc `B3` sheet `Kho`; khác dự phòng kho của kỳ ⟹ cảnh báo `POOL_RESERVE_CHANGED` (`expected` = số kỳ,
  `actual` = số tệp) lưu cùng cảnh báo phiên bản. Thiếu sheet `Kho` ⟹ không cảnh báo.

### 3.4b. Khóa sửa dự phòng kho khi đang duyệt (D14-61)

- Hiện tại: `cycle.policy.ts` `planCycleChange` ⟹ `lockedRefusal` nhận `locked.allDepartmentsApproved` (từ `CycleReserveService.allDepartmentsApproved`,
  `cycle-reserve.service.ts`, đọc `VersionRepo.costCentersApprovedInYear` — trạng thái `APPROVED_AWAITING_ISSUE`, `APPROVED`, `detachedAt` null); `cycle.service.ts` `updateIn`
  đọc sau khi khóa kỳ; `reserveEditable` (~dòng 381) dùng `CycleReserveService.approvedYearsOf` (đọc theo lô). Kỳ mở sửa có lý do; kỳ khóa vẫn sửa có lý do tới khi mọi phòng
  có phiên bản được duyệt.
- **Mới:** kỳ khóa ⟹ sửa dự phòng kho chỉ khi **không** phiên bản nào của năm (không tính bản đã tách) ở `SENT`, `APPROVED_AWAITING_ISSUE`, `APPROVED` — tức trước lần gửi đầu, hoặc
  khi mọi phiên bản đã gửi đều bị trả về (`CHANGES_REQUESTED`). Vi phạm ⟹ 409 `BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW` (mới, lỗi `BudgetCycleReserveLockedByReviewError`). Cách làm: `VersionRepo` thêm
  `yearsWithVersionInReview(organizationId, years, tx?)` (trạng thái `SENT`, `APPROVED_AWAITING_ISSUE`, `APPROVED`, `detachedAt` null; một truy vấn cho nhiều năm);
  `CycleReserveService` thêm `inReview(cycle, tx)` và bản theo lô cho `reserveEditable`; `lockedRefusal` nhận `locked.inReview`, trả kind mới `RESERVE_LOCKED_BY_REVIEW` khi cập
  nhật chỉ đổi dự phòng; đọc **sau** khi khóa kỳ (như hiện có, để tuần tự với gửi phiên bản). `reserveEditable` = năm chưa qua **và** (kỳ chưa khóa **hoặc** không có bản đang
  duyệt). Kỳ mở không đổi. Nâng Trần khi kỳ khóa (luật có sẵn) không đổi.
- **Test cũ viết lại (hệ quả D14-61, SPEC này cho phép đổi kỳ vọng):** `test/integration/budgets/budget-cycle-reserve-after-lock.integration-spec.ts` — VD-1, VD-2, VD-3 hiện
  sửa dự phòng khi phiên bản `SENT`: `beforeEach` đặt phiên bản `CHANGES_REQUESTED` (SQL như ca "serializes") rồi giữ nguyên kỳ vọng; ca `SENT` ⟹ 409 là C-44. Ca "serializes
  PATCH with version submission": kết quả hợp lệ thành [PATCH 200 + gửi 409 `BUDGET_VERSION.OVER_CEILING`] hoặc [gửi 200 + PATCH 409 `BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW`].
  VD-5 giữ. `budget-cycle-r3.integration-spec.ts` (số truy vấn `reserveEditable` không theo cỡ trang) xanh nguyên.

### 3.5. Migration pha 1 (D14-53; nhỏ, chạy thẳng, không bước dữ liệu, chỉ tiến)

- `20261231007000_budgets_attachment_target_values` (tệp riêng):
  `ALTER TYPE "BudgetAttachmentTarget" ADD VALUE IF NOT EXISTS 'ADJUSTMENT_REQUEST';`, `… 'CYCLE';`, `… 'CYCLE_FORM';` (ba câu đầy đủ, mỗi câu một dòng)
- `20261231007100_budgets_form_documents` (`SET LOCAL lock_timeout = '5s';`):
  1. Cột: `budget_versions.form_lines JSONB`, `form_warnings JSONB`, `form_attachment_id UUID` (FK `budget_attachments` `ON DELETE RESTRICT`, index — D15-1); `budget_adjustment_requests.form_lines JSONB`; `budget_attachments.adjustment_request_id UUID`, `cycle_id UUID`
     (FK `ON DELETE RESTRICT`, index mỗi cột); `budget_cycles.ceiling_document_check JSONB` (dùng ở pha 2).
  2. Tạo lại 5 CHECK cho 4 đích: chủ — `num_nonnulls(proposal_id, version_id, adjustment_request_id, cycle_id) <= 1` và `PROPOSAL` ⟹ chỉ `proposal_id` có thể có; `VERSION` ⟹
     `version_id` NOT NULL; `ADJUSTMENT_REQUEST` ⟹ chỉ `adjustment_request_id` có thể có; `CYCLE`, `CYCLE_FORM` ⟹ `cycle_id` NOT NULL, cột chủ khác null. Trạng thái: `ADJUSTMENT_REQUEST` như `PROPOSAL`
     (`ATTACHED` ⟺ `adjustment_request_id` có; được `UPLOADED`); `CYCLE`, `CYCLE_FORM` như `VERSION` (không `UPLOADED`; được `REMOVED`); thêm cột `budget_attachments.purpose` không cần — đích đã phân biệt.
  3. `CREATE OR REPLACE FUNCTION budget_attachment_guard()` từ bản `20261103140100`, thêm: **chèn** — mọi đích vẫn sinh `AWAITING_UPLOAD` không `final_object_key`
     (`budget_attachments_born_awaiting`); `ADJUSTMENT_REQUEST` chèn **không** `adjustment_request_id` (như `PROPOSAL`); `CYCLE`, `CYCLE_FORM` chèn có `cycle_id` (CHECK bắt);
     **bất biến** — `cycle_id` vào bộ cột "đã khai không đổi" (như `version_id`), `adjustment_request_id` ghi một lần (như `proposal_id`); **chuyển trạng thái** —
     `ADJUSTMENT_REQUEST` như `PROPOSAL` (`AWAITING_UPLOAD` ⟹ `UPLOADED` ⟹ `ATTACHED`), `CYCLE`, `CYCLE_FORM` như `VERSION` (`AWAITING_UPLOAD` ⟹ `ATTACHED` ⟹ `REMOVED`); **khóa
     theo đích** — `ADJUSTMENT_REQUEST` gắn chỉ khi đề nghị `SUBMITTED`. Luật kỳ khóa / đang dùng của `CYCLE`, `CYCLE_FORM` **không** ở trigger (service, §3.4a — D15-2).
  4. Index duy nhất một phần: một tệp `CYCLE_FORM` `ATTACHED` mỗi `cycle_id`; tệp `CYCLE` giới hạn 1 `.xlsx` + 1 `.pdf` kiểm ở service.
     Prisma `budgets.prisma`: enum, cột, quan hệ ngược ở `BudgetAdjustmentRequest`, `BudgetCycle`, `BudgetVersion`.

### 3.6. Test, seed, đăng ký có sẵn phải sửa (D14-53)

- Helper `test/support/budget-form.ts`: `buildVersionForm(app, versionId)` (gọi route mẫu, tải lên làm tệp `VERSION`, trả id) và `buildAskForm(...)` (BM-10 hợp lệ theo số xin + 1 PDF).
  Sửa nơi gửi phiên bản / `ASK` không body: `test/integration/requests/budget-versions.integration-spec.ts`, `test/flows/mf4-budget.flow-spec.ts`, `test/support/budget-harness.ts`,
  `test/support/flows/flow-budget.ts`, `test/integration/budgets/budget-cycle-lifecycle*`, `budget-cycle-reserve-after-lock*`, `budget-pool-transfer*`, `finance-setup-gate*`,
  `my-requests*`, `spending-approver-party*`, `budget-adjustment-request.integration-spec.ts`; seed `src/cli/seed/steps/budget.steps.ts` (+ spec) gửi phiên bản bằng mẫu sinh +
  tải lên, `ASK` kèm BM-10 sinh trong seed.
- Đăng ký: `openapi-example-manifest.ts` (thông báo, `RawResponse` cho tệp xlsx), `openapi-example-route-codes-budgets.ts` (mã mới), `api-coverage-manifest*`, `api-collection-registry-*`
  (`formCheck.warnings`, `attachments`), số route ghim ở `test/http/platform/openapi-presentation.http-spec.ts`, danh mục chữ vi/en mã mới, `budgets/README.md`, ADR bảng tệp.

## 4. Pha 2 (Neon) — chỉ khi pha 1 merge trước 22/12 (D14-54)

### 4.1. Dịch vụ AI

- `ai/pdf_isolated.py`, `pdf_worker.py`: tham số `allow_ocr: bool` (mặc định `True` — hóa đơn không đổi); `False` + không có lớp chữ ⟹ `errors.document_unreadable()` (422
  `DOCUMENT_UNREADABLE`).
- Route `POST /v2/extractions/ceiling-decision` (`ai/app_v2.py`): cùng `check_bearer`, dùng lại hằng giới hạn thân / base64 5 MiB của hóa đơn; body `{ document: { contentBase64,
mediaType: 'application/pdf' } }` (chỉ PDF); `read_document(..., allow_ocr=False)`.
- Tệp mới: `ai/prompts/ceiling_prompt.py` (`ceiling-prompt-v1`), `ceiling_schema` (`schema_v2.py`), `parse_ceiling` (`parsing_v2.py`), `CeilingRequest`/`CeilingResponse`
  (`contract_v2.py`): `{ year: Span | null, ceilingAmount: Span | null, signedOn: Span | null, sourceText, textSource: 'PDF_TEXT' }` (`Span` như hóa đơn: chữ nguyên văn). Dịch vụ
  **không** đổi chữ thành số; cập nhật `tests/fixtures/contract_v2/MANIFEST.sha256`.
- **Eval:** `eval/ceiling/generate.py` (reportlab, thêm vào nhóm dev `pyproject.toml`) sinh **15 PDF lớp chữ** = 3 bố cục (quyết định, thông báo, biên bản) × 5; số tiền 3 dạng
  (`1.200.000.000`, `1,2 tỷ`, `1.200 triệu`), có / không năm ở tiêu đề; `eval/ceiling/labels.json` (năm, số tiền đồng, ngày ký mỗi tệp). `eval/eval_ceiling.py` theo mẫu
  `eval_invoice_real.py` (`--base-url`, token qua biến môi trường như hóa đơn, `.cases.jsonl`) + pytest; tự chấm `VERIFIED` bằng **cùng luật BE** (§4.2): span nằm trong `sourceText` và
  đổi được ra số / năm / ngày. **Cổng** = (số trường `VERIFIED` đúng) ÷ 45 trường ≥ 90 % **và** 0 trường `VERIFIED` sai ở năm hoặc số tiền. Báo cáo `eval/reports/<ngày>-ceiling-v1.md`.
  Mô hình: cùng mô hình nhóm tự chạy trên Modal như hóa đơn (không API trả phí).

### 4.2. BE (D14-47, D14-54, D14-56)

- **Tệp kỳ** đã có từ pha 1 (§3.4a). Pha 2 chỉ thêm đọc tệp PDF trong `CYCLE`.
- **Đọc AI ở `ai-assist`:** dịch vụ mới `CeilingDocumentReadingService` (`ai-assist/ceiling-document/`): ghi invocation (tính năng `CEILING_DOCUMENT_READING`), ngân sách, breaker như
  `invoice-reading-run.service.ts`; `AiServiceClient.readCeilingDecision` + schema Zod; `classify` nhận `DOCUMENT_UNREADABLE` cho đường mới; client giả lập
  (`ai-service-simulated.policy.ts`) có nhánh mới. Gọi đồng bộ, hạn chờ 30 s. Lấy tệp và ghi kết quả qua cổng công khai của budgets (`BudgetsApi.ceilingDocumentOf(year)`,
  `BudgetsApi.recordCeilingDocumentCheck(year, result)`) — `ai-assist` import `budgets`, không chiều ngược.
- **Route** riêng `POST /budget-cycles/{year}/ceiling-document-ai-check` (`budgetCycleCeilingDocumentAiCheck`, `FINANCE`, controller ở `ai-assist`; route `…-check` của pha 1 chỉ đọc
  BM-13 và ở `budgets`): không có tệp PDF trong `CYCLE` ⟹ 409 `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING`; AI 422 `DOCUMENT_UNREADABLE` ⟹ lưu phần `pdf` `{ attachmentId, checkedAt, unreadable: true }`, trả 200; AI lỗi khác / hết ngân sách ⟹ lỗi `ai-assist`
  có sẵn (503), không lưu. Thành công ⟹ BE đổi span thành số (đọc `1.200.000.000`, `1,2 tỷ`, `1.200 triệu` ⟹ đồng), chấm `VERIFIED` (span trong `sourceText` và đổi được) /
  `NEEDS_CHECK` / `NOT_FOUND`, lưu phần `pdf` `{ attachmentId, checkedAt, unreadable: false, year, ceilingAmountMinor, signedOn }` (mỗi trường `{ value, status }`) vào `ceiling_document_check`. Gọi lại ⟹ ghi đè.
- **Tham số** `CEILING_AI_TRUSTED` (`enum`, `OFF` / `ON`, mặc định `OFF`; Super Admin đổi khi eval đạt cổng — D14-56).
- **Cảnh báo tính lúc đọc** (theo Trần hiện tại): `unreadable` ⟹ `CEILING_UNREADABLE`. `ON`: `CEILING_AMOUNT_MISMATCH` (số `VERIFIED` ≠ Trần), `CEILING_YEAR_MISMATCH` (năm `VERIFIED` ≠
  năm kỳ), `CEILING_NEEDS_CHECK` (năm hoặc số không `VERIFIED`). `OFF`: chỉ `CEILING_NEEDS_CHECK` (luôn có khi đã kiểm và đọc được). `signedOn` chỉ để hiện.
- `ceilingDocument.pdf` (§3.4a) chứa các trường + cảnh báo PDF; cảnh báo PDF cộng vào `ceilingDocument.warnings`.

## 5. `VD-n` (năm ngân sách 2027; tiền đồng; mức U unit, I integration, H http, M migration, E eval — I/H/M chạy CI)

Chung C-1 → C-12: phiên bản ENG 2027, đề xuất có dòng BM-10 `row` 6 Figma 36.000.000 và `row` 7 Jira 12.000.000; chạy sang `APPROVED` Slack 6.000.000 (`requestId` cố định trong
fixture); `PENDING_SPEND` Notion 3.000.000; `reserve` 5.000.000; Trần đủ lớn, sàn Đợt 1b qua.

| VD   | Cho                                                                                                                          | Khi                                                                                                                                                         | Thì                                                                                                                                                                                     | Mức |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| C-1  | Chung                                                                                                                        | `GET …/form-template`                                                                                                                                       | Hàng 9–12: `CS-<Slack>`, `CP-<Notion>`, `BM10-6`, `BM10-7`; `Số cơ sở` công thức `result` 57.000.000; `Dự phòng` 5.000.000; `Tổng ngân sách` 62.000.000; `Content-Disposition` đúng tên | I   |
| C-2  | Mẫu C-1 đọc ngược bằng `readVersionForm` + `checkVersionForm` với `base` 57.000.000                                          | Gọi                                                                                                                                                         | 0 vấn đề, 0 cảnh báo (vòng tròn mẫu ⟹ đọc)                                                                                                                                              | U   |
| C-3  | Mẫu C-1 không sửa, `base` 57.000.000                                                                                         | Gửi với `formAttachmentId`                                                                                                                                  | 200; `form_warnings.items` rỗng; `form_lines` 4 dòng                                                                                                                                    | I   |
| C-4  | Figma `Số chốt` 30.000.000 lý do "cắt 2 seat"; `base` 51.000.000                                                             | Gửi                                                                                                                                                         | 200; đúng 1 cảnh báo `PROPOSAL_LINE_CHANGED` (`BM10-6`, 36.000.000, 30.000.000, "cắt 2 seat")                                                                                           | I   |
| C-5  | Như C-4, lý do trống                                                                                                         | Gửi                                                                                                                                                         | 422 `BUDGET_VERSION.FORM_INVALID`, `REASON_REQUIRED` hàng 11                                                                                                                            | I   |
| C-6  | Mẫu C-1, `base` 50.000.000                                                                                                   | Gửi                                                                                                                                                         | 422, `BASE_MISMATCH` (50.000.000, 57.000.000)                                                                                                                                           | I   |
| C-7  | Mẫu C-1, ô `Dự phòng` 4.000.000                                                                                              | `checkVersionForm`                                                                                                                                          | `RESERVE_MISMATCH` (5.000.000, 4.000.000)                                                                                                                                               | U   |
| C-8  | Xóa dòng Jira; `base` 45.000.000                                                                                             | Gửi                                                                                                                                                         | 200; cảnh báo `PROPOSAL_LINE_CUT` (`BM10-7`, 12.000.000)                                                                                                                                | I   |
| C-9  | Slack `Số chốt` 0, lý do "đã hủy"; `base` 51.000.000                                                                         | `checkVersionForm`                                                                                                                                          | Cảnh báo `CARRIED_OVER_CHANGED` (6.000.000, 0); 0 hợp lệ                                                                                                                                | U   |
| C-10 | Sau khi tải mẫu, thêm chạy sang `APPROVED` Zoom 2.000.000; tệp không có dòng Zoom                                            | `checkVersionForm`                                                                                                                                          | Cảnh báo `CARRIED_OVER_MISSING` (`CS-<Zoom>`, 2.000.000)                                                                                                                                | U   |
| C-11 | Thêm dòng mã trống Miro 2.400.000 lý do "dự án mới"; `base` 59.400.000                                                       | `checkVersionForm`                                                                                                                                          | Cảnh báo `FINANCE_ADDED_LINE` (null, 2.400.000, "dự án mới")                                                                                                                            | U   |
| C-12 | Thêm dòng mã trống không lý do                                                                                               | `checkVersionForm`                                                                                                                                          | `REASON_REQUIRED`                                                                                                                                                                       | U   |
| C-13 | Mẫu ENG; ô `Năm ngân sách` 2026, `Cost Center` DES, `Phiên bản` id khác; 1 dòng mã `BM10-99`; 2 dòng cùng mã `BM10-6`        | `checkVersionForm`                                                                                                                                          | 3 `HEADER_MISMATCH` (Năm, Cost Center, Phiên bản), `UNKNOWN_LINE_CODE` ×2; sắp theo `row` rồi `kind`                                                                                    | U   |
| C-14 | Tệp không có sheet `BM-12`; thiếu cột `Số chốt (VND)`; không có hàng `Số cơ sở`; 201 dòng; `Số chốt` "abc"; `Phần mềm` trống | `readVersionForm` / `checkVersionForm`                                                                                                                      | `NOT_A_FORM`; `MISSING_COLUMN`; `NO_TOTAL_ROW`; `TOO_MANY_LINES`; `WRONG_TYPE`; `REQUIRED_EMPTY` (mỗi ca một test)                                                                      | U   |
| C-15 | Gửi không body; `formAttachmentId` của phiên bản khác; tệp `.pdf`; tệp đã gỡ                                                 | Gửi (4 ca)                                                                                                                                                  | 422 `VALIDATION_ERROR` `details.field = 'formAttachmentId'` cả 4                                                                                                                        | H   |
| C-16 | Tệp gỡ giữa bước đọc và giao dịch (test gọi gỡ sau bước 1)                                                                   | Gửi                                                                                                                                                         | 422 `VALIDATION_ERROR`; phiên bản không gửi                                                                                                                                             | I   |
| C-17 | Phiên bản C-4 đã gửi                                                                                                         | `GET /budget-versions/{id}` bởi Người duyệt chi; trưởng phòng ENG; trưởng phòng DES                                                                         | `formCheck.warnings` 1 mục; trưởng phòng ENG thấy `formCheck`; trưởng phòng DES nhận đúng mã lỗi `budgetVersionGet` hiện trả cho phòng khác (không đổi)                                 | H   |
| C-18 | Phiên bản C-4 bị trả về, Finance sửa `base`                                                                                  | `GET` phiên bản                                                                                                                                             | `formCheck` null; gửi lại ⟹ đọc lại                                                                                                                                                     | I   |
| C-19 | `form-check` với mẫu C-4 trước khi sửa `base` (57.000.000)                                                                   | `POST …/form-check`                                                                                                                                         | `BASE_MISMATCH`, `suggestedBaseMinor` 51.000.000; phiên bản không đổi                                                                                                                   | I   |
| C-20 | Phiên bản `BASELINE_NO_PROPOSAL`                                                                                             | Mẫu; gửi mẫu không sửa                                                                                                                                      | Chỉ dòng `CS-*`/`CP-*`; 200, không cảnh báo `PROPOSAL_*`                                                                                                                                | I   |
| C-21 | Trưởng phòng ENG `ASK` 20.000.000, BM-10 2 dòng (12.000.000 + 8.000.000, Tổng 20.000.000) + 1 PDF                            | Gửi đề nghị                                                                                                                                                 | 201; 2 tệp `ATTACHED` với `adjustment_request_id`; `formLines` 2 dòng                                                                                                                   | I   |
| C-22 | Như C-21, Tổng 18.000.000                                                                                                    | Gửi                                                                                                                                                         | 422 `BUDGET_ADJUSTMENT_REQUEST.FORM_INVALID`, `TOTAL_MISMATCH`; tệp vẫn `UPLOADED`                                                                                                      | I   |
| C-23 | `ASK` không tệp                                                                                                              | Gửi                                                                                                                                                         | 422 `VALIDATION_ERROR`                                                                                                                                                                  | H   |
| C-24 | `GIVE` có `attachmentIds`                                                                                                    | Gửi                                                                                                                                                         | 422 `VALIDATION_ERROR`                                                                                                                                                                  | H   |
| C-25 | Đề nghị C-21                                                                                                                 | Tải tệp bởi Finance; trưởng phòng ENG; Người duyệt chi; trưởng phòng DES                                                                                    | 200; 200; mã từ chối của `assertCanRead` hiện có; như trên                                                                                                                              | H   |
| C-26 | Sau `…7100`                                                                                                                  | Tệp `ADJUSTMENT_REQUEST` chèn không chủ rồi `UPLOADED`; rồi `ATTACHED` có chủ; `CYCLE_FORM` `ATTACHED` hai tệp cùng kỳ; tệp có 2 chủ; đổi `adjustment_request_id` đã ghi | Nhận; nhận; tệp 2 `23505`; `23514`; `55000`                                                                                                                                           | M   |
| C-27 | Spec BM-10 Đợt 1b                                                                                                            | Sau khi export hàm ô                                                                                                                                        | Xanh nguyên                                                                                                                                                                             | U   |
| C-38 | Kỳ 2027 có phiên bản ENG, DES ở `DRAFT`, dự phòng kho 50.000.000                                                             | `GET /budget-cycles/2027/form-template`                                                                                                                     | 3 sheet: `BM-12 ENG`, `BM-12 DES`, `Kho` (`B3` 50.000.000)                                                                                                                              | I   |
| C-39 | Tệp chung C-38 không sửa, gắn `CYCLE_FORM`; `base` ENG, DES khớp                                                             | Gửi ENG rồi DES cùng `formAttachmentId`                                                                                                                     | Cả hai 200; mỗi phiên bản đọc đúng sheet của mình                                                                                                                                       | I   |
| C-40 | Như C-39, `B3` sheet `Kho` 60.000.000                                                                                        | Gửi ENG                                                                                                                                                     | 200; cảnh báo `POOL_RESERVE_CHANGED` (50.000.000, 60.000.000)                                                                                                                           | I   |
| C-41 | Phiên bản ENG đã gửi dùng tệp chung                                                                                          | Gỡ tệp `CYCLE_FORM`                                                                                                                                         | 409 `BUDGET_ATTACHMENT.IN_USE`                                                                                                                                                          | I   |
| C-42 | Phiên bản C-4 đã gửi                                                                                                         | `GET` phiên bản                                                                                                                                             | `formCheck.lines` 4 dòng (mã, nguồn, phần mềm, gói, số đề nghị, số chốt, lý do)                                                                                                         | H   |
| C-43 | BM-13: năm 2027, Trần 1.000.000.000, dự phòng kho 60.000.000; kỳ Trần 1.200.000.000, kho 50.000.000                          | `ceiling-document-check`; `GET` kỳ                                                                                                                          | Lưu phần `xlsx`; cảnh báo `CEILING_FILE_AMOUNT_MISMATCH`, `CEILING_FILE_RESERVE_MISMATCH`                                                                                               | I   |
| C-44 | Kỳ khóa, ENG `SENT`                                                                                                          | Finance sửa dự phòng kho                                                                                                                                    | 409 `BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW`; `reserveEditable` false                                                                                                                    | I   |
| C-45 | Như C-44, Người duyệt chi trả về ENG (không còn bản `SENT`/duyệt)                                                            | Sửa dự phòng kho có lý do                                                                                                                                   | 200                                                                                                                                                                                     | I   |
| C-46 | Kỳ khóa, ENG `APPROVED`, DES `DRAFT`                                                                                         | Sửa dự phòng kho                                                                                                                                            | 409 `BUDGET_CYCLE.RESERVE_LOCKED_BY_REVIEW`                                                                                                                                             | I   |
| C-47 | Cost Center mã 30 ký tự `ENGINEERING-PLATFORM-SERVICES1` và `ENGINEERING-PLATFORM-SERVICES2`, cả hai `DRAFT`                     | Mẫu chung; gửi phiên bản thứ hai bằng tệp đó                                                                                                                | 2 sheet tên ≤ 31 ký tự, sheet thứ hai có `~2`; gửi 200, đọc đúng sheet theo ô `Cost Center:`                                                                                            | I   |
| C-48 | Kỳ không có tệp `.xlsx` `CYCLE`; kỳ đã có 1 `.xlsx`                                                                          | `ceiling-document-check`; khai thêm `.xlsx` thứ hai                                                                                                          | 409 `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING`; 409 `BUDGET_ATTACHMENT.LIMIT_REACHED`                                                                                                      | I   |
| C-49 | Phiên bản ENG gửi bằng tệp chung (C-39)                                                                                      | `GET` phiên bản; Người duyệt chi trả về, Finance sửa `base`                                                                                                  | `formCheck.attachmentId` = id tệp chung, cột `form_attachment_id` có; sau sửa ba cột `null`; gỡ tệp chung lúc này ⟹ 200                                                                  | I   |
| C-28 | 15 PDF lớp chữ                                                                                                               | `eval_ceiling.py`                                                                                                                                           | Cổng §4.1; báo cáo ghi                                                                                                                                                                  | E   |
| C-29 | PDF ảnh scan                                                                                                                 | `read_document(allow_ocr=False)`; route AI                                                                                                                  | Không gọi OCR; 422 `DOCUMENT_UNREADABLE`                                                                                                                                                | U   |
| C-30 | Kỳ 2027 Trần 1.200.000.000; AI (client giả lập) trả "1.000.000.000", "2027"; `CEILING_AI_TRUSTED` = `ON`                     | `ceiling-document-ai-check`; `GET` kỳ                                                                                                                       | Lưu kết quả; cảnh báo `CEILING_AMOUNT_MISMATCH`                                                                                                                                         | I   |
| C-31 | Như C-30; Finance sửa Trần 1.000.000.000 (kỳ còn mở)                                                                         | `GET` kỳ                                                                                                                                                    | Không cảnh báo lệch; không gọi AI lại                                                                                                                                                   | I   |
| C-32 | Như C-30, tham số `OFF`                                                                                                      | `GET` kỳ                                                                                                                                                    | Chỉ `CEILING_NEEDS_CHECK`                                                                                                                                                               | I   |
| C-33 | AI trả 422 `DOCUMENT_UNREADABLE`                                                                                             | `ceiling-document-ai-check`                                                                                                                                 | 200, lưu `unreadable`; cảnh báo `CEILING_UNREADABLE`                                                                                                                                    | I   |
| C-34 | AI lỗi 503; không có tệp kỳ                                                                                                  | `ceiling-document-ai-check`                                                                                                                                 | 503 có sẵn, kỳ không đổi; 409 `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING`                                                                                                                   | I   |
| C-35 | Kỳ có tệp + kết quả kiểm                                                                                                     | Gỡ tệp PDF (kỳ mở); gỡ khi kỳ khóa; khai tệp `.docx`                                                                                                        | `ceiling_document_check` null; 409 `BUDGET_CYCLE.LOCKED`; 422                                                                                                                                         | I   |
| C-36 | Kỳ không đính văn bản                                                                                                        | Mở kỳ, gửi phiên bản                                                                                                                                        | Như hiện có; `ceilingDocument` null                                                                                                                                                     | I   |
| C-37 | `"1,2 tỷ"`, `"1.200 triệu"`, `"1.200.000.000"`, `"khoảng 1 tỷ"`                                                              | Hàm đổi span ⟹ đồng                                                                                                                                         | 1.200.000.000 ×3; `null` (không đổi được ⟹ `NEEDS_CHECK`)                                                                                                                               | U   |

## 6. `MUT-n` (máy = unit chạy trên máy; CI = nhánh tạm `mut/d1c-<MUT>`)

| MUT    | Đột biến                                                | Test bắt | Chạy |
| ------ | ------------------------------------------------------- | -------- | ---- |
| MUT-1  | Bỏ kiểm `BASE_MISMATCH`                                 | C-6      | CI   |
| MUT-2  | Không bắt lý do khi `Số chốt` ≠ BM-10                   | C-5      | CI   |
| MUT-3  | Bỏ `HEADER_MISMATCH` Cost Center                        | C-13     | máy  |
| MUT-4  | Không đánh trùng `Mã dòng`                              | C-13     | máy  |
| MUT-5  | Bỏ cảnh báo `CARRIED_OVER_MISSING`                      | C-10     | máy  |
| MUT-6  | Đọc tệp trong giao dịch, bỏ kiểm lại tệp                | C-16     | CI   |
| MUT-7  | Không xóa `form_warnings` khi sửa ở `CHANGES_REQUESTED` | C-18     | CI   |
| MUT-8  | `ASK` không so Tổng với số xin                          | C-22     | CI   |
| MUT-9  | Người duyệt chi tải được tệp `ASK`                      | C-25     | CI   |
| MUT-10 | Cảnh báo Trần so với Trần lúc kiểm (thay Trần hiện tại) | C-31     | CI   |
| MUT-11 | Bỏ nhánh `OFF` của `CEILING_AI_TRUSTED`                 | C-32     | CI   |
| MUT-12 | `allow_ocr=False` vẫn chạy OCR                          | C-29     | máy  |
| MUT-13 | Đọc sheet đầu thay sheet của Cost Center                | C-39     | CI   |
| MUT-14 | Cho sửa dự phòng kho khi có phiên bản `SENT`            | C-44     | CI   |
| MUT-15 | Bỏ `lines` khỏi `formCheck`                             | C-42     | CI   |
| MUT-16 | Không xóa `form_attachment_id` khi sửa ở `CHANGES_REQUESTED` | C-49 | CI |

## 7. Kiểm, mục bỏ, dừng phiên, CI đỏ

- **Lệnh mỗi task (máy):** `pnpm typecheck`, `pnpm lint`, `pnpm exec jest <spec của task>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`; đổi Prisma ⟹ `pnpm prisma:validate`
  - `pnpm prisma:generate`; cuối pha `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`. Không chạy `test:integration`, `test:http`, `test:e2e`, Docker, seed trên máy.
    AI-module: `uv run pytest`, `uv run ruff check`. Migration SQL tay theo skill `create-migration`, soát bằng agent `prisma-migration-reviewer`.
- **Mục bỏ:** SPEC chưa nói ⟹ giữ nguyên mục đó, ghi `D-n` vào `PROGRESS-1C-P1.md` / `PROGRESS-1C-P2.md` (`| D-n | mục | tệp | việc thấy | đề xuất |`), làm tiếp. Không tự chọn.
- **Dừng phiên:** `VD-n` lệch kết quả SPEC không do test cũ; CI đỏ sau 3 vòng; cần sửa tệp ngoài danh sách task (luật này thắng mục bỏ).
- **CI đỏ:** (a) test cũ khóa hành vi SPEC đổi (gửi không body, `ASK` không tệp) ⟹ sửa theo §3.6; (b) test dùng thứ đổi trong setup ⟹ sửa setup; (c) test hành vi không đổi ⟹ sửa code;
  (d) hạ tầng ⟹ chạy lại 1 lần, vẫn đỏ ⟹ dừng phiên.

## 8. Quyết định

D14-34 BM-12 riêng · D14-35 văn bản giao Trần tùy chọn, cảnh báo · D14-36 chỉ Excel + PDF lớp chữ · D14-37 `ASK` kèm BM-10, R / `GIVE` / _Chuyển_ không tệp · D14-38 đọc PDF qua AI ·
D14-41 thứ tự 1b ⟹ 2 ⟹ 1c · D14-43 mẫu hệ thống sinh · D14-44 `formAttachmentId` ở body gửi, `form-check`, lưu vào phiên bản · D14-45 khóa dòng = `Mã dòng` · D14-46 đích tệp
`ADJUSTMENT_REQUEST` · D14-47 văn bản gắn kỳ, Finance bấm kiểm, không đính thì gõ như cũ · D14-48 Bảo pha 1, Neon pha 2 · D14-49 eval không đạt ⟹ vẫn merge, "cần kiểm" ·
D14-50 EGM đầy đủ · D14-51 giữ chặn + `suggestedBaseMinor`, FE áp số qua route có sẵn · D14-52 so lúc gửi, cảnh báo "tại lúc gửi", không dấu vân tay · D14-53 bộ mặc định kỹ thuật 8
điểm · D14-54 pha 2 đúng kiến trúc (ai-assist), mốc cắt 22/12 · D14-55 quyền xem theo luật có sẵn · D14-56 cờ tin AI là tham số hệ thống mặc định tắt · D14-58 BM-12 một phòng hoặc chung cả kỳ (sheet mỗi phòng + `Kho`) · D14-59 trả đủ dòng
để đọc trên hệ thống · D14-60 tài liệu Trần: BM-13 Excel (pha 1) + PDF (pha 2), tùy chọn, vẫn gõ tay được · D14-61 khóa sửa dự phòng kho khi có phiên bản đang chờ / đã duyệt · D15-1 cột `form_attachment_id` · D15-2 luật kỳ khóa tệp kỳ ở service · D15-3 tên sheet mã dài, đọc theo ô `Cost Center:` · D15-5 khóa kỳ khi khai / gỡ tệp kỳ, `LIMIT_REACHED`, `CEILING_DOCUMENT_MISSING` pha 1.

## 9. Lịch sử

**1.0 (14/12)** bản đầu. **1.3 (15/12)** điều phối soi lại trên `7017592db` + D15-1 → D15-3: cột `form_attachment_id`; luật kỳ khóa của tệp kỳ ở service, khóa kỳ khi khai / gỡ; tên sheet theo mã dài, đọc theo ô `Cost Center:`; mã lỗi đúng `BUDGET.VERSION_NOT_EDITABLE`; mã mới `BUDGET_ATTACHMENT.IN_USE`, `LIMIT_REACHED`, `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING` (pha 1), `RESERVE_LOCKED_BY_REVIEW`; cách làm §3.4b + viết lại test `budget-cycle-reserve-after-lock`; C-26 theo luật sinh `AWAITING_UPLOAD`; C-21, C-35; thêm C-47 → C-49, MUT-16. **1.2 (14/12)** Owner rà lại: D14-58 → D14-61 (§3.4a, §3.4b, `formCheck.lines`, C-38 → C-46, MUT-13 → 15). **1.1 (14/12)** sau EGM đầy đủ: bố cục ô cố định; quy trình Finance; đọc tệp ngoài giao dịch; trigger + CHECK một lần ở pha 1; route khai tệp + binder; hệ thống tự
cộng, bỏ 2 mã chặn; cảnh báo dạng chung; quyền theo `budgetRecordView`; pha 2 qua `ai-assist`, cờ không OCR, BE chấm `VERIFIED`, eval có bộ sinh PDF + cổng rõ; test/seed/đăng ký phải
sửa; VD 37, MUT 12.
