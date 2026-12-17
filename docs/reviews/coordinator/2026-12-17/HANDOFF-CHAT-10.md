# HANDOFF 10 — chat điều phối 17/12/2026 (lượt 2) → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, các dòng `D16-AX` → `D16-AZ` (mới), cùng `D16-AM` → `D16-AW`.
> 3. Gói Đợt 4: `../../packages/d4-chu-va-doi-goi-2026-12-17/` — `SPEC.md` **0.8** (§15–§18 thắng §0–§14; mục số lớn thắng), `PLAN.md` 0.8, `egm/00-TONG-HOP.md`, `egm/08` → `egm/18` (nguyên văn).
> 4. Gói 1c: `../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/review/REVIEW-P2-2026-12-17.md`, `PROMPT-P2-FIX-NEON.md`.
> 5. Gói Đợt 3 / 3b: `PROMPT-BAO.md`, `PROMPT-NEON.md` (không đổi trong chat này).
> 6. Memory `MEMORY.md`.
>
> Handoff trước: `HANDOFF-CHAT-9.md`.

## 1. Luật làm việc

Không có luật mới. Bài học:

- **Sửa bảng markdown bằng thay chuỗi vẫn hỏng âm thầm** (lặp lại bài học chat 9): sau prettier, `str.replace` trên cả dòng không khớp mà vẫn "chạy xong". Sửa bảng theo **ô** (tách `|`, sửa ô, ghép lại) và `grep` từng chuỗi mới sau khi sửa.
- **Codex đôi lúc treo ở "Reconnecting 1/5"**: job `running` mà phase `failed`, log đứng yên. Kiểm log job ở `~/.claude/plugins/data/codex-openai-codex/state/<workspace>/jobs/*.log`; treo > 10 phút ⟹ hủy, hỏi Owner trước khi chạy lại.
- **Archify trên máy này hỏng với Node 24.0.1** (lỗi "output target changed"); chạy bằng Node 20 `C:/Users/Asus/AppData/Roaming/nvm/v20.20.0/node.exe`. `browser-check` có thể kẹt vì Chrome không tắt ⟹ chụp bằng Playwright qua `python -m http.server`.
- **Hạn mức Opus tuần** đã chạm (reset 20/12 21:00): subagent Opus review AI-module 1c dừng giữa chừng.

## 2. Trạng thái (17/12/2026, cuối chat)

