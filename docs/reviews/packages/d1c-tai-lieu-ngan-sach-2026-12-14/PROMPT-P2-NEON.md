# PROMPT pha 2 cho Neon — Đợt 1c `feat/d1c-van-ban-tran` (BE + AI-module; SPEC 1.4, PLAN 1.5 phân công)

Bạn code pha 2 Đợt 1c: Finance đính tùy chọn văn bản giao Trần (PDF lớp chữ) vào kỳ, bấm kiểm; AI đọc năm, số tiền, ngày ký; BE chấm và cảnh báo (không chặn).

**Điều kiện bắt đầu:** tin nhắn giao việc của Owner ghi ngày ≤ 22/12/2026 **và** sau `git fetch origin` (BE): `git ls-tree origin/dev prisma/migrations/20261231007100_budgets_form_documents`
có kết quả (PR migration làn Neon đã merge). Thiếu ⟹ không tạo nhánh, một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1c-van-ban-tran CHƯA-BẮT-ĐẦU <lý do>`, dừng.

## Đọc trước (mâu thuẫn: SPEC 1.4 > PLAN 1.4 > skill > tài liệu repo)

BE `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §0, §2, §4, §5 (C-28 → C-37), §6, §7; `PLAN.md` phần pha 2 + "Phân công 1.5". AI-module: `AGENTS.md`, `README.md`, `eval/eval_invoice_real.py`.
BE: `AGENTS.md`, `ARCHITECTURE.md` (tầng module: `ai-assist` import `budgets`, không chiều ngược).

## Nhánh và thứ tự

Hai repo, nhánh cùng tên `feat/d1c-van-ban-tran` từ `origin/dev` (BE) và `origin/main` (AI-module). Tuần tự P2-1 → P2-5. **P2-3 → P2-5 (BE) chỉ bắt đầu khi** `git ls-tree origin/dev src/modules/budgets/version/form/version-form-reader.policy.ts` có kết quả (làn
Bảo đã merge); chưa có ⟹ dừng sau P2-2, ghi `logs.txt`, chờ. Làn Bảo chưa merge trước 22/12 ⟹ bỏ P2-3 → P2-5 (D14-54). P2-2 chạy eval trên dịch vụ AI
của nhóm (Modal), không API trả phí.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development`; `superpowers:verification-before-completion` cuối pha.

## LUẬT CỨNG

1. Làm đúng SPEC 1.4. Điều chưa nói: giữ hành vi hiện có, ghi `D-n` vào `PROGRESS-1C-P2.md`, làm tiếp. Hóa đơn (`/v2/extractions/invoice`, `readInvoice`) **không đổi hành vi**
   (`allow_ocr` mặc định `True`).
2. `budgets` không import `ai-assist`. Cảnh báo tính lúc đọc theo Trần hiện tại. `CEILING_AI_TRUSTED` mặc định `OFF`; bật hay không là việc Super Admin sau khi đọc báo cáo eval.
3. Mỗi `VD-n` ≥ 1 test đúng mức; không sửa kỳ vọng; unit spec cạnh tệp. AI-module: `uv run pytest`, `uv run ruff check` xanh.
4. Chỉ sửa / tạo tệp trong danh sách task PLAN. Cần tệp khác ⟹ dừng phiên. Không nới test / gate / fixture hợp đồng để xanh (cập nhật `MANIFEST.sha256` chỉ cho tệp hợp đồng mới).
5. BE: không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy; cuối pha CI + nightly SHA 40 ký tự; MUT CI nhánh tạm `mut/d1c-<MUT>`.
6. Push chỉ nhánh `feat/d1c-van-ban-tran` (hai repo) và `mut/d1c-*`. Không PR, không merge, không deploy Modal production nếu chưa được Owner cho. Không `git stash`. Commit không attribution AI.
7. Không agent con khác, không chạy song song.

## Báo cáo

BE `PROGRESS-1C-P2.md`: mỗi task một dòng, kết quả eval (cổng đạt / không, số liệu, link báo cáo AI-module), bảng MUT, bảng `D-n`, link CI + nightly. Một dòng cuối
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1c-van-ban-tran <SHA 7 BE> <SHA 7 AI> eval <đạt|không> <số D-n>`.
