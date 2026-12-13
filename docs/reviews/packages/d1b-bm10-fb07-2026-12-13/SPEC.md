# SPEC 1.0 — Đợt 1b: đọc tệp BM-10 (FB-04, FB-05) và sàn đệm khi gửi/ban hành ngân sách (FB-07)

> 13/12/2026. Tách từ SPEC Đợt 1 1.2 (§4.4, §4.8) theo D13-19, sửa theo EGM của Neon (`D:/FPT/FALL2026/.dev/docs/egm-2026-12-13/d1/consolidated_review_report.md`
> F-B5, F-B8, F-M9) và quyết định [D12-4, D12-15, D12-19, D13-20, D13-30 → D13-32](../../coordinator/2026-12-13/DECISIONS.md). Đối chiếu `origin/dev` `24416dd7f`.
> **Bắt đầu code khi Đợt 1 (`feat/d1-so-lieu`) đã merge `dev`** (cần `carriedOverRowsOf`, `pendingCarriedOver` của Đợt 1 SPEC 1.4).

## 0. Thuật ngữ

**BM-10** = mẫu đề nghị ngân sách năm của phòng (`budgets/proposal/budget-proposal-template.policy.ts`, sheet `'BM-10'` do `policies/import-template/import-template.service.ts:74`
sinh). **Mục bỏ / dừng phiên / CI đỏ**: như SPEC Đợt 1 1.3 §9.

## 1. Mục tiêu

| Mã | Việc | Quyết định |
| --- | --- | --- |
| D (FB-04, FB-05) | Trưởng phòng nộp BM-10: hệ thống đọc các dòng, kiểm thành tiền và tổng, lệch ⟹ chặn; hiện bảng ngay khi tải tệp | D12-4, D12-15, D12-19, D13-30 → D13-32 |
| G (FB-07) | Finance gửi/ký ban hành phiên bản năm Y: **sàn đệm** `base + reserve ≥ carriedOver + pendingCarriedOver` của Cost Center | D13-20 (thay D12-22, D12-23) |

## 2. Hiện trạng

- `POST /budget-proposals` nhận số đề nghị + 1–10 tệp (`budgets/proposal/budget-proposals.controller.ts`); ghi chú mẫu "không đọc nội dung từng dòng".
- Đọc `.xlsx` có sẵn ở `data-import/employee-import/preview/employee-import-xlsx.service.ts` (chốt zip bomb `MAX_UNCOMPRESSED_ZIP_BYTES` dòng 8,
  `assertZipUncompressedSize` dòng 119). `budgets` **không được** import `data-import` (cùng tầng, `scripts/arch/tiers.cjs:8`, `same-tier` chỉ cho `requests → budgets`).
- `ObjectStoragePort` (`src/infrastructure/object-storage/object-storage.port.ts:36-50`) chỉ có `readPrefix(key, length)`, không đọc cả tệp.
- Gửi phiên bản: `version.service.ts:61` `send`; ký ban hành: `version/issuance/version-issuance.service.ts` (`issueCode` cấp mã OTP, `issue` ký). Cả hai chỉ kiểm trần năm
  (`requireWithinAnnualCeiling`), không kiểm sàn chuyển năm.

## 3. Thiết kế

### 3.1. D — đọc BM-10

1. **Hạ tầng dùng chung (không vỡ `arch:check`).** Dời phần đọc `.xlsx` an toàn (giới hạn kích thước giải nén, chặn tệp mã hóa/ZIP64, giới hạn số dòng/cột đọc)
   từ `employee-import-xlsx.service.ts` sang `src/infrastructure/spreadsheet/` (thư mục mới, cạnh `pdf/`); `data-import` và `budgets` cùng gọi. Không đổi hành vi import nhân sự
   (test hiện có của import nhân sự giữ kỳ vọng).
2. **Đọc cả tệp.** `ObjectStoragePort` thêm `readObject(key, maxBytes, ifMatchEtag?)`: trả byte; vượt `maxBytes` ⟹ lỗi; dùng giới hạn tệp hiện có
   (`DOCUMENT_MAX_SIZE_MB`). Cài đặt cho adapter thật và adapter test.
3. **Chọn tệp (D13-30).** `POST /budget-proposals` và nộp lại thêm `formAttachmentId` (uuid, **bắt buộc**), phải nằm trong danh sách tệp đính kèm của đề xuất. Chỉ tệp này được đọc;
   tệp khác là minh chứng.
4. **Đọc (D12-19).** Sheet tên `'BM-10'`; tìm hàng tiêu đề có đủ nhãn cột của `BUDGET_PROPOSAL_TEMPLATE` (theo nhãn, không theo vị trí cố định); đọc từng dòng tới dòng có ô cột 1
   bằng `form.totalLabel`. Ô số: số, hoặc chuỗi chỉ gồm chữ số và dấu ngăn nghìn `.`/`,` (`"375.000"` ⟹ 375000); chuỗi có phần thập phân (`"100.5"` với 1 dấu chấm và ≠ 3 chữ số
   sau) ⟹ lỗi kiểu. Ô công thức: lấy `result`; không có `result` ⟹ tự tính `seat × đơn giá × tháng`. Cột bắt buộc theo `required` của mẫu (`Gói`, `Lý do` được trống).
   Dòng trống giữa tiêu đề và Tổng cộng ⟹ lỗi. Số tháng ngoài 1–12 ⟹ lỗi dòng. VND nguyên.
