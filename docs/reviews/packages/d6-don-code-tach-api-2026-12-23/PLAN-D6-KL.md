# PLAN Đợt 6 lát K và L — AI, seed, test

- **Bản:** 0.1 (24/12/2026), theo [SPEC-D6-JKL.md](SPEC-D6-JKL.md) 0.3. **Chưa EGM, chưa giao.**
- Lát K đọc mã ở `origin/feat/ai-g4-fix` `f24783987`, vì Gói 4 viết lại đúng các tệp này. Lượt R4 còn đổi tiếp ⟹ coder soát lại từng tên khi Gói 4 đã vào `dev`. Lát L đọc `origin/dev` `735cbafd9`.

## 1. Lát K — `feat/d6-k-ai`

**Luật chung:** mỗi nợ một commit, test đỏ trước. Test xanh ngay (Gói 4 có thể đã sửa) ⟹ GAP (d), giữ test, sang nợ kế. **Không thêm từ vào danh sách từ** (`D24-36`). Sau commit cuối chạy lại năm tệp `VD-G4-FIX*.json`: mọi ca cũ phải giữ kết quả.

| Nợ | Tệp | Việc |
| --- | --- | --- |
| #152 | `invoice-reading/invoice-money-role.policy.ts`, `invoice-span.policy.ts`, `repair/*` | Mục 1.1 |
| #117 | `invoice-money-role.policy.ts` `hasNegativeOccurrence`; `invoice-span.policy.ts` `stripSign` | Mục 1.2 |
| #122 | `invoice-description-evidence.policy.ts` `verifyVendorInvoiceNumberText` | Mục 1.3 |
| #11 | `repair/invoice-row.policy.ts`, `invoice-tax-label.policy.ts` | Mục 1.4 |
| #119 | `ceiling-document/ceiling-span.policy.ts` `verifyCeilingYear` | Mục 1.5 |
| #109 | `ceiling-document/ceiling-document-reading.service.ts`, `ceiling-document.controller.ts`, `src/app/messages/ai-assist.messages.ts` | Mục 1.6 |
| #120 | `decision-analysis-model/analysis-invocation.service.ts` `expire` | Mục 1.7 |
| #121 | `decision-analysis-model/analysis-tool-assertion.policy.ts` `allowsHeldConsistency` | Mục 1.8 |

### 1.1. `mapInvoice` chậm (#152)

`numberPattern(text)` dựng một biểu thức chứa mọi mã tiền rồi quét lại cả văn bản cho từng ô.

```ts
// invoice-money-role.policy.ts
export interface NumberIndex { matchesOf(text: string): readonly { index: number; length: number }[] }
/** Gập văn bản một lần; mỗi chuỗi số chỉ quét một lần rồi nhớ kết quả. Sống trong một lần gọi mapInvoice. */
export function numberIndexOf(sourceText: string): NumberIndex;
```

Mọi chỗ đang gọi `source.matchAll(numberPattern(...))` hoặc `.test(source)` trong cây gọi của `mapInvoice` nhận `NumberIndex` qua tham số. Không dùng bộ nhớ đệm cấp module.

- VD-K3: 12.000 ký tự gồm dòng `5` và `A 1 5 5`, 10 dòng hàng ⟹ dưới 200 ms. Đo 5 lần lấy trung vị; để ở test unit với trần 1.000 ms chống đỏ oan trên CI, số đo thật ghi PROGRESS.
- Kết quả của mọi mẫu trong năm tệp VD phải **bằng từng byte** trước và sau (so JSON).

### 1.2. Dấu âm trong ngoặc (#117)

| Văn bản | Ô | Kết quả |
| --- | --- | --- |
| `(1.250.000 VND)` ở cột tiền | `1.250.000` | âm |
| `(gồm 1.250.000 VND phí)` | `1.250.000` | dương |
| `----- 1.250.000` | `1.250.000` | dương |
| `Phí A - 1.250.000` với ` - ` là ô trống của cột trước | `1.250.000` | dương |
| `-1.250.000`, `−1.250.000`, `- 1.250.000 ₫` đứng đầu ô | `1.250.000` | âm |

