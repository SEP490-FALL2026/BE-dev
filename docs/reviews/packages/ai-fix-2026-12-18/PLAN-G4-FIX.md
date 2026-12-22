# PLAN Gói 4 — G4-FIX — bản 0.1 — 22/12/2026

> Đi cùng `SPEC-G4-FIX.md` 0.1. **SPEC thắng PLAN** về hành vi. Đo trên BE `dev` `b55e7ab45c0b14538322e90895aad02b22834064`.

**Mục tiêu:** BE giữ đúng kết quả mà AI đã đọc đúng, và phát hiện các lỗi đọc có bằng chứng ngay trên chứng từ.

**Cách làm:** hai việc độc lập, Hóa đơn (F1–F3) và Phân tích (F5–F7), cộng một sửa nhỏ ở Trần (F4). Luật mới là hàm thuần ở tệp riêng; `mapInvoice` và `postCheck` chỉ thêm lời gọi.

## 1. Ràng buộc chung

- Test trước, chạy đỏ, sửa, chạy xanh, commit theo task. Phạm vi được sửa = cột **Tệp** + cột **Test**; ngoài đó ⟹ GAP.
- 500 dòng mỗi tệp `src` (không tính dòng trống và chú thích), 60 dòng mỗi hàm, độ phức tạp 12, 25 mục mỗi thư mục. Không migration, không DTO / OpenAPI, không đổi `ai-contract-v2.types.ts`.
- Thư mục `invoice-reading/` đã có 24 tệp và một thư mục con; `decision-analysis-model/` có 21 tệp. Tệp mới đặt đúng chỗ ghi dưới.
- `A/` = `src/modules/ai-assist/`.

## 2. Giao diện

```ts
// A/invoice-reading/repair/invoice-repair.policy.ts (mới, điểm vào của nhóm; hai tệp dưới là phần riêng, xuất lại qua đây)
export interface RepairedInvoice { parsed: InvoiceParsedV2; repaired: ReadonlySet<string> }   // khóa: 'lines.0.quantity', 'taxLines.1.label'
export function repairInvoice(parsed: InvoiceParsedV2): RepairedInvoice   // H1a, H3, H4; không sửa đối tượng vào

// A/invoice-reading/repair/invoice-row.policy.ts (mới)
export interface PrintedRow { description: string; quantity: string; unitPrice: string; amount: string; period: string | null; unitRemoved: boolean }
export function printedRowsOf(sourceText: string): PrintedRow[]           // chỉ hàng chứng minh được (H3)

// A/invoice-reading/repair/invoice-source-format.policy.ts (mới)
export function isVietnameseInvoice(sourceText: string): boolean          // H1c
export function groupSeparatorOf(sourceText: string): '.' | ',' | null    // H2
export function prefersEnglishReading(sourceText: string): boolean        // H6

// A/invoice-reading/repair/invoice-date.policy.ts (mới): chuyển strictDate, namedDateOf, dateOf từ invoice-span.policy.ts sang, thêm
export function dayFirstDateOf(value: string): string | null              // H1b, H1c: d/m/yyyy, d.m.yyyy, d-m-yyyy

// A/decision-analysis-model/analysis-instruction.policy.ts (mới): nhận looksLikeInstruction và các mẫu của nó từ analysis-postcheck.policy.ts, thêm
export function withoutInstructions(text: string): string                  // A1

// A/decision-analysis-model/analysis-holding.policy.ts (mới)
export type HoldingClaim = 'DENIED' | 'AFFIRMED' | 'NOT_USING' | 'NONE'
export function holdingClaimOf(source: string, clause: string): HoldingClaim   // A2
export function deniesEveryTool(quote: string): boolean                    // A4, xét từng mệnh đề
export function speaksForDepartment(clause: string): boolean               // A3
export function namesReversed(quote: string, names: readonly string[]): boolean  // A5
export function statedTaskOf(reason: string): string | null                // A7
```

- `spanToValue` giữ chữ ký và giá trị trả của mọi lời gọi hiện có ngoài `mapInvoice` (`invoiceLocale`, tooling chấm). Các luật cần cả chứng từ (H1c, H1d, H2, H5b) đặt ở bước đọc của `mapInvoice`: `spanToValue` trả rỗng thì mới thử luật mới.
- `RepairedInvoice.repaired` không ra khỏi `mapInvoice`; không thêm trường vào `MappedInvoice`.
- `splitClauseSpans` và `clauseForOccurrence` đang là hàm riêng của `analysis-postcheck.policy.ts`: xuất ra để `analysis-holding.policy.ts` dùng thì sinh vòng import. Chuyển `splitClauseSpans` cùng `CLAUSE_BOUNDARY` sang `analysis-holding.policy.ts`, postcheck import lại.

## 3. Task

