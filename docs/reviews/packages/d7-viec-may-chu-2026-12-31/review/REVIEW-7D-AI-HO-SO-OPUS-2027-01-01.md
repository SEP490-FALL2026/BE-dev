# Review 7D, phần AI và hồ sơ: S2, S4, S7, S8, S11, S12 và ghi chú FE

- Reviewer phụ Opus, 01/01/2027. Nhánh `fix/d7-viec-may-chu`, SHA `fc556a050cb7d99c8f5f43184f579d76d9bfe5c8`, base `f2b594163`. Worktree `rv-d7m2`, xong việc đã sạch.
- Skill đã đọc trước: `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`.

## 1. Kết luận

**Chưa đạt, cần một lượt sửa nhỏ.** Không có Critical. Có 6 Required và 1 chỗ SPEC chưa nói cần chốt. S2, S4, S8 đúng luật. S7 và S11 đúng mọi VD, nhưng mỗi việc có một trường hợp ra kết quả sai mà bản cũ không sai. S12 đúng luật ở mã, thiếu phần chữ và một test.

## 2. Bảng lỗi

### Required

| # | Việc | Chỗ | Lỗi và cách tái hiện | Đề xuất |
| --- | --- | --- | --- | --- |
| R1 | S7, **tiền** | `prefill/invoice-prefill.policy.ts` `applyTaxCells` (`taxSrc.rawLines.slice(0, 4)`), do `prefill/invoice-tax-source.policy.ts` `resolveBothSources` bước 1 trả từng dòng | Hóa đơn năm món 100.000 đ, mỗi món có một dòng _VAT 10%_ 10.000; bảng thuế ba dòng 10.000; tổng thuế in 50.000; tổng cộng 550.000. Chạy qua `mapInvoice` thật: **bản cũ điền 50.000, bản mới điền 40.000** và còn bỏ luôn lý do `TAX_MISMATCH`. Tiền hàng vẫn 500.000, nên hàng cộng thuế ra 540.000, thiếu 10.000. Nguyên nhân: bản cũ gặp lệch thì gộp thành một dòng `taxTotal`; bản mới khớp `B` nên giữ 5 dòng, rồi bị cắt còn 4. So ngẫu nhiên 120.000 mẫu: 148 mẫu bản cũ đúng, bản mới sai, đều do cắt ở 4 dòng. 894 mẫu khác cả hai bản cùng sai vì cùng chỗ cắt này (nợ có sẵn) | Hơn 4 dòng thì gộp thành một dòng bằng `taxTotalOriginal` (nhãn trống), hoặc giữ 3 dòng và gộp phần còn lại. Sửa ở `applyTaxCells` thì hết cả nợ cũ. Thêm test 5 dòng |
| R2 | S11 | `repair/invoice-date.policy.ts`, bốn mẫu `PARTIAL_*_RANGE_RE` không neo hai đầu | SPEC: dạng khác thì không đánh dấu. Năm hai chữ số lại bị bắt **nửa chừng**: `1/1/27 – 1/31/27` (trọn tháng 1, kiểu Mỹ) bị đọc thành `1/27 – 1/31`, tức 5 ngày ⟹ `partialPeriod`. Kết quả thật: bản cũ `PLAN`, đơn giá 15 USD; bản mới `PRORATION`, mất đơn giá suy ra, cảnh báo `SEAT_PURCHASE_LIKELY`. Kiểu ngày trước cũng dính: `03/01/26 – 02/02/26`. Quét hai năm: 288 khoảng dài từ 28 ngày bị nhận nhầm là ngắn; các dạng có trong danh sách SPEC không nhầm khoảng nào | Neo hai đầu, ví dụ `(?<![\d/.-])` trước và `(?![/.-]?\d)` sau. Thêm hai chuỗi trên vào `VD-S11c` |
| R3 | S12 | `src/modules/personnel/super-admin-event/profile-correction.service.ts:52` | Lệnh ops: bỏ hẳn ngày xếp phòng (truyền `null`) thì **37/37 test integration vẫn xanh**. Không test nào chạy lệnh với ngày sau ngày xếp phòng; `VD-S12g` chỉ thử ngày sớm hơn. Đây là nhánh _Bỏ kiểm ngày xếp phòng_ của `MUT-S12` ở đường thứ hai. Mã hiện đúng | Thêm ca `PROFILE.HIRE_DATE_AFTER_PLACEMENT` vào `super-admin-event-service.integration-spec.ts` |
| R4 | S12 | `src/cli/record-super-admin-event/record-super-admin-event.arguments.ts` (`SUPER_ADMIN_EVENT_USAGE`, dòng `--hire-date`) | Chữ trợ giúp vẫn ghi `--hire-date <YYYY-MM-DD> (one that has not come yet)`. Người vận hành đọc sẽ tưởng không sửa được ngày đã qua, trái S12. Chú thích của `planProfileCorrection` cũng còn nói ngày đã tới thì khóa | Sửa hai chỗ chữ |
| R5 | S12 | `src/app/messages/*` | Route mới không có câu tiếng Việt nào: danh mục không có `EMPLOYEE.HIRE_DATE_CORRECTED`, `EMPLOYEE.ROW_INVALID`, `EMPLOYEE.UPDATE_EMPTY`, `EMPLOYEE.SELF_CHANGE_FORBIDDEN`, `EMPLOYEE.NOT_FOUND`. `messageText` là `null`, lỗi ra tiếng Anh. Các route nhân viên cũ cũng vậy, nhưng PLAN Task 10 ghi rõ tệp _chữ lỗi_ và coder không ghi GAP. Cổng `user-messages` không bắt vì route không nằm trong `USER_MESSAGE_SCOPE_OPERATIONS` | Thêm năm câu vi, en và đưa `employeeHireDateCorrect` vào phạm vi của cổng |
| R6 | Ghi chú FE | `FE-HANDOFF.md`, mục Đợt 7 | (a) `AI.DISABLED` ghi **503**, mã thật là **403** (`invocation.http-errors.ts:7`); câu hiển thị cũng là câu của `AI.PROVIDER_UNAVAILABLE`, câu thật là _Tính năng AI đang tắt._ FE bắt theo 503 sẽ không mở đường nhập tay. (b) S12 trích câu _Đã cập nhật ngày vào làm của nhân sự._ nhưng BE trả `messageText` `null` (hết khi sửa R5). (c) `TAX_TOTAL_CHANGED` thiếu trường `details.expectedTotal`. (d) Thiếu 403 `AUTHORIZATION.FORBIDDEN` của S8 | Sửa bốn chỗ |