Ngoặc chỉ là dấu âm khi bao đúng một số kèm đơn vị tiền. Hai gạch trở lên liền nhau không phải dấu âm. Gạch cách số bằng khoảng trắng chỉ là dấu âm khi trước gạch là đầu dòng hoặc ký hiệu tiền. Không phân biệt được ⟹ giữ `signConflict` như nay, không đoán.

### 1.3. Số hóa đơn có khoảng trắng (#122)

`verifyVendorInvoiceNumberText`: sau khi bỏ tiền tố, cho phép **đúng một** khoảng trắng nằm giữa một nhóm chữ và một nhóm số (`INV 001`). Hai khoảng trắng, dấu `(`, `)`, `:` ⟹ `null` như nay. Điều kiện nguyên văn đã có ở `spanToValue`. Test: `INV 001` ⟹ nhận; `INV 00 1` và `Số 12 ngày 5` ⟹ `null`.

### 1.4. Ba dạng hóa đơn (#11)

Ba mẫu dựng trong `repair/invoice-row.policy.spec.ts`, lấy chữ từ `fixtures/invoice_samples` của AI-module, không dùng hóa đơn thật:

1. Dòng tổng ghi `incl. GST`: không cộng thêm thuế, không báo `TOTAL_MISMATCH`.
2. Cột `pcs.`: là đơn vị hoặc số lượng, không nằm trong mô tả.
3. Cột thuế suất (`8%`, `10%`): không vào đơn giá hay thành tiền.

Mẫu trống ⟹ mọi ô `NOT_FOUND`, không ném lỗi. `pcs` đã có trong danh sách của Gói 4: xanh ngay thì GAP (d).

### 1.5. Năm trong số hiệu văn bản (#119)

```ts
/** Khoảng của số hiệu dạng số/năm/chữ: `05/2027/QĐ-TC`, `12/2026/TT-BTC`. */
function documentNumberSpans(sentence: string): Array<{ start: number; end: number }>;
```

`verifyCeilingYear` bỏ năm nằm trong các khoảng này, cùng chỗ đang bỏ ngày. Nhận dạng bằng hình `\d+/20\d{2}/` rồi tới một chữ cái, không bằng danh sách loại văn bản. VD-K1; thêm ca `Số 05/2027/QĐ-TC, trần năm 2027` ⟹ vẫn `VERIFIED` 2027 vì có năm đứng riêng.

### 1.6. Đọc văn bản Trần (#109)

- (5) Thứ tự mới trong `check`: `AI_ENABLED` (403) → `budgets.ceilingDocumentOf(year)` (404 / 409 / 422) → dịch vụ chưa cấu hình hoặc ngắt mạch (503) → hạn mức (429) → đọc. Lần gọi bị 404 không tiêu hạn mức. Nhả lượt thử của bộ ngắt mạch như nay.
- (6) `YEAR_PAST_ERROR` thêm `details: { year }`. `saveCeilingResponse` đang ghi `CEILING_DOCUMENT_MISSING` cho **mọi** kết quả khác `OK`: đổi thành ánh xạ `MISSING` ⟹ `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING`, `YEAR_PAST` ⟹ `BUDGET.CYCLE_YEAR_PAST`, `CYCLE_NOT_FOUND` ⟹ mã 404 của controller.
- (7) Mã `AI.RATE_LIMITED` dùng chung cho hóa đơn. Câu chung: vi _Tài khoản đã đạt giới hạn đọc tài liệu bằng AI theo giờ._ Đọc văn bản Trần có câu riêng nếu khung `messages/` cho đặt câu theo `operationId`; không cho thì dùng câu chung và ghi GAP (vùng thường).
- (4) Bản giả của client trả giá trị khác nhau cho `year`, `ceilingAmount`, `signedOn`.
- Test thêm: `Trần: 1.200.000 tỉ đồng`, đoạn trích `1.200.000` ⟹ `NEEDS_CHECK`.

### 1.7. Hai lượt dọn (#120)

`expire(at)` chạy phần Phân tích và `expireStuckCeiling` trong một giao dịch. Tách thành hai lần `transactions.run`, phần Trần chạy cả khi phần Phân tích ném lỗi; ném lại lỗi đầu sau khi cả hai đã chạy. Test: phần Trần lỗi ⟹ kết quả phần Phân tích còn; và ngược lại.

