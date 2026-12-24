# PLAN Gói 4 — G4-FIX — bản 0.5 — 22/12/2026

> Đi cùng `SPEC-G4-FIX.md` 0.5 và `VD-G4-FIX.json`. **SPEC thắng PLAN** về hành vi. Đo trên BE `dev` `a89a1b89e932fd1c755c51aaefe6cc6b8530138e`.

**Mục tiêu:** BE giữ đúng kết quả mà AI đã đọc đúng, và phát hiện các lỗi đọc có bằng chứng ngay trên chứng từ.

**Cách làm:** hai việc độc lập, Hóa đơn (F1–F3) và Phân tích (F5–F7), cộng một sửa nhỏ ở Trần (F4). Luật mới là hàm thuần ở tệp riêng; `mapInvoice` và `postCheck` chỉ thêm lời gọi.

## 1. Ràng buộc chung

- Test trước, chạy đỏ, sửa, chạy xanh, commit theo task. Phạm vi được sửa = cột **Tệp** + cột **Test**; ngoài đó ⟹ GAP. Ngoại lệ dùng chung: `PROGRESS-G4-FIX.md` và một dòng `NOTE MD/logs.txt`, cập nhật bất cứ lúc nào.
- 500 dòng mỗi tệp `src` (không tính dòng trống và chú thích), 60 dòng mỗi hàm, độ phức tạp 12, 25 mục mỗi thư mục. Không migration, không DTO / OpenAPI, không đổi `ai-contract-v2.types.ts`.
- Bản thử của điều phối vượt độ phức tạp 12 ở các chỗ: đọc hàng, sửa thuế, sửa hóa đơn, luật cần cả chứng từ, xét quan hệ. Tách hàm theo từng luật ngay từ đầu.
- `A/` = `src/modules/ai-assist/`.

## 2. Giao diện

```ts
// A/invoice-reading/repair/invoice-repair.policy.ts (mới, F1a): điểm vào duy nhất của nhóm, xuất lại các hàm bên ngoài cần
export interface RepairedInvoice {
  parsed: InvoiceParsedV2;
  repaired: ReadonlyMap<string, string | null>; // khóa 'lines.0.quantity' ⟹ chữ gốc; thành repairs
  doubted: ReadonlySet<string>; // giữ chữ, chỉ hạ mức tin (H3b); không vào repairs
}
export function repairInvoice(parsed: InvoiceParsedV2): RepairedInvoice; // F2: H1a, H3, H4; không sửa đối tượng vào

// A/invoice-reading/repair/invoice-date.policy.ts (mới, F1a): chuyển nguyên từ invoice-span.policy.ts
//   monthNames, monthByName, strictDate, namedDateOf, dateOf, numericRangeMonthOf, rangeMonthOf, monthOnly, periodOf
export function dayFirstDateOf(value: string): string | null; // F1b: H1c

// A/invoice-reading/repair/invoice-source-format.policy.ts (mới, F1b)
export function isVietnameseInvoice(sourceText: string): boolean; // H1c, H1d
export function groupSeparatorOf(sourceText: string): '.' | ',' | null; // H2
export function printsEnglishMoney(parsed: InvoiceParsedV2): boolean; // H6 (F3)

// A/invoice-reading/repair/invoice-row.policy.ts (mới, F2)
export interface PrintedRow {
  name: string;
  tail: string[];
  unit: string | null;
  exactCells: boolean; // dòng còn dấu | nên biết đúng ô đơn vị
  quantity: string;
  unitPrice: string;
  amount: string;
  period: string | null;
}
export function printedRowsOf(sourceText: string): PrintedRow[]; // chỉ hàng chứng minh được (H3)

// A/decision-analysis/analysis-instruction.policy.ts (mới, F5)
export function withoutInstructions(text: string): string; // A1

// A/decision-analysis/analysis-tool-names.policy.ts (F6)
export function reversedToolNames(label: string): readonly string[]; // A5

// A/decision-analysis-model/analysis-holding.policy.ts (mới, F6 và F7)
export type HoldingClaim = 'DENIED' | 'NOT_USING' | 'AFFIRMED' | 'ASSESS_DENIED' | 'ASSESSED' | 'NONE';
export function holdingClaimOf(clause: string, names: readonly string[]): HoldingClaim; // A2
export function deniesEveryTool(clause: string, sentence: string): boolean; // A4
export function denialSubjectOf(clause: string, names: readonly string[]): 'DEPARTMENT' | 'OTHERS' | 'APPLICANT'; // A2
export function statedTaskOf(reason: string): string | null; // A7
```