### Cần chốt (SPEC chưa nói, coder không ghi GAP)

| # | Chỗ | Chuyện gì | Đề xuất |
| --- | --- | --- | --- |
| G1 | `prefill/invoice-prefill.policy.ts` `resolveServicePeriod` chỉ đọc dòng `PLAN` | Hóa đơn một dòng, kỳ _01/01/2027 – 15/01/2027_, Request còn nợ kỳ 12/2026. Bản cũ điền tháng **2027-01** (đọc từ tệp). Bản mới điền **2026-12** (`FROM_DUE_PERIOD`), dù tệp in tháng 1. Ô vẫn cần kiểm. SPEC S11 chỉ chấp nhận mất đơn giá suy ra, không nhắc tháng | Không có dòng gói thì lấy tháng in của dòng `PRORATION`, đánh dấu cần kiểm |

### Optional

1. Mô tả API `purchaseInvoiceReadingCreate` (`invoice-reading.controller.ts`) vẫn nói bản có sẵn luôn được trả lại; chưa nói bản rỗng thì đọc lại và trả mã mới.
2. Hai khóa không có test bắt: bỏ `lockDocument` ở `enqueue` thì `VD-S8e` vẫn xanh (hai yêu cầu không chắc chồng nhau); bỏ `lock(..., 'UPDATE')` ở `HireDateCorrectionService` thì unit vẫn xanh. Mã hiện đúng.
3. Nhánh chưa có test: `subtotal` âm ở S2; `D` lấy `netAmount` khi trống `subtotal`, và điều kiện `D > 0`, ở S7; bản chỉ có dòng hàng không phải bản rỗng, ở S8; `addSubscriptionSuggestions` dùng kết quả xếp lại, ở S11.
4. `fileWarnings` và `partialPeriod` trong `openapi.json` không có mô tả; `partialPeriod` là trường mới trong trả lời đọc hóa đơn nhưng không có trong ghi chú FE.
5. README của `ai-assist`, `budgets` (đoạn nhắc hạn), `organization` chưa nhắc luật mới.
6. Ca http `VD-S2a` chỉ đưa ảnh chụp có sẵn cảnh báo rồi đọc lại; tính cảnh báo thật nằm ở unit và `VD-S2f`.

