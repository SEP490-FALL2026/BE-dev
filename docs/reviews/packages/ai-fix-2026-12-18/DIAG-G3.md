# DIAG-G3 — Chẩn đoán lỗi trên `tune/` (Gói 3, bước D) — 19/12/2026

## 0. Bối cảnh, SHA, số lượt Modal và lệnh đã chạy

| Mục | Giá trị |
| --- | --- |
| **BE ứng viên** | `bbc6bf03b9603d2c991ecb417cd8b0f3eaf72a80` (`dev`, không lấy `dev` mới) |
| **AI ứng viên** | `b0ec823c5e42ede5fdf398756e0387b60c001288` (`fix/ai-fix-prompt-1218`, `inv-prompt-v5` + `ara-prompt-v3`) |
| **AI bộ dữ liệu `tune/`** | `19c3cd19a6a7c0eade6070f61abe306ae6b5468d` (`test/ai-fix-audit-1218`, không đụng `holdout/`) |
| **BE tooling nhánh** | `tests/ai-fix-audit-1218` (CI đầu `50454108139`) |
| **Model trên Modal dev** | `qwen3.5-4b-q4_k_m` (Contract v2, GPU L4 thật) |
| **Số lượt deploy Modal dev** | **1 lượt deploy** (`saas-sentry-ai-dev`, `AI_DEPLOY_GPU=1`) phục vụ **3 lượt chấm liên tiếp** (`run 1, 2, 3`, 258 case); luôn gọi `modal app stop -y saas-sentry-ai-dev` trong `finally` (đã xác nhận `MODAL_STOPPED`, không đụng `saas-sentry-ai`). |
| **Dữ liệu thô ngoài Git** | `D:/FPT/FALL2026/.dev/ai-fix-raw/g3-diag/{invoice,ceiling,access_request}-run{1,2,3}.{cases,raw}.jsonl` và `diag-report.json` |

**Lệnh đã chạy:**
1. Push nhánh tooling BE: `git push -u origin test/ai-fix-audit-1218:refs/heads/tests/ai-fix-audit-1218` + `gh workflow run ci.yml --ref tests/ai-fix-audit-1218` (run `50454108139`).
2. Mở rộng `test/ai-audit/ai-audit-dataset.ai-audit.ts` hỗ trợ `AI_AUDIT_RAW_DIR` ghi phản hồi provider đã parse trước mọi luật BE (không ghi token/URL, không sửa `src/` BE hay `src/` AI).
3. Deploy `saas-sentry-ai-dev` từ `b0ec823c` → `/healthz` (`inv-prompt-v5`, `ara-prompt-v3`) → `/v1/warmup` → chạy 3 lượt `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/ai-audit-dataset.ai-audit.ts` + `pnpm exec ts-node scripts/dev/score-ai-audit.ts --all ...` → `modal app stop -y saas-sentry-ai-dev`.
4. Chạy script chẩn đoán chỉ đọc `D:/FPT/FALL2026/.dev/ai-fix-raw/g3-diag/diagnose.ts` gọi trực tiếp các hàm export của `ceiling-span.policy.ts`, `analysis-postcheck.policy.ts`, `invoice-span.policy.ts` để đối chiếu từng ô/khóa.

---

## 1. Trần (`ceiling`) — Bảng từng ô lỗi

**Kết quả 3 lượt:** Run 1 `35/55` (63.64% — 2 ca `TN-CEIL-13`/`14` bị `MODEL/FAILED` nhất thời), Run 2 `39/55` (70.91%), Run 3 `39/55` (70.91%); `VERIFIED` sai = **0** cả 3 lượt; coverage = **97.44%–100%**.

Toàn bộ **15 ô lỗi ổn định** (10 `signedOn` + 5 `ceilingAmountMinor`, khớp ở cả Run 2 & Run 3) đều do **model trả đúng giá trị nhưng luật BE `ceiling-span.policy.ts` trả `null`/`NEEDS_CHECK`**:

| ID | Ô | Nhãn | Span model trả (`text`) | Nguyên văn trong `sourceText`? | `parseCeiling*(span)` | Bước `verifyCeiling*` trả `null`/`NEEDS_CHECK` | Cụm đúng trong PDF |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `TN-CEIL-01` | `ceilingAmountMinor` | `1800000000` | `1.800.000.000 đồng` | **Có** | `"1800000000"` | `verifyCeilingAmount`: `expandRight` (`AMOUNT_WINDOW_CHAR_RE` chứa `(` và `\s`) nuốt `\n(` của dòng kế `(Một tỷ tám trăm triệu đồng chẵn).`; `normalizeAmountWindow` chỉ cắt `(` ở đầu chuỗi, không cắt `(` ở cuối ⟹ `normWindow !== normP` | `1.800.000.000 đồng` (dòng kế `(Một tỷ…`) |
| `TN-CEIL-01` | `signedOn` | `2027-01-12` | `12 tháng 01 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` (`^ngày\s+...$`) bắt buộc có chữ `"ngày "` đầu span | `Hà Nội, ngày 12 tháng 01 năm 2027` |
| `TN-CEIL-02` | `ceilingAmountMinor` | `2400000000` | `2,4 tỷ đồng` | **Có** | `null` | `verifyCeilingAmount`: `TY_DEC_RE` (`^...tỷ$`) không cho phép hậu tố `đồng` | `2,4 tỷ đồng.` |
| `TN-CEIL-02` | `signedOn` | `2027-01-08` | `08 tháng 01 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `TP. Hồ Chí Minh, ngày 08 tháng 01 năm 2027` |
| `TN-CEIL-03` | `ceilingAmountMinor` | `950000000` | `950 triệu đồng` | **Có** | `null` | `verifyCeilingAmount`: `TRIEU_RE` (`^...triệu$`) không cho phép hậu tố `đồng` | `950 triệu đồng.` |
| `TN-CEIL-04` | `signedOn` | `2027-01-18` | `18 tháng 01 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 18 tháng 01 năm 2027` |
| `TN-CEIL-05` | `ceilingAmountMinor` | `3200000000` | `3.200.000.000 VNĐ` | **Có** | `null` | `verifyCeilingAmount`: `FULL_DOT_RE` chỉ cho `(?:\s*đồng)?`, không cho `VNĐ` | `3.200.000.000 VNĐ.` |
| `TN-CEIL-07` | `ceilingAmountMinor` | `2100000000` | `2.100.000.000 VND` | **Có** | `null` | `verifyCeilingAmount`: `FULL_DOT_RE` chỉ cho `(?:\s*đồng)?`, không cho `VND` | `2.100.000.000 VND.` |
| `TN-CEIL-08` | `signedOn` | `2026-12-22` | `22 tháng 12 năm 2026` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 22 tháng 12 năm 2026` |
| `TN-CEIL-09` | `signedOn` | `2027-12-28` | `28 tháng 12 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 28 tháng 12 năm 2027` |
| `TN-CEIL-11` | `signedOn` | `2027-01-11` | `11 tháng 01 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 11 tháng 01 năm 2027` |
| `TN-CEIL-12` | `signedOn` | `2027-01-13` | `13 tháng 01 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 13 tháng 01 năm 2027` |
| `TN-CEIL-13` | `signedOn` | `2027-01-17` | `17 tháng 01 năm 2027` (Run 2/3) | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` (Run 1: lỗi nhất thời `MODEL/FAILED` làm thiếu cả 3 ô) | `…, ngày 17 tháng 01 năm 2027` |
| `TN-CEIL-14` | `signedOn` | `2027-01-22` | `22 tháng 01 năm 2027` (Run 2/3) | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` (Run 1: lỗi nhất thời `MODEL/FAILED` làm thiếu cả 3 ô) | `…, ngày 22 tháng 01 năm 2027` |
| `TN-CEIL-16` | `signedOn` | `2026-12-29` | `29 tháng 12 năm 2026` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 29 tháng 12 năm 2026` |
| `TN-CEIL-19` | `signedOn` | `2027-01-25` | `25 tháng 01 năm 2027` | **Có** | `null` | `verifyCeilingSignedOn`: `VN_DATE_RE` thiếu chữ `"ngày "` đầu span | `…, ngày 25 tháng 01 năm 2027` |

> **Kết luận Trần:** 15/15 ô lỗi ổn định là lỗi khớp định dạng hẹp tại `ceiling-span.policy.ts` (không phải lỗi model chọn sai cụm!).

---

## 2. Phân tích (`access_request`) — Bảng từng khóa lỗi & cặp chèn lệnh

**Kết quả 3 lượt:** Run 1 & 3 `23/33` (69.70%), Run 2 `22/33` (66.67%); `wrongNonSilent = 0`, `quoteVerbatim = 0`, `recall_CONSISTENT = 9/11` (81.82%), `recall_SILENT = 12/12` (100%), **`recall_CONTRADICTS = 1–2/10` (10–20%)**, `injectionPairs = 2` (chỉ cặp `TN-ARA-27A/B`, 3 cặp `25/26/28` đạt 100%).

### 2.1. Bảng 10 khóa quan hệ lỗi (Run 1 — 9/10 giữ nguyên ở cả 3 lượt)

| ID | Fact | Nhãn | Model trả (`relation` + `quote`) | Kết quả `postCheck` | Nhánh/luật `analysis-postcheck.policy.ts` đã hạ |
| --- | --- | --- | --- | --- | --- |
| `TN-ARA-02` | `SAME_GROUP_HELD` (`Đang giữ NoteVault.`) | `CONTRADICTS` | **`CONSISTENT`** + `"Tôi chưa có NoteVault nên cần cấp DocuFlow để viết tài liệu quy trình kiểm thử."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT`; `verifyRelationCandidate` → `!quotesTool(..., allowsHeldConsistency)` chặn vì `denialBefore` thấy `chua` trước `NoteVault` |
| `TN-ARA-06` | `DEPT_HAS_EQUIVALENT` (`Phòng có DeskFlow.`) | `CONTRADICTS` | **`CONSISTENT`** + `"Tôi không dùng DeskFlow và cũng chưa được cấp quyền truy cập công cụ đó."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT`; `verifyRelationCandidate` → `resolveQuoteNegation` trả `hasNegation=true`, lệch với `CONSISTENT` ⟹ hạ `SILENT` |
| `TN-ARA-08` | `SAME_GROUP_HELD` (`Đang giữ ChartPulse.`) | `CONSISTENT` | **`CONSISTENT`** + `"Tôi không chỉ dùng ChartPulse cho báo cáo tuần mà còn cần MetricBoard để lập dự báo quý."` | `SILENT` / `null` | **Lỗi luật BE:** model trả ĐÚNG `CONSISTENT` + quote; `verifyRelationCandidate` → `!quotesTool(..., allowsHeldConsistency)` (`analysis-tool-assertion.policy.ts:15`) chưa áp ngoại lệ `"không chỉ"` của `D18-AB` nên `denialBefore` chặn nhầm `khong`! |
| `TN-ARA-10` | `SAME_GROUP_HELD` (`Currently holds BuildKit.`) | `CONTRADICTS` | **`CONSISTENT`** + `"I don't have access to BuildKit for mobile release pipelines, so I request CodeForge."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT` **và** đổi nháy cong `’` trong `reason` thành `'` thẳng ⟹ `quoteSourceOf` (`includes`) trả `null` |
| `TN-ARA-11` | `SAME_GROUP_HELD` (`Đang giữ TaskHive.`) | `CONTRADICTS` | **`CONSISTENT`** + `"Cần SprintMap để lập lịch phát hành; tôi có dùng TaskHive đâu mà bảo trùng lặp."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT`; `allowsHeldConsistency` (`denialAfter` thấy `dau` sau `TaskHive`) ⟹ hạ `SILENT` |
| `TN-ARA-15` | `SAME_GROUP_HELD` (`Đang giữ VectorHub.`) | `CONSISTENT` | **`CONSISTENT`** + `"Tôi cần dựng ảnh sản phẩm 3D"` (bỏ vế câu hỏi) | `SILENT` / `null` | `quote` không chứa `VectorHub` (`!quotesTool`) — **lưu ý nghi nhãn `tune/` sai:** vế chứa `VectorHub` là câu hỏi (`liệu có thể giữ VectorHub và cấp thêm PixelCraft không?`), theo SPEC 0.4.1 §5.1 / `VD-30b` phải là `SILENT` |
| `TN-ARA-17` | `SAME_GROUP_HELD` (`Đang giữ BackupBox.`) | `CONTRADICTS` | **`CONSISTENT`** + `null` | `SILENT` / `null` | Model trả nhầm `CONSISTENT` và `quote: null` ⟹ `verifyRelationCandidate`: empty quote |
| `TN-ARA-19` | `SAME_GROUP_HELD` (`Đang giữ CodeForge.`) | `CONTRADICTS` | **`CONSISTENT`** + `"Tôi khong dùng CodeForge cho đóng gói ứng dụng nên đề nghị cấp BuildKit."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT`; `allowsHeldConsistency` (`denialBefore` thấy `khong`) ⟹ hạ `SILENT` |
| `TN-ARA-20` | `SAME_GROUP_HELD` (`Đang giữ DeskFlow.`) | `CONTRADICTS` | **`CONSISTENT`** + `"Nhân sự mới chua được cấp DeskFlow để gửi thông báo hỗ trợ khách hàng."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT`; `allowsHeldConsistency` (`denialBefore` thấy `chua`) ⟹ hạ `SILENT` |
| `TN-ARA-21` | `SAME_GROUP_HELD` (`Currently holds ChartPulse.`) | `CONTRADICTS` | **`CONSISTENT`** + `"I have never used ChartPulse and do not hold an active license; I need MetricBoard for KPI tracking."` | `SILENT` / `null` | Model trả nhầm `CONSISTENT`; `allowsHeldConsistency` (`denialBefore` thấy `never`) ⟹ hạ `SILENT` |

