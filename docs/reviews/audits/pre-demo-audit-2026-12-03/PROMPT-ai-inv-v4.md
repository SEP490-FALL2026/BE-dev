# Prompt sửa AI đọc hóa đơn — `inv-prompt-v4` (eval v3 trượt cổng)

> **Người làm: Owner (lane Claude Code Sonnet hoặc Codex).** Dán nguyên văn. Phiên bản: **ai-inv-fix 1.1** (đã qua 1 review Opus); prompt AI mới **`inv-prompt-v4`** (v3
> chưa từng deploy — không sửa tại chỗ để tránh trùng nhãn với log eval). Demo 07/12/2026: không đạt cổng trước **05/12 tối** ⟹ demo giữ `inv-prompt-v1` đang chạy.

Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Bối cảnh (đọc trước)

- Kết quả eval v3 trên Modal 03/12: `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/ai-eval-2026-12-03/` (`2026-12-03-inv-v3-run2.md`, `wrong-fields-run2.txt`, `*.cases.jsonl` — xem
  `sourceText` và output thật của từng mẫu) và `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/RESULTS-2026-12-03.md`. Run 2: 12 ô `VERIFIED` sai, 2 span ngoài `sourceText`, `taxLines` 5/6.
- Repo AI `D:/FPT/FALL2026/Code/AI-module-SEP` (`main` `a60cca6`): prompt `src/ai_service/prompts/invoice_extraction_v3.py`; dựng câu trả lời `parsing_v2.py`
  (`InvoiceParsed` — "never repaired or cut": **parsed = câu trả lời của model**); scorer `eval/eval_invoice_v3.py`; README §5a (app dev). **Trạng thái `VERIFIED`/`NEEDS_CHECK`
  do BE gán** (`invoice-span.policy.ts` `spanToValue`; span ngoài văn bản đã thành `NEEDS_CHECK`/`NOT_VERBATIM`). BE lưu `promptVersion` là chuỗi tự do, không so sánh.