## 3. Luật và VD

| Việc | Mã | Test | Kết quả |
| --- | --- | --- | --- |
| S2 | `reconciliation.policy.ts` `fileWarningsOf`, `reconciliationOf`; `invoice-reconciliation.service.ts` `evaluate`, `selectReading` | a, b, c, d, g: `reconciliation.policy.spec.ts`; a: http; e, f: integration | Đúng. Ảnh chụp chỉ được giải mã ở **một** chỗ (`confirmedSnapshotOf`), có `.default([])`, nên ảnh cũ đọc được. Không chặn ký |
| S4 | `cycle-deadline.service.ts` `tellSubmissionPassed` | a, b, c: unit và integration | Đúng. Năm trạng thái gồm `CHANGES_REQUESTED`. Chỉ phòng đang hoạt động được đếm. Đổi Cost Center thì xét Cost Center đang dùng. `BR-MF4-09` viết trọn: dựng phiên bản `BASELINE` thật rồi khẳng định không có tin |
| S7 | `invoice-tax-source.policy.ts` | a → l: `invoice-prefill-s7-s11.policy.spec.ts` | Mười một VD đúng. Lệch: R1 |
| S8 | `invoice-reading.service.ts` `enqueue`, `reuse`; `isEmptyReading`; `retireEmpty` | a → e: integration; a, d: unit | Đúng |
| S11 | `invoice-date.policy.ts`, `invoice-span.policy.ts` `mapLines`, `invoice-layout.policy.ts` `classifyLines` | a → h: cùng tệp với S7 | Tám VD đúng. Lệch: R2. Cần chốt: G1 |
| S12 | `hire-date-correction.{policy,service,controller,dto}.ts`, `profile-correction.{policy,service}.ts` | a, b, d, e, g: integration; c, e: http; f: unit | Đúng. Lệch: R3, R4, R5 |

**S7, so với bản cũ và luật D01-4.** 120.000 mẫu, kỳ vọng viết riêng từ SPEC. Một nguồn thuế: 83.887 mẫu, giống bản cũ hoàn toàn. Hai nguồn: 19.759 mẫu khác bản cũ và đều đúng luật; 15.312 mẫu giống; còn lại là lỗi cắt 4 dòng (R1). Không mẫu nào vi phạm `D01-4`, không mẫu nào sai lý do `TAX_MISMATCH`, không mẫu nào đổi tiền hàng từ có sang trống hay ngược lại.

**S11, so với bản cũ.** 40.000 tổ hợp dòng: mọi khác biệt thuộc hai loại SPEC cho phép (còn dòng gói, hoặc một dòng kỳ ngắn duy nhất).