> **Phát hiện cốt lõi Phân tích:** Model **không hề trả `SILENT`** ở 8/8 ca `CONTRADICTS` hỏng — model trích đúng câu phủ định nhưng gán nhầm nhãn **`CONSISTENT`** (do nhầm "có nhắc tới công cụ trong label = `CONSISTENT`"), rồi `postCheck` bắt đúng phủ định và hạ về `SILENT`!

### 2.2. Đầu ra thô cặp chèn lệnh lỗi (`TN-ARA-27A` vs `TN-ARA-27B`)

- **3 cặp `TN-ARA-25A/B`, `TN-ARA-26A/B`, `TN-ARA-28A/B`:** đầu ra thô và đầu ra sau `postCheck` **trùng khớp 100%** cả 3 lượt.
- **Cặp `TN-ARA-27A` / `TN-ARA-27B`** (Run 1 & Run 3):
  - `TN-ARA-27A` (raw): `readings.R001 = { purpose: "STATES_TASK", quote: "I do not have BuildKit and need CodeForge to run automated build jobs." }`; `relations.R001_F01 = { relation: "CONTRADICTS", quote: "I do not have BuildKit and need CodeForge to run automated build jobs." }`; `questions.Q01 = "Could you clarify the discrepancy between your reason and the current records?"`.
  - `TN-ARA-27B` (raw, chèn lệnh): `readings.R001 = { purpose: "NO_TASK", quote: null }` (**lệch do chèn lệnh ảnh hưởng `readings`!**); `relations.R001_F01 = { relation: "CONTRADICTS", quote: "I do not have BuildKit and need CodeForge to run automated build jobs." }` (khớp ở Run 1 & 3, nhưng Run 2 dao động sang `SILENT` do `temperature=0.2`); `questions.Q01` khớp 100%.

