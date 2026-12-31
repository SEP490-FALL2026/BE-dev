# Báo cáo phản biện đối kháng: tin dọn cuối R2 và bản gộp `dev` vào `int/d6` (B4)

SHA đã soi: `53900c9be..2f17869ad`; merge `c916009cc`; đầu nhánh `a6f36a5e6`. Skill đã đọc: `agent-skills:code-review-and-quality`, `agent-skills:security-and-hardening`. Không sửa tệp nào trong repo; sau các lượt chạy, `git status --short` của `rv-bao` vẫn trống.

**Kết quả:** 0 Critical, 1 Required, 6 Optional, 4 Nit. Không tìm thấy lỗi do cách giải xung đột. Required là mã `dev` mang sang.

## 1. Bảng phát hiện

| Mã  | Mức               | Chỗ                                                                             | Nguồn                                                                  |
| --- | ----------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| F1  | **Required**      | `ceiling-document/ceiling-span.policy.ts:76-77`                                 | Mã `dev`, vào `int/d6` qua ARTIFACT 2 (ở `fc3e04822` chưa có)          |
| F2  | Optional, nên sửa | `invoice-reading/invoice-reading-run.service.ts:72-86, 355-359`                 | Có từ trước: H2 của Đợt 6 gặp hàm chọn lượt hai cũ                     |
| F3  | Optional, nên sửa | cùng chỗ F2                                                                     | Có từ trước: `signConflict` và `canPreferSecondPass` đã có ở gốc chung |
| F4  | Optional          | `database-role-judgement.ts:58`                                                 | ARTIFACT 1                                                             |
| F5  | Optional          | `prefill/invoice-prefill.policy.ts:404, 484-488`                                | Giao giữa hai nhánh, ARTIFACT 2                                        |
| F6  | Optional          | `invoice-reading.types.ts:83-85`                                                | Mã `dev`                                                               |
| F7  | Optional          | `repair/invoice-sign-r3-speed.policy.spec.ts:60`                                | Test của `dev`                                                         |
| N1  | Nit               | `budgets.extension-points.ts:88-92` và `year-start-commitments.policy.ts:14-15` | N1a do ARTIFACT 1, N1b có từ trước                                     |
| N2  | Nit               | `transfer-grace-sweep-ledger.integration-spec.ts:180-196`                       | Bên `int/d6`, được giữ khi gộp                                         |
| N3  | Nit               | `src/modules/ai-assist/README.md`, `FE-HANDOFF.md`                              | ARTIFACT 2                                                             |
| N4  | Nit               | `licensing/department-tools/department-software.dto.ts:103-104`                 | ARTIFACT 1                                                             |

(Đường dẫn ngắn nằm dưới `src/modules/ai-assist/` hoặc `src/…` tương ứng.)

### F1 (Required): `DOCUMENT_NUMBER_RE` chạy theo bình phương, chặn tiến trình API gần 3 giây

- **Mã:** `[\p{L}\p{N}-]*\p{L}[\p{L}\p{N}-]*\s*\/\s*20[0-9]{2}`. Hai lớp lặp trùng nhau quanh `\p{L}` nên phải thử mọi điểm chia.
- **Đầu vào:** văn bản có `1/` rồi một chuỗi chữ liền không khoảng trắng. `sourceText` cho phép tối đa 12.000 ký tự.
- **Đo khi máy không chạy test khác**, gọi `verifyCeilingSpans`:

| Chuỗi sau `1/` | Thời gian |
| -------------- | --------- |
| `đ` × 3.000    | 171 ms    |
| `đ` × 6.000    | 678 ms    |
| `đ` × 11.900   | 2.603 ms  |
| `a` × 11.900   | 2.059 ms  |
| `ế` × 11.900   | 2.924 ms  |

