# Phản biện Opus đối kháng (D18-F) — Gói sửa AI, Gói 1 — 18/12/2026 — NGUYÊN VĂN

> Subagent Opus, chỉ đọc qua `git show`/`git diff` trên BE `5eb9fd011` (base `0bdd1be5f`) và AI-module `2622e5d`. Lưu nguyên văn; phần kiểm lại của điều phối ở `REVIEW-AI-FIX-G1-2026-12-18.md`.

## Phản biện đối kháng D18-F: gói AI-fix G1, BE `5eb9fd011` (base `0bdd1be5f`), AI-module `2622e5d`

Chỉ đọc qua `git show`/`git diff` trên đúng SHA, không sửa gì. Tôi chạy 2 script node ở scratchpad, chép lại đúng regex của code, để tái hiện mục 1, 2, 3 và 5. Kết quả chạy được trích trong từng mục.

Kết luận gọn: có 6 điểm Required (1–6), trong đó 1, 2, 3 vi phạm thẳng cổng "0 VERIFIED sai" / "0 quan hệ sai". Mục 6 là quy trình: CI, nightly và MUT chưa chạy trên SHA cuối.

---

### Các lỗi tìm thấy

**1. Required, tin cậy cao. Số hóa đơn: VERIFIED với giá trị sai khi nhãn viết dấu kiểu cũ "hoá"**

- Chỗ: `src/modules/ai-assist/invoice-reading/invoice-description-evidence.policy.ts:81` (`INVOICE_NUMBER_PREFIX`).
- Vi phạm: SPEC §4.1 bước 2 (các nhãn ghi ở dạng bỏ dấu `so hoa don`, `hoa don so`, nghĩa là so sau khi chuẩn hóa `stripMarks(fold())`). Bước 1 có chuẩn hóa, bước 2 lại so trên chuỗi thô với lớp dấu cứng `h[óòỏõọo]a`, nên không khớp "hoá" (dấu đặt trên chữ a).
- Đã tái hiện:
  - `Số hoá đơn: 0000123` → `VERIFIED`, value `"hoá đơn: 0000123"`. Chỉ nhánh `số` trơn ăn được chữ "Số".
  - `Hoá đơn số: 0000123` → `VERIFIED`, giữ nguyên cả nhãn.
- Kiểu viết "Hoá đơn" rất phổ biến trên hóa đơn điện tử. Vi phạm cổng Hóa đơn (b).
- Cùng gốc, nhưng là khe hở của SPEC: hóa đơn song ngữ `Số (No.): 0000123` → `"(No.): 0000123"` và `Số HĐ: 0000123` → `"HĐ: 0000123"`, cả hai `VERIFIED`.
- Coder không ghi GAP cho ca nào.

**2. Required, tin cậy cao. Dò phủ định bằng từ đã bỏ dấu, nên trùng nghĩa với từ thường (§5.1 bước 5, `D18-Q`)**

- Chỗ: `src/modules/ai-assist/decision-analysis-model/analysis-postcheck.policy.ts:33` (`NEGATION_MARKER`), áp lên chuỗi `stripMarks(fold())`.
- Sau khi bỏ dấu, nhiều từ thường thành dấu phủ định. Đã tái hiện, đều ra `neg=true`:
  - "chứa" → `chua`
  - "không gian" → `khong`
  - "tối thiểu" → `thieu`
  - "nó" / "nợ" / "nỗ lực" → `no`
  - "nốt" → `not`
  - "chàng" → `chang`
- Ca hỏng cụ thể:
  - `reason` "Thư mục Figma của phòng chứa toàn bộ thiết kế", model trả `CONTRADICTS` với quote là cả câu → **giữ `CONTRADICTS` sai**. Vi phạm cổng Phân tích (d).
  - `CONSISTENT` với quote "…thiết kế không gian trưng bày bằng Figma" → bị hạ `SILENT`, làm giảm recall (cổng c).
- Đây là SPEC viết theo đúng chữ nhưng có lỗi. Coder không ghi GAP. Cần Owner chọn cách làm, ví dụ so phủ định trên chuỗi `fold` còn giữ dấu (`chưa`, `không`, `chẳng`, `thiếu`), và chỉ chấp nhận dạng không dấu khi cả câu không có dấu.

**3. Required, tin cậy trung bình–cao. Không nhận dấu nháy cong `’`**

- Chỗ: cùng `analysis-postcheck.policy.ts:33`.
- `fold` không đổi `’` thành `'`, nên `don’t` / `doesn’t` / `haven’t` không được coi là phủ định (đã tái hiện: `"I don’t use Figma"` → `neg=false`).
- Ca hỏng: model trả `CONSISTENT` với quote "I don’t use Figma" → **giữ `CONSISTENT` sai** (cổng d).
- Bàn phím iOS và macOS gõ ra `’` theo mặc định.

**4. Required, tin cậy trung bình–cao. Câu hỏi lại được tự nâng lên `CONSISTENT` (hồi quy so với trước)**