### 1.8. `dùng nốt` (#121)

`allowsHeldConsistency` nhận chữ đã bỏ dấu, nên `nốt` thành `not`. Truyền thêm bản **còn dấu** cùng vị trí:

```ts
export function allowsHeldConsistency(source: string, start: number, end: number, accented: string): boolean;
```

`denialBefore`, `denialAfter` khớp trên bản bỏ dấu; từ khớp mà ở bản còn dấu mang dấu khác với dạng phủ định (`nốt` so với `not`, `chừa` so với `chưa`) ⟹ không phải phủ định. Người gõ không dấu cả câu ⟹ như nay. `fold` đổi độ dài chuỗi ⟹ GAP, không tự căn lại vị trí. VD-K2 và ca `Em chưa dùng Canva` vẫn bị chặn.

### 1.9. Bộ chấm

Coder chạy `tune/`, `tune-2/` bằng bản ghi câu trả lời cũ (replay, không gọi AI) và ghi bảng trước, sau. Bộ giữ kín chỉ điều phối chạy.

## 2. Lát L — `test/d6-l-seed-tests`

Thứ tự: L-1 trước 01/01/2027, còn lại sau cùng.

### L-1. Ngày cứng trong test (#141) — nhánh riêng `test/d6-l1-test-dates`

Đo 24/12: 42 lời gọi `pretendBusinessToday` với ngày viết cứng ở 24 tệp; 10 tệp trong đó dùng ngày tháng 12/2026.

1. **Tìm tệp thật sự hỏng:** nhánh `mut/clock-2027` thêm một bước đặt giờ máy CI sang 02/01/2027 trước khi chạy integration (container Postgres dùng chung đồng hồ nhân). Ghi danh sách test đỏ. Runner không cho đổi giờ ⟹ GAP, báo điều phối.
2. Chỉ sửa tệp đỏ vì ngày. Ngày cứng mà cả dữ liệu cũng cứng theo thì **để nguyên**.
3. Thêm vào `test/support/pretend-today.ts`:

```ts
/** Ngày `MM-DD` của năm tài chính mà dữ liệu test đang dựng: năm hiện tại, hoặc năm truyền vào. */
export const dayOfTestYear = (monthDay: `${number}-${number}`, year?: number): string;
```

4. Chạy lại bước 1: xanh. Nhánh `mut/` không merge.

### L-2. Test phụ thuộc thứ tự (#79)

`beneficiary-gone-cancellation.integration-spec.ts`: so tập `(người nhận, mã)` đã sắp xếp thay vì so theo thứ tự. Tìm thêm chỗ so mảng thông báo cùng thời điểm trong `test/integration/`; mỗi chỗ một dòng PROGRESS.

### L-3. Seed

| Nợ | Tệp | Việc |
| --- | --- | --- |
| #97 | `steps/vendor-files.ts`, `demo-step-kit.ts` | `vendor-files.ts` ghép `email@emailDomain` của fixture; đổi sang `emailOf(ctx, code)`. Hàm tra ngược người theo email (đầu tệp) cũng phải dùng `emailOf`. Unit: đặt cả ba biến ⟹ không còn email fixture của ba người đó trong mọi tệp |
| #98 | `steps/organization.steps.ts`, `demo-fixture.types.ts`, `fixture/shared-demo-v5/organization.ts` | Kỳ xếp phòng đầu bắt đầu từ ngày vào làm. Bỏ `placedDaysAgo` và sự kiện `DEMO_DATASET.PLACEMENT_BACKDATED`. Đọc trước API tạo hồ sơ có nhận ngày bắt đầu không; không nhận ⟹ GAP, không ghi thẳng DB |
| #102 | `steps/demo-invoice-period.steps.ts` | `selectSeedPeriods` cần hai tháng trước tháng hiện tại; thuê bao GitHub bắt đầu 01/01 nên đầu năm thiếu kỳ. Cho thuê bao mẫu bắt đầu đủ sớm so với ngày seed; không hạ `requireP2` |
| #107 | `fixture/shared-demo-v5/organization.ts` dòng `NV-CEO` | Phòng `null`. Soát `seats.ts` (`NV-CEO` giữ m365, google-workspace, figma): người không thuộc phòng thì tiền seat đi đâu, theo luật F2 của lát F. Sửa `README.md`, `DEMO-DATA-MAP.md`, `V4-V5-MAPPING.md`, `shared-demo-v5-organization.spec.ts` |
| #92 | `catalog.ts`, `shared-demo-v5-chatgpt.spec.ts` | Hai gói `Business (Standard seat)` 649.000 đ trả tháng, `Business (Premium seat)` 2.595.000 đ. Ghi ngày xem giá 06/12/2026; điều phối xem lại trang giá trước khi giao |
| #83 | nhiều tệp | Kiểm từng ý trên seed hiện tại, ý nào có rồi thì bỏ |

