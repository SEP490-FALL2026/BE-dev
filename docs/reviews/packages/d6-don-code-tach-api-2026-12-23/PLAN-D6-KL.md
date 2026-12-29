# PLAN Đợt 6 lát K và L — AI, seed, test

- **Bản:** 0.6 (29/12/2026), theo [SPEC-D6-JKL.md](SPEC-D6-JKL.md). Lát K soát lại trên mã thật sau khi AI Gói 4 vào `dev`.
- Lát K đọc mã ở `origin/feat/ai-g4-fix` `f1254e6fb`, vì Gói 4 viết lại đúng các tệp này. Nhánh có thể còn đổi tiếp ⟹ coder soát lại từng tên khi Gói 4 đã vào `dev`. Lát L đọc `origin/dev` `f40d30661`.

## 1. Lát K — trên nhánh `feat/ai-90`, sau SPEC-INV-90

**Luật chung:** mỗi nợ một commit, test đỏ trước. Test xanh ngay (Gói 4 có thể đã sửa) ⟹ GAP (d), giữ test, sang nợ kế. **Không thêm từ vào danh sách từ** (`D24-36`). Sau commit cuối chạy lại năm tệp `test/fixtures/ai-g4-fix/*.json` và 49 ca `test/fixtures/ai-inv-90/vd.json`: mọi ca cũ phải giữ kết quả. Làm #152 trước, vì nó không được đổi kết quả nào. **Không thêm tệp vào gốc `invoice-reading/`**: đã đủ 25 sau T0 của PLAN-INV-90. Tên hàm ở bảng dưới lấy lúc trước PLAN-INV-90; gói đó chuyển `stripSign`, `numberOf`, `vndGroupedNumberOf` sang `invoice-number.policy.ts`.

| Nợ | Tệp | Việc |
| --- | --- | --- |
| #152 | `invoice-reading/invoice-money-role.policy.ts`, `invoice-span.policy.ts`, `repair/*` | Mục 1.1 |
| #117 | `invoice-money-role.policy.ts` `hasNegativeOccurrence`; `invoice-span.policy.ts` `stripSign` | Mục 1.2 |
| #122 | `invoice-description-evidence.policy.ts` `verifyVendorInvoiceNumberText` | Mục 1.3 |
| #11 | `invoice-span.policy.ts` (`totalMismatch`; tệp chạm 500 dòng thì chuyển hàm này sang `invoice-money-role.policy.ts`), `repair/invoice-row.policy.ts`, `invoice-tax-label.policy.ts` | Mục 1.4 |
| #119 | `ceiling-document/ceiling-span.policy.ts` `verifyCeilingYear` | Mục 1.5 |
| #109 | `ceiling-document/ceiling-document-reading.service.ts`, `ceiling-document.controller.ts`, `src/app/messages/ai-assist.messages.ts` | Mục 1.6 |
| #120 | `decision-analysis-model/analysis-invocation.service.ts` `expire` | Mục 1.7 |
| #121 | `decision-analysis-model/analysis-tool-assertion.policy.ts` `allowsHeldConsistency`; `decision-analysis/analysis-tool-names.policy.ts` `quotesTool` | Mục 1.8 |

### 1.1. `mapInvoice` chậm (#152)

`numberPattern(text)` dựng một biểu thức chứa mọi mã tiền rồi quét lại cả văn bản cho từng ô.

```ts
// thêm vào invoice-number.policy.ts (T0 của PLAN-INV-90). Chuyển `numberPattern` từ invoice-money-role.policy.ts sang đây;
// ba nơi đang nhập (`invoice-span`, `invoice-description-evidence`, `repair/invoice-tax-repair`) nhập từ tệp này.
// Tệp chỉ nhập `invocation/text-fold.policy` ⟹ không tạo vòng. Test: `invoice-number-style.spec.ts`.
export interface NumberIndex { matchesOf(text: string): readonly { index: number; length: number }[] }
/** Gập văn bản một lần; mỗi chuỗi số chỉ quét một lần rồi nhớ kết quả. Sống trong một lần gọi mapInvoice. */
export function numberIndexOf(sourceText: string): NumberIndex;
```