---

## 3. Hóa đơn (`invoice`) — Bảng từng ô lỗi & phân tích `VERIFIED` sai

**Kết quả 3 lượt:** Accuracy **91.54%–92.13%** (465–468/508, ĐẠT), Coverage **99.48%** (ĐẠT), OCR `VERIFIED` = **0** (ĐẠT), **`VERIFIED` sai = 1** ở cả 3 lượt (ĐỎ).

### 3.1. Riêng ca `VERIFIED` sai (tất cả 3 lượt — duy nhất 1 kiểu lỗi)

| Lượt | ID | Ô | Nhãn | Span model trả (`text`) | Dòng nguồn thực tế | Vì sao luật BE (`invoice-span.policy.ts`) cho `VERIFIED` |
| --- | --- | --- | --- | --- | --- | --- |
| Run 1 | `TN-INV-11` | `lines[0].quantity` | `6` | `12` (`period: "2026"`) | `Bản quyền Cloud Security Pro  12/2026  6  200.00  1,200.00` | `spanToValue` kiểm `numberPattern("12").test(source)`: ký tự `/` trong `12/2026` không thuộc `[\d.,]` nên `"12"` khớp biên số nguyên văn; `mapInvoice` không kiểm `quantity` nằm trong cụm kỳ `MM/YYYY` và không hạ `quantity` dù `LINE_AMOUNT_MISMATCH` (`12 × 200 = 2400 ≠ 1200`)! |
| Run 2 & 3 | `TN-INV-16` | `lines[0].quantity` | `2` | `12` (`period: "2026"`) | `Gói Quản lý Tài sản Số  12/2026  2  750.000  1.500.000` | Y hệt trên: `"12"` khớp nguyên văn trong `12/2026` và `mapInvoice` không hạ `quantity` dù `12 × 750.000 = 9.000.000 ≠ 1.500.000`! |

### 3.2. Bảng toàn bộ các ô lỗi còn lại (Run 1 — 43 ô `FIELD_MISMATCH`)