Mỗi nợ một commit. Sau cùng chạy `seed-rerun` hai lần, mã thoát 0 (VD-L1). Số đếm đổi thì giải thích từng số trong PROGRESS. Chạy một mình, không song song với nightly khác.

### L-4. Test còn thiếu

| Nợ | Tệp test | Ca |
| --- | --- | --- |
| #40 | `usage/vendor-source/vendor-source-responsibility.service.spec.ts` | Thuê bao `DRAFT`, thuê bao hết cấp ghế ⟹ không tính; không IT nào dùng được ⟹ `null` |
| #41 | spec mới cạnh `licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.{service,repo,job}.ts`; `optimization/decision/decision-transfer.service.spec.ts` | Theo M-C1; ca đổi cờ nghỉ dài |
| #42 | spec của `vendor-import.service.ts`, `vendor-source.service.ts`, `optimization/decision/*` | Đột biến `M08`–`M10`, `M56`–`M58`, `M62`, `M73`–`M75` phải đỏ ở **unit** |
| #115 | spec A-cat | Gửi lại đúng `tier` cũ trên kỳ có nhiều gói |
| #116 | `budgets/review/explanation/review-explanation-attachment.service.spec.ts` | Tệp đang gắn ở dòng khác ⟹ `canAttach` sai ⟹ API không trả 200 im lặng |
| #145 | integration `usage` | Thuê bao `ACTIVE` có `closed_at` ⟹ admin của workspace đó không được miễn hồ sơ |
| #136 | `docs/rules/security-jobs.md` | Ghi giả định một máy chủ API |
| #137 | `role-right-end-again.integration-spec.ts` VD-29g | Ép tranh chấp bằng một giao dịch giữ khóa thật |
| #82 | bộ lọc lỗi đăng nhập | Ghi nguyên nhân gốc đã làm sạch; chạy 200 lần, không tái hiện ⟹ đóng nợ |

Mỗi test mới phải bắt được đột biến mà dòng nợ nêu; ghi lệnh và kết quả.

### L-5. Việc vặt (#104, #110)

Làm từng ý trong bảng L3 của SPEC, mỗi ý một test. Ý chạm mã lỗi hoặc trường API ⟹ cập nhật OpenAPI và [FE-HANDOFF](FE-HANDOFF.md). `priceExpired`: tìm ở `Code/FE-web`, `Code/Mobile` (chỉ đọc) trước khi quyết bỏ hay tính thật.

## 3. Kiểm trước khi báo xong

`pnpm check`; `pnpm test:integration -- ai-assist` (K); `seed-rerun`, `pnpm test:integration` đủ module trên CI (L); nightly xanh ở đúng SHA cuối; bảng VD ⟹ test, MUT đã chạy, GAP trong PROGRESS.

## 4. Chỗ dễ sai

1. K: đúng ở ví dụ mà kém ở câu lạ. So với `dev` bằng câu ngoài SPEC, không chỉ so với ví dụ.
2. K 1.1: nhớ kết quả theo chuỗi chưa gập làm lệch hoa thường.
3. L-1: đổi ngày của test mà quên ngày trong dữ liệu dựng tay.
4. L-3 #98: điều chuyển hiệu lực ngay trong ngày seed phải vẫn ghi được, vì demo MF-3 dùng ca này.