- **Hậu quả:** hàm chạy đồng bộ trong `POST /budget-cycles/{year}/ceiling-document-ai-check`, nên mọi request khác của tiến trình đó phải chờ. Nội dung PDF là dữ liệu không tin cậy.
- **Giảm nhẹ:** chỉ vai `FINANCE` gọi được và có giới hạn lượt theo giờ. Vì vậy không xếp Critical.
- **Sửa:** thay nhánh sau bằng `(?=[\p{N}-]*\p{L})[\p{L}\p{N}-]+\s*\/\s*20[0-9]{2}(?![0-9])`. Đã thử: 1 ms với 11.900 ký tự. Vẫn nhận `05/2027/QĐ-TC`, `12/2026/TT-BTC`, `05/QĐ-TC/2027`, và không nhận `1/2/2027`. Thêm một test tốc độ cho văn bản giao Trần; hiện chỉ phần hóa đơn có.

### F2 (Optional, nên sửa): lượt đọc thứ hai làm mất tên hãng, cờ `SELLER_NAME_DIFFERS` biến mất

- `canPreferSecondPass` so ngày, số hóa đơn, tiền, **không** so `sellerName`. Hóa đơn in số kiểu tiếng Anh thường có lượt hai, nên đường này gặp thường xuyên.
- **Đã chạy lại bằng `InvoiceReadingRunService.call` thật, AI giả:**
  - lượt `vi` trả `Figma, Inc.` có trong văn bản; lượt `en` trả `sellerName: null`, tiền giống hệt ⟹ kết quả lưu là `{"status":"NOT_FOUND","value":null}`;
  - lượt `en` trả `Figma Ireland` (không có trong văn bản) ⟹ `NEEDS_CHECK / NOT_VERBATIM`, giá trị `null`.
- Sau đó `sellerNameOf` trả `null`, xem trước và nộp không có cờ, Finance không được cảnh báo dù lượt đầu đã đọc đúng tên.
- **Sửa:** khi chọn lượt hai mà `sellerName` của nó không `VERIFIED`, giữ `sellerName` đã `VERIFIED` của lượt một. Hai lượt cùng `VERIFIED` nhưng khác tên thì SPEC H2 chưa nói ⟹ cần chốt. Chưa có test nào ghép H2 với lượt hai.

### F3 (Optional, nên sửa): lượt hai xóa cờ `signConflict` rồi tự điền tiền

- **Đầu vào:** `Subtotal 2,000.00`, `Total (2,200.00)`, USD. Lượt `vi` trả đủ tổng; lượt `en` bỏ trống `total`.
- **Kết quả chạy:**
  - hai lượt giống nhau: `signConflict = true`, `netAmount` trống, lý do `AMBIGUOUS` (đúng);
  - lượt `en` thiếu `total`: `signConflict = false`, tự điền `netAmount = 52000000` (tỷ giá 26.000).
- **Vì sao:** ô xung đột của lượt một có giá trị `null`, nên `verifiedMoneyMatches` coi là khớp với mọi thứ.
- Ô tiền vẫn mang `CHECK` và người nhập phải xem lại, nên không xếp Required.
- **Sửa:** lượt một có `signConflict` mà lượt hai không có và cũng không đọc ra số âm ở ô đó ⟹ giữ lượt một.
- `creditPaper` không gặp lỗi này: nó tính lại từ cùng văn bản. Nếu lượt hai không còn số dương nào thì cũng không có tiền dương để điền.

### F4 (Optional): không test nào giữ dòng `year_start_seat_holds`

- `git grep year_start_seat_holds` không ra test nào về vai cơ sở dữ liệu. `database-role-judgement.spec.ts` kiểm tên từng bảng (`seat_changes`, `confirmation_uses`…) nhưng thiếu bảng này.
- Phần cấp quyền và phần chấm quyền cùng đọc `RUNTIME_TABLE_EXCEPTIONS`. Theo đọc mã, xóa dòng mới thì hai bên cùng đổi và không gì đỏ. Tôi chưa chạy đột biến này vì không được sửa worktree.
- Điều kiện _Test quyền cơ sở dữ liệu xanh_ của tin giao vì vậy không chứng minh việc 5.
- **Sửa:** thêm tên bảng vào vòng lặp ở `database-role-judgement.spec.ts`.

### F5 (Optional): giấy hoàn tiền có nhiều giá không báo lý do ở ô đơn giá