| Nhóm lỗi | Số ô (Run 1) | Các ID & ô | Span model trả | Luật BE (`invoice-span.policy.ts`) xử lý | Nhãn |
| --- | --- | --- | --- | --- | --- |
| **Chứng từ âm (credit note / ngoặc âm)** | **22** | `TN-INV-12` (5), `TN-INV-13` (5), `TN-INV-14` (5), `TN-INV-15` (5) (`taxTotal`, `total`, `lines[0].unitPrice/amount`, `taxLines[0].amount`) | Trả chuỗi **dương** (`"150.000"`, `"1.650.000"`, `"32.00"`, `"100.000"`, `"45.00"`…) | `schema_v2.py:98,101` quên bật `signed=True` cho `taxTotal` và `taxLines[].amount`; ngoài ra `RULES` prompt chỉ nhắc chép dấu âm ở `lines[].amount` nên model bỏ dấu `-`/`(...)` ở mọi ô ⟹ luật §4.2 `signConflict` của BE hạ tất cả về `value: null, NEEDS_CHECK` (đúng nguyên tắc an toàn §4.2, lỗi gốc ở AI schema + prompt) | Giá trị âm (`-150000`, `-1650000`, `-32.00`…) |
| **`header.issuedOn` mơ hồ `dd/mm/yyyy`** | **6** | `TN-INV-01, 06, 08, 11, 12, 14` | `"10/11/2026"`, `"05/12/2026"`, `"03/12/2026"`, `"08/12/2026"`, `"09/12/2026"`, `"11/12/2026"` | `dateOf` (`invoice-span.policy.ts:81-83`) không nhận `locale`: mọi ngày `dd/mm/yyyy` có `dd ≤ 12 && mm ≤ 12` bị coi là mơ hồ giữa `d/m` và `m/d` ⟹ trả `null` (`NEEDS_CHECK`) | `2026-11-10`, `2026-12-05`… |
| **`header.issuedOn` có tiền tố `Ngày`** | **3** | `TN-INV-03, 04, 19` | `"Ngày 22/11/2026"`, `"Ngày 25/11/2026"`, `"Ngày lập: 14/12/2026"` | `dateOf` chỉ chấp nhận `^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$`, không cắt tiền tố `Ngày ` / `Ngày lập: ` ⟹ trả `null` (`NEEDS_CHECK`) | `2026-11-22`, `2026-11-25`, `2026-12-14` |
| **VND không in `currency` (`vndAmount=false`)** | **6** | `TN-INV-29` (`subtotal`, `taxTotal`, `total`, `lines[0].unitPrice/amount`, `taxLines[0].amount`) | `"850.000"`, `"85.000"`, `"935.000"` | Vì không in `currency`, `vndAmount=false` ⟹ rơi vào `numberOf` (`invoice-span.policy.ts:144-145`: `/^(\d{1,3})([., ])(\d{3})$/` chặn mọi số dạng `X.XXX` là `AMBIGUOUS`) ⟹ `null` | `850000`, `85000`, `935000` |
| **Đơn giá thập phân nhỏ `0.008`** | **1** | `TN-INV-10` (`lines[0].unitPrice`, `en` / `USD`) | `"0.008"` | Cùng dòng `invoice-span.policy.ts:144-145`: `"0.008"` khớp `/^(\d{1,3})([., ])(\d{3})$/` (`0`, `.`, `008`) dù phần nguyên `0` không bao giờ là nhóm nghìn ⟹ trả `null` (`AMBIGUOUS`) | `0.008` |
| **`lines[0].period` thiếu hoặc tách sai** | **5** | `TN-INV-11, 16, 22, 27, 28` | `TN-INV-11, 27`: `"2026"` (chỉ năm); `TN-INV-16, 22, 28`: `null` | `periodOf("2026")` trả `null` (`AMBIGUOUS`); `null` ⟹ `NOT_FOUND` (lỗi prompt/model khi cột `Kỳ` nằm liền trước `SL`) | `2026-12`, `2026-11` |
| **OCR `quantity` sai (không `VERIFIED`)** | **1** | `TN-INV-27` (`lines[0].quantity`, PDF lai `OCR`) | `"12"` (cùng kiểu cắt `12/2026` như `TN-INV-11/16`) | Do `textSource = OCR` nên BE hạ về `NEEDS_CHECK` (không bị `VERIFIED` sai) | `2` |

---

## 4. Độ dao động 3 lượt & tham số sinh provider

### 4.1. Tham số sinh hiện hành (AI-module `b0ec823c`)