- Nhóm `repair/` không import ngược `invoice-span.policy.ts`; ngoài nhóm chỉ import `repair/invoice-repair.policy.ts` (`.dependency-cruiser.cjs`, `group-entry-from-capability`).
- `spanToValue` giữ chữ ký và kết quả cho mọi lời gọi hiện có, trừ H1b và H5a. Luật cần cả chứng từ (H1c, H1d, H2, H5b) là bước riêng của `mapInvoice`, chạy khi `spanToValue` trả giá trị rỗng, và **trước** bước hạ OCR.
- `MappedInvoice` thêm `repairs?: { path: string; text: string | null }[]`, đi cùng đường với `signConflict`: lưu qua `completeReading`, xóa ở `fieldsOf` (`invoice-reading.types.ts`).
- `checkedRelation` giữ chữ ký; truyền `fact.code` thay cho `held: boolean` xuống `correctedRelation` và `verifyRelationCandidate`. `clauseForOccurrence`, `splitClauseSpans` ở lại `analysis-postcheck.policy.ts`; tệp này truyền **chuỗi mệnh đề và câu** vào `analysis-holding.policy.ts`, nên không có vòng import.
- `AGGREGATE_TAX_LABEL` xuất từ `invoice-money-role.policy.ts` và dùng chung cho `removeAggregateTaxLine` lẫn H4b. Được tách thêm tệp **bên trong** `repair/` khi một tệp vượt giới hạn; không cần GAP.
- Mẫu _có dùng … đâu_ (`CO_DUNG_DAU`) chuyển sang `analysis-negation.policy.ts` để hai tệp dùng chung.

## 3. Task

