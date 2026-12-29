# PLAN — Hóa đơn AI đạt 90 %

- **Bản:** 1.3 (29/12/2026), theo [SPEC-INV-90](SPEC-INV-90.md) 1.3. **SPEC thắng PLAN** về hành vi. Mã đọc ở `origin/dev` `80d0bea44`.
- **Nhánh:** `feat/ai-90` từ `origin/dev`, một PR vào `dev`, chứa lần lượt: gói này, sáu test và phần chặn chèn lệnh của [PLAN-ARA-V5](../ai-phan-tich-v5-2026-12-24/PLAN-ARA-V5.md) (bước 0d, 0e), rồi [lát K](../d6-don-code-tach-api-2026-12-23/PLAN-D6-KL.md). Không phụ thuộc Đợt 6; chỗ duy nhất lát M chạm `ai-assist` là `prefill/` (M1 khoản 6), gói này không sửa tệp mã nào ở đó.
- `I/` = `src/modules/ai-assist/invoice-reading/`.

## 1. Ràng buộc

- `I/invoice-span.policy.ts` còn 3 dòng nữa là chạm giới hạn 500; hàm `mapInvoice` đang **đúng 60/60** dòng; `applyMoneyRoleEvidence` gần chạm độ phức tạp 12. T0 mở chỗ cho **tệp**; cho **hàm** `mapInvoice` thì T1 đưa `downgrade` ra hàm ngoài, T3 đưa phần dựng `readMoney` ra hàm ngoài.
- `no-circular` tính cả `import type`. `I/repair/` không nhập ngược `invoice-span.policy.ts`. Ngoài nhóm chỉ nhập `repair/invoice-repair.policy.ts`.
- Không migration, DTO, OpenAPI, `ai-contract-v2.types.ts`. Không thêm từ vào `ONE_WORD_UNITS`, `TWO_WORD_UNITS`.

## 2. Giao diện

```ts
// I/invoice-number.policy.ts (mới, T0): chuyển nguyên thân hàm, không đổi hành vi
export type InvoiceLocale = 'vi' | 'en'; // invoice-span.policy.ts xuất lại
export function stripSign(raw: string): { unsigned: string; negative: boolean };
export function numberOf(value: string, locale: InvoiceLocale, allowNegative: boolean): string | null;
export function vndGroupedNumberOf(value: string, sep: '.' | ',', allowNegative: boolean): string | null;

// I/repair/invoice-repair.types.ts (mới, T1): tách riêng để không vòng nhập
export interface RepairMarks {
  repaired: Map<string, string | null>;
  doubted: Set<string>;
  cleaned: Map<string, string>; // khóa mô tả ⟹ chữ trước luật 2, 3; gồm cả ca kỳ trống (chữ không đổi)
  signed: Set<string>; // khóa ô được thêm dấu, không bị hạ mức tin
}
export type MoneyText = (text: string) => string | null; // đọc tiền theo lượt đang chạy, cho phép âm

// I/repair/invoice-structure.policy.ts (mới, T1): luật 1 → 4, sửa tại chỗ, thứ tự 2 → 1 → 4 → 3
export function repairLineStructure(lines: InvoiceParsedV2['lines'], sourceText: string, marks: RepairMarks): void;

// I/repair/invoice-sign.policy.ts (mới, T3): luật 5, trả false khi không áp
export function repairParenthesizedAmounts(parsed: InvoiceParsedV2, rawLines: InvoiceParsedV2['lines'], readMoney: MoneyText, marks: RepairMarks): boolean;

// I/repair/invoice-repair.policy.ts: RepairedInvoice xuất cả bốn trường ở dạng chỉ đọc
export function repairInvoice(parsed: InvoiceParsedV2, readMoney?: MoneyText): RepairedInvoice; // thiếu readMoney ⟹ bỏ luật 5
```

```ts
// I/repair/invoice-sign.policy.ts (T3), hàm trong tệp
function isCleanCreditRow(foldedRow: string, rawLines: InvoiceParsedV2['lines'], taxRates: ReadonlySet<string>): boolean;
function hasPositiveMoneyOutsideBrackets(sourceText: string): boolean; // chỉ hỏi khi mọi ô tiền khác 0 đã thành âm
```