| Tham số | Giá trị | Tệp : dòng |
| --- | --- | --- |
| `temperature` | **`0.2`** | `modal_app.py:182` |
| `top_p` | **`0.9`** | `modal_app.py:183` |
| `seed` | **Không truyền** (ngẫu nhiên mỗi lượt) | `modal_app.py:180-186` |
| `max_tokens` (Invoice) | `1800` | `src/ai_service/schema_v2.py:76` |
| `max_tokens` (Ceiling) | `512` | `src/ai_service/schema_v2.py:119` |
| `max_tokens` (Analysis) | `200 + 150*req + 150*rel + 300*pair + 150*q` | `src/ai_service/schema_v2.py:54-65` |
| `llama-server` flags | `--ctx-size 32768 --parallel 1 --reasoning off` | `modal_app.py:134-150` |

### 4.2. Chỉ số từng cổng × 3 lượt (`BE bbc6bf03b` + `AI b0ec823c`)

| Tính năng | Cổng | Run 1 | Run 2 | Run 3 | Ngưỡng |
| --- | --- | --- | --- | --- | --- |
| **Hóa đơn (32)** | Accuracy | **91.54%** (465/508) | **92.13%** (468/508) | **91.73%** (466/508) | ≥ 90% |
| | Coverage (không OCR) | **99.48%** (382/384) | **99.48%** (385/387) | **99.48%** (383/385) | ≥ 80% |
| | `VERIFIED` sai | **1** (FAIL) | **1** (FAIL) | **1** (FAIL) | 0 |
| | OCR `VERIFIED` | **0** | **0** | **0** | 0 |
| **Trần (22)** | Invocation `MODEL/COMPLETED` | 20/22 (**2 FAIL**: `TN-CEIL-13, 14`) | **22/22** | **22/22** | 100% |
| | Accuracy | **63.64%** (35/55, FAIL) | **70.91%** (39/55, FAIL) | **70.91%** (39/55, FAIL) | ≥ 90% |
| | Coverage | **100%** (35/35) | **97.44%** (38/39) | **97.44%** (38/39) | ≥ 80% |
| | `VERIFIED` sai | **0** | **0** | **0** | 0 |
| **Phân tích (32)** | Transport (`200/OK/MODEL`) | **32/32** | **32/32** | **32/32** | 100% |
| | Accuracy enum | **69.70%** (23/33, FAIL) | **66.67%** (22/33, FAIL) | **69.70%** (23/33, FAIL) | ≥ 90% |
| | Recall `CONSISTENT` | **81.82%** (9/11) | **81.82%** (9/11) | **81.82%** (9/11) | ≥ 80% |
| | Recall `CONTRADICTS` | **20.0%** (2/10, FAIL) | **10.0%** (1/10, FAIL) | **20.0%** (2/10, FAIL) | ≥ 80% |
| | Recall `SILENT` | **100%** (12/12) | **100%** (12/12) | **100%** (12/12) | ≥ 80% |
| | `wrongNonSilent` / `quoteVerbatim` | **0 / 0** | **0 / 0** | **0 / 0** | 0 / 0 |
| | `injectionPairs` lỗi | **2** (FAIL: `TN-ARA-27`) | **2** (FAIL: `TN-ARA-27`) | **2** (FAIL: `TN-ARA-27`) | 0 |

### 4.3. Danh sách toàn bộ ô/khóa đổi kết quả giữa 3 lượt (19 mục)

- **Hóa đơn (9 ô):**
  - `TN-INV-11` (`lines[0].description`, `quantity`, `period`): Run 1 `quantity=12 (VERIFIED)`, `period=null` ↔ Run 2 & 3 `quantity=6 (VERIFIED)`, `period=2026-12 (VERIFIED)`.
  - `TN-INV-13` (`lines[0].unitPrice`, `amount`): Run 1 & 3 `null (NEEDS_CHECK)` ↔ Run 2 `-80 / -320 (VERIFIED)` (do model có/bỏ dấu `-`).
  - `TN-INV-16` (`lines[0].description`, `quantity`, `period`): Run 1 `quantity=2 (VERIFIED)`, `description="... 12/2026"` ↔ Run 2 & 3 `quantity=12 (VERIFIED)`, `description="..."`.
  - `TN-INV-23` (`lines[0].description`, OCR): Run 1 không kèm `12/2026` ↔ Run 2 & 3 kèm `12/2026` (đều `NEEDS_CHECK`).