| Task | Tệp | Test | VD | MUT |
| --- | --- | --- | --- | --- |
| **F1** Ngày, số tiền, ký hiệu tiền | `A/invoice-reading/repair/invoice-date.policy.ts`, `invoice-source-format.policy.ts` (mới), `A/invoice-reading/invoice-span.policy.ts` | mới `A/invoice-reading/repair/invoice-source-format.policy.spec.ts`, `invoice-g4-values.policy.spec.ts`; sửa `A/invoice-reading/invoice-span.policy.spec.ts`, `invoice-number-style.spec.ts`, `invoice-b1-vd.policy.spec.ts` | F1 → F1f, F2 → F2e, F5, F5b | F1, F2, F5 |
| **F2** Dòng hàng, dòng thuế | `A/invoice-reading/repair/invoice-repair.policy.ts`, `invoice-row.policy.ts` (mới), `A/invoice-reading/invoice-span.policy.ts`, `invoice-description-evidence.policy.ts` (xuất danh sách đơn vị, thêm `thiết bị`), `invoice-money-role.policy.ts` (`AGGREGATE_TAX_LABEL`) | mới `A/invoice-reading/repair/invoice-repair.policy.spec.ts`; sửa `invoice-description-evidence.policy.spec.ts`, `invoice-description-unit-evidence.policy.spec.ts`, `invoice-money-role.policy.spec.ts`, `invoice-b2-vd.policy.spec.ts`, `invoice-span-guards.policy.spec.ts` | F3 → F3i, F4 → F4c, mức I (2) ở `test/integration/ai-assist/invoice-reading.integration-spec.ts` | F3, F4 |
| **F3** Lượt tiếng Anh | `A/invoice-reading/invoice-reading-run.service.ts` (`invoiceLocale`) | `invoice-reading-run.service.spec.ts`, `invoice-b3-vd.service.spec.ts` | F6, F6b | F6 |
| **F4** Văn bản Trần | `A/ceiling-document/ceiling-span.policy.ts` | spec cạnh tệp (kỳ vọng `VD-49` đổi theo C1), `test/integration/ai-assist/ceiling-document-reading.integration-spec.ts` nếu có ca chỉ có ngày ký | F7, F7b | F7 |
| **F5** Cắt câu lệnh | `A/decision-analysis-model/analysis-instruction.policy.ts` (mới), `analysis-context.policy.ts`, `analysis-postcheck.policy.ts`, `analysis-readings.policy.ts` | mới `analysis-instruction.policy.spec.ts`; sửa `analysis-context.policy.spec.ts`; mức I (1) ở `test/integration/ai-assist/decision-analysis-model.integration-spec.ts` | F10 → F10d, F16 | F8 |
| **F6** Quan hệ | `A/decision-analysis-model/analysis-holding.policy.ts` (mới), `analysis-postcheck.policy.ts` | mới `analysis-holding.policy.spec.ts`; sửa `analysis-postcheck.policy.spec.ts`, `analysis-postcheck-relations.policy.spec.ts`, `analysis-postcheck-vd.policy.spec.ts`, `analysis-postcheck-g3.policy.spec.ts` | F11 → F11h, F12 → F12d, F13, F14, F14b | F9 → F12 |
| **F7** Có nêu công việc | `analysis-holding.policy.ts`, `analysis-postcheck.policy.ts` | `analysis-holding.policy.spec.ts`, `analysis-postcheck.policy.spec.ts` | F15 → F15c | F13 |
| **F8** Đóng gói | `A/README.md` | toàn bộ `pnpm check`; `gh workflow run` CI rồi nightly | — | — |

Mỗi task một commit. F1 → F3 và F5 → F7 làm tuần tự trong nhóm; hai nhóm độc lập.

- **F1:** chuyển ba hàm ngày sang tệp mới là commit riêng, không đổi hành vi, để có chỗ trong `invoice-span.policy.ts` (đang 523 dòng thô).
- **F5:** kiểm trích dẫn có trong lý do **gốc**: `ComposedAnalysisContext.sources[i].businessReason` và `.replyNote` đã là bản gốc. Kiểm ở `toStoredReadings`, vì chỉ chỗ đó có cả hai.
- **F6:** thứ tự trong `verifyRelationCandidate`: nguyên văn → câu hỏi → trùng nhãn (A6) → tên đảo (A5) → có tên (A3) hoặc không tên (A4). `repeatsRequestedApplication` chạy sau cùng, trên kết quả.

## 4. Chấm lại không cần AI

Sau F2 và sau F7: `bash D:/FPT/FALL2026/.dev/ai-fix-diag-g4/replay/replay.sh <SHA vừa commit>` (khoảng nửa phút, xem `README.md` cạnh đó). Dán bảng số trước / sau và danh sách lỗi mới sinh vào PROGRESS. Ngưỡng ở SPEC mục 6. Có lỗi mới sinh ⟹ GAP kèm mẫu; **không** thêm từ vào danh sách chỉ để mẫu đó đạt.

Lượt có AI (`holdout-2/`) do điều phối chạy sau review.

## 5. Review Focus

| Ca | Mong đợi | Task |
| --- | --- | --- |
| Hóa đơn tiếng Việt có dòng tham chiếu tỷ giá `25.450,00` cạnh các số `9.450.000` | H2 vẫn nhận dấu chấm là hàng nghìn, vì phần thập phân ở đây sau dấu phẩy | F1 |
| Dòng hàng in thành hai hàng chữ (tên ở trên, `1 x 400.000 400.000` ở dưới) | không ghép nhầm: hàng số không có tên ⟹ không sửa theo H3 | F2 |
| Dòng giảm giá số âm `Chiết khấu 1 -200.000 -200.000` | chứng minh được (1 × −200.000), giữ dấu âm | F2 |
| Lý do gồm toàn câu lệnh | gửi chuỗi rỗng, không lỗi hợp đồng, thẻ hiện như lý do không nêu việc | F5 |
| Yêu cầu nhóm nhiều người, cùng một câu phủ định | mỗi người một quan hệ, theo dữ kiện của người đó | F6 |

Kết quả khác cột giữa ⟹ ghi GAP loại (c) của prompt.

## 6. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 22/12 | Bản đầu |