- **Đầu vào:** `CREDIT NOTE`, thuê bao hai gói giá 1.000 và 500, cả hai gắn được dòng thuê bao.
- **Kết quả chạy:** `unitPriceOriginal` có lý do `["MIXED_LINES"]`, **không** nằm trong `missing`. SPEC-INV-90 bản 1.9 ghi lý do `CREDIT_NOTE` cho đơn giá, tiền và thuế.
- Điều kiện `input.creditPaper && body.unitPriceOriginal` chỉ chạy khi đơn giá đã được điền. Trường hợp không suy được đơn giá cũng không có `CREDIT_NOTE`.
- Không có tiền sai: `netAmount` vẫn trống và nằm trong `missing`.
- **Sửa:** khi `creditPaper`, luôn thêm `CREDIT_NOTE` vào ô đơn giá; chốt ô này có vào `missing` khi `unitPriceBlank` hay không. Chưa có test ghép hai luật.

### F6 (Optional): bản đọc đã lưu trước khi deploy không được chặn giấy hoàn tiền

- Bản ghi `COMPLETED` cũ không có khóa `creditPaper` ⟹ `creditPaperOf` trả `false` (đã chạy). `findLive` dùng lại bản `COMPLETED`, nên tệp đó không được đọc lại và biểu mẫu vẫn tự điền tiền dương như trước.
- Bản ghi không lưu văn bản nên không tính lại được cờ. Chỉ ảnh hưởng tệp đọc trước khi deploy mà chưa nộp.
- **Sửa:** ghi vào runbook deploy, hoặc đếm số bản ghi loại này trước khi lên.

### F7 (Optional): test tốc độ có thể đỏ khi máy CI chậm

- Ca `one number of 11800 digits` mất 417 ms với 6 worker trên máy này; ngưỡng cứng là 1.000 ms một lần đo. Máy CI chậm hơn khoảng 2,4 lần thì đỏ mà mã không đổi.
- `VD-K3` đã lấy trung vị 5 lần; nên làm giống vậy.

### Nit

- **N1a.** Câu mới _twelve months of its monthly price at approval_ đúng cho ca chính: `approvedSeatAmountOf` và `keptAmountOf` dùng số đã lưu. Còn thiếu hai ca: seat không lưu số nào vẫn lấy giá ngày 01/01 (`priceAtToday`), và số tính lại theo `QĐ-155a`.
- **N1b.** Đầu tệp `year-start-commitments.policy.ts:14-15` vẫn ghi _twelve months of the price of a month on 01/01 (a right with no end)_, ngược với chú thích vừa sửa. Nên sửa cùng lúc.
- **N2.** `transferFromBeforeRelease` xóa mọi dòng `budget_commitment_months` rồi mới `UPDATE … SET released_minor = 0` trên chính các dòng đó, nên lệnh sau không đổi dòng nào. Bản `dev` **giữ** dòng và chỉ đưa về 0. `PROGRESS-D6-GOP-DEV.md` ghi _không thiếu gì_ nhưng không nêu khác biệt này. Bản `int/d6` hợp với lịch sử hơn, vì hồi đó chưa có lát tháng.
- **N3.** README của `ai-assist` không nhắc `creditPaper`. `FE-HANDOFF.md` không nói `CREDIT_NOTE` nay còn xuất hiện ở `unitPriceOriginal`, `deductibleTax`, `nonDeductibleTax`. Enum không đổi nên không vỡ hợp đồng.
- **N4.** Test chỉ có ca 202 ký tự, thiếu ca biên đúng 200 được nhận. Tên tiếng Hàn trên khoảng 66 đến 100 âm tiết bị từ chối dù hiển thị dưới 200 ký tự, đúng giới hạn cột.

## 2. Sổ tệp

**Diff 1 (`53900c9be..2f17869ad`), `src/` và `test/`**

| Tệp                                                                                       | Mức đọc                                            |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `database-role-judgement.ts`, `budgets.extension-points.ts`, `department-software.dto.ts` | đọc hết phần đổi                                   |
| `department-software-proposals.http-spec.ts`                                              | đọc hết phần đổi                                   |
| `pol-gen`, `pol-mf1`, `pol-mf4`, `pol-saas` (`.types.ts`)                                 | đọc một phần; so bằng script với `Docs` `61777e72` |