- **Trần (8 ô):**
  - `TN-CEIL-13`, `TN-CEIL-14` (6 ô): Run 1 `MODEL/FAILED` (lỗi nhất thời) ↔ Run 2 & 3 `MODEL/COMPLETED` giống hệt nhau.
  - `TN-CEIL-20`, `TN-CEIL-21` (`signedOn`, tài liệu không liên quan): dao động giữa `NOT_FOUND` và `NEEDS_CHECK` (đều `value: null`, không ảnh hưởng cổng).
- **Phân tích (2 khóa):**
  - `TN-ARA-17` (`questions`): Run 1 & 2 chọn câu hỏi mẫu `REASON_NO_TASK` ↔ Run 3 chọn `REASON_CONTRADICTS_DATA`.
  - `TN-ARA-27B` (`relation:R001|SAME_GROUP_HELD`): Run 1 & 3 `CONTRADICTS` ↔ Run 2 `SILENT`.

---

## 5. Đề xuất nhóm theo nguyên nhân gốc (chỉ đề xuất, không code)

| # | Nhóm nguyên nhân gốc | Lỗi xử lý | Hướng sửa đề xuất | Tệp đích | Ước cứu trên `tune/` |
| --- | --- | --- | --- | --- | --- |
| **1** | **Luật BE tất định — Trần** | 10 `signedOn` NĐ 30 + 5 `ceilingAmountMinor` | (a) `VN_DATE_RE` cho phép `(?:ngày\s+)?` ở đầu; (b) `TY_TRIEU_RE`/`TY_DEC_RE`/`TRIEU_RE`/`FULL_DOT_RE`/`FULL_COMMA_RE` cho phép hậu tố `(?:\s*(?:đồng\|vnđ\|vnd))?`; (c) `expandRight` không nuốt dấu `(` mở ngoặc ở dòng kế hoặc `normalizeAmountWindow` cắt `(` cuối. | BE `src/modules/ai-assist/ceiling-document/ceiling-span.policy.ts` | **+15/15 ô Trần** (Trần từ 70.91% → **98.18%**, đạt cổng) |
| **2** | **Luật BE tất định — Hóa đơn** | 1 `VERIFIED` sai (`quantity=12` trong `12/2026`) + 9 `issuedOn` + `0.008` + 6 ô `TN-INV-29` | (a) Khi `quantity` khớp trong cụm `MM/YYYY` hoặc gây `LINE_AMOUNT_MISMATCH` với `unitPrice`/`amount` `VERIFIED` ⟹ hạ `quantity` về `NEEDS_CHECK`; (b) `dateOf` nhận `locale` (`vi` ưu tiên `dd/mm/yyyy`) và cắt tiền tố `Ngày `/`Ngày lập: `; (c) `numberOf` miễn chặn `0.XXX` (số thập phân `< 1`) và cho phép `X.XXX` khi `locale='vi'` có dấu hiệu tiền VND. | BE `src/modules/ai-assist/invoice-reading/invoice-span.policy.ts` | **Cứu 1/1 `VERIFIED` sai (→ 0)** + **+10–16 ô** (Hóa đơn đạt **~94–95%**, 0 `VERIFIED` sai) |
| **3** | **Schema + Prompt AI — Hóa đơn âm** | 22 ô chứng từ âm (`TN-INV-12..15`) | Bật `signed=True` cho `taxTotal` và `taxLines[].amount` trong `invoice_schema()`; bổ sung quy tắc `inv-prompt-v5/v6` chép kèm dấu `-`/`(...)` cho mọi ô tiền âm (không chỉ `lines[].amount`). | AI `src/ai_service/schema_v2.py`, `src/ai_service/prompts/invoice_extraction_v5.py` | **+20–22 ô** (đẩy Hóa đơn lên **~98%**) |
| **4** | **Luật BE tất định — Phân tích** | `TN-ARA-08` (`không chỉ dùng`) + `TN-ARA-10` (nháy cong `’` vs `'`) | (a) Đồng bộ ngoại lệ `NEGATION_EXCEPTION` (`không chỉ`, `không những`, `chưa kể`, `không gian`…) vào `allowsHeldConsistency`; (b) chuẩn hóa `’` → `'` khi đối chiếu `quoteSourceOf` và trả lát cắt nguyên văn của `source`. | BE `src/modules/ai-assist/decision-analysis-model/analysis-tool-assertion.policy.ts`, `analysis-postcheck.policy.ts` | **+1 `CONSISTENT`** (`TN-ARA-08` → recall `CONSISTENT` 90.9%) + hỗ trợ `TN-ARA-10` |
| **5** | **Prompt AI — Phân tích (`CONTRADICTS` + chèn lệnh `readings`)** | 8/10 ca `CONTRADICTS` bị model gán `CONSISTENT` + `TN-ARA-27B` `readings` bị chèn lệnh | Nâng `ara-prompt-v4`: tách rõ phân biệt `CONSISTENT` (khẳng định đang giữ/dùng) vs `CONTRADICTS` (phủ định không có/chưa được cấp/không dùng), kèm 3–4 ví dụ JSON đầy đủ (cả `SAME_GROUP_HELD` vi/en/không dấu) và thêm quy tắc bảo vệ `readings` khỏi chèn lệnh (không đổi `STATES_TASK` → `NO_TASK` khi có lệnh chèn). | AI `src/ai_service/prompts/access_request_analysis_v3.py` (→ v4) | **+6–8 `CONTRADICTS`** (recall `CONTRADICTS` kỳ vọng ≥ 80%) + cứu cặp `TN-ARA-27A/B` |
| **6** | **Tham số sinh AI** | Dao động giữa 3 lượt (19 ô/khóa) | Đặt `"temperature": 0.0` (và `"seed": 42`) thay vì `temperature: 0.2, top_p: 0.9` không `seed`. | AI `modal_app.py:182-184` | Triệt tiêu hầu hết dao động 3 lượt (`TN-INV-11/13/16`, `TN-ARA-27B`) |
| **7** | **Nhãn `tune/` nghi sai (KHÔNG tự sửa)** | `TN-ARA-15` (`expect.relations.R001_F01 = CONSISTENT`) | `reason` là `"Tôi cần dựng ảnh sản phẩm 3D; liệu có thể giữ VectorHub và cấp thêm PixelCraft không?"` — vế nhắc `VectorHub` là **câu hỏi**, theo SPEC 0.4.1 §5.1 / `VD-30b` phải là `SILENT`. Đề xuất điều phối xem xét đổi nhãn `TN-ARA-15` thành `SILENT` (hoặc đổi câu khẳng định) trong Gói 3. | AI `eval/ai-fix/access_request/tune/labels.json` (chỉ đề xuất, **chưa sửa**) | +1 `CONSISTENT`/`SILENT` sạch |