- Mỗi chỉ mục gắn với **đúng một** chuỗi nguồn: một cái cho cả văn bản, một cái cho mỗi dòng, dựng một lần trong `mapInvoice`. Hàm đang khớp theo dòng (`moneyRows`, `firstLineMoney`, `lastBefore`, `invoice-tax-repair.policy.ts`) nhận chỉ mục **của dòng đó**: gập cả văn bản làm mất xuống dòng nên vị trí lệch. Không dùng bộ nhớ đệm cấp module.
- `hasNegativeOccurrence` **không cắt chuỗi từ đầu** cho mỗi lần khớp (đây nhiều khả năng là chỗ chậm chính): từ vị trí khớp đi lùi qua khoảng trắng và ký hiệu tiền, đi tới tối đa tới dấu `)`. Đo trước và sau; chỗ chậm nằm nơi khác ⟹ ghi số đo, sửa đúng chỗ đó.
- `invoice-span.policy.ts` dưới 500 dòng (không tính dòng trống, chú thích), `mapInvoice` tối đa 60 dòng.
- VD-K3: 12.000 ký tự gồm dòng `5` và `A 1 5 5`, 10 dòng hàng ⟹ dưới 200 ms. Đo 5 lần lấy trung vị; để ở test unit với trần 1.000 ms chống đỏ oan trên CI, số đo thật ghi PROGRESS.
- Kết quả của mọi ca trong sáu tệp VD phải **bằng từng byte** trước và sau commit #152 (so JSON).

### 1.2. Dấu âm trong ngoặc (#117)

| Văn bản | Ô | Kết quả |
| --- | --- | --- |
| `(1.250.000 VND)` ở cột tiền | `1.250.000` | âm |
| `(gồm 1.250.000 VND phí)` | `1.250.000` | dương |
| `----- 1.250.000` | `1.250.000` | dương |
| `Phí A - 1.250.000` với ` - ` là ô trống của cột trước | `1.250.000` | dương |
| `-1.250.000`, `−1.250.000`, `- 1.250.000 ₫` đứng đầu ô | `1.250.000` | âm |

Thêm bốn dòng: `Tổng cộng: 1.250.000 (1.250.000 VND)` ⟹ dương; ô bảng chỉ chứa `(1.250.000 VND)` ⟹ âm; `Giảm giá: -100.000` ⟹ âm; `Giảm trừ: (100.000)` ⟹ âm. Thêm nữa: `Discount ($100.00)`, `Giảm giá 10%: (100.000)`, `Giảm trừ: (100.000) VND`, `Refund 1 (10.00) (10.00)` ⟹ âm; `50 USD (1.250.000 VND)`, `Phí (1.250.000 VND) cho tháng 11` ⟹ dương (VD-K6, MUT-K6).

**Cách xét.** Cắt **dòng gốc** thành ô theo `|`, tab, hoặc từ hai khoảng trắng, **rồi** mới gập từng ô và dựng chỉ mục cho ô đó: `fold` đổi mọi khoảng trắng thành một, gập trước thì không còn thấy ô. `hasNegativeOccurrence` xét trên các ô này. Cột _Kết quả_: _âm_ là hàm trả `true` (AI trích số dương thì ô ra `NEEDS_CHECK`, `value = null`, có `signConflict`), _dương_ là hàm trả `false`. `stripSign` không đổi.

- Gạch **dính liền** số hoặc ký hiệu tiền (`-1.250.000`, `−$5`) là dấu âm ở mọi chỗ, trừ khi ngay trước gạch là chữ, số hay một gạch khác.
- Gạch **cách** số một khoảng trắng là dấu âm chỉ khi ở đầu ô hoặc ngay sau dấu `:`. Còn lại là ô trống, dương.
- Số trong ngoặc: trong `(` và `)` chỉ có số đó, có thể kèm ký hiệu hoặc mã tiền ở **trước hoặc sau** số (`(100.000)`, `($100.00)`, `(100.000 đ)`, `(VND 100.000)`). Là số **âm**, trừ hai ca chú thích sau thì dương:
  1. Ngay trước `(` (bỏ qua khoảng trắng, ký hiệu và mã tiền) là **cùng số đó**, hoặc là một số ghi **loại tiền khác** với trong ngoặc.
  2. Sau `)` trong ô đó còn chữ không phải mã hay ký hiệu tiền.

  Số khác đứng trước (`10%`, số lượng `1`) không làm ngoặc thành chú thích.
