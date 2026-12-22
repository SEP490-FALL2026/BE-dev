# HANDOFF 6 — chat điều phối 15/12/2026 (đêm) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ BE `docs/reviews/coordinator/2026-12-15/HANDOFF-CHAT-5.md` (§1 cách làm, §3 việc — phần đã xong ghi dưới) ⟹ BE `docs/reviews/coordinator/2026-12-13/DECISIONS.md`
> (D15-1 → D15-31) ⟹ gói Đợt 2 `docs/reviews/packages/d2-thu-hoi-2026-12-13/` (SPEC 0.10a, PLAN, PROMPT-B, PROGRESS-A/B) ⟹ gói 1c `docs/reviews/packages/d1c-tai-lieu-ngan-sach-2026-12-14/`
> (SPEC 1.5, PLAN 1.6, 3 prompt) ⟹ memory `MEMORY.md`. File này để ngoài Git (`.dev/docs`); chat sau có thể chép vào BE `docs/reviews/coordinator/2026-12-15/` cùng PR tài liệu kế tiếp.

## 1. Luật làm việc mới trong chat này (đã ghi `D:/FPT/FALL2026/AGENTS.md` §3–§4, `CLAUDE.md`, memory)

- **EGM đầy đủ 7 vòng** cho mỗi gói SPEC/PLAN: `egm-design`, `egm-codebase-details`, `egm-implementation-readiness` chạy **trên Codex model mạnh** (agent `codex:codex-rescue`,
  agent bọc `model: "sonnet"`, chỉ đọc, `--effort high`, theo persona + brief, trả nguyên văn) — **không dùng Opus**; `egm-zoom-out`, `egm-inventive-catalyst`, `egm-comprehension` và
  **một vòng gộp structural + style** (spawn `egm-structural`, brief thêm checklist `egm-style`) chạy Sonnet. Phần sửa lớn sau EGM ⟹ 1 reviewer implementation-readiness đọc riêng (Codex).
  Không chạy bản Codex trùng; gói nhạy cảm cần thêm góc nhìn ⟹ soạn prompt Antigravity (Neon, High) để Owner gửi.
- **Review code chuẩn đầy đủ** (AGENTS.md §4): đọc hết diff `src/` + `prisma/`, so migration/trigger với bản trước, tự chạy ≥ 5 đột biến (worktree tạm: junction `node_modules` sang
  checkout chính, `./node_modules/.bin/prisma generate`, `./node_modules/.bin/jest <spec>`; xóa junction bằng `cmd /c rmdir` trước `git worktree remove`), CI + nightly + MUT đúng SHA,
  production wiring, kiểm sau merge; tối đa 1 subagent Opus cho phần ít rủi ro; báo rõ đã / chưa kiểm.
- Báo cáo reviewer lưu `D:/FPT/FALL2026/.dev/docs/egm-<ngày>/<gói>/`; review code lưu `D:/FPT/FALL2026/.dev/docs/review-<ngày>/<gói>/`.

## 2. Trạng thái (15/12/2026 ~ 22h)