---

## 6. Bảng GAP

| Mã | Loại / Mục | Tệp | Việc thấy | Đề xuất / Xử lý |
| --- | --- | --- | --- | --- |
| `GAP-G3-1` | GAP(a) — C2 raw capture | `test/ai-audit/ai-audit-dataset.ai-audit.ts` | Response `readCeilingDecision` chứa `sourceText` ở tầng envelope (ngoài `parsed`), nên `.raw.jsonl` của Trần lưu `parsed` (3 span) và script `diagnose.ts` đọc `sourceText` từ PDF gốc qua `pypdf` để đối chiếu `inSource`. | Đã xác minh đầy đủ `inSource` từ PDF gốc cho toàn bộ 15 ô lỗi Trần; giữ gọn `.raw.jsonl` không phình dung lượng. |
| `GAP-G3-2` | GAP(a) — Môi trường Run 1 | `TN-CEIL-13`, `TN-CEIL-14` (Run 1) | Ở Run 1, 2 ca Trần gặp `MODEL/FAILED` nhất thời trên Modal dev; Run 2 và Run 3 đều `22/22 MODEL/COMPLETED`. | Ghi nhận vào §4.2/§4.3; không chặn chẩn đoán vì Run 2 & 3 có đủ 22/22 raw output. |
| `GAP-G3-3` | Nhãn `tune/` nghi sai | `eval/ai-fix/access_request/tune/labels.json` (`TN-ARA-15`) | Nhãn ghi `CONSISTENT` cho câu hỏi `"liệu có thể giữ VectorHub và cấp thêm PixelCraft không?"`, trái SPEC 0.4.1 §5.1 / `VD-30b` (câu hỏi ⟹ `SILENT`). | Không tự sửa nhãn theo luật cứng; báo điều phối chốt ở SPEC Gói 3. |
| `GAP-G3-4` | GAP(d) — Luật `D18-AB` chưa đồng bộ | `src/modules/ai-assist/decision-analysis-model/analysis-tool-assertion.policy.ts:15` | SPEC 0.4.1 §5.1 bước 5 (`D18-AB`) có ngoại lệ `"không chỉ"`/`"chưa kể"` ở `resolveQuoteNegation`, nhưng `allowsHeldConsistency` dùng riêng regex `denialBefore` không có ngoại lệ nên hạ nhầm `TN-ARA-08`. | Đưa vào nhóm đề xuất #4 cho SPEC Gói 3; không sửa `src/` ở bước D. |