- Chỗ: `src/modules/ai-assist/decision-analysis-model/analysis-tool-assertion.policy.ts:27`.
- `CLAUSE_SPLIT` tách luôn ở `?`, nên điều kiện `clause.endsWith('?')` không bao giờ đúng nữa (code chết). Code cũ bỏ qua câu hỏi; code mới thì không.
- Ca hỏng: fact `SAME_GROUP_HELD` "Canva", `reason` "Em đang dùng Canva à?":
  - mệnh đề tách ra là "Em đang dùng Canva à";
  - `following` = "à", không bị chặn;
  - bước 5 không thấy từ phủ định;
  - kết quả `CONSISTENT` sai.
- Test cũ "Em đã dùng Canva chưa?" vẫn xanh chỉ vì câu có chữ "chưa". SPEC §5.1 bước 6 lấy ranh giới mệnh đề theo bước 5, mà bước 5 không có `?`.

**5. Required, tin cậy cao. Đường prefill chặn tiền khi `signConflict` trong production không có test bảo vệ (§4.2, 6b)**

- Chỗ:
  - `src/modules/ai-assist/invoice-reading/invoice-reading.service.ts:133`: chỉ có đối số `signConflictOf(row)` chặn được prefill.
  - `fieldsOf` (`invoice-reading.types.ts:90`) xóa `signConflict`, nên nhánh `input.result.signConflict` ở `prefill/invoice-prefill.policy.ts:331` không bao giờ chạy tới trong production.
- Test VD-5 / VD-5d (`invoice-b2-vd.policy.spec.ts`) truyền thẳng kết quả `mapInvoice` vào `buildInvoicePrefill`, nên chỉ đi qua nhánh không chạy tới đó.
- Đột biến: bỏ đối số thứ 5 ở dòng 133 thì mọi test vẫn xanh, nhưng prefill sẽ lại điền `netAmount` / thuế (suy từ `total − tax`) khi có xung đột dấu.
- Không có test I hay U nào cho chuỗi: lưu `fields.signConflict` → đọc lại → không có `netAmount`. Đây là đường tiền.

**6. Required, quy trình (dòng CI/MUT của checklist 16 dòng).** Theo chính GAP-5 trong PROGRESS: CI và nightly chưa chạy cho `5eb9fd011`, log MUT-8 (`50272644886`) và MUT-12 (`50272661105`) chưa được đọc. Vì vậy chưa biết VD-16 / VD-19 có thật sự đỏ khi bị đột biến hay không. Chưa đủ điều kiện kết luận "Đạt".

**7. Optional, tin cậy cao. Luật ngoặc của dấu âm rộng hơn SPEC (§4.2)**

- Chỗ: `src/modules/ai-assist/invoice-reading/invoice-money-role.policy.ts:14-15`.
- SPEC: số nằm trong ngoặc "không chứa chữ". Code lại bỏ qua `vnd` / `vnđ` / `đ` bên trong ngoặc.
- Đã tái hiện: `Phí dịch vụ: 50 USD (1.250.000 VND)` với span `1.250.000` → coi là âm → `value null`, `signConflict`, prefill bị chặn.
- Cũng dương tính giả (đã tái hiện):
  - dòng kẻ `----------\n2.000.000`: dấu `-` đứng trước dấu `-`, không phải chữ/số;
  - cột ngăn bằng `-`, ví dụ `Gói A - 5 - 100.000`.
- Lệch về phía an toàn (không tạo `VERIFIED` sai), nhưng làm mất prefill.

**8. Optional, cần Owner biết. Hóa đơn có dòng khuyến mãi trùng số tiền mất toàn bộ prefill**

- Chỗ: test `invoice-number-style.spec.ts:155` đã đổi kỳ vọng `lines[0].amount` từ `VERIFIED 3245000` sang `NEEDS_CHECK null`.
- Ca thật: hóa đơn ChatGPT Business có dòng "free 1 month" bằng `-3,245,000` → `subtotal` / `amount` thành null, không prefill `netAmount` / thuế.
- Đúng chữ VD-5b và đã ghi ở GAP-4, nhưng đây là hồi quy trên hóa đơn thật mà Owner nên biết trước khi merge.

**9. Optional, tin cậy trung bình. "Năm" bị lấy từ số văn bản (§6.1)**

- Chỗ: `ceiling-span.policy.ts:76` (`STANDALONE_YEAR_RE`) khớp `2027` nằm trong `Số: 05/2027/QĐ-HĐQT`, trong khi SPEC chỉ tính token `20xx` đứng riêng.
- Ca hỏng: văn bản không có từ neo, năm duy nhất ngoài cụm ngày nằm trong số văn bản → model trả `year 2027` được `VERIFIED`. Theo SPEC phải là `NEEDS_CHECK`.
- Phụ: `SIGN_HEAD_RE` (dòng 78) không nhận `TP. Hồ Chí Minh, ngày …` vì có dấu `.`. Lệch về phía an toàn.

**10. Optional.**