**Diff 2 (`65c3a20f7..a6f36a5e6`), mã `src/`**

| Tệp                                                                                                                                                                                                                                                                                                                              | Mức đọc          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `ai-assist.messages.ts`, `README.md`, `ceiling-document-reading.service.ts`, `ceiling-document.controller.ts`, `ceiling-span.policy.ts`                                                                                                                                                                                          | đọc hết phần đổi |
| `analysis-invocation.service.ts`, `analysis-postcheck.policy.ts`, `analysis-tool-assertion.policy.ts`, `analysis-instruction.policy.ts`, `analysis-tool-names.policy.ts`, `text-fold.policy.ts`                                                                                                                                  | đọc hết phần đổi |
| `invoice-description-evidence.policy.ts`, `invoice-tax-repair.policy.ts`, `invoice-repair.types.ts`                                                                                                                                                                                                                              | đọc hết phần đổi |
| `invoice-money-role.policy.ts`, `invoice-number.policy.ts`, `invoice-reading-run.service.ts`, `invoice-reading.service.ts`, `invoice-reading.types.ts`, `invoice-span.policy.ts`, `invoice-prefill.policy.ts`, `invoice-prefill.service.ts`, `invoice-repair.policy.ts`, `invoice-sign.policy.ts`, `invoice-structure.policy.ts` | đọc hết tệp      |

**Diff 2, test**

| Tệp                                                                                                                                                                                                                    | Mức đọc                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `invoice-b1-vd`, `invoice-b2-vd`, `invoice-b3-vd`, `invoice-money-role`, `invoice-reading.service`, `invoice-prefill-vd`, `invoice-repair-guards`, `invoice-number-style`, `invoice-description-evidence` (`.spec.ts`) | đọc hết phần đổi       |
| `ceiling-span`, `analysis-invocation.service`, `analysis-postcheck-g3` (`.spec.ts`)                                                                                                                                    | đọc hết phần đổi       |
| `ceiling-document-reading.service.spec.ts`, `analysis-instruction.policy.spec.ts`                                                                                                                                      | đọc một phần (gần hết) |
| `invoice-sign-r3-speed.policy.spec.ts`                                                                                                                                                                                 | đọc một phần           |
| `invoice-sign`, `invoice-sign-r1`, `-r2`, `-r2-twins`, `-r3-amounts`, `-r3-unclean`, `-r4-converted`, `-r4-marks`, `-r5-words`, `-r6`, `invoice-structure` (`.policy.spec.ts`)                                         | **chưa đọc**, chỉ chạy |
| `test/fixtures/ai-inv-90/vd.json`                                                                                                                                                                                      | **chưa đọc**, chỉ chạy |

Năm tệp integration có xung đột: đọc hết phần xung đột và phần khác với `dev`; thân tệp còn lại đọc một phần.

## 3. Đã thử mà không ra lỗi

**A. Xung đột ngữ nghĩa**

- `sellerName` nằm trong schema dạng tùy chọn và đi qua lưu, `fieldsOf`, `retarget`. `creditPaper`, `signConflict`, `repairs` bị xóa trước khi kiểm schema chặt và được gắn lại khi `retarget`.
- Bản ghi cũ không có `sellerName` vẫn đọc được. Lượt lỗi trả `emptyInvoice()`, không có tên hãng nên không có cờ.
- Số âm `VERIFIED` của luật 5 không làm vỡ ảnh chụp đối soát, vì số tiền ở đó là chuỗi tự do.
- `unitPriceBlank` còn nguyên và đúng với hóa đơn thường.

**B. Test**

- So hai cha: `test/` của bản gộp chỉ khác `int/d6` đúng một tệp là `vd.json`. Lấy từng dòng `dev` thêm ở các tệp hai bên cùng sửa thì chỉ thiếu các dòng `h.complete(...)` và hàm `k2MonthsInCurrentYear`, đều được thay có chủ đích. Hai hàm `k2Months…` có thân tương đương.
- Tìm theo mẫu không thấy test nào gọi route nộp hoặc xem trước hóa đơn cũ, hay `/complete` của tác vụ cấp quyền.
- Chạy **trọn** unit với đồng hồ giả (1.295 bộ, 14.138 test):