| Hạng mục                    | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `origin/dev`                | `ff441d1aa` (#251 — 1c P1 merge). PR tài liệu #250 đã merge; **#252** (`docs/d1c-p1-fix2-review`: review X1–X3 + backlog 104) mở, chờ Owner merge.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Nhánh tài liệu của chat này | `docs/coordinator-2026-12-17b` (worktree `D:/FPT/FALL2026/Code/_docs-1217`), **chưa push**: Đợt 4 SPEC/PLAN 0.3 → 0.8 + EGM `08`–`18`, `D16-AX`–`D16-AZ`, review 1c P2 + prompt sửa Neon, backlog 104, handoff này. Push + PR khi Owner đồng ý.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 1c P1                       | Đã merge (#251).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 1c pha 2 (Neon)             | BE `feat/d1c-van-ban-tran` @ `81be8f6d4`, AI-module @ `067a29a`. Review chính: **Chưa đạt** — R1 đổi "1.200 tỷ" thành 1,2 tỷ mà `VERIFIED`; R2 mã 404 `BUDGET_CYCLE.NOT_FOUND` lệch chuẩn `BUDGET.CYCLE_NOT_FOUND`; R3 CI đỏ do 2 test cũ cần thêm enum / tham số (GAP-2 duyệt); R4 K4 test đỏ 2 lần ⟹ chạy lại. AI-module đạt. Eval không đạt cổng ⟹ `CEILING_AI_TRUSTED` giữ `OFF` (đúng thiết kế, không chặn merge). **Đã soạn `PROMPT-P2-FIX-NEON.md` — Owner gửi Neon.** Sau Neon push: review X1–X4 (checklist 16 dòng, CI + nightly + MUT đúng SHA), PR + squash merge **hai repo** (AI-module PR vào `main`), rồi PR `merged-migrations.txt` (migration `20261231005700_ai_assist_ceiling_feature`). |
| Đợt 3                       | Prompt sẵn sàng trên `dev`: `docs/reviews/packages/d3-luat-request-2026-12-16/PROMPT-BAO.md` (làn A-cat rồi B) và `PROMPT-NEON.md` (làn A-req). Điều kiện (b) cần migration `…005700` của 1c P2 trên `dev` ⟹ **chỉ giao sau khi 1c P2 merge**.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Đợt 3b                      | SPEC/PLAN 0.8, `PROMPT-NEON.md` sẵn sàng; giao sau Đợt 3 merge hết.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Đợt 4                       | SPEC/PLAN **0.8**. Owner đã duyệt thiết kế R9 hướng C (`D16-AW`, `D16-AY` A cả D4-11 → D4-19, `D16-AZ` A cả E1–E5). EGM 7 vòng bản 0.3 xong (`egm/08`–`14`), readiness Codex 0.4 → 0.7 (`egm/15`–`18`), mỗi lượt sửa thêm một mục §15 → §18. **Chờ Owner chọn D4-20** (SPEC §18.1: tài khoản của quyền cũ không còn thuộc miền công ty — đề xuất A không kiểm lại miền), rồi readiness Codex lượt 0.8. Chưa có prompt Đợt 4. Sơ đồ luồng R9: `D:/FPT/FALL2026/.archify/workflow-d4-r9-doi-goi-tai-cho-20261217-143024/d4-r9-doi-goi-tai-cho.html` (theo bản 0.3, ký hiệu `R` = `N` hiện nay).                                                                                                                |
| Docs                        | Không đổi.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## 3. Việc của chat sau (theo thứ tự)

1. **Hỏi Owner D4-20** nếu chưa trả lời; ghi `D16-BA`; sửa SPEC §18.1 + VD-29; chạy readiness Codex hẹp lượt 0.8 (`gpt-6.2-sol` high) đến khi "Giao code được"; ghi `egm/19…`.
2. **1c P2:** khi Neon push X1–X4 ⟹ review phần sửa (đọc skill trước, checklist 16 dòng; tự chạy đột biến span "tỷ"), CI + nightly + MUT-X1/X2 đúng SHA cuối; đạt ⟹ PR + squash merge BE (`dev`) và AI-module (`main`), PR `merged-migrations.txt`. Ghi `review/REVIEW-P2-FIX-…`.
3. **Giao Đợt 3** ngay sau khi 1c P2 merge: Owner gửi `PROMPT-BAO.md` (Bảo: A-cat, sau đó B khi A-cat merge) và `PROMPT-NEON.md` (Neon: A-req) — cả hai pull `dev` mới nhất trước.
4. **Đợt 4:** sau readiness đạt ⟹ soạn `PROMPT-BAO.md` (làn T) và `PROMPT-NEON.md` (làn S) chép khối GAP; readiness cho prompt; điền "Bắt đầu" khi Đợt 3 làn B (T) / Đợt 3b (S) merge.
5. Mở PR tài liệu cho nhánh `docs/coordinator-2026-12-17b` (hỏi Owner trước khi push).
6. Còn mở từ handoff 8–9: kiểm VPS 22/12; tài liệu API cho FE; Docs còn thiếu (giao Sonnet); backlog 101–108.

## 4. Đã trả lời Owner (để không hỏi lại)

- Đợt 4 D4-11 → D4-19: A cả 9 mục (`D16-AY`); vẽ sơ đồ R9 bằng Archify: đồng ý.
- Đợt 4 E1–E5: A cả 5 (`D16-AZ`); ký hiệu hàng chờ đổi `R` ⟹ `N`.
- 1c còn pha 2 ⟹ Đợt 3 chưa giao, Bảo chờ (`D16-AX`).
- Codex treo: Owner chỉnh lại môi trường, cho chạy lại.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 17/12 lượt 2. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`: EGM 7 vòng; Codex review dùng `gpt-6.2-sol` effort `high`; review code chuẩn đầy đủ §4 với checklist 16 dòng (`D16-Y`); prompt giao code chép khối GAP (`D16-AC`/`D16-AF`); phân vai `D16-AE`.
> Đọc trước BE `docs/reviews/coordinator/2026-12-17/HANDOFF-CHAT-10.md` và các tệp nó liệt kê (nếu chưa merge, đọc ở worktree `D:/FPT/FALL2026/Code/_docs-1217` nhánh `docs/coordinator-2026-12-17b`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: PR mở (#252 và PR của nhánh `docs/coordinator-2026-12-17b` nếu đã mở), `origin/dev`, `origin/main`, nhánh `feat/d1c-van-ban-tran` (BE + AI-module), `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`.
> Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code chuẩn đầy đủ, merge khi review đạt (squash, rồi PR `merged-migrations.txt` khi có migration). Không code; không tự quyết — verify rồi hỏi Owner; hỏi trước khi push tài liệu; không lộ IP/khóa VPS.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự: D4-20 + readiness Đợt 4; review phần sửa 1c P2 của Neon khi có; sau khi 1c merge thì báo Owner gửi prompt Đợt 3 cho Bảo và Neon.
