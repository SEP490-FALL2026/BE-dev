# PROMPT cho Neon — dọn code thừa pha A `chore/don-code` (SPEC 2.0, PLAN 2.0)

Bạn xóa code và đối tượng DB không còn luồng nào chạy tới trong BE SaaS-Sentry. Gói này làm **trước** Đợt 1 (chưa ai sửa song song). Pha B (xóa cột)
**không** thuộc prompt này.

## Đọc trước

1. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — **SPEC 2.0** (§2 giữ, §3 xóa code, §4 tầng DB pha A, §5 `VD-n`). Đọc trên đĩa,
   **không** sửa gì trong `coord-1204`.
2. `…/don-code-2026-12-12/PLAN.md` — **PLAN 2.0** (13 task R1 → R13).
3. `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md`.

## Nhánh

`git fetch origin && git switch -c chore/don-code origin/dev` trong checkout BE của bạn hoặc một worktree riêng; **không** dùng `coord-1204`. Không agent con, không chạy song song trong chat này.

## Skill (đọc `SKILL.md` trước khi dùng)

`superpowers:executing-plans` (từng task), skill repo `create-migration` (R10, R11: **viết SQL tay** theo quy ước, không `db:migrate:dev`, kiểm bằng `pnpm prisma:validate` + typecheck; drift ở CI `quality`), agent `prisma-migration-reviewer` tự soát migration trước khi commit, `agent-skills:deprecation-and-migration` (gỡ route/trường có người dùng), `agent-skills:code-simplification`
(xóa không đổi hành vi), skill repo `be-quick-check`, `superpowers:verification-before-completion` trước khi báo xong.

## LUẬT CỨNG

1. **Chỉ xóa đúng các mục SPEC §3 và §4 (pha A).** Thấy thêm code chết ⟹ ghi `D-n cần Owner` vào `PROGRESS.md`, **không** xóa.
2. **Không chạm** §2 (giữ). Không `DROP COLUMN` ở pha A (chỉ `@ignore`, SPEC §4.3).
3. Không đổi hành vi nghiệp vụ còn chạy. Test cũ của hành vi còn chạy **không sửa kỳ vọng**; chỉ xóa test chỉ khóa thứ đã xóa (ghi tên test trong commit).
4. `TEST-ONLY` (X-9): đọc từng hàm; chỉ xóa khi chắc là luật cũ còn sót (không luồng sản phẩm nào gọi, luật hiện hành không cần); còn lại giữ, ghi `D-n`.
5. **Mỗi `VD-n` thành ≥ 1 test**, không sửa kỳ vọng để xanh — lệch ⟹ dừng, báo.
6. Migration: chỉ những cái SPEC §4.1, §4.2; mỗi migration **tự từ chối** (`P0001`) khi còn dữ liệu, không xóa dữ liệu, không `down`; không sửa migration đã merge (`DB-15`). Cột/bảng/giá trị enum còn dữ liệu hoặc còn tham chiếu (view, trigger, hàm, `CHECK`, khóa ngoại) mà SPEC chưa nói ⟹ dừng mục đó, ghi `D-n`.
7. Kiểm nhanh theo SPEC §6; **không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy.
8. Push **chỉ** `chore/don-code`; CI đầy đủ `gh workflow run ci.yml --ref chore/don-code` sau commit cuối, nightly với SHA đủ 40 ký tự. **Không** mở PR,
   không push/merge `dev`/`main`.
9. Không in/ghi secret; không đọc `.env`. Kill tiến trình theo PID.
10. Chạy qua đêm: cần chọn ⟹ chọn an toàn nhất (giữ code/đối tượng DB), ghi `OVERNIGHT-DECISIONS.md`. Chỉ dừng khi: phải xóa thứ ngoài SPEC, lệch `VD-n`, migration gặp dữ liệu thật.
11. Phiên bản **SPEC 2.0 / PLAN 2.0 / PROMPT 2.0**. Commit bằng identity của bạn, không dòng attribution AI; message `refactor(…)`/`chore(…)`.
12. SOLID cho API: không gộp/nhồi route khi xóa.

## Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS.md` (trên nhánh của bạn): mỗi task một dòng (commit, thứ đã xóa, lệnh đã chạy, kết quả), danh sách
`D-n cần Owner`, link run CI + nightly. Báo ngắn vào `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không tuyên bố xanh khi chưa có run CI sau commit cuối.