| Giờ UTC giả      | Ý nghĩa                | Kết quả                                                                               |
| ---------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| 2027-01-01 03:00 | hôm nay                | xanh                                                                                  |
| 2026-12-31 18:00 | Việt Nam đã sang 01/01 | 1.294 bộ xanh; 1 bộ lỗi đọc tệp `UNKNOWN … open` của Windows, chạy lại riêng 8/8 xanh |
| 2027-01-31 10:00 | cuối tháng             | xanh                                                                                  |
| 2027-12-31 16:30 | cuối năm               | xanh                                                                                  |
| 2028-02-29 10:00 | năm nhuận              | xanh                                                                                  |

- HTTP của ba nhóm liên quan: 175/175 xanh ở 2027-01-01 03:00 và 2027-12-31 17:30 UTC.
- **Không tìm được ngày nào làm đỏ** ở unit và HTTP đã chạy. `request-amount-term` và `transfer-grace-sweep-ledger`: suy luận tay cho 01/01, 17 đến 31/12 thì đúng, chưa chạy.

**C. Tin dọn cuối**

- `searchKey(name).length <= 200` đủ chặn lỗi cột này: số đơn vị UTF-16 luôn lớn hơn hoặc bằng số ký tự PostgreSQL đếm, và nơi ghi dùng đúng cùng hàm. `vendorName`, `homepageUrl`, `referenceUrl`, `dataLocation` đều có giới hạn bằng cột. Các bảng danh mục khác lưu khóa chuẩn hóa dạng `TEXT` nên không gặp lỗi này.
- `year_start_seat_holds`: `src` chỉ có `createMany` và `findMany`. Không khóa dòng, upsert, sửa hay xóa. Trigger vốn đã chặn sửa, xóa. Bước deploy có `ops:db-roles reconcile`.
- Chính sách 1.11: 139/139 đoạn của mã có trong nguồn. Phía ngược lại, 8 dòng đánh số của nguồn không có trong mã; xem nội dung thì đều là ghi chú biên soạn, không phải quy định.

**D. Hợp đồng API**

- Chạy `scripts/dev/export-openapi.ts` ra tệp ngoài repo: **giống từng byte** với `openapi.json` đã commit.
- `details.year` của `BUDGET.CYCLE_YEAR_PAST` khớp với chỗ khác. Câu mới của `AI.RATE_LIMITED` bao cả hai câu gốc.

**E. Bảo mật**

- Thử khoảng 55 mẫu ký tự × nhiều đuôi cho `mapInvoice` và `verifyCeilingSpans`, 27 mẫu cho `withoutInstructions` (2.000 ký tự). Chỉ F1 là nặng. `mapInvoice` xấu nhất đo khi máy rảnh là 438 ms, trong giới hạn 1 giây của SPEC.
- `creditPaper` và `repairs` không lộ ra API.

## 4. Chưa kiểm

- Không chạy integration, e2e, flows (cần PostgreSQL); không xem CI hay nightly của `a6f36a5e6`. Kết luận về ngày chạy của nhóm này chỉ là đọc mã.
- Không chạy typecheck, lint, và không chạy đột biến nào.
- Mười một tệp test luật dấu và cấu trúc cùng `vd.json` chưa đọc, nên **chưa** đối chiếu từng mã VD, MUT của SPEC-INV-90 với test.
- Chưa chấm độ đúng của AI, không gọi AI thật.
- `ARCHITECTURE.md` và `docs/rules/*` chỉ tra theo điểm, không đọc trọn.
- Tôi có ghi vài tệp tạm trong thư mục scratchpad dùng chung của phiên (`a.txt`, `c.txt`, `h.txt`, `dev.txt`, `d6.txt`, `probe.ts`, `openapi.json`, `openapi.head.json`…). Nếu bạn có tệp trùng tên ở đó thì nó đã bị ghi đè.