- `invoice-reading-run.service.ts:296`: đọc lại `mode()` có thể ném lỗi DB. Khi đó cả lượt một (đã gọi provider thành công) bị bỏ, lượt đọc thành `FAILED`.
- `analysis-invocation.service.ts:150`: sweep Trần chạy chung transaction với sweep Phân tích. Phần Phân tích lỗi thì sweep Trần cũng bị rollback lặp lại mỗi 30 s.

**11. Optional, test yếu.**

- VD-12: chưa assert "việc đọc quay lại `PENDING`, không có `NOT_READABLE`".
- VD-10: chưa assert giá trị lưu đúng là của lượt một.
- §4.4: không có test cho (a) lượt hai lỗi provider → breaker được ghi đúng loại + lượt một vẫn `COMPLETED`; (b) chọn được lượt hai; (c) OCR / token lấy theo lượt được chọn.
- `analysis-postcheck.policy.spec.ts`: ca 'alias in quote' và 'Gói Professional hiện tại không đủ' bị đổi **input** để giữ nguyên kết quả cũ, không phải đổi kỳ vọng. Hành vi mới với input gốc không còn được test. GAP-4 chỉ nói "đổi kỳ vọng".

**12. Nit.**

- `decision-analysis/analysis-tool-names.policy.ts:127` thêm bỏ tiền tố `Phòng có|Phong co|Department has` cho `toolNamesOf`. Ngoài danh sách tệp của PLAN B7, không có GAP. Nhãn production (`modelToolLabel`) không bao giờ có tiền tố này; chỉ fixture VD-20 cần.
- `openapi.json` của POST kiểm Trần thêm `providerMode` vào `required`. Chỉ ở phía response nên vẫn coi là thêm, không phá.

### Đối chiếu GAP-1..5 của PROGRESS

Không GAP nào che lệch SPEC về tiền, quyền hay thu hồi. Nhưng các mục 1, 2, 3, 4, 9 và phần tiền tố ở mục 12 lẽ ra phải có GAP mà không có.

---

### Các điều SPEC đã soát, không thấy lỗi

- §4.2: đủ danh sách ô tiền; `value null` + `signConflict` chỉ nằm nội bộ (bị xóa ở `fieldsOf`, DTO strict, không có trong `openapi`); gạch ngày / `INV-` không bị coi là dấu âm; `signConflict` giữ qua retarget.
- §4.3: điều kiện nhãn tổng, chỉ đúng một dòng thỏa, so bằng `Decimal`, test R5/M-1 dùng nhãn tổng thật.
- §4.4: bảng locale 4 ô đúng thứ tự; mỗi lượt map bằng locale của chính nó; so theo đường dẫn + chỉ số bằng `Decimal`; điều kiện lượt hai thành công; đọc lại công tắc ngay trước lượt hai; OCR / token / độ trễ lấy theo lượt được chọn.
- §4.5: `fileSource` lấy từ bản đọc được chọn, chỉ khi có `rows[].file` khác null; snapshot cũ decode ra null; `AT_CONFIRMATION` trả giá trị đã lưu.
- §4.6: `textSource` bắt buộc ở v2 (kể cả `parsed: null`), v1 giữ nguyên.
- §6.2: một `checkedAt` lấy ở đầu hàm, dùng cho `admit` và mọi đường ghi; so `>=` dưới khóa `FOR UPDATE`, cùng `attachmentId`.
- §6.3: `CLOSED` / `TRIAL` / `DENIED`; `cancelTrial` trong `finally` chỉ khi là `TRIAL`; kết quả muộn của lượt `CLOSED` không đổi trạng thái mạch đang mở hoặc đang thăm dò.
- §6.4: kiểm `isRunning` trước khi ghi PDF ở cả hai nhánh; thua sweep ⟹ 503, không ghi PDF / answer / audit; `finish` + `recordAnswered` + audit chung một transaction; sweep Trần cho mọi người gọi, có đăng ký trong `tick` 30 s của worker.
- §6.5: `providerMode` ghi cùng commit `fb0cf0156` với codec và DTO; bản cũ decode null; bảng `pdfWarnings` đúng.
- §5.1: bước 1–3 (bằng nhau, không phải chứa; có bỏ tiền tố) và bước 7 (`includes` nguyên văn); thứ tự bước; vi phạm ⟹ `SILENT` mà vẫn giữ khóa quan hệ; liên từ ranh giới đủ; `analysis-context-v6`.
- §5.2: thẻ luôn dùng câu mẫu với `byModel: false`; câu D18-S VI/EN đúng.
- §5.3: hàng đợi luân phiên, hàng ưu tiên rỗng thì thử hàng còn lại trong cùng lượt.
- §7 #13: chỉ hết hạn chờ semaphore và timeout tiến trình cha ⟹ 503; lỗi worker tự bắt vẫn 422; test sửa đúng ca.
- §7 #14: xét từng trang kể cả sau khi bộ đệm 12 000 ký tự đầy; `allow_ocr=False` giữ nguyên.
- §3: không migration; `fieldReasonSchema` không thêm giá trị; không import chéo module private (ADR-0019); không có secret / URL Modal.
