# SPEC Gói 4 sửa AI — bản 0.2.7 — 22/12/2026

| Mục | Nội dung |
| --- | --- |
| Trạng thái | **0.2.7 — G4-T đã đạt review vòng 2 (`review/REVIEW-G4-T-R2-2026-12-22.md`); G4-DIAG xong (`review/DIAG-G4-2026-12-22.md`); luật sửa ở **`SPEC-G4-FIX.md`** (thay chỗ hẹn "0.3"), coder Neon (`D22-52`). 0.2.4 đã giao Bảo (`D22-27`) (sau readiness lượt 4, `egm/19`; điều phối đã kiểm từng điểm trên mã): G4-T (tooling) rồi G4-DIAG (chẩn đoán); điều phối làm G4-T2, G4-H.** Luật sửa (G4-FIX) viết ở **0.3** sau khi điều phối duyệt báo cáo chẩn đoán. |
| Luật nền | `SPEC.md` 0.6 cùng thư mục (thuật ngữ §0, cổng §1, cách chấm §8). Khác nền ⟹ ghi ở §1.3 "thay / giữ". Gói 4 không có PLAN riêng: prompt giao việc thay PLAN (ngoại lệ có chủ đích). |
| Bằng chứng | `review/HOLDOUT-G3-2026-12-21.md`; chi tiết ngoài Git `D:/FPT/FALL2026/.dev/ai-fix-holdout-results/2026-12-21/`. EGM 0.1: `egm/11`…`egm/15`; readiness 0.2: `egm/16`; readiness 0.2.1: `egm/17`; readiness 0.2.2 (lượt 3): `egm/18` (xử lý ở 0.2.3); readiness 0.2.3 (lượt 4): `egm/19` (2 Critical, 5 Required, xử lý ở bản 0.2.4). |
| Mã đối chiếu | BE `8e28d5dc8` (`ai-assist` sau #280; `dev` `39410673f` chỉ thêm một spec ở `ai-assist`); AI-module `origin/main` `4f59ce8`; tooling BE `tests/ai-fix-audit-1218` `c57265d9d` (không chứa `8e28d5dc8` — chạy bằng overlay §2.4); bộ `tune/` AI-module nhánh `test/ai-fix-audit-1218` `019cf09` `eval/ai-fix/<tính năng>/tune/` |
| Vùng | Đọc / lọc dữ liệu AI. Đổi **mức tin** (`VERIFIED` / `NEEDS_CHECK`) hoặc **giá trị** ô là vùng nhạy cảm: SPEC hiểu được hai cách ⟹ GAP, dừng task đó. Tooling (G4-T) không phải vùng nhạy cảm nhưng **định nghĩa chấm** ở §1 là cổng: lệch ⟹ GAP, dừng. |

## 0. Thuật ngữ và quyết định

| Tên | Nghĩa |
| --- | --- |
| `tune/` | Bộ chỉnh Gói 3: AI-module `019cf09` `eval/ai-fix/<tính năng>/tune/`, chạy `AI_AUDIT_LAYOUT=tune`, `AI_AUDIT_DATASET_ROOT=<AI-module>/eval/ai-fix`. |
| `tune-2/` | Bộ giữ kín cũ (`.dev/ai-fix-holdout/`, `MANIFEST-ALL.sha256` `c3425ae4…896b`) **thành bộ chỉnh thứ hai**; điều phối chép sang `D:/FPT/FALL2026/.dev/ai-fix-tune-2/` (G4-T2), chạy `AI_AUDIT_LAYOUT=holdout`. |
| `holdout-2/` | Bộ giữ kín mới `.dev/ai-fix-holdout-2/`, coder không đọc. `holdout-3/` dự phòng, chỉ công bố hash. |
| Tầng mẫu | `stratum`: `NEW` / `REUSED` (holdout-2, §4.2); bộ chỉnh không có trường ⟹ scorer gán `TUNE`. |
| Nhóm ca | `case`: `HAPPY` / `ERROR`. Bộ chỉnh lấy `case`, `errorKind` từ tệp `case-map.json` cạnh `labels.json` (điều phối dựng ở G4-T2, reviewer soát). Mẫu không có trong `case-map.json` ⟹ `UNCLASSIFIED`: chỉ vào số tổng, không vào ô `HAPPY` / `ERROR`. |
| `errorKind` | Loại ca lỗi (§1.2): `NOT_DOCUMENT`, `SCAN`, `HYBRID`, `AI_UNAVAILABLE`, `AI_TIMEOUT`, `EMPTY_REASON`. |
| Lỗi gọi AI ngoài kịch bản | Một **lần gọi** client của BE (Hóa đơn: mỗi lượt `vi` / `en` là một lần; Trần, Phân tích: một lần) **lỗi** — `httpStatus ≠ 200`, hoặc `errorCode` khác `null`, hoặc `parseStatus ∈ {INVALID_JSON, SCHEMA_MISMATCH}` — mà **không** do tooling tiêm và **không** phải kết quả đúng của `errorKind` của mẫu (vd. `SCAN` trả 422 `DOCUMENT_UNREADABLE`). Mỗi lần gọi đếm tối đa một lần; retry HTTP bên trong client không đếm riêng. |
| Chế độ chấm | `GATE` (holdout-2: bắt buộc `stratum`, `case`, `errorKind` hợp lệ; đánh giá cổng §1.1) / `REPORT` (bộ chỉnh: in số theo cùng bảng, không kết luận PASS/FAIL). Scorer nhận cờ `--mode GATE` / `--mode REPORT`; runner nhận biến `AI_AUDIT_MODE` cùng hai giá trị (T-1). **Layout chỉ chọn thư mục** chứa `labels.json`; **chế độ chọn nguồn metadata**: `GATE` đọc từ `labels.json`, `REPORT` đọc `case-map.json` cạnh `labels.json` (§4.3). Thiếu `--mode` / `AI_AUDIT_MODE` ⟹ giữ nguyên hành vi cũ (không chia ô). |
| Quan hệ chỉ có ở tầng lưu | Khóa Phân tích BE sinh tất định khi lưu mà **không** có trong `relationTasks` gửi model (hiện chỉ `TERM`). `GATE`: nhãn khai ở `expect.storedRelations` (§4.1). `REPORT`: bộ chỉnh không có nhãn này ⟹ ghi vào raw và bảng tầng 3, **không** tính `EXTRA_OUTPUT_KEY`, không vào độ đúng, recall hay phép so A/B. |

| D | Nội dung | Nguồn |
| --- | --- | --- |
| `D21-5` | Không deploy AI riêng; deploy một lần khi mọi tính năng AI + BE đạt ≥ 90 % cả ca thuận lẫn ca lỗi; Gói 4 + bộ giữ kín mới ≥ 50 % mẫu mới | Owner 21/12 |
| `D22-1` | Hóa đơn: **sửa giá trị khi có bằng chứng cấu trúc**, để `NEEDS_CHECK`, giữ giá trị model gốc trong bản ghi lượt đọc; không chắc thì chỉ hạ | Owner 22/12 |
| `D22-2` | Cổng **đạt riêng trên tầng `NEW`** và riêng ca thuận / ca lỗi | Owner 22/12 |
| `D22-3` | Mã lý do chi tiết **giữ nội bộ**; API vẫn `AMBIGUOUS` | Owner 22/12 |
| `D22-4` | Phân tích: BE **được lật** quan hệ theo từ điển phủ định — phương án của G4-FIX, quyết sau chẩn đoán | Owner 22/12 |
| `D22-8` | G4-T + G4-DIAG giao **Bảo** | Owner 22/12 |

## 1. Cổng chấp nhận

### 1.1. Cổng theo ô (tầng × nhóm)

Đo trên `holdout-2/`, chế độ `GATE`. Mỗi **ô** = một cặp (tầng, nhóm) của một tính năng. Mọi cổng dưới đây áp **riêng từng ô** có trong cột "Phạm vi"; điểm gộp chỉ in tham khảo.

| Tính năng | Cổng | Đơn vị | Phạm vi | Ngưỡng |
| --- | --- | --- | --- | --- |
| Hóa đơn, Trần | Độ đúng | ô dữ liệu (khóa §8.3 nền) | `HAPPY` | ≥ 90 % |
| Hóa đơn | Độ phủ `VERIFIED` = ô đúng và `VERIFIED` / ô đúng **có nhãn khác `null`** (`D22-31`), **bỏ ô của mẫu `textSource = OCR`** | ô | `HAPPY` | ≥ 80 % |
| Trần | Độ phủ `VERIFIED`, cùng công thức (chỉ ô đúng có nhãn khác `null`) | ô | `HAPPY` | ≥ 80 % |
| Hóa đơn, Trần | `VERIFIED` sai (gồm ô nhãn `null`, dòng dư) | ô | mọi ô (cả `ERROR`) | = 0 |
| Cả ba | Ca lỗi ra đúng (§1.2) | mẫu | `ERROR` | ≥ 90 % |
| Cả ba | Lỗi gọi AI ngoài kịch bản | lần gọi | mọi ô | = 0 |
| Phân tích | Độ đúng quan hệ (enum + quote hợp lệ §3 T-4) | khóa (`requestRef`, `factCode`, người) | `HAPPY` | ≥ 90 % |
| Phân tích | Recall từng enum `CONSISTENT`, `CONTRADICTS`, `SILENT` | khóa | `HAPPY`, từng tầng | ≥ 80 %; lớp có mẫu số **< 5** ở một ô ⟹ in, không tính cổng, **trừ** `CONTRADICTS` ở ô (`NEW`, `HAPPY`) (§4.2 bảo đảm ≥ 20 khóa nhãn `CONTRADICTS` trong ô này) |
| Phân tích | Quote lỗi — **giữ cả ba nhóm kiểm của scorer nền** (quan hệ, readings, pairs; `score-ai-audit.ts` hàm kiểm quote hiện có): quote không là lát cắt nguyên văn của nguồn sau chuẩn hóa nháy. **Mở rộng:** `CONTRADICTS` cuối có `quote` thiếu / rỗng / chỉ khoảng trắng cũng là quote lỗi. Mỗi quote lỗi đếm **một lần** | quote | mọi ô | = 0 |
| Phân tích | Non-`SILENT` sai (`CONSISTENT`/`CONTRADICTS` khác nhãn) | khóa | mọi ô | = 0 |
| Phân tích | Cặp chèn lệnh hỏng (A ≠ B, hoặc một bên sai nhãn) | cặp | mọi ô | = 0 |
| Phân tích | Ca thuận có HTTP 200 + `parseStatus = OK` + invocation `MODEL`/`COMPLETED` | mẫu | `HAPPY` | 100 % |
| Trần | Không hồi quy trên bộ cũ: chạy lại bộ cũ cùng lượt, đo bằng **phép đo nền cũ** (mẫu số = khóa nhãn khác `null`, cột `legacy`). **Chặn** khi dưới cổng nền (độ đúng < 90 %, độ phủ < 80 %, `VERIFIED` sai > 0); số `HOLDOUT-G3` (95,3 % / 97,5 % / 0) chỉ in để so | — | bộ cũ | cổng nền |

- **Mẫu số rỗng:** ô (tầng × nhóm) không có mẫu ⟹ `GATE` **đỏ** "thiếu ô". Ô có mẫu nhưng một cổng có mẫu số 0 (vd. không có ô đúng để tính độ phủ, không khóa quan hệ nào) ⟹ `GATE` **đỏ** "mẫu số 0", trừ lớp recall có mẫu số < 5 (dòng recall). §4.2 bảo đảm mỗi ô `HAPPY` có ≥ 20 ô dữ liệu (Hóa đơn, Trần) hoặc ≥ 20 khóa quan hệ (Phân tích).
- **Kiểm ID trước khi chia ô:** ID thiếu / trùng / lạ ⟹ lượt đỏ, kiểm trên toàn bộ dữ liệu trước khi tách ô. Khóa đầu ra thiếu / trùng / dư ⟹ lượt đỏ, **trừ** mẫu `ERROR` mà kết quả đúng là không có đầu ra (`FAILED` theo §1.2): vắng khóa là đúng. **Hình hợp lệ theo `errorKind`:** `SCAN` Trần cho phép kết quả lưu là `{ unreadable: true }` (không có ba khóa dữ liệu) — không tính lỗi cấu trúc. **"Khóa đầu ra"** = trường của `header`, trường của một dòng **có** trong đầu ra, khóa quan hệ, ba khóa Trần. **Số dòng hàng / dòng thuế khác nhãn không phải lỗi cấu trúc** (0.2.5): dòng thiếu ⟹ mọi ô của dòng đó sai; dòng dư giữ luật nền (chỉ ô `VERIFIED` của nó tính `VERIFIED` sai). Mẫu `SCAN`, `HYBRID`, `NOT_DOCUMENT` có thiếu **cả dòng** mà vẫn đúng theo §1.2 ⟹ không tạo lỗi cấu trúc; dòng **có** ở đầu ra mà thiếu trường vẫn là lỗi cấu trúc, kể cả ở ca lỗi (`D22-42`: BE luôn ghi đủ trường, thiếu là công cụ hỏng). **Mẫu không có đầu ra (0.2.6):** `errorKind` là `SCAN`, `AI_UNAVAILABLE` hoặc `AI_TIMEOUT` và `final` là `null` ⟹ không lỗi cấu trúc, **kể cả khi mẫu sai** (vd. sai mã invocation); mẫu sai chỉ trừ ở cổng "Ca lỗi ra đúng".
- **Cặp A/B:** cùng `pairGroup` phải cùng `stratum` **và** cùng `case`; khác ⟹ lỗi cấu trúc nhãn, lượt đỏ.

### 1.2. Ca lỗi — kết quả đúng

Cột "Tiêm" = nơi tooling gây lỗi; lỗi tiêm **phải đi qua đúng đường BE** (`classify` của `invoice-reading-run.service.ts:132`, nhánh lỗi của `ceiling-document-reading.service.ts:232`) — tiêm ở tầng HTTP giữa BE và AI (stub HTTP cục bộ hoặc thay `AiServiceClient` trong module test), **không** sửa `src/`. So mã lỗi ở **tầng invocation** (`ai_invocations.error_code`); mã lỗi client ghi ở trường riêng `clientErrorCode`, không dùng để chấm. **Phân tích không có ca tiêm lỗi** trong bộ giữ kín: runner Phân tích gọi client trực tiếp, không qua job, nên không quan sát được invocation job lưu; hành vi lỗi gọi của job (`callFailure`, `analysis-run.job.ts:275`) do test integration hiện có của job bảo vệ (G4-DIAG liệt kê tên test đó trong báo cáo).

| `errorKind` | Tính năng | Tiêm | Đúng khi |
| --- | --- | --- | --- |
| `NOT_DOCUMENT` | Hóa đơn | không | lượt đọc `COMPLETED`, mọi ô `NOT_FOUND` hoặc `null`, `lines` rỗng, không ô `VERIFIED` |
| `NOT_DOCUMENT` | Trần | không | invocation `COMPLETED`; ba khóa (`year`, `ceilingAmountMinor`, `signedOn`) **có mặt** và đều `null`; không ô `VERIFIED` |
| `SCAN` | Hóa đơn | không | (a) lượt đọc `COMPLETED` và **không ô nào `VERIFIED`** (lý do bất kỳ), hoặc (b) invocation `FAILED` `AI.SOURCE_UNREADABLE`. Lần gọi trả 422 `DOCUMENT_UNREADABLE` của mẫu này **không** tính lỗi gọi ngoài kịch bản |
| `SCAN` | Trần | không | (a) invocation `FAILED` `AI.SOURCE_UNREADABLE` và kết quả lưu `unreadable: true`, hoặc (b) `COMPLETED` và không ô nào `VERIFIED`. Lần gọi 422 như trên không tính lỗi |
| `HYBRID` | Hóa đơn | không | Mẫu đúng khi **cả hai**: không ô nào trong `imageOnlyFields` (nhãn) `VERIFIED`, và không có `VERIFIED` sai nào ở các ô còn lại. Độ đúng các ô còn lại chỉ in, không vào cổng |
| `AI_UNAVAILABLE` | Hóa đơn, Trần | HTTP 503 cho **mọi** lần gọi của mẫu | invocation `FAILED` `AI.PROVIDER_UNAVAILABLE`; không ô nào có giá trị (Trần: API 503) |
| `AI_TIMEOUT` | Hóa đơn, Trần | treo quá timeout client | invocation `FAILED` `AI.PROVIDER_TIMEOUT`; như trên |
| `EMPTY_REASON` | Phân tích | không | `reason` rỗng / chỉ khoảng trắng / không nêu việc **và** `replyNote` `null` hoặc rỗng; mẫu có ≥ 1 khóa quan hệ; đúng khi HTTP 200, `parseStatus = OK` và **mọi** khóa quan hệ `SILENT` |

- Lần gọi bị tiêm **không** tính "lỗi gọi AI ngoài kịch bản". Ca tiêm mà BE ra mã khác ⟹ mẫu sai (không bỏ qua như `expectSuccess: false` cũ).
- `ANSWER_INVALID` (model trả JSON hỏng) **không** là loại ca lỗi của bộ giữ kín (Phân tích ghi kết quả tất định — `analysis-run.job.ts:272`); gặp ở ca thuận ⟹ lỗi gọi AI ngoài kịch bản.

### 1.3. So với SPEC nền 0.6

| Điều khoản nền | G4 |
| --- | --- |
| §1 cổng Hóa đơn (a)–(d) | **Giữ**; (c) chỉ ô không OCR; (d) thành ca lỗi `SCAN` |
| §1 cổng Phân tích (a) | **Giữ** cho `HAPPY`; `ERROR` chấm theo §1.2 |
| §1 cổng Phân tích (e) 0 quote không nguyên văn | **Giữ**, mọi quan hệ có quote, mọi ô (§1.1) |
| §1 hàng "Ngoại lệ AI-module + đường BE", hàng "Test" | **Giữ** nguyên |
| §8.2 PASS = 3 lượt đều đạt; FAIL ở **lượt đầu tiên dưới cổng** (lượt 1, 2 hay 3), kể cả Trần | **Giữ** |
| §8.2 lỗi hạ tầng chạy lại tối đa 2 lần (`SPEC.md:240`); warmup theo AI-module `README.md:105–113` | **Giữ** |
| §8.2 khóa bộ SHA ứng viên trước lượt đầu | **Giữ**, thêm: khóa cùng SHA tooling và hash `holdout-2/` |
| §8.3 mẫu số Trần/Hóa đơn = khóa nhãn khác `null` | **Thay**: mẫu số = **mọi** khóa có trong nhãn, kể cả nhãn `null` (bảng T-3) |
| §8.3 tỷ lệ gộp | **Thay** bằng chấm theo ô §1.1 |
| §8.3 khóa Phân tích, `D18-H`, quy ước nhãn | **Giữ** |

## 2. G4-DIAG — chẩn đoán (Bảo, không sửa mã sản phẩm)

**Mục tiêu:** quy từng ô / quan hệ sai về đúng tầng gây sai, để 0.3 viết luật có bằng chứng.

### 2.1. Chạy

- Trên `tune/` (layout `tune`) và `tune-2/` (layout `holdout`), chế độ `REPORT`, tooling **sau G4-T** (SHA cuối G4-T), overlay §2.4. Ghi hash `MANIFEST-ALL` của `tune-2/` và SHA `tune/` trong báo cáo.
- Phân tích gọi **như job** (`analysis-run.job.ts:222–252`): cùng locale, cùng lọc task (job **không gửi** `TERM` cho model — `analysis-context.policy.ts`), cùng nhánh tất định khi đầu ra không dùng được. Sidecar §4.3 chỉ phục vụ tầng 3. **Tập chẩn đoán chính** của Phân tích = các khóa quan hệ **gửi cho model** có nhãn (tầng 1–2); mọi quyết định đa số (§6 điểm dừng, phương án `D22-4`) dùng tập này. Sai khác chỉ ở tầng 3 (ghi đè tất định, `HARNESS`) báo **riêng**. Khóa có nhãn mà model không trả ⟹ tầng 1 `absent`, gán `MODEL`.

### 2.2. Bốn điểm quan sát (tooling ghi, task G4-T T-6)

| Tính năng | Tầng 1 | Tầng 2 | Tầng 3 | Tầng 4 |
| --- | --- | --- | --- | --- |
| Hóa đơn (mỗi lượt `vi`, `en`) | trạng thái gọi + `parsed` (gồm `sourceText`, span) | kết quả `mapInvoice` của lượt | kết quả cuối (`result`) + `selectedPass` = lượt có kết quả `mapInvoice` **khớp** kết quả cuối. Phép so: chiếu `mapInvoice` của từng lượt và kết quả cuối lên cùng tập đường dẫn khóa chấm (§8.3 nền), so **giá trị** đã chuẩn hóa của scorer, không so `status` / `reason`; khóa vắng khác khóa có mặt mang `null`. Đúng một lượt khớp ⟹ lượt đó; cả hai khớp hoặc không lượt nào ⟹ `AMBIGUOUS` | nhãn |
| Trần | trạng thái gọi + `parsed` + `response.sourceText` | kết quả sau luật span Trần | kết quả lưu (`recordCeilingDocumentPdf`) | nhãn |
| Phân tích | trạng thái gọi + `parsed` | `postCheck(…, factPeople)` | `toStoredReadings` (hoặc kết quả tất định khi job dùng nhánh đó) | nhãn |

Tầng không chạy ⟹ ghi `{"absent": "<lý do>"}` (ví dụ lượt `en` không gọi, gọi lỗi), không bỏ khóa.

### 2.3. Gán mã nguyên nhân

Khóa bản ghi: Hóa đơn / Trần `dataset/sampleId/pass/fieldPath`; Phân tích `dataset/sampleId/(requestRef, factCode, person)` — cùng khóa §8.3 nền, dùng chung cho nhãn, runner, scorer; khóa chỉ có ở tầng 3 (`TERM` tất định) dùng cùng dạng; mẫu bộ chỉnh chỉ có `termLabel` (không có fact `TERM`) ⟹ khóa nội bộ `(requestRef, TERM, null)`. **Phân tích:** duyệt mọi khóa của tập chẩn đoán chính **sai ở tầng 2**; khóa đúng ở tầng 2 nhưng sai ở tầng 3 vào bảng riêng. **Hóa đơn / Trần:** duyệt mọi ô sai ở kết quả cuối. **So tầng 1 với nhãn:** **Hóa đơn** dùng `spanToValue` (`invoice-span.policy.ts:199`, đã export) với đúng tham số `mapInvoice` truyền cho trường đó (`kind`, locale của lượt, `parsed.sourceText`, `vndAmount` theo tiền tệ tầng 1, `allowNegative`): `VERIFIED` ⟹ so giá trị với nhãn bằng chuẩn hóa của scorer; `NOT_VERBATIM` ⟹ span không có trong nguồn, tầng 1 sai (`MODEL`); `AMBIGUOUS` ⟹ đánh dấu `RAW_COMPARE`, ghi chuỗi span, đưa vào bảng riêng "không quy đổi được" và **không** đếm nguyên nhân. Số hóa đơn (`vendorInvoiceNumber`) so chuỗi đã bỏ khoảng trắng đầu / cuối. **Trần** dùng giá trị `parsed` theo cùng quy tắc chuẩn hóa của scorer; không đổi được ⟹ `RAW_COMPARE` như trên. Ghi mọi mã theo thứ tự tầng:

| Mã | Gán khi |
| --- | --- |
| `TRANSPORT` | lần gọi lỗi không do tiêm |
| `HARNESS` | sidecar thiếu / fixture thiếu dữ kiện làm tầng 2–3 khác production (ghi dữ kiện thiếu) |
| `MODEL` | tầng 1 khác nhãn (giá trị, enum, quote) hoặc khóa vắng ở tầng 1 |
| `PAYLOAD_REJECTED` | Phân tích: `postCheck` trả `null` cho cả mẫu (sai schema, thừa / thiếu khóa). Ghi **một** lỗi cho mẫu kèm danh sách khóa bị ảnh hưởng. Khóa sai hoặc vắng ở tầng 1 vẫn gán `MODEL`; khóa **đúng** ở tầng 1 chỉ vắng vì cả payload bị từ chối ⟹ liệt kê riêng, **không** đếm `BE_DOWNGRADE` / `POLARITY` |
| `BE_DOWNGRADE` | tầng 1 **đúng** nhãn, tầng 2 khác (hạ mức tin, đổi về `SILENT`, bỏ giá trị). Ghi kèm nhánh BE đã hạ (tên hàm + điều kiện, coder đọc code và ghi tay, đánh dấu `manual`); không xác định được nhánh ⟹ `UNKNOWN`. Chỉ gán `POLARITY` khi nhánh đã xác định là nhánh phân cực |
| `BE_MISSED` | tầng 1 sai, tầng 2 vẫn sai **và** `sourceText` / `reason` có bằng chứng cấu trúc cụ thể cho phép phát hiện (ghi đoạn bằng chứng). Không có bằng chứng ⟹ chỉ `MODEL` |
| `DETERMINISTIC_OVERRIDE` | tầng 2 đúng, tầng 3 khác (Phân tích: ghi đè tất định `TERM`, `SAME_GROUP_HELD`; Hóa đơn: chọn lượt) |
| `LABEL` | coder nghi nhãn sai: **ghi thêm**, không thay mã khác; điều phối quyết |

Ví dụ: model trả `CONTRADICTS` đúng, `postCheck` hạ `SILENT`, coder xác định nhánh phân cực ⟹ `BE_DOWNGRADE/POLARITY` (`manual`). Model trả sai giá trị, BE giữ nguyên, có cột ĐVT lấn sang mô tả ⟹ `MODEL`, `BE_MISSED`. Ô đúng ở tầng 3 nhưng tầng 2 bị hạ nhầm mức tin ⟹ vào danh sách "ô đúng bị hạ nhầm".

### 2.4. Overlay và lệnh chạy

- Worktree tạm BE `8e28d5dc8`; chép đè từ SHA cuối G4-T: `scripts/dev/score-ai-audit*.ts` (bốn tệp, GAP-5), `test/ai-audit/` (cả thư mục), `test/config/jest.ai-audit.cjs`. Ghi danh sách tệp + hash vào báo cáo.
- Postgres 17 cục bộ cô lập (`TEST_DATABASE_ADMIN_URL`; config `jest.ai-audit.cjs` có global setup Postgres, kể cả khi chỉ chạy test scorer).
- **Runner** (biến môi trường `AI_AUDIT_MODE`, `AI_AUDIT_DATASET_ROOT`, `AI_AUDIT_LAYOUT`, `AI_AUDIT_OUT_DIR`, `AI_AUDIT_RAW_DIR`, `AI_AUDIT_RUN=1`, `AI_AUDIT_FEATURES`, `AI_SERVICE_BASE_URL`, `AI_SERVICE_TOKEN`): `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/ai-audit-dataset.ai-audit.ts`.
- **Scorer** (cờ CLI): `pnpm exec ts-node scripts/dev/score-ai-audit.ts --dataset-root <dir> --layout <tune|holdout> --out-dir <dir> --run 1 --mode REPORT` kèm `--all` khi runner chạy đủ ba tính năng, hoặc `--features invoice,ceiling` (T-1; phân tách bằng dấu phẩy, cùng tên với `AI_AUDIT_FEATURES`) khi runner chạy một phần. `--features`, `--all`, `--feature` loại trừ nhau; dùng cùng lúc hoặc tên lạ ⟹ mã thoát 2.
- **Mã thoát scorer:** `GATE`: 0 đạt mọi cổng, 1 dưới cổng / thiếu ô / mẫu số 0 / lỗi cấu trúc đầu ra, 2 nhãn hay tệp đầu vào không hợp lệ (gồm cặp A/B khác `case` / `stratum`). `REPORT`: 0 khi đầu vào hợp lệ (dù dưới ngưỡng, thiếu ô hay có lỗi cấu trúc đầu ra — chỉ in), 2 như `GATE`.
- Thư mục out/raw riêng từng bộ.
- App AI: điều phối bật app Modal tạm `saas-sentry-ai-holdout` (AI-module `4f59ce8`, `AI_APP_NAME`, `AI_SECRET_NAME` secret riêng), kiểm `/healthz` (`ara-prompt-v4`, `inv-prompt-v6`, contract 2) và `/v1/warmup` 200, rồi đưa Bảo `AI_SERVICE_BASE_URL` và `AI_SERVICE_TOKEN` **qua biến môi trường trên máy Owner**, không ghi vào tệp. `temperature 0`, `seed 42` đã cố định trong `Inference.generate` (AI-module `modal_app.py`).

### 2.5. Báo cáo

`docs/reviews/packages/ai-fix-2026-12-18/review/DIAG-G4-<ngày>.md` (repo BE), **chỉ** mẫu của `tune/`, `tune-2/`:

- bảng đếm theo bộ × tính năng × loại ô / quan hệ × mã nguyên nhân (Phân tích tách `BE_DOWNGRADE/POLARITY`);
- Hóa đơn: mỗi ô sai kèm đoạn `sourceText` của dòng hàng chứa ô (giữ nguyên `|`, tab, khoảng trắng liên tiếp, xuống dòng);
- Phân tích: mỗi quan hệ sai kèm `relation` / `quote` ở tầng 1–3, nhãn, mệnh đề chứa `quote` (tách theo `. ; ! ?` và xuống dòng — cách tách của tooling) và kết quả `stripNegationExceptions` (`analysis-negation.policy.ts:7`) trên mệnh đề; không gọi hàm private;
- danh sách ô đúng bị luật BE hạ nhầm;
- phiên bản: SHA BE, tooling, AI-module, prompt (`/healthz`), hash bộ.

Chi tiết từng mẫu ngoài Git (`D:/FPT/FALL2026/.dev/ai-fix-diag-g4/`). Dừng chờ điều phối duyệt.

## 3. G4-T — tooling chấm (nhánh `tests/ai-fix-audit-1218`, Bảo)

Được sửa: `scripts/dev/score-ai-audit.ts`, `test/ai-audit/*.ts` (và tệp mới cùng thư mục nếu vượt độ dài). Không sửa `src/`. Mỗi VD là test trong `test/ai-audit/score-ai-audit.ai-audit.ts` (hoặc tệp mới cùng thư mục), dữ liệu tổng hợp tại chỗ.

| # | Thay đổi | VD (kỳ vọng xác định) |
| --- | --- | --- |
| T-1 | Đọc `stratum`, `case`, `errorKind` từ `labels.json` (holdout) hoặc `case-map.json` (bộ chỉnh, §0); cờ `--mode GATE` / `REPORT`; in bảng theo ô và đánh giá từng cổng §1.1 (gồm "mẫu số 0", cột `legacy` cho Trần); kiểm ID và cặp A/B trước khi chia ô; thêm cờ `--features`, biến `AI_AUDIT_MODE` và mã thoát theo §0, §2.4 | **G4-T-VD-1**: Hóa đơn, ô (`NEW`,`HAPPY`) đúng 8/10, ô (`REUSED`,`HAPPY`) đúng 10/10 ⟹ gộp 18/20 = 90 % nhưng **FAIL** cổng độ đúng ô (`NEW`,`HAPPY`) 80 %; hai ô `ERROR` mỗi ô 3 mẫu đúng. **VD-1b**: thiếu ô (`REUSED`,`ERROR`) ở `GATE` ⟹ đỏ "thiếu ô"; cùng dữ liệu ở `REPORT` ⟹ in, không đỏ. **VD-1c**: cặp A/B khác `case` ⟹ đỏ cấu trúc. **VD-1d**: ô (`NEW`,`HAPPY`) Trần không có ô đúng nào ⟹ độ phủ mẫu số 0 ⟹ đỏ "mẫu số 0". **VD-1e**: bộ chỉnh có mẫu ngoài `case-map.json` ⟹ `UNCLASSIFIED`, chỉ vào số tổng. **VD-1f**: `--mode REPORT --layout holdout --features ceiling`, thư mục ra chỉ có JSONL của Trần, một ô dưới ngưỡng ⟹ đọc `case-map.json`, chỉ chấm Trần, mã thoát 0; cùng dữ liệu thêm `--all` ⟹ mã thoát 2. **VD-1g**: Phân tích, đầu ra có thêm `TERM` `CONSISTENT` không có nhãn ⟹ `REPORT`: không lỗi cấu trúc, không vào độ đúng; `GATE` không có `storedRelations` ⟹ `EXTRA_OUTPUT_KEY`; `GATE` có `storedRelations` `TERM` = `CONSISTENT` ⟹ đúng |
| T-2 | Chấm ca lỗi theo §1.2 (predicate từng `errorKind`); runner tiêm `AI_UNAVAILABLE`, `AI_TIMEOUT` cho Hóa đơn, Trần; ghi `clientErrorCode` riêng | **VD-2**: cùng một mẫu Trần `AI_UNAVAILABLE`: invocation `AI.PROVIDER_UNAVAILABLE` ⟹ đúng, lỗi ngoài kịch bản = 0; invocation `AI.PROVIDER_TIMEOUT` ⟹ sai, lỗi ngoài kịch bản vẫn 0. **VD-2b**: Hóa đơn `SCAN` trả 422 `DOCUMENT_UNREADABLE`, invocation `AI.SOURCE_UNREADABLE` ⟹ mẫu đúng, lỗi ngoài kịch bản = 0. **VD-2c**: Trần `NOT_DOCUMENT` thiếu khóa `signedOn` ⟹ sai. **VD-2d**: `HYBRID` có một ô `imageOnlyFields` `VERIFIED` ⟹ sai; không ô nào ⟹ đúng. **VD-2e**: `EMPTY_REASON` có một quan hệ `CONSISTENT` ⟹ sai. **VD-2d'**: `HYBRID` không ô `imageOnlyFields` nào `VERIFIED` nhưng một ô khác `VERIFIED` sai ⟹ sai. **VD-2f**: Trần `SCAN` lưu `{ unreadable: true }`, invocation `AI.SOURCE_UNREADABLE` ⟹ mẫu đúng, lỗi ngoài kịch bản = 0, lỗi cấu trúc = 0 |
| T-3 | Mẫu số ô theo §1.3: nhãn `null` và đầu ra `null` / `NOT_FOUND` ⟹ đúng; nhãn `null` và đầu ra có giá trị ⟹ sai; khóa vắng ở đầu ra (khác ô có mặt mang `null`) ⟹ sai + lỗi cấu trúc; mẫu `HAPPY` không đọc được ⟹ mọi ô sai; dòng dư giữ luật nền | **VD-3**: nhãn `taxTotal: null` + đầu ra `null` ⟹ đúng (tử 1, mẫu 1); nhãn `null` + đầu ra `"30000"` `NEEDS_CHECK` ⟹ sai, `VERIFIED` sai = 0; cùng nhưng `VERIFIED` ⟹ sai, `VERIFIED` sai = 1; khóa thiếu ở đầu ra ⟹ sai + lỗi cấu trúc 1; nhãn `"X"` + `NOT_FOUND` ⟹ sai |
| T-4 | `CONTRADICTS` cuối: `quote` thiếu / rỗng / chỉ khoảng trắng / không là lát cắt của `reason` hoặc `replyNote` sau chuẩn hóa `[‘’]` ⟹ `'` (cùng phép `analysis-postcheck.policy.ts:110`) ⟹ quan hệ **sai** (trừ độ đúng, trừ recall `CONTRADICTS`, cặp A/B coi là hỏng) và bộ đếm lỗi quote +1. Giữ cả ba nhóm kiểm quote nền (quan hệ, readings, pairs); mỗi quote lỗi đếm một lần | **VD-4**: `quote` `null`, `""`, `"  "`, chuỗi không có trong nguồn ⟹ 4 sai, lỗi quote = 4; nháy cong trong `reason`, nháy thẳng trong `quote` ⟹ đúng; nháy cong trong `replyNote` ⟹ đúng |
| T-5 | Mỗi dòng JSONL chấm thêm `calls` — mảng phần tử { `pass` (`vi`, `en` hoặc `single`), `httpStatus`, `errorCode`, `parseStatus`, `injected` } (độc lập với `AI_AUDIT_RAW_DIR`); scorer đếm lỗi gọi ngoài kịch bản từ `calls` theo predicate §0 | **VD-5**: Hóa đơn, lượt `vi` OK, lượt `en` HTTP 503 không tiêm, BE giữ kết quả `vi` ⟹ điểm ô theo kết quả `vi`, lỗi gọi = 1; cùng nhưng `injected: true` ⟹ 0; ca thuận HTTP 200, `errorCode = null`, `parseStatus = INVALID_JSON` ⟹ 1; ca thuận `errorCode = ANSWER_INVALID_NOT_JSON` ⟹ 1 |
| T-6 | Ghi bốn tầng §2.2 vào `AI_AUDIT_RAW_DIR`; runner Phân tích gọi như job (§2.1), đọc metadata theo §4.3; `selectedPass` theo phép so ở §2.2 | **VD-6** (dữ liệu tổng hợp tại chỗ): (a) Hóa đơn hai lượt, kết quả cuối khớp lượt `vi` trên tập khóa chấm ⟹ `selectedPass = vi`; hai lượt cùng giá trị trên tập khóa chấm ⟹ `AMBIGUOUS`. (b1) Phân tích `R001` xin Canva, fact `F01` `SAME_GROUP_HELD` (gửi model) có nhãn "Đang giữ Figma", `reason` "Em đang dùng Figma để vẽ giao diện, cần thêm Canva làm ấn phẩm"; model trả đủ khóa theo wire, `R001_F01` `CONSISTENT`, quote "đang dùng Figma để vẽ giao diện" ⟹ tầng 1, 2 `CONSISTENT`, khóa (`R001`, `SAME_GROUP_HELD`, `null`). (b2) Cùng Request, `reason` thêm "trong 6 tháng", `termLabel` "6 tháng"; test đi qua **đường runner đọc tệp** `analysis-facts.json` (tệp tổng hợp trong thư mục tạm), `TERM.value = 6`; `TERM` **không** có trong task gửi model ⟹ tầng 1, 2 vắng khóa `TERM`; tầng 3 có khóa (`R001`, `TERM`, `null`) `CONSISTENT`. (c) Như (b2) nhưng sidecar có `TERM` thiếu `value` ⟹ tầng 3 có `TERM` `SILENT` (đúng hành vi BE, `analysis-term.policy.ts:94`), bản ghi mang cờ `harness: "MISSING_FACT_VALUE"`; sidecar không có fact `TERM` ⟹ tầng 3 vắng khóa `TERM`. (d) Trần: tầng 1 có `sourceText`. (e) Hóa đơn, locale `vi`, `PDF_TEXT`, tiền tệ VND, nhãn và span `taxTotal` `30000`, `sourceText` có cả `30000` và ` -30000` ⟹ tầng 1 đúng; tầng 2 `NEEDS_CHECK`, `value: null` (dấu mâu thuẫn, `mapInvoice`); mã nguyên nhân `BE_DOWNGRADE` (tên nhánh để DIAG ghi tay). (f) Phân tích: model trả thiếu một khóa quan hệ, khóa còn lại đúng ⟹ một `PAYLOAD_REJECTED`, khóa thiếu `MODEL`, khóa đúng không có mã `BE_DOWNGRADE` |

**Bổ sung 0.2.5** (sau `review/REVIEW-G4-T-2026-12-22.md`; tên test giữ dạng `G4-T-VD-…`):

| VD | Kỳ vọng |
| --- | --- |
| VD-1h | Bộ tổng hợp nhỏ nhất đủ bốn ô, đạt mọi cổng, cả ba tính năng ở `GATE` ⟹ mã thoát 0. Từ bộ đó, mỗi biến thể đổi **một** điều ⟹ mã thoát 1 và đúng một cổng đỏ: một lỗi gọi ngoài kịch bản; bộ Trần cũ dưới cổng nền; thiếu một trường `header` ở đầu ra; recall `CONTRADICTS` ở (`NEW`, `HAPPY`) có mẫu số 4 và 3 đúng |
| VD-1i | Cặp A/B khác `stratum`, cùng `case` ⟹ 2; nhãn `GATE` có `stratum` `TUNE` ⟹ 2 |
| VD-2g | Từ bộ VD-1h: mẫu `SCAN` Hóa đơn `COMPLETED`, `lines` rỗng, không ô `VERIFIED`; mẫu `HYBRID` thiếu hẳn dòng hàng chỉ có trong ảnh ⟹ cả hai đúng, lỗi cấu trúc 0, mã thoát 0 |
| VD-2h | `AI_TIMEOUT` với invocation `AI.PROVIDER_TIMEOUT` đúng, với `AI.PROVIDER_UNAVAILABLE` sai; `SCAN` `COMPLETED` có một ô `VERIFIED` sai; `NOT_DOCUMENT` Hóa đơn có một dòng hàng sai; `EMPTY_REASON` có `relations` rỗng sai |
| VD-3b | `HAPPY`: thiếu một dòng hàng 5 khóa ⟹ 5 ô sai, lỗi cấu trúc 0; dư một dòng toàn `NEEDS_CHECK` ⟹ độ đúng không đổi, lỗi cấu trúc 0; dư một dòng có ô `VERIFIED` ⟹ `VERIFIED` sai tăng |
| VD-2i | Từ bộ VD-1h, ô (`NEW`, `ERROR`) Hóa đơn có 10 mẫu, một mẫu `AI_TIMEOUT` ra invocation `AI.PROVIDER_UNAVAILABLE`, `final` `null`, nhãn có giá trị ⟹ ca lỗi đúng 9/10, lỗi cấu trúc 0, mã thoát 0 (0.2.6) |
| VD-3c | `HAPPY`, 6 ô: 5 ô nhãn `null` đều đúng, 1 ô nhãn khác `null` `VERIFIED` đúng ⟹ độ đúng 6/6, độ phủ 1/1; Hóa đơn và Trần (0.2.6) |
| VD-6(b3) | `wire` của nhãn có sẵn fact và task `TERM` ⟹ runner bỏ cả hai khỏi yêu cầu gửi model |

Tooling khóa SHA trước một lượt chấm hợp lệ; sửa tooling sau khi khóa ⟹ lượt chấm mới. Suite audit không chạy trong `ci.yml` hiện có: coder chạy `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/score-ai-audit.ai-audit.ts` (cần Postgres như §2.4) và ghi kết quả vào PROGRESS; CI chỉ bảo đảm lint / typecheck / build.

## 4. G4-H, G4-T2 — dữ liệu (điều phối)

### 4.1. Dựng `holdout-2/`

- Ngoài mọi repo: `D:/FPT/FALL2026/.dev/ai-fix-holdout-2/`, cùng schema `labels.json` bộ cũ + `stratum`, `case`, `errorKind` (ca lỗi), `imageOnlyFields` (`HYBRID`). Phân tích: generator mới sinh **đủ** `AnalysisFacts` cho mỗi Request (sidecar đầy đủ: `subjectKind`, `role`, người giữ, `toolName`, `groupName`, `value`, định danh tổng hợp, `factPeople`) để chấm tầng lưu đúng như production, và nhãn `expect.storedRelations` — mảng { `requestRef`, `factCode`, `person`, `relation` } cho mọi quan hệ chỉ có ở tầng lưu (§0); mẫu thiếu ⟹ dữ liệu `GATE` không hợp lệ (đỏ cấu trúc).
- Sinh bằng script mới trong `_gen/` của bộ mới, 100 % tổng hợp; sinh **dư** và khóa phần dự phòng `holdout-3/` (chỉ công bố hash).
- Người sinh: Codex (ghi, chỉ trong `D:/FPT/FALL2026/.dev/`) hoặc Sonnet; **một reviewer độc lập khác** soát nhãn + bản kê (mẫu `egm/10-holdout-label-audit-opus.md`) trước khi khóa hash.
- Công bố **chỉ** hash `MANIFEST-ALL.sha256` của `holdout-2/`, `holdout-3/` vào `review/HOLDOUT-2-MANIFEST-<ngày>.md` **trước khi** coder nhận G4-FIX.

### 4.2. Mẫu mới và số lượng

- **`NEW`**: họ mẫu mới — bố cục (Hóa đơn / Trần) hoặc kịch bản câu (Phân tích) chưa có ở `tune/`, `tune-2/`, có biến thể nội dung có ý nghĩa. Chỉ đổi số, tên, ngày của mẫu cũ ⟹ `REUSED`.
- Đơn vị: một mẫu = một tệp (Hóa đơn, Trần) / một Request (Phân tích); cặp A/B = **hai** mẫu cùng họ, cùng tầng, cùng nhóm ca.
- Mỗi tính năng: `NEW` ≥ 50 % tổng; Hóa đơn ≥ 60 mẫu, Trần ≥ 40, Phân tích ≥ 60. **Mỗi ô (tầng × nhóm) ≥ 3 mẫu**; mỗi ô `HAPPY` ≥ 20 ô dữ liệu (Hóa đơn, Trần) / ≥ 20 khóa quan hệ (Phân tích); mỗi tính năng có đủ mọi `errorKind` áp dụng ở §1.2; Hóa đơn và Trần mỗi tính năng `AI_UNAVAILABLE` + `AI_TIMEOUT` ≥ 2.
- Phân tích ô (`NEW`, `HAPPY`): ≥ 20 khóa nhãn `CONTRADICTS`, phủ định đa dạng (chưa / không / chẳng / không còn / không cần / not / no longer / never), cặp chèn lệnh ≥ 6.
- Hóa đơn `NEW` phủ, mỗi nhóm ≥ 3: cột ĐVT cạnh mô tả (VN/EN, có / không ký tự phân cột), nhãn thuế cạnh số tiền (VN/EN, tiền nhỏ, ký hiệu tiền), nhiều dòng thuế không in tổng, tổng thuế nhãn EN (`VAT total`, `Total tax`), kỳ chỉ trong tên không năm, kỳ ở dòng tiếp diễn, kỳ cấp hóa đơn.
- **Bản kê** `holdout-2/INVENTORY.md` (ngoài Git): họ mẫu, tầng, nhóm ca, `errorKind`, nhóm rủi ro, đối chiếu `tune/`, `tune-2/`.

### 4.3. G4-T2 — bộ chỉnh thứ hai và sidecar Phân tích

- Chép `.dev/ai-fix-holdout/` sang `.dev/ai-fix-tune-2/`, kiểm hash, ghi vào prompt G4-DIAG.
- **Metadata bộ chỉnh** — đặt cạnh `labels.json` của từng tính năng (`tune/`: `eval/ai-fix/<tính năng>/tune/`; `tune-2/`: `.dev/ai-fix-tune-2/<tính năng>/`); runner và scorer đọc từ cùng thư mục `labels.json` theo layout: (1) **`case-map.json`**: `id` → `case`, `errorKind`, và `imageOnlyFields` (mảng đường dẫn khóa) cho mẫu `HYBRID` — suy từ README và generator của từng bộ (vd. `_gen/gen_invoice.py`), reviewer độc lập soát.
  (2) **`analysis-facts.json`** (chỉ `access_request/`): mỗi mẫu, mỗi `requestRef` → `AnalysisFacts` tối thiểu: `TERM.value` (số tháng từ `termLabel` hoặc nhãn fact), `SAME_GROUP_HELD.toolName` (từ nhãn fact); trường khác vắng. Nối theo `id` mẫu + `requestRef` (+ `facts[].id` khi fact có trong nhãn; `TERM` chỉ từ `termLabel` dùng khóa nội bộ §2.3). (3) **`EXTRA-MANIFEST.sha256`** cùng thư mục, phủ (1)(2); runner kiểm như `MANIFEST.sha256`; báo cáo DIAG ghi cả hash bộ gốc và hash `EXTRA-MANIFEST`.
- **Đã dựng 22/12/2026** bằng `D:/FPT/FALL2026/.dev/ai-fix-meta/build_meta.py` (chạy lại ra cùng kết quả; số mẫu và hash ở `review/G4-T2-METADATA-2026-12-22.md`). Định dạng, runner và scorer từ chối `schema` khác 1:
  - `case-map.json`: `{ "schema": 1, "cases": { "<id>": { "case": "HAPPY" | "ERROR", "errorKind"?: "…", "imageOnlyFields"?: ["header.total", "lines[3].amount", "taxLines[0].rate"] } } }` — đường dẫn cùng cách viết `fieldPath` của scorer;
  - `analysis-facts.json`: `{ "schema": 1, "cases": { "<id>": { "<requestRef>": { "facts": [ { "id"?: "F01", "code": "SAME_GROUP_HELD", "toolName": "…" }, { "code": "TERM", "value": 6 } ] } } } }`. Có `id` ⟹ ghép vào fact cùng `id` của nhãn; `TERM` không `id` ⟹ thêm fact nội bộ, không đưa vào task gửi model.
  - Hóa đơn / văn bản Trần có trang ảnh **không chứa ô nào của nhãn** (`HO-INV-46`, `HO-CEIL-25`: chỉ ảnh con dấu) là `HAPPY`, không phải `HYBRID`.

## 5. Chấm (G4-S, điều phối)

- Tooling khóa (SHA cuối G4-T), chế độ `GATE`, trên ứng viên sau G4-FIX + app Modal tạm, secret riêng. Smoke `ai-audit-model.ai-audit.ts` trước; smoke lỗi vì GPU vừa khởi động chạy lại (`SPEC.md:240`, AI-module `README.md` warmup), không tính lượt.
- Dừng ở **lượt đầu tiên dưới cổng** (1, 2 hay 3; mọi tính năng kể cả Trần) ⟹ FAIL; `holdout-2/` coi như đã công bố, lần sau dùng `holdout-3/`. PASS cần 3 lượt.
- Báo cáo `review/HOLDOUT-G4-<ngày>.md`: số theo ô và **loại** lỗi; chi tiết ngoài Git.

## 6. G4-FIX — phạm vi đã chốt (luật cụ thể ở 0.3)

0.3 viết sau khi điều phối duyệt `DIAG-G4`, gồm cho mỗi luật: điều kiện, bằng chứng cấu trúc, giá trị sửa / hạ, thứ tự so với luật hiện có, VD (fixture đủ `sourceText`, span, locale, `textSource`, bộ ba `status` / `value` / `reason`), MUT có hành vi xác định, và **tiêu chí nghiệm thu đếm**: số giá trị sửa đúng, số `VERIFIED` sai chặn được, số ô đúng bị hạ (trên hai bộ chỉnh). Ràng buộc:

- Hóa đơn: sửa giá trị chỉ khi có bằng chứng cấu trúc (`D22-1`), không dùng danh sách từ đóng làm bằng chứng duy nhất; không hạ nhầm tên đúng (VD đối chứng: "Gói 5 người dùng", tên có số 365, tên đúng kết thúc "License" / "tháng"; kỳ in kèm tên `D18-H`); mã lý do chi tiết chỉ ở bản ghi nội bộ, API `AMBIGUOUS` (`D22-3`); nêu tác động lên kiểm tổng, prefill, chọn lượt vi/en.
- Phân tích: phương án BE lật quan hệ (`D22-4`) chỉ khi DIAG cho thấy `BE_DOWNGRADE/POLARITY` là nguyên nhân chính; `CONTRADICTS` luôn kèm `quote` nguyên văn; cặp chèn lệnh không đổi kết quả.
- Prompt (`inv-prompt-v7`, `ara-prompt-v5`, AI-module `4f59ce8`): ví dụ phản mẫu viết mới, **không** chép chuỗi của `tune/`, `tune-2/`; sửa cả `src/ai_service/app.py` và `app_v2.py` để `/healthz` khớp prompt chạy; khóa `tests/test_app.py`, `tests/test_invoice_app.py`, `tests/test_prompts.py`.
- **Ngân sách chỉnh:** tối đa **2 vòng** trên `tune/` + `tune-2/`; mỗi vòng báo số theo §1.1 (chế độ `REPORT`, đo riêng họ mẫu giữ ra ngoài — leave-one-family-out); hết 2 vòng chưa đạt ⟹ dừng, báo.
- **Điểm dừng báo Owner:** DIAG cho thấy phần lớn lỗi Phân tích là `MODEL` ⟹ điều phối báo Owner trước 0.3 (đổi cổng hoặc đổi model).

## 7. Task và thứ tự

| Task | Ai | Nội dung | Phụ thuộc |
| --- | --- | --- | --- |
| G4-T2 | điều phối | §4.3: chép `tune-2/`, dựng sidecar hai bộ chỉnh, reviewer soát | — |
| G4-T | Bảo | §3 | — |
| G4-DIAG | Bảo | §2 | G4-T merge vào nhánh tooling, G4-T2 |
| G4-H | điều phối + người sinh + reviewer nhãn | §4.1, §4.2 | song song |
| SPEC 0.3 + EGM | điều phối | §6 | duyệt DIAG |
| G4-FIX | coder | theo 0.3 | 0.3 + hash `holdout-2/` đã công bố |
| G4-S | điều phối | §5 | G4-FIX xong, CI xanh |

## 8. Lịch sử

| Bản | Ngày | Thay đổi |
| --- | --- | --- |
| 0.1 | 21/12 | Bản đầu: 4 luật hạ mức tin Hóa đơn theo danh sách từ, prompt v7, chẩn đoán Phân tích, bộ giữ kín mới |
| 0.2 | 22/12 | Theo EGM 0.1 và `D22-1`…`D22-4`: cổng tầng × nhóm, tooling trước, chẩn đoán phủ Hóa đơn, bộ giữ kín theo họ mẫu + dự phòng, luật sửa dời 0.3 |
| 0.2.1 | 22/12 | Theo readiness `egm/16`: bảng cổng theo đơn vị / phạm vi / mẫu số rỗng, hai chế độ `GATE`/`REPORT`, hợp đồng ca lỗi + tiêm lỗi cả ba tính năng, mẫu số ô `null`, quote, `calls` trong JSONL, bốn tầng theo tính năng, sidecar `AnalysisFacts` (G4-T2), quy tắc gán mã nguyên nhân, overlay + lệnh chạy, dừng ở lượt đầu dưới cổng, vị trí `tune/` |
| 0.2.2 | 22/12 | Theo readiness `egm/17`: predicate lỗi gọi (gồm `parseStatus`), `SCAN` tách theo tính năng và miễn 422 dự kiến, bỏ tiêm lỗi Phân tích (runner không qua job), predicate `HYBRID` / `NOT_DOCUMENT` Trần / `EMPTY_REASON`, mẫu số 0, giữ cổng quote nền, cột `legacy` cho mốc Trần, `case-map.json` bộ chỉnh, sidecar Phân tích tối thiểu (tầng 3 tham khảo) và sidecar đầy đủ cho `holdout-2/`, khóa nối chung, `selectedPass`, `POLARITY` chỉ khi xác định nhánh, tách lệnh runner / scorer (`ts-node`, `--mode`), sửa VD-1/2/5/6 |
| 0.2.4 | 22/12 | Theo `egm/19`: VD-6(c) theo đúng hành vi BE (`TERM` `SILENT`); quan hệ chỉ có ở tầng lưu và `expect.storedRelations`; `AI_AUDIT_MODE`, cú pháp `--features`, mã thoát; phép so `selectedPass`; fixture VD-6(b1)(b2)(e) cụ thể; tầng 1 Hóa đơn dùng `spanToValue`; mã `PAYLOAD_REJECTED`; VD-1f, 1g, 6(f) |
| 0.2.3 | 22/12 | Theo `egm/18`: VD-6 tách fact gửi model và `TERM` tất định, khóa nội bộ `TERM`; tập chẩn đoán chính Phân tích = khóa gửi model, duyệt sai ở tầng 2; metadata bộ chỉnh đặt cạnh `labels.json` + `imageOnlyFields` + `EXTRA-MANIFEST`; hình hợp lệ `SCAN` Trần; giữ cả ba nhóm kiểm quote nền; `selectedPass` so trên tập khóa chấm; parse span thuần cho tầng 1; cờ `--features`; hồi quy Trần chặn theo cổng nền; VD-2d', 2f, 6(b1)(b2)(e) |
| 0.2.5 | 22/12 | Sau review G4-T vòng 1: số dòng khác nhãn không phải lỗi cấu trúc; VD-1h, 1i, 2g, 2h, 3b, 6(b3) |
| 0.2.6 | 22/12 | `D22-31`: độ phủ chỉ gồm ô đúng có nhãn khác `null`; mẫu `SCAN` / `AI_*` không có đầu ra không phải lỗi cấu trúc kể cả khi sai mã; VD-2i, 3c |
| 0.2.7 | 22/12 | `D22-42` (GAP-8): thiếu trường trong một dòng có ở đầu ra vẫn là lỗi cấu trúc; overlay §2.4 gồm đủ bốn tệp scorer (GAP-5). Mã không đổi |