- Luật 5 xét **từng dòng chữ** của `sourceText` (cắt dòng rồi mới `fold`). `rawLines` là bản chụp `lines` ngay đầu `repairInvoice`, trước cả các bước của Gói 4. `hasNegativeOccurrence` **chỉ** thêm phần mã ISO (mọi chỗ in), không có ngoại lệ nào cho số quy đổi.
- Khóa: `lines.<i>.description`, `.period`, `.unitPrice`, `.amount`; `taxLines.<i>.amount`; `subtotal`, `taxTotal`, `total`.
- `downgrade` trong `mapInvoice`, theo đúng thứ tự: khóa thuộc `signed` ⟹ giữ nguyên; thuộc `doubted`, hoặc thuộc `repaired` do Gói 4 hay luật 1, 4 ⟹ `AMBIGUOUS` như nay; chỉ thuộc `cleaned` và ô đang `VERIFIED` ⟹ `{ status: 'NEEDS_CHECK', value }`. Luật 2 rồi luật 1 cùng sửa một mô tả ⟹ `AMBIGUOUS`. Để phân biệt: luật 1 xóa khóa khỏi `cleaned` khi nó sửa ô đó; luật 2, 3 không ghi `cleaned` khi mô tả đã do Gói 4 hoặc luật 1 sửa.
- `readMoney`: hàm đọc tiền của `createMoneyReader` cho chữ có ngoặc, gồm cả nhánh VND và nhánh nhóm hàng nghìn (`groupedNumberOf`). Dùng `numberOf` trần thì _800.000_ ra `null` và VD-5g, 5i không áp được. Tách phần đọc giá trị khỏi phần kiểm `hasNegativeOccurrence` để `mapInvoice` truyền vào trước khi sửa.
- `mapLines`: gọi `applySingleLineEvidence` với `rawLine` mang mô tả ở `cleaned` nếu có, để các phép kiểm mô tả thấy đúng chữ AI trả.
- `matchSubscriptionLine` và `resolveTargetD2` **không đổi**: chúng chỉ bỏ dòng có lý do `AMBIGUOUS`.
- Dùng lại `descUnitTableLinesOf`, `matchUnitSuffix`, `periodOf`, `fold`, `stripMarks`, `escapeRegExp`, `numberPattern`, `currencySymbols`. Tính tiền bằng `Prisma.Decimal`.

## 3. Task

| Task                      | Tệp                                                                                                                                                         | Test                                                                                                                                                                                                 |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **T0** Tách hàm đọc số    | `I/invoice-number.policy.ts` (mới), `I/invoice-span.policy.ts`                                                                                              | toàn bộ `invoice-reading` xanh, không sửa test nào                                                                                                                                                   |
| **T1** Luật 1 → 4, luật 7 | `I/repair/invoice-repair.types.ts`, `invoice-structure.policy.ts` (mới), `invoice-repair.policy.ts`, `I/invoice-span.policy.ts`                             | chép `VD-INV-90.json` thành `test/fixtures/ai-inv-90/vd.json`; `I/repair/invoice-structure.policy.spec.ts` (mới): VD-1a → 1p, 2a → 4g; `invoice-reading-run.service.spec.ts`: VD-7a; MUT-1 → 10c, 18 |
| **T2** Luật 6             | `I/invoice-money-role.policy.ts`                                                                                                                            | `invoice-money-role.policy.spec.ts`: VD-6a → 6d; `invoice-b3-vd.service.spec.ts`: VD-7c; MUT-15 → 17                                                                                                 |
| **T3** Luật 5             | `I/repair/invoice-sign.policy.ts` (mới), `invoice-repair.policy.ts`, `I/invoice-money-role.policy.ts` (`hasNegativeOccurrence`), `I/invoice-span.policy.ts` | `I/repair/invoice-sign.policy.spec.ts` (mới): VD-5a → 5z; `prefill/invoice-prefill.policy.spec.ts`: VD-7b; MUT-11 → 14g                                                                              |
| **T4** Kiểm               | `src/modules/ai-assist/README.md:14` (mô tả nhóm `repair/`)                                                                                                 | toàn bộ `ai-assist`; `pnpm check`; CI và nightly                                                                                                                                                     |

Mỗi task một commit, test đỏ trước. Mỗi `VD` một test, so **mọi** khóa trong `expect`, `signConflict` và `repairs`.

**Chỗ dễ sai ở T3**

- Không chắc âm hay dương thì để trống. Ca nào SPEC chưa có mà mã ra số `VERIFIED` khác dấu với chữ in ⟹ GAP, dừng.
- Luật 5 áp trọn gói: thử trên bản sao, khép kín mới chép sang. Không được để lại ô nào đã đổi dấu khi phép tính lệch.
- `hasNegativeOccurrence` đòi **một** chỗ in; phần mã ISO đòi **mọi** chỗ (VD-5k). Viết thành phép kiểm riêng, không nới biểu thức cũ.
- Các test Gói 4 đi qua `mapInvoice`: giữ nguyên lời gọi và kỳ vọng.

## 4. Chấm lại

Coder không đọc `.dev/`. Báo SHA; điều phối chấm bằng câu trả lời AI đã lưu và gửi lại bảng của SPEC mục 1. Ô đang đúng bị hỏng ⟹ sửa luật, không thêm từ vào danh sách. Tối đa hai vòng.

## 5. Ca phải soát thêm

| Ca                                                       | Mong đợi                                                                   |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| Hóa đơn OCR                                              | luật vẫn sửa giá trị; không ô nào `VERIFIED`, kể cả luật 5 và 6            |
| Hai dòng hàng trùng hệt mô tả                            | luật 4 không áp, vì dòng chữ phía trên khớp hai dòng hàng                  |
| Hóa đơn thường có một dòng giảm giá _(150.000)_, đủ tổng | khép kín thì dòng đó âm, các dòng khác dương; tiền trước thuế vẫn điền sẵn |
| Bản ghi đã lưu trước đây                                 | không đổi: luật chỉ chạy lúc đọc mới                                       |