5. **Kiểm, gom hết lỗi (D13-31).** Một mã `422 BUDGET.PROPOSAL_FORM_INVALID`, `details.problems[]`: `{ kind, row, column, expected, actual }`, `kind` ∈
   `NOT_A_FORM` (không có sheet `'BM-10'`/không thấy tiêu đề), `MISSING_COLUMN`, `BLANK_ROW`, `REQUIRED_EMPTY`, `WRONG_TYPE`, `MONTHS_OUT_OF_RANGE`, `LINE_MISMATCH`
   (thành tiền ≠ seat × giá × tháng), `TOTAL_ROW_MISMATCH` (ô Tổng ≠ cộng dòng), `TOTAL_MISMATCH` (Tổng ≠ số đề nghị gõ — `expected` = số đề nghị, `actual` = Tổng tệp).
   `formAttachmentId` không thuộc đề xuất ⟹ `422 VALIDATION_ERROR`. Không lưu gì khi có lỗi.
6. **Thứ tự xử lý.** Đọc và kiểm tệp **ngoài** giao dịch DB (trước khi khóa năm/kỳ); trong giao dịch kiểm lại `etag` của tệp (đã đọc) bằng `copyIfMatch`/`head` sẵn có —
   đổi ⟹ `409` mã tệp thay đổi có sẵn của attachment (nếu không có mã ⟹ mục bỏ, `D-n`).
7. **Xem trước (D13-32).** `POST /api/v1/budget-proposals/form-check` `{ attachmentId, amount? }`, vai `MANAGER`: tệp phải thuộc tổ chức, được chính người gọi tải lên,
   trạng thái chưa hết hạn/chưa bị loại (cùng điều kiện binder `proposal-attachment-binder.service.ts:30-35`) — sai ⟹ `404` (không lộ tệp người khác). Trả
   `{ lines[], linesTotalMinor, formTotalMinor, problems[] }` (cùng hàm đọc/kiểm; thiếu `amount` ⟹ bỏ kiểm `TOTAL_MISMATCH`). Không ghi gì. **Không** có cảnh báo số người.
8. **Lưu.** Migration `20261231004000_budgets_proposal_form_lines`: `budget_proposals.form_lines jsonb NULL` = `{ attachmentId, lines[{ software, plan, seats,
   monthlyPriceMinor, months, amountMinor, reason }], linesTotalMinor, formTotalMinor }`. `GET /budget-proposals/:id` và danh sách trả `formLines` (cũ: `null`).
   Dòng đọc được chỉ để hiện, không phải dòng duyệt/tính tiền (thay phần "không đọc dòng" của `QĐ-111as`).
9. **Mẫu.** Ghi chú mẫu ⟹ "hệ thống đọc các dòng và đối chiếu với số đề nghị"; cột Số tháng (`budget-proposal-template.policy.ts:66`) bỏ "Quyền dùng lâu dài tính đủ 12 tháng" (Đợt 1 để lại cho gói này).

### 3.2. G — sàn đệm khi gửi/ký ban hành (D13-20)

Ở `send` (`version.service.ts`), `issueCode` (trước khi cấp mã OTP) và `issue` (`version-issuance.service.ts`), trong khóa năm Y đang có:
`base + reserve < carriedOver + pendingCarriedOver` của đúng Cost Center và năm (số từ `carriedOverRowsOf` của Đợt 1) ⟹ `409 BUDGET.BELOW_CARRIED_OVER_WITH_PENDING`
(`details: { carriedOverMinor, pendingCarriedOverMinor, totalMinor, shortfallMinor }`). Không khóa chéo năm Y−1; Request chờ không bị chặn; không chặn vì "còn khoản chờ".
Kiểm ở `issue` để bắt trường hợp số đổi giữa `issueCode` và `issue` (mã OTP đã cấp vẫn dùng được khi số đủ).

## 4. Mã lỗi, contract

Mới: `BUDGET.PROPOSAL_FORM_INVALID` (422), `BUDGET.BELOW_CARRIED_OVER_WITH_PENDING` (409) — câu vi/en trong `src/app/messages` (tệp messages của budgets), `@ApiErrorResponses`,
ví dụ trong `test/support/openapi-example-route-codes-budgets.ts`. Contract: `formAttachmentId` bắt buộc ở nộp/nộp lại (FE phải gửi — **breaking**, ghi tài liệu API),
route `form-check`, `formLines`. Mô tả OpenAPI cũ "there are no lines" (`budget-proposals.controller.ts:101,160`) sửa.

## 5. Ví dụ (`VD-n`)

