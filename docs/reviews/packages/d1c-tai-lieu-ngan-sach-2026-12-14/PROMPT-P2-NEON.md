# PROMPT pha 2 cho Neon — Đợt 1c `feat/d1c-van-ban-tran` (BE + AI-module) — SPEC 1.5, PLAN 1.6

Thứ tự ưu tiên khi tài liệu khác nhau: **SPEC 1.5 > PLAN 1.6 > prompt này > skill > tài liệu repo.** Bạn code pha 2 Đợt 1c: Finance đính tùy chọn văn bản giao Trần (PDF lớp chữ)
vào kỳ, bấm kiểm; AI đọc năm, số tiền, ngày ký; BE chấm và cảnh báo (không chặn).

## Điều kiện bắt đầu (SPEC §5.3)

- **AI-module (P2-1, P2-2):** sau `git fetch origin` (BE): `git ls-tree origin/dev prisma/migrations/20261231005600_budgets_form_documents` có kết quả.
- **BE (P2-0, P2-3 → P2-5):** `git ls-tree origin/dev src/modules/budgets/budget-forms/ceiling-form.policy.ts` có kết quả (làn Bảo đã merge) **và** thời điểm merge của PR làn Bảo
  (`gh pr list --state merged --search "head:feat/d1c-tai-lieu" --json mergedAt`) ≤ 22/12/2026 23:59 giờ VN. Sau mốc ⟹ bỏ phần BE, giữ nhánh AI-module không merge. Nhánh BE tạo từ
  `origin/dev` **sau** khi điều kiện đạt.
- Thiếu ⟹ không tạo nhánh phần đó, một dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1c-van-ban-tran CHƯA-BẮT-ĐẦU <phần> <lý do>`, dừng phần đó.

## Đọc trước

BE `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/SPEC.md` §0 → §3, §4.7, §4.8 (tệp kỳ, cột `ceiling_document_check`, cảnh báo, kiểm lại dưới khóa), §5, §6 (cột Làn = P2),
§7 (Làn = P2), §8; `PLAN.md` mục "Làn", "Task — pha 2", "VD → tệp test". AI-module: `AGENTS.md`, `README.md`, `eval/eval_invoice_real.py`. BE: `AGENTS.md`, `ARCHITECTURE.md` (tầng:
`ai-assist` import `budgets/public`, không chiều ngược), `docs/rules/security-jobs.md`.

## Nhánh và thứ tự

Nhánh `feat/d1c-van-ban-tran` ở AI-module (từ `origin/main`) và BE (từ `origin/dev`). Tuần tự P2-1 → P2-2 (AI-module) rồi P2-0 → P2-3 → P2-4 → P2-5 (BE). P2-2 chạy eval trên app dev
`saas-sentry-ai-dev` chỉ khi Owner đã ghi cho phép trong tin nhắn giao việc (deploy commit P2-1 lên app dev, ghi SHA, chạy, rồi `uv run modal app stop saas-sentry-ai-dev`); chưa có ⟹
ghi `GAP-n`, không chạy. Không API trả phí, không dữ liệu thật.

## Skill

`superpowers:executing-plans` + `superpowers:test-driven-development`; P2-0: `.claude/skills/create-migration/SKILL.md` + agent `prisma-migration-reviewer`;
`superpowers:verification-before-completion` cuối pha.

## LUẬT CỨNG

1. Làm đúng SPEC 1.5. Ghi `GAP-n` vào bảng GAP của `PROGRESS-1C-P2.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm (D16-AC, `docs/reviews/templates/PROMPT-CODER-LUAT-CUNG.md`):
   - (a) SPEC chưa nói ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Test có kỳ vọng không nằm trong bảng `C-n`/`MUT-n` ⟹ ghi GAP kèm tên test và kỳ vọng.
   - (d) SPEC lệch code thật ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
     Hóa đơn (`/v2/extractions/invoice`, `readInvoice`) **không đổi hành vi**
     (`allow_ocr=True`, `busy_is_unavailable=False` mặc định).
2. `budgets` không import `ai-assist`. Cảnh báo tính lúc đọc theo Trần hiện tại. `CEILING_AI_TRUSTED` mặc định `OFF`; bật là việc Super Admin sau khi đọc báo cáo eval.
3. Mỗi `C-n` cột Làn = P2 ≥ 1 test ở tệp ghi trong PLAN; không sửa kỳ vọng; unit spec cạnh tệp. AI-module: `uv run pytest -q --basetemp=./.pytest_temp`, `uv run ruff check src tests`
   xanh. Migration P2-0 đúng tên SPEC §5.2; gate `migration-order` đỏ ⟹ dừng phiên, báo điều phối.
4. Chỉ sửa / tạo tệp trong danh sách task PLAN 1.6. Cần tệp khác ⟹ dừng phiên. Không nới test / gate / fixture hợp đồng để xanh (`MANIFEST.sha256` chỉ thêm tệp hợp đồng mới);
   `uv.lock` chỉ qua `uv`. Đổi route / DTO ⟹ cùng commit sinh lại `openapi.json`, `docs/generated/*`, cập nhật manifest và số route ghim.
5. BE: không chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy; cuối pha `gh workflow run ci.yml` + `nightly.yml` trên SHA 40 ký tự; MUT CI nhánh tạm
   `mut/d1c-<MUT>` (một thay đổi, đỏ đúng test SPEC §7, xóa sau khi ghi).
6. Push chỉ nhánh `feat/d1c-van-ban-tran` (hai repo) và `mut/d1c-*`. Không mở PR, không merge, không deploy / dừng app demo `saas-sentry-ai`. Không `git stash`. Commit không attribution AI.
7. Không agent con khác, không chạy hai phiên song song.

## Báo cáo

BE `PROGRESS-1C-P2.md`: mỗi task một dòng, kết quả eval (đạt / không, số liệu, SHA app dev, link báo cáo AI-module), bảng MUT, bảng `GAP-n`, link CI + nightly. Một dòng cuối
`"D:/FPT/FALL2026/NOTE MD/logs.txt"`: `<dd/mm hh:mm giờ VN> feat/d1c-van-ban-tran <SHA 7 BE> <SHA 7 AI> eval <đạt|không|chưa-chạy> <số GAP>`.