- **Với luật mã tiền của SPEC-INV-90 (T3):** luật đó đòi **mọi** chỗ in nằm trong ngoặc cùng mã tiền. Chỗ in thuộc ca chú thích 1 hoặc 2 thì tính là chỗ in **ngoài** ngoặc, xét trước. Vậy `50 USD (1.250.000 VND)` dương; `1 (264.00 USD) (264.00 USD)` vẫn âm, vì `1` không có loại tiền và số đứng trước ngoặc thứ hai cũng nằm trong ngoặc (VD-5f giữ nguyên). VD-K6 (g), (h), MUT-K6b.
- Không thêm trường hợp nào khác. VD-5, VD-5b, VD-5d, VD-5f ở `invoice-b2-vd.policy.spec.ts` giữ nguyên kỳ vọng.

### 1.3. Số hóa đơn có khoảng trắng (#122)

`verifyVendorInvoiceNumberText`: sau khi bỏ tiền tố, chỉ nhận thêm dạng khớp `/^[A-Z][A-Z0-9/-]{0,9} \d[\dA-Z/-]{2,}$/` (chữ in hoa ASCII, đúng một khoảng trắng, phần sau từ ba ký tự). Hai khoảng trắng, dấu `(`, `)`, `:` ⟹ `null` như nay. Điều kiện nguyên văn đã có ở `spanToValue`. Test: `INV 001` ⟹ nhận; `INV 00 1`, `Số 12 ngày 5`, `Trang 1`, `TRANG 1`, `PAGE 1`, `ngày 5`, `tháng 11` ⟹ `null` (VD-K7).

### 1.4. Ba dạng hóa đơn (#11)

Ba mẫu tự viết trong spec, vì `samples.json` của AI-module không có `incl. GST` hay `pcs.`: (1) `Subtotal 118.10`, `GST 5% 5.62`, `Total incl. GST 118.10`; (2) `Description Qty Unit Price Amount`, `Mouse 2 pcs. 10.00 20.00`; (3) `Description Qty Price Tax Amount`, `Mouse 2 10.00 8% 20.00`.

Hai cụm `incl. GST`, `including GST` là ngoại lệ duy nhất của luật không thêm từ, khai một hằng riêng cạnh `totalMismatch`. `totalMismatch` nhận thêm `totalIncludesTax: boolean`, tính trên dòng gốc có chứa ô tổng. VD-K8.

1. Dòng **tổng** ghi `incl. GST` hoặc `including GST`, và tổng bằng tiền hàng in ra: `totalMismatch` không cộng thuế, không báo `TOTAL_MISMATCH`. Tổng khác tiền hàng ⟹ giữ phép kiểm cũ.
2. Cột `pcs.`: là đơn vị hoặc số lượng, không nằm trong mô tả.
3. Cột thuế suất (`8%`, `10%`): không vào đơn giá hay thành tiền.

Mẫu trống ⟹ mọi ô `NOT_FOUND`, không ném lỗi. `pcs` đã có trong danh sách của Gói 4: xanh ngay thì GAP (d).

### 1.5. Năm trong số hiệu văn bản (#119)

```ts
/** Khoảng của số hiệu dạng số/năm/chữ: `05/2027/QĐ-TC`, `12/2026/TT-BTC`. */
function documentNumberSpans(sentence: string): Array<{ start: number; end: number }>;
```

`verifyCeilingYear` bỏ năm nằm trong các khoảng này, cùng chỗ đang bỏ ngày. Nhận dạng bằng hình `\d+/20\d{2}/` rồi tới một chữ cái, không bằng danh sách loại văn bản. VD-K1, K1b, MUT-K1; thêm ca `Số 05/2027/QĐ-TC, trần năm 2027` ⟹ vẫn `VERIFIED` 2027 vì có năm đứng riêng.

### 1.6. Đọc văn bản Trần (#109)

