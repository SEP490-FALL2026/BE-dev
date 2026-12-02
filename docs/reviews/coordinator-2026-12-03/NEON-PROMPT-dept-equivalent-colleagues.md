# Prompt cho Neon — PR #133 lượt 2: sửa S-5 + "phòng đã có" chỉ đếm đồng nghiệp + chạy lại nhóm B
> **Người làm: Owner (qua Neon)**

> Owner dán nguyên văn phần dưới vào Neon. Cần Docker Desktop cho phần chạy lại B. Thay cho bản trước của file này.

---

Repo BE NestJS/Prisma đồ án SaaS-Sentry. Trả lời tiếng Việt; tên file/hàm/commit giữ tiếng Anh.

## Bối cảnh

Lượt chạy lại nhóm B (PR #133 `a9f406ef7`, báo cáo `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/RESULTS-B-2026-12-03.md`): primary 97 %, nhưng cổng `confidentWrong = 0` trượt ở X08 do lỗi BE **S-5**. Phân tích đầy đủ + cách sửa: `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/REVIEW-RESULTS-opus.md` mục **"Lượt 3"** — đọc đủ trước khi làm.

Làm trong worktree `D:/FPT/FALL2026/Code/ai-postcheck` (nhánh `fix/ai-dept-equivalent-postcheck`). `git pull` trước. Không đụng working tree chính BE.

## Việc 1 — sửa S-5 (commit riêng, TDD trước)

`quotesTool` (`src/modules/ai-assist/decision-analysis*/analysis-tool-names.policy.ts`) so trên chuỗi đã bỏ dấu nên "gọi Teams"/"bạn team" khớp neo `goi Teams`/`ban Teams` của gói "Canva (plan: Teams)". Sửa **chỉ thân `quotesTool`**, giữ chữ ký:

- tính bản giữ dấu thẳng hàng với `source`: `marked = fold(reason, true).replace(/[\p{Pd}\s]+/gu, ' ').trim()`;
- neo có tên bắt đầu `goi ` hoặc `ban ` chỉ được chấp nhận khi `keepsPlanPrefix(marked.slice(index, end))` đúng (đoạn gốc là "gói"/"bản" có dấu); nếu `marked.length !== source.length` ⟹ bỏ mọi neo tiền tố;
- neo khác giữ nguyên; `allowsAnchor` vẫn chạy trên `source`. Áp cho CONSISTENT và CONTRADICTS, mọi loại fact.

Spec (viết trước, phải đỏ rồi xanh) — 9 ca ở review Lượt 3: X08 "gọi Teams" ⟹ SILENT và `DUP_HELD` ra ASK_MORE; X02 "bạn team lead" ⟹ SILENT; "gói Teams" có dấu ⟹ CONSISTENT; như trên dạng NFD ⟹ CONSISTENT; "bản Team" ⟹ CONSISTENT; không dấu "goi Teams" ⟹ SILENT (đánh đổi bảo thủ); CONTRADICTS với quote "gọi Teams" ⟹ SILENT; neo không tiền tố "Canva Teams" ⟹ CONSISTENT; mọi spec R5-C hiện có vẫn xanh.

## Việc 2 — "phòng đã có công cụ tương đương" chỉ đếm đồng nghiệp (commit riêng, TDD)

Quyết định Owner 03/12: fact `DEPT_HAS_EQUIVALENT` hiện tính cả ghế của chính người xin, trùng ý với `SAME_GROUP_HELD`. Luật mới: chỉ đếm ghế của **người khác** trong phòng (loại người thụ hưởng của chính Request/dòng mà fact thuộc về; Request nhóm/phiếu xét theo từng dòng). Không còn ai khác giữ ⟹ không sinh fact. `SAME_GROUP_HELD` không đổi.
Bắt đầu từ `analysis-facts.service.ts` (~dòng 147) và query ghế của phòng. Spec: chỉ người xin giữ ⟹ không có fact DEPT; người xin + đồng nghiệp cùng giữ ⟹ fact chỉ nêu đồng nghiệp; Request nhóm/phiếu hai người; người xin chưa giữ gì, đồng nghiệp giữ ⟹ fact giữ nguyên.

Cả hai việc dùng chung `analysis-context-v5` (PR chưa deploy — giữ v5). Cập nhật `docs/reviews/ai-postcheck-2026-12-03/CHANGES.md`. Nếu mô tả fact trong OpenAPI nói phạm vi "phòng" thì sửa + `pnpm openapi:export`.

Kiểm nhanh: `pnpm typecheck`, eslint theo file đổi, `pnpm rules:check`, `pnpm arch:check`, `jest src/modules/ai-assist`. Không full suite (CI chạy theo PR). Commit tiếng Anh, không attribution; push nhánh (PR #133 cập nhật). Chờ CI PR xanh (`gh pr checks 133 --watch`); đỏ thì so với run CI `dev` cùng ngày trước khi kết luận.

## Việc 3 — harness + chạy lại nhóm B

1. `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/data/expect-lib.mjs`: kỳ vọng `DEPT_HAS_EQUIVALENT` theo luật đồng nghiệp; N02 và X09 nhận `CONSISTENT|SILENT` ở fact này (quyết định điều phối 03/12: dao động model 4B, quan hệ không hiện trên thẻ). Ghi vào README mục ghi chú 03/12 và vào báo cáo.
2. Lưu trữ dữ liệu lượt 03/12 (`pre-w*`, `post-w*`, `expect-b*`, `state*`, `results-b*`) vào `data/archive-2026-12-03/` trước khi chạy.
3. Chạy lại **chỉ nhóm B** đúng như `NEON-PROMPT-e2e-rerun-b.md` (trong `D:/FPT/FALL2026/Code/specs-1203/docs/reviews/coordinator-2026-12-03/`, hoặc `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/docs/specs-2026-12-03:docs/reviews/coordinator-2026-12-03/NEON-PROMPT-e2e-rerun-b.md`) — worktree mới từ tip PR #133, compose `slm-e2e` DB mới, seed v5b, `.env` từ BE chính (không in token), setup `--verify`, `predict-b --write`, 3 wave pre ⟹ freeze ⟹ MODEL ⟹ score, routes, B-seed. Không `--force`. Đọc `expect-b.drift.json` và liệt kê các ca đổi tập fact do luật đồng nghiệp (vd N03/X13).
4. Viết `RESULTS-B-2026-12-03-r2.md` (chỉ số, cổng cứng, ca sai + nguyên nhân, số lần gọi model; dừng nếu > 120). Dọn: dừng API/worker, `docker compose -p slm-e2e --profile storage down -v`, gỡ worktree, xóa `.env.seed.e2e`.

## Báo cáo cho điều phối (Claude)

Hash 2 commit + spec thêm, kết quả kiểm, CI PR #133, chỉ số B + cổng cứng, ca đổi tập fact, số lần gọi model, việc dọn.
