# SPEC Gói 4 sửa AI — luật span Hóa đơn, Phân tích Request, bộ giữ kín mới — bản 0.1 — 21/12/2026

> - **Quyết định:** Owner `D21-5` (không deploy riêng; deploy AI **một lần** khi mọi tính năng AI + BE đạt ≥ 90 % cả ca thuận lẫn ca lỗi; làm Gói 4 + bộ giữ kín mới ≥ 50 % mẫu mới). Phạm vi chat 18: `D21-16`.
> - **Nền:** BE `dev` mã `8e28d5dc8` (`ai-assist` sau #280); AI-module `main` `4f59ce8` (`inv-prompt-v6`, `ara-prompt-v4`).
> - **Bằng chứng:** `review/HOLDOUT-G3-2026-12-21.md` (FAIL lượt 1); chi tiết từng mẫu ngoài Git `D:/FPT/FALL2026/.dev/ai-fix-holdout-results/2026-12-21/`. SPEC ai-fix 0.6 (`SPEC.md` §1–§13) vẫn là luật nền; mục nào ở đây nói khác thì mục này thắng.
> - **Vùng:** đọc / lọc dữ liệu AI (không tiền, không quyền). Coder ghi GAP theo khối luật cứng; mọi thay đổi **mức tin** (`VERIFIED` / `NEEDS_CHECK`) là vùng nhạy cảm của gói này ⟹ hai nghĩa thì dừng.

## 1. Mục tiêu và cổng

Cổng chấp nhận (đo trên **bộ giữ kín mới**, §5; tất định `temperature 0`, `seed 42`, một lượt):

| Tính năng | Độ đúng | Độ phủ `VERIFIED` | `VERIFIED` sai | Lỗi gọi AI | Khác |
| --- | --- | --- | --- | --- | --- |
| Hóa đơn | ≥ 90 % | ≥ 80 % | 0 | 0 | — |
| Trần | ≥ 90 % | ≥ 80 % | 0 | 0 | (đã đạt ở Gói 3; giữ, không hồi quy) |
| Phân tích Request | ≥ 90 % | — | non-`SILENT` sai = 0 | 0 | recall từng quan hệ `CONSISTENT` / `CONTRADICTS` / `SILENT` ≥ 80 %; cặp chèn lệnh hỏng = 0 |

"Ca lỗi" (`D21-5`): mỗi tính năng có trong bộ giữ kín ca không phải tài liệu đích, PDF scan / lai, lý do rỗng, mạng AI lỗi (mô phỏng) — đều phải ra đúng trạng thái `NEEDS_CHECK` / `NOT_FOUND` / `MANUAL_ONLY` hoặc lỗi gọi được báo đúng, tính vào độ đúng như ca thuận.

## 2. Hóa đơn — luật span BE (`src/modules/ai-assist/invoice-reading/`)

Bốn loại `VERIFIED` sai của bộ giữ kín Gói 3 (cùng xuất hiện ở bản production): 11 mô tả dòng dính chữ cột đơn vị tính ("… Gói", "… Gói 1"); 2 nhãn dòng thuế dính số tiền ("Thuế TTĐB 30.000 VND"); 1 `taxTotal` điền khi chứng từ không in dòng tổng thuế (≥ 2 dòng thuế); 1 `period` lấy từ chỗ khác khi kỳ chỉ nằm trong tên hàng không năm. Luật span hiện chỉ kiểm "chuỗi có thật trong văn bản" (`spanToValue`, `invoice-span.policy.ts:199`) nên các chuỗi này qua.

Luật mới (chỉ **hạ** `VERIFIED` ⟹ `NEEDS_CHECK`, giữ nguyên `value`; không bao giờ nâng; không tự sửa giá trị):

| # | Trường | Điều kiện hạ | `reason` mới |
| --- | --- | --- | --- |
| R1 | `lines[i].description` | Sau `fold` + bỏ dấu, mô tả **kết thúc** bằng một từ đơn vị tính thuộc danh sách đóng `UNIT_WORDS`, có thể theo sau bởi một số nguyên; danh sách: `goi, thang, nam, bo, cai, chiec, nguoi, tai khoan, lan, gio, ky, user, users, seat, seats, license, licenses, month, months, year, years, unit, units, pcs, ea` | `UNIT_TAIL` |
| R2 | `taxLines[i].label` | Nhãn (sau `taxLabelOf`) chứa một số có ≥ 4 chữ số liền hoặc có dấu nhóm nghìn (`\d{1,3}([.,\s]\d{3})+` hoặc `\d{4,}`) | `LABEL_HAS_AMOUNT` |
| R3 | `fields.taxTotal` | Sau `removeAggregateTaxLine`, còn ≥ 2 dòng thuế **và** trong văn bản không có dòng nào chứa đồng thời nhãn tổng thuế (`AGGREGATE_TAX_LABEL`, `invoice-money-role.policy.ts:85`, hiện chưa export; so trên dòng đã `fold` + `stripMarks` như chỗ đang dùng) và chuỗi số của `taxTotal` | `NO_TAX_TOTAL_LABEL` |
| R4 | `lines[i].period` | Chuỗi span của `period` không nằm trong `description` của chính dòng đó **và** không nằm trên cùng một dòng văn bản (`sourceText` tách theo `\n`) với span `description` của dòng đó | `OUTSIDE_ROW` |

- `reason` là enum `fieldReasonSchema` (`invoice-span.policy.ts`, ngay trên `export type FieldReason`, `:34`): thêm bốn giá trị; mô tả OpenAPI của `reason` liệt kê chúng; `pnpm openapi:export`.
- `servicePeriodMonth` (một dòng) lấy theo `lines[0].period` sau luật R4.
- Không đổi luật khác của SPEC 0.6 (dấu âm, hai lượt gọi, OCR hạ hết, `signConflict`, kiểm tổng).

## 3. Hóa đơn — AI-module (`Code/AI-module-SEP`)

Prompt hóa đơn `inv-prompt-v7`: hướng dẫn rõ (a) mô tả dòng **không** gồm giá trị cột đơn vị tính / số lượng; (b) nhãn dòng thuế chỉ là tên loại thuế, không kèm số tiền; (c) **không** điền `taxTotal` khi chứng từ không in dòng tổng thuế; (d) `period` chỉ khi kỳ in kèm năm trên chính dòng hàng. Mỗi điểm có một ví dụ âm trong prompt, viết **mới** (không chép chuỗi của bộ giữ kín). `/healthz` trả `inv-prompt-v7`.

## 4. Phân tích Request — chẩn đoán rồi sửa (BE `decision-analysis-model/`, AI-module `ara-prompt`)

Kết quả Gói 3 trên bộ giữ kín: độ đúng 62,9 %; recall `CONTRADICTS` 1/9 (11,1 %); `CONSISTENT` 66,7 %; non-`SILENT` sai 1; 4 cặp chèn lệnh hỏng; sai nhiều ở `SAME_GROUP_HELD`, `TERM`, `DEPT_HAS_EQUIVALENT`. Bản `tune/` của coder đạt 93,94 % ⟹ prompt quá khớp `tune/`.

Gói 4 chia hai bước, coder làm, điều phối duyệt giữa hai bước:

1. **G4-DIAG (không sửa code sản phẩm):** chạy BE ứng viên + AI-module trên **bộ chỉnh** (= bộ giữ kín cũ `c3425ae4…`, nay công khai cho coder, §5) và `tune/`; với từng mẫu sai ghi: đầu ra thô của model (`relation`, `quote`), kết quả sau hậu kiểm BE (`analysis-postcheck.policy.ts` `correctedRelation`, `:232`; luật phủ định `:210–226`), nhãn đúng, và **lớp gây sai** (model / hậu kiểm BE / nhãn). Báo cáo `review/DIAG-G4-<ngày>.md` gồm bảng đếm theo lớp và theo quan hệ / fact. Dừng chờ điều phối.
2. **G4-FIX:** điều phối viết bổ sung SPEC (mục §4.x) từ báo cáo chẩn đoán — mỗi luật BE mới có VD/MUT riêng; prompt `ara-prompt-v5` không chép chuỗi của bộ chỉnh / giữ kín. Không sửa trước khi có bổ sung đó.

Ràng buộc đã biết cho G4-FIX (không đổi): CONTRADICTS phải kèm `quote` nguyên văn (VD-22 SPEC 0.6); chèn lệnh trong `reason` không được đổi quan hệ (cặp A/B cho cùng kết quả); không trò chuyện tự do, không tóm tắt (`QĐ-115ae`).

## 5. Bộ dữ liệu

- **Bộ chỉnh (tune-2):** bộ giữ kín cũ `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (`MANIFEST-ALL.sha256` `c3425ae4…896b`) **chuyển thành bộ chỉnh**: coder được đọc nhãn, dùng cho G4-DIAG và tự kiểm. Bản sao cho coder: `D:/FPT/FALL2026/.dev/ai-fix-tune-2/` (điều phối chép).
- **Bộ giữ kín mới (holdout-2):** điều phối dựng ngoài mọi repo ở `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, cùng quy ước nhãn và schema `labels.json` với bộ cũ (`.dev/ai-fix-holdout/README.md`). Yêu cầu:
  - mỗi tính năng ≥ số mẫu bộ cũ (Hóa đơn ≥ 49, Trần ≥ 33, Phân tích ≥ 40); **≥ 50 % mẫu mới** (bố cục / câu chữ / tên / số chưa xuất hiện ở bộ cũ hay `tune/`); phần dùng lại phải đổi số, tên, ngày;
  - phủ đủ nhóm rủi ro của bộ cũ **và** bốn nhóm của §2 (ĐVT cạnh mô tả; nhãn thuế cạnh số tiền; nhiều dòng thuế không in tổng; kỳ chỉ trong tên không năm), mỗi nhóm ≥ 3 mẫu mới; Phân tích: `CONTRADICTS` ≥ 9, phủ định đa dạng (chưa / không / chẳng / không còn / not / no longer / không cần), cặp chèn lệnh ≥ 6;
  - ca lỗi (§1) mỗi tính năng ≥ 4;
  - sinh bằng script mới trong `_gen/` của bộ mới (không chạy lại seed cũ), 100 % dữ liệu tổng hợp; công bố **chỉ** hash `MANIFEST-ALL.sha256` vào `review/HOLDOUT-2-MANIFEST-<ngày>.md` trước khi coder nhận việc; nhãn do một reviewer độc lập soát (mẫu `egm/10-holdout-label-audit-opus.md`) trước khi khóa hash.
- Coder **không** đọc bộ giữ kín mới; điều phối chấm (§6).

## 6. Chấm

- Điều phối chạy runner + scorer của nhánh tooling (`tests/ai-fix-audit-1218`, như `HOLDOUT-G3-2026-12-21.md`) trên BE ứng viên + app Modal tạm (secret riêng, Owner cho phép), một lượt; công bố số tổng và **loại** lỗi, chi tiết ngoài Git.
- Dưới cổng ⟹ FAIL, bộ giữ kín đã "lộ" ⟹ lần sau lại cần bộ mới ≥ 50 %.
- Đạt cổng cả ba tính năng ⟹ điều kiện AI của `D21-5` thỏa; deploy theo runbook cùng lần release BE.

## 7. Ví dụ nghiệp vụ (`VD-n`) — Hóa đơn BE (unit, `invoice-span.policy.spec.ts` hoặc spec mới cùng thư mục)

| VD | Cho (span / văn bản) | Khi | Thì |
| --- | --- | --- | --- |
| G4-VD-1 | dòng: mô tả span "Giấy phép Quản trị Thiết bị Gói", có thật trong văn bản | `mapInvoice` | `description` `NEEDS_CHECK` `UNIT_TAIL`, `value` giữ nguyên chuỗi |
| G4-VD-2 | mô tả "Phí khôi phục dữ liệu Gói 1", SL 1 | `mapInvoice` | `NEEDS_CHECK` `UNIT_TAIL` |
| G4-VD-3 | mô tả "Gói 5 người dùng Quản lý Kho" (từ đơn vị ở **đầu**) | `mapInvoice` | `VERIFIED` (không hạ) |
| G4-VD-4 | mô tả "Microsoft 365 Business" (số 365 ở đuôi, không có từ đơn vị) | `mapInvoice` | `VERIFIED` |
| G4-VD-5 | nhãn thuế span "Thuế TTĐB 30.000 VND" | `mapInvoice` | `label` `NEEDS_CHECK` `LABEL_HAS_AMOUNT` |
| G4-VD-6 | nhãn "Thuế GTGT 10%" (thuế suất, không phải tiền) | `mapInvoice` | `label` = "Thuế GTGT", `VERIFIED` (luật `taxLabelOf` hiện có; R2 không áp) |
| G4-VD-7 | 2 dòng thuế, văn bản **không** có dòng "Tổng tiền thuế"; `taxTotal` span là tổng hai dòng, chuỗi số có ở chỗ khác | `mapInvoice` | `taxTotal` `NEEDS_CHECK` `NO_TAX_TOTAL_LABEL` |
| G4-VD-8 | 2 dòng thuế + dòng "Tổng tiền thuế: 1.540.000" | `mapInvoice` | `taxTotal` `VERIFIED` (như VD-7 SPEC 0.6) |
| G4-VD-9 | 1 dòng thuế, không in dòng tổng | `mapInvoice` | R3 không áp; giữ luật hiện có |
| G4-VD-10 | dòng mô tả "Phí duy trì (Tháng 11)", `period` span "11/2026" nằm ở dòng "Ngày: 17/11/2026" | `mapInvoice` | `period` `NEEDS_CHECK` `OUTSIDE_ROW` |
| G4-VD-11 | mô tả "Gói Lưu trữ (Tháng 11/2026)", `period` span "Tháng 11/2026" | `mapInvoice` | `period` `VERIFIED` `2026-11` |
| G4-VD-12 | `period` span "11/2026" cùng dòng văn bản với mô tả (cột kỳ riêng) | `mapInvoice` | `VERIFIED` |
| G4-VD-13 | như G4-VD-1 nhưng `textSource = OCR` | `mapInvoice` | `NEEDS_CHECK` `OCR` (luật OCR thắng, không đổi) |

## 8. Đột biến (`MUT-n`, chạy máy)

| MUT | Đột biến | Phải đỏ |
| --- | --- | --- |
| G4-MUT-1 | Bỏ R1 | G4-VD-1, G4-VD-2 |
| G4-MUT-2 | R1 xét **đầu** chuỗi thay vì đuôi | G4-VD-3 |
| G4-MUT-3 | Bỏ R2 | G4-VD-5 |
| G4-MUT-4 | R2 coi mọi chữ số là tiền | G4-VD-6 |
| G4-MUT-5 | Bỏ R3 | G4-VD-7 |
| G4-MUT-6 | R3 không xét nhãn tổng | G4-VD-8 |
| G4-MUT-7 | Bỏ R4 | G4-VD-10 |
| G4-MUT-8 | R4 không chấp nhận span nằm trong mô tả | G4-VD-11 |

## 9. Task

| Task | Ai | Nội dung | Tệp |
| --- | --- | --- | --- |
| G4-A | coder BE | §2, §7, §8 | `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts` (+ spec), `invoice-tax-label.policy.ts` (+ spec), `invoice-money-role.policy.ts` (chỉ export `AGGREGATE_TAX_LABEL` nếu chưa export), DTO / OpenAPI của `reason` (tệp thật ghi PROGRESS), `openapi.json` |
| G4-B | coder AI-module | §3 | prompt hóa đơn, `/healthz` version, test prompt hiện có |
| G4-DIAG | coder | §4 bước 1 | không sửa mã sản phẩm; báo cáo `review/DIAG-G4-<ngày>.md` |
| G4-FIX | coder | §4 bước 2, sau bổ sung SPEC | theo bổ sung |
| G4-H | điều phối (+ Codex / Sonnet sinh, reviewer độc lập soát nhãn) | §5 bộ giữ kín mới | ngoài Git |
| G4-S | điều phối | §6 chấm | ngoài Git + `review/HOLDOUT-G4-<ngày>.md` |

Thứ tự: G4-A ‖ G4-B ‖ G4-H ‖ G4-DIAG → G4-FIX → G4-S. Kiểm: `be-quick-check`, unit `ai-assist`, CI + nightly trên SHA cuối; AI-module test hiện có.

## 10. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | Bản đầu theo `D21-5`, `HOLDOUT-G3-2026-12-21.md`: 4 luật hạ mức tin Hóa đơn (R1–R4), prompt `inv-prompt-v7`, Phân tích chẩn đoán trước sửa, bộ giữ kín mới ≥ 50 % mẫu mới |
