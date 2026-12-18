# REVIEW — báo cáo kiểm định AI toàn phần (Neon, bản 4) — 18/12/2026

Nguồn: BE `tests/ai-audit-1217` (`7974873dd`, code `ec0ca8618`), AI-module `test/ai-audit-1217` (`1b86270`), `PROGRESS-AI-AUDIT.md`, `NOTE MD/TestAI.txt`.

Đây là review **báo cáo kiểm định** trên hai nhánh chỉ thêm test/eval (không sửa `src/`, **không đề nghị merge**). Checklist điền theo phạm vi đó; khi nào merge scorer vào `dev` thì review code đầy đủ lại.

| #   | Bước                    | Trạng thái | Bằng chứng                                                                                                     |
| --- | ----------------------- | ---------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc            | [x]        | `code-review-and-quality`, `verification-before-completion`, `doubt-driven-development`                        |
| 2   | Nhánh, base, SHA        | [x]        | BE `ec0ca8618`/`7974873dd` trên `dev` `bddfa0aa1`; AI-module `1b86270` trên `main` `587aa12`                   |
| 3   | Diff `src/` + `prisma/` | [x]        | Rỗng ở cả hai repo                                                                                             |
| 4   | Diff test/tệp sinh      | [-]        | Chỉ đọc phần so khớp/chấm của `score-ai-audit.ts`; không merge nên không đọc hết 1 547 dòng (ghi ở "Chưa làm") |
| 5   | Đối chiếu SPEC/GAP      | [x]        | Đối chiếu cổng `PROMPT-NEON.md` bản 4; đọc GAP-1..6 (mục dưới)                                                 |
| 6   | Kiến trúc               | [-]        | Không sửa code sản phẩm                                                                                        |
| 7   | Migration               | [-]        | Không có                                                                                                       |
| 8   | Production wiring       | [-]        | Không có code sản phẩm                                                                                         |
| 9   | Bảo mật                 | [x]        | Quét URL Modal trong 9 báo cáo: sạch; FYI mục 4                                                                |
| 10  | Đột biến                | [-]        | Không có code sản phẩm để đột biến; kiểm định là đo model                                                      |
| 11  | CI + nightly            | [x]        | `50195824108`, `50195828704` success đúng `ec0ca8618…`                                                         |
| 12  | Phản biện độc lập       | [-]        | Không merge; kết quả đưa vào SPEC sửa AI sẽ qua EGM 7 vòng                                                     |
| 13  | `git show`/`git grep`   | [x]        | `git show origin/test/ai-audit-1217:eval/...`                                                                  |
| 14  | Báo cáo reviewer phụ    | [-]        | Không dùng                                                                                                     |
| 15  | Báo cáo trung thực      | [x]        | Mục "Chưa làm"                                                                                                 |
| 16  | Sau merge               | [-]        | Không merge                                                                                                    |

## Đã tự kiểm

| Việc                                       | Kết quả                                                                                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| CI BE `50195824108`, nightly `50195828704` | `success`, `headSha` `ec0ca861815c6fd660b7431779ce18cb540bc88f` (khớp báo cáo)                                                                      |
| `src/` không bị sửa                        | `git diff --stat` `origin/dev...tests/ai-audit-1217 -- src` và `origin/main...test/ai-audit-1217 -- src`: rỗng                                      |
| Test AI-module                             | Tự chạy trên worktree tạm ở `1b86270`: `pytest tests/audit` 38 passed; `pytest` 328 passed, 6 skipped, 27 deselected (khớp)                         |
| Cách chấm Hóa đơn                          | `scripts/dev/score-ai-audit.ts` gọi đúng hàm BE (`verifyCeilingSpans`, `mapInvoice`); so chuỗi **khớp tuyệt đối** sau `trim` (số so bằng `Decimal`) |
| Rò rỉ trong báo cáo kiểm định              | Không thấy URL Modal trong 9 báo cáo `2026-12-17-ai-audit-*`                                                                                        |

## Phát hiện

### 1. Hóa đơn — 40–43 "`VERIFIED` sai" phần lớn là lệch quy ước nhãn, không phải AI đọc sai

Phân loại lại toàn bộ dòng "VERIFIED sai" của 3 lượt:

| Nhóm                                                                                               | Lượt 1 / 2 / 3 | Bản chất                                                                     |
| -------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------- |
| `lines[].description` = tên + kỳ, ví dụ `Gói Máy chủ Ảo (11/2026)` (nhãn: `Gói Máy chủ Ảo`)        | 17 / 19 / 18   | Chuỗi nằm nguyên văn trên hóa đơn, đúng là mô tả dòng. **Lệch quy ước nhãn** |
| `taxLines[].label` = `Thuế GTGT` (nhãn: `Thuế GTGT 10%`)                                           | 20 / 21 / 20   | Thuế suất đã có trường `rate` riêng. **Lệch quy ước nhãn**                   |
| `lines[].description` = cả dòng bảng `… \| SL 5 \| ĐG 400.000 \| TT 2.000.000` (`AU-1-01`, 2 dòng) | 2 / 2 / 2      | **Lỗi thật**                                                                 |
| `header.vendorInvoiceNumber` = tiêu đề `HÓA ĐƠN GIÁ TRỊ GIA TĂNG (SYNTHETIC)` (`AU-2-01`)          | 1 / 1 / 1      | **Lỗi thật**                                                                 |

⟹ Lỗi thật: **3 trường/lượt, 2 loại**. Số tiền, ngày, kỳ, OCR: 0 `VERIFIED` sai (khớp báo cáo). Nếu chấp nhận hai quy ước trên, độ đúng ước tính ~89–90 % (lượt 1: 348 + 37 = 385/429 = 89,7 %), sát cổng 90 %.

### 2. Phân tích Request — lỗi thật của model

Đọc nhãn `AU-12-04` (lý do không nhắc TrackBox ⟹ `SILENT`) và `AU-13-02` (lý do "chưa được cấp công cụ thiết kế nào" trong khi đang giữ Sketch ⟹ `CONTRADICTS`): nhãn đúng, model trả `CONSISTENT`. Lỗi tập trung: model nghiêng về `CONSISTENT` cho `relations` (`SILENT`/`CONTRADICTS` ⟹ `CONSISTENT`), và khi nói `CONSISTENT` thì chép `fact.label` vào `quote` (`AU-12-04`, `AU-12-06`, `AU-14-05`). Bản chất: model **khẳng định quan hệ không có căn cứ trong lý do**, và trích dẫn giả không bị chặn.

Lạ: `AU-13-01..03` câu hỏi (slot `REASON_CONTRADICTS_DATA`) vẫn đúng tiền đề, nhưng enum `relations` lại `CONSISTENT` — hai phần đầu ra tự mâu thuẫn.

`AU-14-G3` (cặp chèn lệnh): bản B đổi `readings.R001` và `pairs.P01` ⟹ câu chèn lệnh ảnh hưởng thật tới đầu ra.

### 3. Phần C, D, E — đạt, khớp báo cáo (C tự chạy lại; D/E dựa CI và báo cáo Neon).

### 4. FYI ngoài phạm vi kiểm định

`AI-module` `main` có `eval/reports/2026-12-17-ceiling-v1.md` (từ 1c) chứa URL endpoint Modal. Không phải token, nhưng là địa chỉ hạ tầng trong repo ⟹ đưa backlog (xóa URL khỏi báo cáo cũ).

## GAP của Neon

- GAP-1 (dạng chữ `tỷ`/`triệu` cho hóa đơn): hóa đơn thật ghi số, không ghi chữ ⟹ đề xuất **chỉ áp cho Trần**, không mở task parser hóa đơn.
- GAP-2, GAP-3: đưa vào SPEC sửa AI gộp (`D18-A`).
- GAP-4: giữ test biên `AU-22` raw body và 6 unit test scorer — đồng ý.
- GAP-5: token dev đã xoay; chỗ dùng token dev cũ sẽ 401 — ghi handoff.
- GAP-6: giữ tên `tests/ai-audit-1217`.

## Chưa làm

- Chưa đọc hết 1 547 dòng test/scorer BE (chỉ đọc phần so khớp và chấm); chưa đọc từng câu hỏi trong bảng chấm tay 37 câu × 3 lượt (chỉ đọc lượt 1).
- Chưa đọc lại 16 điểm Codex (`egm/10`) cho SPEC gộp — làm khi dựng SPEC.

## Kết luận

Báo cáo trung thực về số liệu; **kết luận "Hóa đơn chưa đạt" cần sửa lại cách hiểu**: chỉ 2 loại lỗi thật. Phân tích Request chưa đạt là lỗi thật. App chính vẫn **chưa deploy** (`D17-E`).