- (5) Thứ tự mới trong `check`: `AI_ENABLED` (403) → `budgets.ceilingDocumentOf(year)` (404 / 409 / 422) → dịch vụ chưa cấu hình hoặc ngắt mạch (503) → hạn mức (429) → đọc. Lần gọi bị 404 không tiêu hạn mức. Nhả lượt thử của bộ ngắt mạch như nay. VD-K4, MUT-K4.
- (6) `YEAR_PAST_ERROR` thêm `details: { year }`. `saveCeilingResponse` đang ghi `CEILING_DOCUMENT_MISSING` cho **mọi** kết quả khác `OK`: đổi thành ánh xạ `MISSING` ⟹ `BUDGET_CYCLE.CEILING_DOCUMENT_MISSING`, `YEAR_PAST` ⟹ `BUDGET.CYCLE_YEAR_PAST`, `CYCLE_NOT_FOUND` ⟹ mã 404 của controller. Ánh xạ là **một** hàm `errorCodeOfSaved(status)`, dùng cả ở `handleFailure`: `saved.status` khác `OK` thì mã của nó thắng `AI.SOURCE_UNREADABLE`. VD-K9.
- (7) Khung `messages/` tra theo mã, nên dùng một câu chung cho `AI.RATE_LIMITED`: vi _Tài khoản đã đạt giới hạn đọc tài liệu bằng AI theo giờ (hóa đơn, văn bản giao Trần)._; en _The account has reached its hourly AI document reading limit._ Thêm hai câu gốc đang ném vào `rawEnDefaults`.
- (4) Bản giả của client trả giá trị khác nhau cho `year`, `ceilingAmount`, `signedOn`.
- Test thêm: `Trần: 1.200.000 tỉ đồng`, đoạn trích `1.200.000` ⟹ `NEEDS_CHECK` (đọc mã thấy đã đúng: xanh ngay ⟹ GAP (d), chỉ thêm test).

### 1.7. Hai lượt dọn (#120)

`expire(at)` chạy phần Phân tích và `expireStuckCeiling` trong một giao dịch. Tách thành hai lần `transactions.run`, phần Trần chạy cả khi phần Phân tích ném lỗi; ném lại lỗi đầu sau khi cả hai đã chạy. VD-K5, MUT-K5.

Ý còn lại của nợ (_đọc lại công tắc lượt hai lỗi DB làm mất lượt một_): tìm chỗ đọc lại trên `dev`; lỗi DB ở lần đọc thứ hai không được hủy kết quả đã lưu của lần một, test như VD-K5. Không còn chỗ đó ⟹ GAP (d), đóng ý này.

### 1.8. `dùng nốt` (#121)

`allowsHeldConsistency` nhận chữ đã bỏ dấu, nên `nốt` thành `not`. Truyền thêm bản **còn dấu** cùng vị trí:

```ts
export function allowsHeldConsistency(source: string, start: number, end: number, accented: string | null): boolean;
```

`quotesTool` đã có sẵn bản còn dấu `marked` và cờ `aligned` (hai bản cùng độ dài): đổi kiểu `allowsAnchor` theo chữ ký trên, truyền `aligned ? marked : null`. `accented = null` ⟹ như nay, không cần GAP.

Làm **trước** `stripNegationExceptions`, khi hai bản còn cùng vị trí: với mỗi từ của bản bỏ dấu thuộc `chua, khong, chang, dau, not, no, never`, xem từ cùng vị trí ở bản còn dấu. Giữ là phủ định khi từ đó không có dấu, hoặc đúng `chưa`, `không`, `chẳng`, `đâu`. Còn lại (`nốt`, `chừa`, `nó`, `đầu`) thay bằng chuỗi `x` cùng độ dài rồi mới chạy các phép khớp như nay. Bảng này không phải danh sách từ mới.

Test: VD-K2, `Em dùng Canva đầu tháng` ⟹ không hạ; `Em chưa dùng Canva`, `Em có Canva đâu`, `Em khong dung Canva` ⟹ vẫn hạ.

### 1.9. Bộ chấm

Coder **không** đọc `.dev/`. Báo SHA trước và sau lát K; điều phối chấm `tune/`, `tune-2/`, `holdout-2/` bằng câu trả lời đã lưu, không gọi AI, rồi gửi bảng trước, sau.

### 1.10. Ca phải soát thêm

| Ca | Mong đợi |
| --- | --- |
| Hóa đơn điều chỉnh giảm có dòng quy đổi `(264.00 USD) (6.600.000 VND)` | cả hai số vẫn âm: số đứng trước nằm trong ngoặc nên không phải chú thích |
| Dòng kẻ `=====` hoặc `_____` ngay trước số | dương |
| Hóa đơn 0 dòng hàng, 12.000 ký tự | không ném lỗi, vẫn dưới 200 ms |
| Số in cả ở dòng có ô `-` và ở dòng tổng | mỗi chỗ in xét riêng, có một chỗ âm thật mới là âm |

## 2. Lát L — `test/d6-l-seed-tests`

Thứ tự: L-1 trước 01/01/2027, còn lại theo PLAN-D6 mục 1a.