| Hạng mục                | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `origin/dev`            | `c4536d642` (#239 merge: gói 1c SPEC 1.5 / PLAN 1.6, Đợt 2 đổi tên migration nhánh B, D15-19 → D15-31)                                                                                                                                                                                                                                                                                                                                                                               |
| `origin/main`           | `2ca1e9079` (#229) — chưa deploy; deploy cùng Đợt 2 (D15-6)                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Đợt 2 nhánh A           | Đã merge #236/#237. **Review đầy đủ lại xong**: `.dev/docs/review-2026-12-15/d2a-236/REVIEW-FULL.md` (12 đột biến tự chạy, 11 chết unit, 1 bắt ở integration A-10)                                                                                                                                                                                                                                                                                                                   |
| **Fix #236 (Neon)**     | Nhánh `fix/d2a-review-236` (đang làm trong checkout BE chính; mới thấy `03ca93160` "start OFFBOARDING SLA window…"). Prompt: `.dev/docs/review-2026-12-15/d2a-236/PROMPT-FIX-236-NEON.md` — F-1 test R-21 (mã `TRANSFER_RIGHTS_REVOKING`), F-2 SLA `TRANSFER` hạn theo lý do kể cả `CLOSED_FAILED` (D15-19, VD A-40, MUT-F2/F2b), F-3 SLA `OFFBOARDING` bắt đầu = hạn = ngày cuối (D15-20, VD A-41, MUT-F3)                                                                          |
| **Đợt 2 nhánh B (Bảo)** | `feat/d2b-thu-hoi` `ea29ab2a4` (20:20). Đang làm bước 2 theo `D:/FPT/FALL2026/NOTE MD/tasks.md` (rebase lên dev có A, giữ cả hai phía tệp chung, sửa setup 3 khóa tham số, B-37, sinh lại, push). **Sau đó** làm `.dev/docs/review-2026-12-15/d2b/DAN-THEM-BAO-BUOC-2.md`: đổi tên migration `…6200`/`…6300` ⟹ `20261231005300_personnel_marked_left_by_system_value`, `20261231005400_personnel_system_marks_left` (D15-21), rồi CI + nightly + MUT CI, `PROGRESS-B.md`, `logs.txt` |
| Đợt 1c                  | Gói SPEC 1.5 / PLAN 1.6 + 3 prompt đã trên `dev` (EGM 10 vòng 1.4 + reviewer đọc riêng 1.5). **Chưa giao**                                                                                                                                                                                                                                                                                                                                                                           |
| Backlog                 | Mục HANDOFF-CHAT-5 §3.5 + O1, O2, O3, O5 → O9 và chú thích "grace"/R-49 của review #236 (`REVIEW-FULL.md`) — chưa ghi vào `docs/reviews/backlog/BACKLOG.md`                                                                                                                                                                                                                                                                                                                          |

## 3. Việc của chat sau (thứ tự)

1. **Review fix #236** khi Neon ghi `logs.txt` (`fix/d2a-review-236`): chuẩn đầy đủ; kiểm VD A-40, A-41 có test, MUT-F2 (máy), MUT-F2b, MUT-F3 (CI) đỏ; `openapi.json` chỉ đổi mô tả SLA;
   R-21 đếm đúng `TRANSFER_RIGHTS_REVOKING`. Đạt ⟹ squash merge (không có migration ⟹ không cần PR `merged-migrations.txt`).
2. **Review cuối nhánh B** khi Bảo xong cả bước 2 lẫn phần dặn thêm: chuẩn đầy đủ (HANDOFF-CHAT-5 §3.2 + kiểm tên migration mới `…5300`/`…5400`, nội dung SQL không đổi so với `…6200`/`…6300`,
   gate `migration-order`; `seed-calendar.integration-spec.ts`; `next-year-reminder` lấy bản dev; `offboarding.dto.ts` giữ cả A + B; PROGRESS-B D-6, D-7). Merge squash ⟹ PR
   `scripts/verify/merged-migrations.txt` thêm `20261231005300_…`, `20261231005400_…`. Thứ tự merge fix #236 và B không phụ thuộc nhau (không trùng tệp — đã kiểm).
3. **Deploy Đợt 1 + 1b + 2** (HANDOFF-CHAT-5 §3.3): Owner merge `dev` ⟹ `main`, CD, reset VPS; điều phối kiểm VPS chỉ đọc; tài liệu API cho FE.
4. **Đợt 1c** — chỉ bắt đầu khi nhánh B đã merge (vì migration 1c `…5500`/`…5600` phải đứng sau `…5400`; prompt N1 tự kiểm `20261231005400_personnel_system_marks_left` trên `dev`):
   Neon `PROMPT-1C-NEON.md` N1 ⟹ review + merge N1 (+ PR merged-migrations `…5500`, `…5600`) ⟹ song song Neon N2 và Bảo `PROMPT-P1-BAO.md` ⟹ merge N2 trước, Bảo rebase rồi merge ⟹
   Neon pha 2 `PROMPT-P2-NEON.md` (AI-module được làm sau N1; BE sau khi làn Bảo merge, mốc `mergedAt` ≤ `2026-12-22T16:59:59Z`). Báo FE đổi hợp đồng gửi phiên bản / `ASK` (D15-26) trước deploy 1c.
5. Ghi backlog (mục 2 dòng Backlog) vào `docs/reviews/backlog/BACKLOG.md`; Đ8 tài liệu Docs (QĐ D12–D15, BRD) như HANDOFF-CHAT-5 §3.6.

## 4. Câu trả lời đã đưa Owner (để không hỏi lại)

- Review lại code các đợt trước: Đợt 1 + 1b (chưa deploy) nên review bù chuẩn đầy đủ phần tiền / quyền trước deploy; các đợt đã deploy gộp vào Prompt 4+6 (Owner chưa chốt làm bù Đợt 1/1b — hỏi lại khi tới bước deploy).
- 1c không làm song song với fix #236 của Neon: Neon một phiên, và N1 phải chờ nhánh B merge (thứ tự migration).

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 15/12 (đêm). Trả lời tiếng Việt, Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`
> (luật mới 15/12: EGM 7 vòng — 3 vòng mạnh chạy Codex model mạnh qua `codex:codex-rescue`, 4 vòng Sonnet gồm một vòng gộp structural + style; review code chuẩn đầy đủ §4). Đọc trước:
> `D:/FPT/FALL2026/.dev/docs/handoff/HANDOFF-CHAT-6.md`, rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: PR mở, `origin/dev`, `origin/main`, nhánh
> `fix/d2a-review-236`, `feat/d2b-thu-hoi`, `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`. Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code chuẩn đầy đủ, merge code khi review đạt
> (squash, rồi PR `merged-migrations.txt` khi có migration); không code; không tự quyết lựa chọn nào — verify rồi hỏi Owner; hỏi trước khi push tài liệu; làm tài liệu trong worktree tạm
> rồi xóa. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự (việc 1: chờ Neon xong fix #236 rồi review; việc 2: chờ Bảo xong nhánh B rồi review cuối).