| VD | Đầu vào | Kết quả | Loại |
| --- | --- | --- | --- |
| VD-31 | Tệp mẫu: Figma 6 × 375.000 × 12 = 27.000.000; Jira 20 × 180.000 × 12 = 43.200.000; Tổng 70.200.000; số đề nghị 70.200.000 | Nộp được; `formLines` 2 dòng, `formTotalMinor` 70.200.000 | unit + integration |
| VD-32 | Như VD-31, số đề nghị 70.000.000 | `422 PROPOSAL_FORM_INVALID`, `problems` = 1 mục `TOTAL_MISMATCH` (70.000.000 / 70.200.000); không tạo đề xuất | unit + integration |
| VD-33 | Dòng Figma Thành tiền 27.500.000 | `problems` có `LINE_MISMATCH` đúng hàng Excel dòng Figma, `expected` 27.000.000 **và** `TOTAL_ROW_MISMATCH` nếu Tổng không đổi (gom hết) | unit |
| VD-34 | Hai dòng đúng, ô Tổng 70.000.000 | `TOTAL_ROW_MISMATCH` | unit |
| VD-35 | `formAttachmentId` là PDF | `NOT_A_FORM` | unit |
| VD-36 | `formAttachmentId` không nằm trong danh sách tệp | `422 VALIDATION_ERROR` | http |
| VD-37 | Thiếu cột *Số seat* | `MISSING_COLUMN` | unit |
| VD-38 | Ô đơn giá chuỗi `"375.000"`; ô khác `"100.5"` | 375.000 hợp lệ; `"100.5"` ⟹ `WRONG_TYPE` | unit |
| VD-39 | Ô Thành tiền công thức có `result`; công thức không `result` | Dùng `result`; không có ⟹ tự tính | unit |
| VD-39a | Một dòng trống giữa Figma và Jira | `BLANK_ROW` đúng hàng | unit |
| VD-39b | Số tháng 13 | `MONTHS_OUT_OF_RANGE` | unit |
| VD-39c | Cột *Gói* trống | Hợp lệ | unit |
| VD-39d | Tệp zip giải nén vượt giới hạn | Lỗi như import nhân sự (cùng chốt hạ tầng) | unit |
| VD-40 | `form-check` tệp VD-33 | `200`, `problems` như VD-33; không tạo đề xuất | integration |
| VD-40b | `form-check` tệp do trưởng phòng khác tải lên | `404` | integration |
| VD-41 | Nộp lại với tệp VD-32 | Cùng `PROPOSAL_FORM_INVALID` | integration |
| VD-47 | Cost Center có `carriedOver` 2.000.000, `pendingCarriedOver` 500.000; Finance gửi phiên bản 2027 tổng 2.200.000 | `409 BELOW_CARRIED_OVER_WITH_PENDING` (shortfall 300.000) | integration |
| VD-48 | Như VD-47, tổng 2.500.000 | Gửi được | integration |
| VD-49 | Phiên bản đã duyệt tổng 2.500.000; sau `issueCode`, một Request mới chờ duyệt thêm 100.000 phần 2027; Finance `issue` | `409` ở `issue`; `issueCode` trước đó thành công | integration |
| VD-50 | Khoản chờ thuộc Cost Center khác | Không ảnh hưởng | integration |
| VD-51 | `issueCode` khi tổng thiếu | `409` trước khi gửi mã (không có email OTP) | integration |

## 6. `MUT-n`

| MUT | Chỗ | Đổi | Chết bởi | Chạy |
| --- | --- | --- | --- | --- |
| MUT-1 | kiểm dòng | bỏ thừa số số tháng | VD-31, VD-33 | máy |
| MUT-2 | kiểm tổng | so với ô Tổng thay số đề nghị | VD-32 | máy |
| MUT-3 | gom lỗi | dừng ở lỗi đầu | VD-33 | máy |
| MUT-4 | đọc | bỏ qua dòng trống | VD-39a | máy |
| MUT-5 | `form-check` | bỏ kiểm người tải | VD-40b | CI |
| MUT-6 | sàn đệm | bỏ `pendingCarriedOver` | VD-47 | CI |
| MUT-7 | sàn đệm | bỏ kiểm ở `issue` | VD-49 | CI |
| MUT-8 | sàn đệm | không lọc Cost Center | VD-50 | CI |

## 7. Kiểm, mục bỏ

Như SPEC Đợt 1 1.3 §8, §9 (lệnh, MUT máy/CI, CI đỏ). Thư mục mới: `src/infrastructure/spreadsheet/`; hàm đọc/kiểm BM-10 đặt trong `budgets/proposal/form/` (thư mục mới).

## 8. Việc đi kèm (điều phối)

Tài liệu API cho FE (`formAttachmentId` bắt buộc, `form-check`, `formLines`, mã lỗi); QĐ mới D13-20, D13-30 → D13-32 (thay phần `QĐ-111as`, D12-22/23); mẫu BM-10 trong Docs.