- Skill: `superpowers:systematic-debugging`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`.

Worktree mới: `git -C D:/FPT/FALL2026/Code/AI-module-SEP worktree add -b feat/inv-prompt-v4 D:/FPT/FALL2026/Code/ai-inv-v4 origin/main`. Không commit `.pytest_temp/`.

## Phân loại 12 ô sai — **mọi sửa nằm ở prompt v4** (không thêm hậu kiểm trong AI)

**Lỗi model (sửa bằng prompt):**

| Mẫu                 | Ô                                                                  | Kỳ vọng ⟹ thực tế                                                                                     | Luật prompt                                                                                                                                                                     |
| ------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EV-06, EV-14, EV-17 | `lines[*].unitPrice`, `lines[1].amount` (gồm 2 span ngoài văn bản) | dòng chỉ in **một** số tiền (vd. `1 6.25 2026-12`) ⟹ model đặt số đó vào `unitPrice` rồi bịa `amount` | Dòng có số lượng và **chỉ một số tiền** ⟹ số đó là `amount`, `unitPrice` = null; thêm một ví dụ (không lấy chữ từ mẫu EV) có số lượng 1 và một số tiền                          |
| EV-02               | `lines[1].description`                                             | `Visio Plan 2` ⟹ `Visio Plan`                                                                         | Giữ nguyên tên dòng như in, không cắt số/ký hiệu cuối (phiên bản, %, …)                                                                                                         |
| EV-07               | `lines[1].description`                                             | `Discount -10%` ⟹ `Discount`                                                                          | (cùng luật trên)                                                                                                                                                                |
| EV-06               | `taxLines[0].label`                                                | `Tax` ⟹ `Tax 10`                                                                                      | Thuế suất in **kèm "%"** thì giữ trong `label` như in (đáp án EV-01/02/13 `Tiền thuế GTGT 10%`); thuế suất là **số trơn tách riêng** thì `label` chỉ phần chữ, số đi vào `rate` |
| EV-11, EV-12        | `header.sellerName`                                                | null ⟹ `2026-12-01`; `EU SaaS` ⟹ `EUR EU SaaS`                                                        | Không lấy ngày, mã tiền tệ hay số làm (một phần) tên người bán; không chắc ⟹ null                                                                                               |
| EV-01, EV-02, EV-13 | `header.issuedOn`                                                  | `Ngày 01 tháng 12 năm 2026` ⟹ `01 tháng 12 năm 2026`                                                  | `Ngày dd tháng mm năm yyyy` ⟹ lấy cả chữ "Ngày"; `Ngày: dd/mm/yyyy` ⟹ bỏ nhãn (BE đọc cả hai ra cùng một ngày)                                                                  |

**Nghi do đáp án (KHÔNG sửa đáp án, KHÔNG nới scorer):**

| Mẫu   | Ô                 | Kỳ vọng ⟹ thực tế | Ghi chú                                                                                                   |
| ----- | ----------------- | ----------------- | --------------------------------------------------------------------------------------------------------- |
| EV-11 | `header.currency` | `$` ⟹ `CAD`       | Văn bản `Currency CAD $ 50.00` — `CAD` có thật; đáp án `$` đặt để BE báo mơ hồ. Ghi `D-n "cần điều phối"` |

Ô nhóm này chỉ được ghi `D-n "cần điều phối"` vào `docs/OVERNIGHT-DECISIONS-inv-v4.md` (tạo thư mục `docs/` trong repo AI) kèm đề xuất đổi đáp án ở **cả BE và AI** (giữ giống
từng byte, SHA-256 hiện `6e71e52d…9344`). Điều phối quyết.

## LUẬT CỨNG

1. Không đổi contract trả lời (schema v2) BE đang đọc; **không** thêm hậu kiểm/sửa câu trả lời trong AI (muốn thì ghi D-n); không đổi scorer/cổng/đáp án để qua; không xóa test.
2. Tạo `prompts/invoice_extraction_v4.py` (`PROMPT_VERSION = "inv-prompt-v4"`), giữ v3 nguyên. Trỏ **cả hai** chỗ chọn prompt (`app.py`, `app_v2.py`) sang v4 và cập nhật test ghi cứng
   `inv-prompt-v3`: `tests/test_app.py:50`, `tests/test_invoice_app.py:100`, `tests/test_prompts.py:11,30`. Thêm test cho các luật mới của prompt (test nằm trong `tests/`).
3. **Cấm đưa chữ của mẫu EV-01..17 vào ví dụ trong prompt** (tránh học thuộc bài eval); ví dụ phải là chữ mới.
4. Được sửa nhãn meta `promptVersion` ghi cứng `"inv-prompt-v3"` trong `eval_invoice_v3.main` để lấy từ `/healthz` hoặc câu trả lời — **không** đụng cách chấm.
5. Kiểm local đủ: `.venv/Scripts/python.exe -m pytest -q`, `ruff check .`, `ruff format --check` (file đụng tới). Repo AI không có CI.
6. **Eval thật chỉ trên app dev** (README §5a, Secret riêng `saas-sentry-ai-dev`):
   `AI_APP_NAME=saas-sentry-ai-dev uv run modal deploy modal_app.py` (**thiếu biến này là deploy nhầm app demo — cấm**) ⟹ gọi `/v1/warmup` ⟹
   `uv run python -m eval.eval_invoice_v3 --base-url <dev URL> --save-cases eval/reports/<date>-inv-v4-runN.cases.jsonl --out eval/reports/<date>-inv-v4-runN.md` ⟹ cuối cùng
   `uv run modal app stop saas-sentry-ai-dev`. Đo chi tiêu bằng `modal billing summary` trước/sau; dừng và báo nếu vượt **$3**. Tối đa **4 lượt eval**.
7. **Cổng** = `verifiedWrong == 0` **và** tự kiểm `outsideSpans == 0` (dòng "Gate: PASS" chưa đủ — `eval_passes` không xét `outside`) **và** `taxLines` 6/6 **và** latency max < 100 s.
   **Đạt = 2 lượt liên tiếp trên cùng một commit, không sửa gì giữa hai lượt.** Sau một lượt chỉ còn ô thuộc nhóm "nghi do đáp án" ⟹ dừng, báo "đạt có điều kiện", chờ điều phối
   (không đốt hết 4 lượt). Không đạt sau 4 lượt ⟹ dừng, báo, giữ v1 cho demo.
8. **Không** `modal deploy` app demo, **không** redeploy app demo từ `main` (lưu ý: `main` hiện đã trỏ sang v3 dù v3 trượt cổng). Push nhánh `feat/inv-prompt-v4`; không PR, không push `main`.
   Commit nhỏ tiếng Anh, không attribution AI. Bí mật: token không in ra log/báo cáo.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-ai-inv-v4.txt`

Từng ô ở hai bảng: luật prompt nào đã thêm, test nào; kết quả từng lượt eval (`verifiedWrong`, `outsideSpans`, `taxLines`, latency, sha commit), chi tiêu trước/sau; D-n mới;
`git log --oneline origin/main..HEAD`; kết luận: đạt 2 lượt liên tiếp / đạt có điều kiện / không đạt.