| Task                                            | Tệp                                                                                                                                                                                                                                              | Test                                                                                                                                                                                                                                                                                                                                                                                                                                   | VD                                      | MUT                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------------------ |
| **F1a** Chuyển hàm ngày, kỳ (không đổi hành vi) | `A/invoice-reading/repair/invoice-repair.policy.ts`, `invoice-date.policy.ts` (mới), `A/invoice-reading/invoice-span.policy.ts`                                                                                                                  | toàn bộ test `invoice-reading` xanh, không sửa test nào                                                                                                                                                                                                                                                                                                                                                                                | —                                       | —                  |
| **F1b** Ngày, số tiền, ký hiệu tiền             | thêm `repair/invoice-source-format.policy.ts` (mới); `invoice-date.policy.ts`, `invoice-repair.policy.ts`, `invoice-span.policy.ts`, `invoice-money-role.policy.ts` (H5a)                                                                        | mới `test/fixtures/ai-g4-fix/vd.json` (chép nguyên), `repair/invoice-source-format.policy.spec.ts`, `repair/invoice-g4-values.policy.spec.ts`; `invoice-money-role.policy.spec.ts`                                                                                                                                                                                                                                                     | F1, F1b, F1d → F1g, F2 → F2i, F5 → F5b2 | F1, F2, F2b, F5    |
| **F2** Dòng hàng, dòng thuế, giữ giá trị gốc    | nhóm `repair/`, thêm `repair/invoice-row.policy.ts` (mới); `invoice-span.policy.ts`, `invoice-money-role.policy.ts` (`AGGREGATE_TAX_LABEL`), `invoice-reading.types.ts`, `prefill/invoice-layout.policy.ts`, `prefill/invoice-prefill.policy.ts` | mới `repair/invoice-repair.policy.spec.ts`, `repair/invoice-row.policy.spec.ts`; sửa `invoice-span.policy.spec.ts` (VD-43), `invoice-span-guards.policy.spec.ts`, `invoice-description-evidence.policy.spec.ts`; `prefill/invoice-layout.policy.spec.ts`, `prefill/invoice-prefill.policy.spec.ts`; `A/invoice-reconciliation/reconciliation.policy.spec.ts`; mức I ở `test/integration/ai-assist/invoice-reading.integration-spec.ts` | F1c, F3 → F3n3, F4 → F4f, F19           | F3, F3b, F4, F16   |
| **F3** Lượt tiếng Anh                           | `A/invoice-reading/invoice-reading-run.service.ts` (`invoiceLocale`, `canPreferSecondPass`), `repair/invoice-source-format.policy.ts`, `repair/invoice-repair.policy.ts` (xuất lại)                                                              | `invoice-reading-run.service.spec.ts`, `invoice-b3-vd.service.spec.ts`, `repair/invoice-source-format.policy.spec.ts`                                                                                                                                                                                                                                                                                                                  | F6 → F6f                                | F6, F6b            |
| **F4** Văn bản Trần                             | `A/ceiling-document/ceiling-span.policy.ts`                                                                                                                                                                                                      | `ceiling-span.policy.spec.ts` (VD-40b, VD-49); `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts` nếu có ca chỉ có ngày ký                                                                                                                                                                                                                                                                                      | F7, F7b                                 | F7                 |
| **F5** Cắt câu lệnh                             | `A/decision-analysis/analysis-instruction.policy.ts` (mới), `A/decision-analysis/rules/analysis-rules.policy.ts`, `A/decision-analysis-model/analysis-context.policy.ts`, `analysis-readings.policy.ts`                                          | mới `A/decision-analysis/analysis-instruction.policy.spec.ts`; `analysis-context.policy.spec.ts`; mức I ở `test/integration/ai-assist/decision-analysis-model.integration-spec.ts`                                                                                                                                                                                                                                                     | F10 → F10m, F16, F16b, F18, F20         | F8, F8b            |
| **F6** Quan hệ                                  | `A/decision-analysis-model/analysis-holding.policy.ts` (mới), `analysis-postcheck.policy.ts`, `analysis-negation.policy.ts`; `A/decision-analysis/analysis-tool-names.policy.ts`, `analysis-held-tool.policy.ts`                                 | mới `analysis-holding.policy.spec.ts`; bốn tệp `analysis-postcheck*.policy.spec.ts`; `analysis-context.policy.spec.ts`; `A/decision-analysis/analysis-tool-names.policy.spec.ts`, `rules/analysis-findings.policy.spec.ts`                                                                                                                                                                                                             | F11 → F14b2, F13d, F17 → F17c           | F9 → F12, F14, F15 |
| **F7** Có nêu công việc                         | `analysis-holding.policy.ts`, `analysis-postcheck.policy.ts`                                                                                                                                                                                     | `analysis-holding.policy.spec.ts`, `analysis-postcheck.policy.spec.ts`                                                                                                                                                                                                                                                                                                                                                                 | F15 → F15f                              | F13                |
| **F8** Đóng gói                                 | `A/README.md`                                                                                                                                                                                                                                    | toàn bộ `pnpm check`; CI rồi nightly                                                                                                                                                                                                                                                                                                                                                                                                   | —                                       | —                  |

Mỗi task một commit, F1 hai commit. F1 → F3 và F5 → F7 làm tuần tự trong nhóm; hai nhóm độc lập.

- **F2:** hạ mức tin trong lúc dựng từng dòng, theo chỉ số gốc. Hai chỗ dễ sai: `fields.quantity` tạo sau (phải lấy ô đã hạ), và `removeAggregateTaxLine` làm lệch chỉ số.
- **F5:** kiểm trích dẫn có trong lý do **gốc** ở `toStoredReadings`: chỉ chỗ đó có cả `sources` (gốc) lẫn kết quả.
- **F6:** thứ tự trong `verifyRelationCandidate`: nguyên văn → câu hỏi → trùng nhãn (A6) → có tên (A2, A3) hoặc không tên (A4) → `allowsHeldConsistency` khi kết quả là `CONSISTENT` → `repeatsRequestedApplication`.