### L-1. Ngày cứng trong test (#141) — nhánh riêng `test/d6-l1-test-dates`

Đo 25/12 trên `f40d30661`: 63 lời gọi `pretendBusinessToday` với ngày viết cứng ở 33 tệp, 12 lời gọi trong tháng 12/2026 ở 10 tệp. Số này chỉ để tham khảo: danh sách phải sửa là danh sách đỏ của bước 1, kể cả tệp không gọi `pretendBusinessToday`.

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

### L-3. Seed — **chuyển sang Đợt 7** (`D27-13`), không làm ở lát L

> Ngoại lệ: **#98 và mục L-3a đã làm** trên `int/d6-dev` trước `D27-13`. Giữ nguyên, không gỡ, không làm lại.

| Nợ | Tệp | Việc |
| --- | --- | --- |
| #98 | `steps/organization.steps.ts`, `demo-fixture.types.ts`, `fixture/shared-demo-v5/organization.ts`, `LocalDemoPlacementApi` | Đổi `LocalDemoPlacementApi.backdateFirstPlacement(tx, { employeeId, today, startsOn })`: chỉ dời kỳ xếp phòng duy nhất đang bắt đầu hôm nay về `startsOn`, với `hireDate ≤ startsOn < today`. Đổi cả đường gọi: `DemoAccountsApi.backdatePlacement(organizationId, employeeCode, startsOn: BusinessDate, attribution)`, kiểu ở `demo-run.types.ts`, chỗ nối ở `seed-run.ts`, spec `demo-accounts.api.spec.ts`, `local-demo-placement.api.spec.ts`. Bước seed gọi cho **mọi** người có phòng, `startsOn` là ngày vào làm. Bỏ `placedDaysAgo`; **giữ** audit `DEMO_DATASET.PLACEMENT_BACKDATED`, `after` bỏ `days`, giữ `validFrom`, `environment`; bước nhận ra việc đã làm bằng audit, không bằng ngày. Sửa `docs/rules/operational-commands.md`, README `installation`, `demo-backdate-placement.integration-spec.ts`. Tiền seat các tháng trước phải là số thật, sửa **cùng commit**, theo mục L-3a |
| #102 | `steps/demo-invoice-period.steps.ts`, `steps/catalog.steps.ts`, `demo-fixture.types.ts` | Thêm `startMonthsAgo?: number` vào `DemoSubscription`, đặt `3` cho **`github` và `jira`** (hai thuê bao của `INVOICE_PERIOD_SEEDS`). Có trường này ⟹ `startDate` là ngày 1 của tháng cách tháng seed đúng số tháng đó, thay cho mốc 95 ngày, không kẹp về 01/01. Thuê bao khác giữ nguyên. Nguyên nhân thứ hai: ngày tạo thuê bao chỉ lùi 80 ngày, còn kỳ tháng −1 của GitHub đã có hóa đơn `W10-HIST`, nên GitHub luôn chỉ còn một kỳ thiếu. Thay hằng `INVOICE_PERIOD_BACKDATE_DAYS` bằng trường `backdateDays` của `InvoicePeriodSeedSpec`: `github` 120, `jira` 80. `isAlreadyBackdated`, `readBackdateNeeded` và lời gọi `backdateSubscription` đọc theo từng thuê bao. Giữ hóa đơn `W10-HIST`. Sửa chữ _80 ngày_ ở chi tiết của bước, README seed và `demo-invoice-period.steps.spec.ts`. Thêm unit chạy `subscriptionPaymentPeriods` thật cho mọi ngày của năm 2027: trừ tháng hiện tại và tháng −1, GitHub luôn còn đúng hai kỳ. Thêm ca seed trên DB trống ngày 15/01 vào `seed-calendar.integration-spec.ts`: không bước nào có chi tiết bắt đầu bằng `partial`. **Không** đổi `exitCodeOf` hay kỳ vọng mã thoát 2 của bốn test hiện có |
| #107 | `fixture/shared-demo-v5/organization.ts`, `seats.ts`, `usage.ts` | Phòng `null`. Ba seat `NV-CEO` đang giữ (Microsoft 365, Google Workspace, Figma) chuyển sang `NV-ITOH`: người này chưa giữ seat nào, không có Request, không có hồ sơ nghỉ, nên số khuyến nghị không đổi. Dòng `NV-CEO` ở `usage.ts` đổi theo. Ca _không dùng 44 ngày_ và ca Figma không khớp định danh nay thuộc `NV-ITOH`; ca IT gửi sớm cho `NV-FINH` diễn bằng `NV-FIN1`. Sửa `README.md` (bảng người, dòng ca `G4`, dòng tổng khuyến nghị), `DEMO-DATA-MAP.md`, `V4-V5-MAPPING.md`, `shared-demo-v5-organization.spec.ts`, `shared-demo-v5-usage.spec.ts`, `test/support/flows/flow-annual-subscription.ts` (`HOLDERS`: `NV-CEO` đổi thành `NV-ITOH`, giữ `endInDays: 30`), `seed-emergency-seat.integration-spec.ts` (danh sách người giữ Google Workspace: bỏ `NV-CEO`, thêm `NV-ITOH` ở cuối), chú thích ở `usage.ts` và `seats.ts`. Ở README: dòng `G4` của Microsoft 365 nay vào hàng chờ của chính `NV-ITOH`, IT gửi là IT phụ trách ITO (`NV-ITA3`). Chạy `pnpm test:flows` trước khi báo xong. Tiền ba seat chuyển từ phòng FIN sang ITO: giải thích số đổi. Bước `stillUnplaced` đã hỗ trợ `department: null` |
| #92 | `fixture/shared-demo-v5/catalog.ts`, `shared-demo-v5-chatgpt.spec.ts` | Giữ khóa `chatgpt-team`, đổi tên `Business (Standard seat)`, tier `Business`, giá 649.000 đ trả tháng; thuê bao giữ nguyên số seat. Thêm gói `chatgpt-team-premium` (`Business (Premium seat)`, giá tham chiếu 2.595.000 đ), không mua seat nào, khai tay `tier: 'Business'`, `referencePrice: '2595000'`, `referenceCommitmentMonths: 1`. Sửa phép `625000 * 12` ở `shared-demo-v5-chatgpt.spec.ts` và tên gói trong README, DEMO-DATA-MAP. Ngày xem giá 06/12/2026; điều phối xem lại trang giá trước khi giao |
| #83 | nhiều tệp | Năm ý ở SPEC. (a) `NV-ENGH` đã có Request cấp `chatgpt-plus` (`requests-extra.ts`): kiểm quyền có thật sau seed, có thì bỏ ý này. (b) Sau #98 đọc thực chi từng phòng; dưới hai phòng khác 0 ⟹ GAP kèm số đo, không tự thêm hóa đơn. (c) Thêm mới, không sửa thuê bao đang có. (d) Đổi kỳ vọng `shared-demo-v5-catalog.spec.ts` thành đúng một gói `K5`, sửa README. (e) `seat_month_runs` tới hết tháng đã kết thúc gần nhất, do `chargeClosedSeatMonths` của #98 ghi; kiểm có dòng tiền thật, không chỉ có dấu |