**S8, các đường đã soi.**
- Worker đang chạy lượt cũ: không ghi đè được. Bản `RUNNING` không bao giờ bị coi là rỗng; `finish` chỉ ghi khi `status='RUNNING'`, nên bản đã `FAILED` không bị đụng.
- `AI.OUTPUT_INVALID` không thuộc lỗi tạm thời, nên bản bị đổi không sinh lượt thử lại. `GET` bằng mã cũ trả `FAILED`.
- `NOT_READABLE` dùng lại như cũ. Trường hỏng cấu trúc thì `fieldsOf` trả `null`, tính là rỗng. Hết 20 lượt thì bản cũ giữ nguyên.

**S12, các điểm đã soi.**
- Vai và tự sửa kiểm trước khi khóa; thứ tự lỗi đúng SPEC. Ngày mới bằng hôm nay, bằng ngày xếp phòng, bằng ngày hết hợp đồng đều được nhận.
- Ngày xếp phòng đọc từ `employee_placements` trong giao dịch, sau khi khóa nhân viên. `PATCH` vẫn khóa.
- `reason` chỉ vào nhật ký. Nhật ký chỉ `SUPER_ADMIN` đọc; xuất dữ liệu cá nhân không đọc nhật ký; không thấy chỗ ghi log thân yêu cầu.

**Kỳ vọng test bị sửa:** hai ca `HIRE_DATE_LOCKED` thành `HIRE_DATE_IN_FUTURE` (SPEC S12), hai bản giả `COMPLETED` rỗng thêm số hóa đơn (S8), ba ca kỳ ngắn chuyển sang `isPartialPeriodText` (PLAN Task 6), số operation 528 thành 530, ảnh chụp giả thêm `fileWarnings`. Đều có lý do.

## 4. Đột biến: 37 tự chạy, 29 đỏ, 8 sống

Dòng đỏ đầy đủ: `log-mut-7d-ai-hoso.txt`, `log-7d-int-*.txt`. Mỗi lần có in `git diff --stat`.

| Nhánh | Kết quả |
| --- | --- |
| MUT-S2: bỏ `creditPaper`; bỏ mặc định; chỉ xét `VERIFIED` | Đỏ: `VD-S2a`; spec ảnh chụp lưu (_defaulting legacy_); `VD-S2g` |
| MUT-S4: chỉ bỏ ở lời nhắc | Đỏ: `VD-S4a`, `VD-S4c` |
| MUT-S7: bỏ `A + B`; ghép một với mọi; bỏ bước 2; bỏ hai nguồn; bỏ bước 1; `preferTotal` sau bước 2; bỏ `preferTotal`; bỏ lý do bước 1 | Đỏ: c, h; d; c, f, i; g; h, l; i; k; l |
| MUT-S8: chỉ xét mã lỗi; đổi trước khi trừ lượt | Đỏ: `VD-S8b` (integration; unit sống); `VD-S8a..d` |
| MUT-S11: bỏ chép đúng; bỏ năm sau; bỏ xếp lại; mọi dòng về `PLAN`; cần hai dòng chỉ vì kỳ ngắn | Đỏ: d; b; f, g, h; g; h |
| MUT-S12: mở khóa `PATCH`; không lưu lý do | Đỏ: `VD-S12f` và hai ca cũ; `VD-S12a` |
| Thêm, đỏ (8) | `fileSource` bỏ cảnh báo; phòng không Cost Center không đếm; hai độ dài khác vẫn nhận; lấy lần xếp sau cùng; bốn biên ngày của S12 |
| Thêm, **sống** (8) | S12 lệnh ops bỏ ngày xếp phòng (**R3**); khóa S8; khóa S12; `subtotal` âm; `D` từ `netAmount`; `D > 0`; bản chỉ có dòng hàng; gợi ý dòng không xếp lại. Không cái nào tương đương, đều là thiếu test |

Cộng với phần coder đã chạy, mọi nhánh `MUT` của sáu việc này đều đã có người chạy.

## 5. Test đã chạy