## 4. Chấm lại không cần AI

`bash D:/FPT/FALL2026/.dev/ai-fix-diag-g4/replay/replay.sh <SHA vừa commit>` (khoảng nửa phút). Script dùng bộ công cụ chấm đã khóa ở `replay/tooling/` và tự dừng nếu mã băm khác **`d63ed89a3bc36184`**; ghi mã đó vào PROGRESS cạnh SHA.

| Mốc    | Áp ngưỡng SPEC mục 6 cho | Phần kia                          |
| ------ | ------------------------ | --------------------------------- |
| Sau F2 | Hóa đơn                  | ghi số Phân tích, phải bằng số cũ |
| Sau F7 | cả hai                   | —                                 |

Có lỗi mới sinh ngoài ba mẫu SPEC đã nêu ⟹ GAP kèm mẫu; **không** thêm từ vào danh sách để mẫu đó đạt. Tối đa hai vòng sửa luật (SPEC-G4), rồi báo.

PROGRESS chép bảng script in ra: số trước / sau của mỗi cổng, số ô sai ⟹ đúng, đúng ⟹ sai, cùng giá trị nhưng mất `VERIFIED` (kèm mẫu), `VERIFIED` sai đã chặn, danh sách mẫu còn sai. Không tách theo họ mẫu (SPEC mục 6).

Script **chỉ** chạy `mapInvoice` và `postCheck`. Cắt câu lệnh, lượt tiếng Anh, Trần, điền sẵn, lưu / đọc lại, luật tất định: chứng minh bằng VD ngoài tệp dữ liệu.

## 5. Review Focus

| Ca                                                                               | Mong đợi                                                                 | Task |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---- |
| Hóa đơn tiếng Việt có dòng tham chiếu tỷ giá `25.450,00` cạnh các số `9.450.000` | H2 vẫn nhận dấu chấm là hàng nghìn, vì phần thập phân ở đây sau dấu phẩy | F1   |
| Dòng hàng in thành hai hàng chữ (tên ở trên, `1 x 400.000 400.000` ở dưới)       | hàng số không có tên ⟹ không phải hàng chứng minh được, không sửa        | F2   |
| Hóa đơn 10 dòng, model bỏ sót một dòng giữa                                      | các dòng còn lại vẫn ghép đúng hàng của mình                             | F2   |
| Lý do gồm toàn câu lệnh                                                          | gửi chuỗi rỗng, không lỗi hợp đồng, thẻ hiện như lý do không nêu việc    | F5   |
| Yêu cầu nhóm nhiều người, cùng một câu phủ định                                  | mỗi người một quan hệ, theo dữ kiện của người đó                         | F6   |

Kết quả khác cột giữa ⟹ ghi GAP loại (c) của prompt.

## 6. Lịch sử

| Bản | Ngày  | Thay đổi                                                                                                                                                                   |
| --- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 | 22/12 | Bản đầu                                                                                                                                                                    |
| 0.2 | 22/12 | Theo `egm/20` và SPEC 0.2: tách F1a / F1b, điểm vào `repair` có từ F1a, F2 thêm giữ giá trị gốc và điền sẵn, F6 thêm luật tất định, đủ quyền sửa test cũ, bảng số phải báo |
| 0.3 | 22/12 | Theo `egm/21`, `egm/22` và SPEC 0.3: ví dụ từ tệp dữ liệu, đủ tệp test, mốc chấm lại theo từng nhóm, mã băm công cụ chấm                                                   |
| 0.4 | 22/12 | Theo `egm/23` và SPEC 0.4; khóa bộ công cụ chấm                                                                                                                            |
| 0.5 | 22/12 | Theo SPEC 0.5                                                                                                                                                              |