#### L-3a. Tiền seat các tháng trước (đi cùng #98)

Bước ngân sách năm đang ghi dấu _tháng đã tính_ với 0 đồng (`markClosedSeatMonths`), nên lượt quét giờ bỏ qua và thực chi mọi phòng vẫn bằng 0. Chỉ sửa kỳ vọng mà không sửa chỗ này thì ngân sách của phòng `tight` rộng thêm đúng khoản đó, và Request phải bị chặn lại qua.

1. `LocalDemoBudgetCycleApi.markClosedSeatMonths` đổi thành `chargeClosedSeatMonths(year, upToMonth)`: gọi `SeatMonthService.chargeMonth` cho từng tháng từ 1 tới `upToMonth`, không ghi dấu `rows: 0` nữa. Vẫn chạy ở cuối bước ngân sách năm, trước Request đầu tiên. `BudgetsLocalSeedFacadeModule` khai thêm đúng các provider cần, **không** khai `SeatMonthSweeper`. Đồ thị seed không nạp được (`arch:check`, `module-graph`) ⟹ GAP, dừng nợ này.
2. `spentThrough` ở `steps/budget-targets.ts`: `held.from` là `granted` (`grantedOnOf` đã chặn theo ngày vào làm và ngày bắt đầu thuê bao), bỏ mốc _từ ngày seed_ và chú thích của nó.
3. Giải thích từng số đổi ở `budget-targets.spec.ts` và `shared-demo-v5-chatgpt.spec.ts` (gồm kỳ vọng `spentThrough` bằng 0 của FIN). Test tích hợp: sau seed, tổng `seat_month_charges` của DES và FIN bằng `expectedOf(…).spentThrough`. Sửa đoạn _chi của các tháng đó bằng 0_ ở `operational-commands.md` và mục _Hạn chế đã biết_ ở `docs/guides/seed.md`.