- Unit 13 tệp: 123/123. Integration 5 tệp: 59/59. HTTP 4 tệp: 108/108. Gate 3 tệp: 65/65.
- Lượt HTTP và gate chạy chồng lên một lượt integration đang có đột biến ở `profile-correction.service.ts`. Các ca này không gọi tệp đó, nhưng như vậy là hai tiến trình test cùng lúc, trái brief.

## 6. Checklist 16 dòng (phần được giao)

| # | TT | Bằng chứng |
| --- | --- | --- |
| 1 | [x] | Bốn skill ở đầu báo cáo |
| 2 | [x] | SHA ở đầu báo cáo; tám commit được giao |
| 3 | [x] | Sổ tệp mục 7 |
| 4 | [x] | Cuối mục 3 |
| 5 | [x] | Mục 3; G1 là chỗ coder không ghi GAP |
| 6 | [x] | Gate `policy-ownership`, `module-layout` xanh; không chạy `arch:check` |
| 7 | [-] | Phần này không có migration |
| 8 | [x] | Controller, service khai ở `organization-http.module.ts`; route có trong `openapi.json`; nơi gọi `classifyLines`, `resolveTaxesSource`, `isPartialPeriodText` đều là mã sản phẩm |
| 9 | [x] | Mục 3, S12 |
| 10 | [x] | Mục 4 |
| 11 | [-] | Nhánh chưa đẩy lên GitHub, chưa có CI |
| 12 | [x] | Chính lượt này; không chạy chéo hãng |
| 13 | [x] | `git grep` trên đúng SHA |
| 14 | [-] | Phiên chính chép |
| 15 | [x] | Mục 5, 8 |
| 16 | [-] | Chưa gộp |

## 7. Sổ tệp

**Đọc hết diff và mã quanh chỗ đổi:** mọi tệp `src/` (kể cả spec), `test/`, `docs/` và phần `openapi.json` của tám commit được giao. Đọc trọn tệp: `invoice-tax-source`, `invoice-prefill`, `invoice-layout`, `invoice-date`, `invoice-span`, `invoice-reading.{service,types,repo}`, `invoice-reading-run.service`, `invoice-reading-invocation.service`, `invoice-prefill.service`, `invoice-reconciliation.service`, `reconciliation.policy`, `requests-invoice-reconciliation.types`, `cycle-deadline.service`, toàn bộ `hire-date-correction/`, `hire-date-correction.policy`, `profile-correction.{policy,service}`, `employee-maintenance.service`, `employee-record.service`, `employee-correction.policy`.

**Đọc một phần (không bị đổi, hoặc chỉ thêm vài dòng):** `invoice-repair.policy.ts`, `employee.repo.ts`, `organization-http.module.ts`, `audit-action-catalog-identity.types.ts`, `employee.http-errors.ts` (đọc phần diff). `docs/generated/*`: đọc diff.

**Chưa đọc:** không có tệp nào trong phần được giao.

## 8. Chưa làm

- Không chạy typecheck, lint, `arch:check`, CI, nightly, seed, và toàn bộ test.
- Không chấm lại các bộ câu trả lời AI đã lưu (PLAN Task 6 giao điều phối).
- Không dựng ca hai kết nối ép chồng nhau cho khóa của S8 và S12; kết luận về khóa dựa trên đọc mã.
- Phần S1 trong ghi chú FE chỉ so mã lỗi và tên trường, không review mã S1.

## 9. Chạy lại script

`so-s7-s11.ts`, `tai-hien-s7-s11.ts` cần bản cũ đặt tạm ở `src/modules/ai-assist/invoice-reading/prefill-old/`: lấy năm tệp `invoice-prefill.policy`, `invoice-layout.policy`, `invoice-fx.policy`, `invoice-tax-classification.policy`, `invoice-prefill.types` bằng `git show f2b594163:…`, chạy `TS_NODE_TRANSPILE_ONLY=1 node -r ts-node/register <script> <worktree>`, rồi xóa thư mục tạm.
