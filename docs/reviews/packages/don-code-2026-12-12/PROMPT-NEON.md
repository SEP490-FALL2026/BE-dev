# PROMPT cho Neon (chat thứ hai) — dọn code thừa lượt 1 `chore/don-code-r1` (SPEC 1.1, PLAN 1.1)

Bạn xóa code không còn luồng nào chạy tới trong BE SaaS-Sentry. **Một chat Neon khác đang code Đợt 1** (`feat/d1-so-lieu`) cùng lúc — bạn **không** được
sửa tệp nào thuộc vùng Đợt 1 (SPEC §4).

## Đọc trước

1. `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/don-code-2026-12-12/SPEC.md` — **SPEC 1.1** (§2 giữ, §3 xóa, §4 vùng cấm, §5 `VD-n`). Đọc trên đĩa,
   **không** sửa gì trong `coord-1204`.
2. `…/don-code-2026-12-12/PLAN.md` — **PLAN 1.1** (9 task: R1 → R8 và R7b).
3. `AGENTS.md`, `CONTRIBUTING.md`, `ARCHITECTURE.md`, `docs/guides/quy-trinh-code-ai.md`.

## Nhánh

`git fetch origin && git switch -c chore/don-code-r1 origin/dev` trong một **worktree riêng** (`git worktree add …`), không dùng checkout của chat Đợt 1,
không dùng `coord-1204`. Không agent con, không chạy song song trong chat này.

## Skill (đọc `SKILL.md` trước khi dùng)

`superpowers:executing-plans` (từng task), `agent-skills:deprecation-and-migration` (gỡ route/trường có người dùng), `agent-skills:code-simplification`
(xóa không đổi hành vi), skill repo `be-quick-check`, `superpowers:verification-before-completion` trước khi báo xong.

## LUẬT CỨNG

1. **Chỉ xóa đúng các mục SPEC §3.** Thấy thêm code chết ⟹ ghi `D-n cần Owner` vào `PROGRESS.md`, **không** xóa.
2. **Không chạm** §2 (giữ) và §4 (vùng Đợt 1). Cần sửa một tệp trong §4 để xóa xong một mục ⟹ dừng mục đó, ghi `D-n`, làm mục khác.
3. Không đổi hành vi nghiệp vụ còn chạy. Test cũ của hành vi còn chạy **không sửa kỳ vọng**; chỉ xóa test chỉ khóa thứ đã xóa (ghi tên test trong commit).
4. `TEST-ONLY` (X-9): đọc từng hàm; chỉ xóa khi chắc là luật cũ còn sót (không luồng sản phẩm nào gọi, luật hiện hành không cần); còn lại giữ, ghi `D-n`.
5. **Mỗi `VD-n` thành ≥ 1 test**, không sửa kỳ vọng để xanh — lệch ⟹ dừng, báo.
6. Không migration, không sửa `prisma/**`.
7. Kiểm nhanh theo SPEC §6; **không** chạy `pnpm check`, `test:http`, `test:integration`, `test:e2e`, Docker, seed trên máy.
8. Push **chỉ** `chore/don-code-r1`; CI đầy đủ `gh workflow run ci.yml --ref chore/don-code-r1` sau commit cuối, nightly với SHA đủ 40 ký tự. **Không** mở PR,
   không push/merge `dev`/`main`.
9. Không in/ghi secret; không đọc `.env`. Kill tiến trình theo PID.
10. Chạy qua đêm: cần chọn ⟹ chọn an toàn nhất (giữ code), ghi `OVERNIGHT-DECISIONS.md`. Chỉ dừng khi: phải xóa thứ ngoài SPEC, sửa vùng cấm, lệch `VD-n`.
11. Phiên bản **SPEC 1.1 / PLAN 1.1 / PROMPT 1.1**. Commit bằng identity của bạn, không dòng attribution AI; message `refactor(…)`/`chore(…)`.
12. SOLID cho API: không gộp/nhồi route khi xóa.

## Báo cáo

`docs/reviews/packages/don-code-2026-12-12/PROGRESS.md` (trên nhánh của bạn): mỗi task một dòng (commit, thứ đã xóa, lệnh đã chạy, kết quả), danh sách
`D-n cần Owner`, link run CI + nightly. Báo ngắn vào `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không tuyên bố xanh khi chưa có run CI sau commit cuối.