Mỗi nợ một commit. Sau cùng chạy `seed-rerun`: lượt đầu mã 0, lượt hai mã 2 (VD-L1). Số đếm đổi thì giải thích từng số trong PROGRESS. Chạy một mình, không song song với nightly khác.

### L-4. Test còn thiếu

| Nợ | Tệp test | Ca |
| --- | --- | --- |
| #40 | `usage/vendor-source/vendor-source-responsibility.service.spec.ts` | Thuê bao `DRAFT`, thuê bao hết cấp ghế ⟹ không tính; không IT nào dùng được ⟹ `null` |
| #41 | ba spec mới cạnh `licensing/provisioning/revocation-due/ghost-seat-revocation-overdue.{service,repo,job}.ts`; phần `optimization` đặt ở `optimization/decision/specs/` vì thư mục cha đã đủ 25 tệp | Theo M-C1 (`tool-vendor-2026-12-02/v2/REVIEW-CODE-opus.md`); ca đổi cờ nghỉ dài |
| #42 | spec của `vendor-import.service.ts`, `vendor-source.service.ts`; `optimization/decision/specs/` | Đột biến `M08`–`M10`, `M56`–`M58`, `M62`, `M73`–`M75` (`tool-vendor-2026-12-02/v2/MUTATION-REVIEW.md`) phải đỏ ở **unit**. `M62` có thể tương đương: không giết được thì ghi lý do |
| #115 | unit cho `catalog/plan/plan.service.ts` | Bỏ phép so `next.tier !== current.tier` phải đỏ: gửi lại đúng `tier` cũ trên kỳ có nhiều gói |
| #116 | **tạo mới** `budgets/review/explanation/review-explanation-attachment.service.spec.ts` | Tệp `ATTACHED` ở dòng khác ⟹ `BudgetAttachmentNotAttachableError` |
| #145 | `test/integration/usage/vendor-import-declared-admin.integration-spec.ts`, cạnh VD-5 | Thuê bao `ACTIVE` có `closed_at` ⟹ admin của workspace đó không được miễn hồ sơ; bỏ `closedAt: null` ở `plan-usage.repo.ts` phải đỏ |
| #136 | `docs/rules/security-jobs.md` | Ghi giả định một máy chủ API |
| #137 | `role-right-end-again.integration-spec.ts` VD-29g | Ép tranh chấp bằng một giao dịch giữ khóa thật |
| #82 | không sửa mã | Đăng nhập `NV-SA` 200 lần, có bước nhảy đồng hồ +3 ngày như `AUDIT-B1`. Không lặp ⟹ đóng nợ. Lặp ⟹ lấy stack từ log sẵn có, ghi GAP |

Mỗi test mới phải bắt được đột biến mà dòng nợ nêu; ghi lệnh và kết quả.

### L-5. Việc vặt (#104, #110)

Làm đúng bảy ý ở bảng L3 của SPEC, mỗi ý một test; ý khác của hai dòng nợ **không** làm, ghi lại vào sổ nợ. Ý (6): ghi mã hiện có của route vào PROGRESS trước khi sửa, không tạo mã mới. Ý chạm mã lỗi hoặc trường API ⟹ cập nhật OpenAPI và [FE-HANDOFF](FE-HANDOFF.md).

## 3. Kiểm trước khi báo xong

`pnpm check`; `pnpm test:integration -- ai-assist` (K); `seed-rerun`, `pnpm test:integration` đủ module trên CI (L); nightly xanh ở đúng SHA cuối; bảng VD ⟹ test, MUT đã chạy, GAP trong PROGRESS.

## 4. Chỗ dễ sai

1. K: đúng ở ví dụ mà kém ở câu lạ. So với `dev` bằng câu ngoài SPEC, không chỉ so với ví dụ.
2. K 1.1: nhớ kết quả theo chuỗi chưa gập làm lệch hoa thường.
3. L-1: đổi ngày của test mà quên ngày trong dữ liệu dựng tay.
4. L-3 #98: điều chuyển hiệu lực ngay trong ngày seed phải vẫn ghi được, vì demo MF-3 dùng ca này.
