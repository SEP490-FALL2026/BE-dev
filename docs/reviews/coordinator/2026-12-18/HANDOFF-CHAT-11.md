# HANDOFF 11 — chat điều phối 17–18/12/2026 (lượt 3) → chat điều phối sau

> **Đọc theo thứ tự:**
>
> 1. File này.
> 2. `../2026-12-13/DECISIONS.md`, các dòng `D17-A` → `D17-G`, `D18-A` → `D18-F` (mới).
> 3. Đợt 3: `../../packages/d3-luat-request-2026-12-16/review/REVIEW-A-REQ-2026-12-18.md`, `REVIEW-A-REQ-FIX-2026-12-18.md`, `REVIEW-A-CAT-2026-12-18.md`, hai báo cáo Opus `REVIEW-A-*-ADVERSARIAL-OPUS-2026-12-18.md`, `PROMPT-A-CAT-FIX-BAO.md` (giao Neon).
> 4. Kiểm định AI: `../../packages/ai-audit-2026-12-17/PROMPT-NEON.md` (bản 4), `egm/01`–`03` (readiness), `egm/10-static-review-codex.md` (16 Required); báo cáo Neon ở `D:/FPT/FALL2026/NOTE MD/TestAI.txt` (nháp của Owner) và nhánh AI `test/ai-audit-1217`, BE `tests/ai-audit-1217`.
> 5. Đợt 4: `../../packages/d4-chu-va-doi-goi-2026-12-17/` SPEC/PLAN **1.2**, `PROMPT-BAO.md` (làn T), `PROMPT-NEON.md` (làn S), `egm/20`–`25`.
> 6. 1c (xong): `../../packages/d1c-tai-lieu-ngan-sach-2026-12-14/review/REVIEW-P2-FIX-2026-12-17.md`, `REVIEW-P2-FIX2-2026-12-17.md`.
> 7. Memory `MEMORY.md`.
>
> Handoff trước: `../2026-12-17/HANDOFF-CHAT-10.md`.

## 1. Luật làm việc / bài học

**Luật mới `D18-F`** (đã ghi `AGENTS.md` §4 bước 6a, 6a2, `CLAUDE.md`, checklist dòng 7 và 12): làn code lớn hoặc chạm tiền / quyền / thu hồi / khóa / migration / hợp đồng API ⟹ **bắt buộc 1 subagent Opus đối kháng trước merge**; migration so ràng buộc trước–sau trên Postgres cục bộ. Bài học:

- **Review migration bằng DB thật:** dựng Postgres 17 cục bộ (`D:/Tool/pgsql/bin`, `initdb` trong scratchpad, cổng 55432, role `tester` CREATEDB), `prisma migrate deploy` bản `dev` từ một worktree tạm, chụp `pg_get_constraintdef` / index / trigger trước và sau khi áp migration mới, `diff`. Integration test chạy được trên máy bằng `TEST_DATABASE_ADMIN_URL=postgresql://tester:tester@localhost:55432/postgres npx jest -c test/config/jest.integration.cjs <spec>` ⟹ đột biến integration không cần nhánh `mut/` CI.
- **Worktree tạm:** junction `node_modules` (PowerShell `New-Item -ItemType Junction`), `npx prisma generate` trong worktree. Gỡ junction bằng `cmd /c rmdir` trước khi xóa thư mục; `rm -rf` với biến bị chặn — dùng đường dẫn chữ.
- **Readiness Codex cho prompt "vùng tiền" có thể lặp vô hạn** (mỗi vòng tìm thêm cách viết Unicode). Sau 3 vòng: dừng, đưa Owner chọn; giải pháp gốc (sàn số tiền `D17-F`) tốt hơn vá từng ký tự.
- **Coder lệch SPEC vùng migration / hợp đồng API mà không ghi GAP** (A-req bỏ `BEGIN … COMMIT`, `D18-B`): điều phối ghi GAP bù, hỏi Owner; prompt sau nhắc lại.
- **Opus đối kháng tìm được điểm mà review chính bỏ sót** (A-req R-1 hợp đồng body, R-2 code chết ở module khác; A-cat R-1 mô tả OpenAPI, R-2 thứ tự lỗi) ⟹ giữ bước phản biện chéo cho mọi làn lớn.
- **Báo cáo coder có thể sai:** Neon ghi MUT-X4 "đã hoàn tác sạch" nhưng thư mục BE còn đột biến; luôn `git status` thư mục thật.
- **App AI:** kiểm định chạy trên app dev `saas-sentry-ai-dev` (Owner nhìn app chính thấy không có hoạt động là đúng). Kiểm bằng `D:/FPT/FALL2026/Code/AI-module-SEP/.venv/Scripts/modal.exe app list` / `app history saas-sentry-ai-dev` (chỉ đọc). Neon đã **xoay token secret dev** (`saas-sentry-ai-dev`) — chỗ nào dùng token dev cũ sẽ 401.
- Hạn mức: Opus dùng lại được (đã chạy 2 lượt 18/12); agent bọc Codex (Sonnet) từng chạm hạn mức 5 giờ.

## 2. Trạng thái (18/12/2026, cuối chat)

| Hạng mục             | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin/dev`         | `bddfa0aa1` (#257). `origin/main` `7198f8f7c` (chưa release Đợt 1c/3). AI-module `main` `587aa12` (#9) — **app chính `saas-sentry-ai` chưa deploy route Trần** (`D17-E`: chờ kiểm định AI đạt)                                                                                                                                                                                                                                      |
| PR tài liệu          | **#256** (`docs/coordinator-2026-12-17c`): Đợt 4 1.2 + prompt, 1c reviews + Y1–Y2, kiểm định AI prompt + readiness + Codex static review, Đợt 3 reviews + Opus + prompt sửa, `D17-A`…`D18-E`, backlog 109–110, handoff này. Chờ Owner merge                                                                                                                                                                                         |
| Đợt 1c               | **Xong**: P2 #254 (BE), AI-SERVICE #9, #255 merged-migrations, Y1–Y2 #257. `CEILING_AI_TRUSTED` giữ `OFF` tới khi kiểm định đạt và gói sửa AI merge. Còn backlog 109 (4)–(7) + Nit `Y1-w-floor`                                                                                                                                                                                                                                     |
| Đợt 3 A-req (Neon)   | Review **Đạt** (`REVIEW-A-REQ-2026-12-18.md` + `-FIX-`), GAP-2 duyệt (`D18-B`). Nhánh `feat/d3-a-req` code `e853b3ec5`, docs `c93041c45`. **Chưa merge** — chờ A-cat merge trước (thứ tự migration M1, M2 < M3, M4). Sau đó Neon rebase lên `dev` (32 tệp chung, có tệp A-req xóa mà A-cat sửa) ⟹ review phần giải xung đột + CI ⟹ squash merge ⟹ PR `merged-migrations.txt` (M3 `20261231010000`, M4 `20261231010100`)             |
| Đợt 3 A-cat (Bảo)    | Review **Chưa đạt** — Opus R-1 (mô tả 201 nộp lại), R-2 (thứ tự lỗi đổi kiểu, `D18-D`). `PROMPT-A-CAT-FIX-BAO.md` (Y1–Y3) **giao Neon** (`D18-E`, worktree `D:/FPT/FALL2026/Code/be-d3-a-cat-fix`). Khi xong: review phần sửa ⟹ squash merge ⟹ PR `merged-migrations.txt` (M1 `20261231005800`, M2 `20261231005900`)                                                                                                                |
| Đợt 3 B (Bảo)        | Bảo đang làm làn B **trên máy** (chưa push). Nhắc: sau A-cat merge, rebase lên `dev` mới                                                                                                                                                                                                                                                                                                                                            |
| Đợt 3b               | Prompt sẵn (`d3b-quyen-theo-vai`), giao sau khi Đợt 3 merge hết                                                                                                                                                                                                                                                                                                                                                                     |
| Đợt 4                | SPEC/PLAN 1.2 + 2 prompt **Giao code được** (`egm/25`). Làn T sau Đợt 3 B merge; làn S sau Đợt 3b merge; điền SHA bắt đầu + tên migration làn S vào PLAN khi giao                                                                                                                                                                                                                                                                   |
| Kiểm định AI (Neon)  | Chạy xong 3 lượt thật (`saas-sentry-ai-dev`, $0.33 credit). Trần **đạt**; Hóa đơn **chưa** (~81–82 %, 40–43 `VERIFIED` sai ở chữ: tiêu đề làm số HĐ, mô tả cả dòng, nhãn thuế); Phân tích **chưa** (enum ~73 %, 4–5 trích dẫn sai, AU-14 G3); ngoại lệ / BE / MODEL **đạt**. AI-module nhánh `test/ai-audit-1217` (`1b86270`); BE push dưới tên **`tests/ai-audit-1217`** (`D18-D`) + CI/nightly đang chạy. **Chưa review báo cáo** |
| Codex review tĩnh AI | 16 Required, 0 Critical (`egm/10`). Đã tự kiểm đúng #1 (dấu âm), #5 (xóa dòng thuế), #10 (breaker kẹt)                                                                                                                                                                                                                                                                                                                              |

## 3. Việc của chat sau (theo thứ tự)

1. **A-cat:** khi Neon báo xong Y1–Y3 ⟹ review phần sửa (checklist 16 dòng, đọc skill trước; đột biến Y2 integration trên Postgres cục bộ) ⟹ squash merge `feat/d3-a-cat` ⟹ PR `merged-migrations.txt` M1, M2 ⟹ báo Owner nhắn Neon rebase A-req và Bảo rebase làn B.
2. **A-req:** review phần rebase (xung đột 32 tệp) + CI/nightly đúng SHA mới ⟹ squash merge ⟹ PR `merged-migrations.txt` M3, M4.
3. **Kiểm định AI:** review báo cáo Neon (đọc lại từng `VERIFIED` sai, từng câu hỏi, cách chấm; CI `tests/ai-audit-1217`) ⟹ ghi `ai-audit-2026-12-17/review/` ⟹ **dựng một SPEC/PLAN sửa AI gộp** (`D18-A`, `D18-C`): 16 điểm Codex + lỗi kiểm định; Owner duyệt thiết kế ⟹ EGM 7 vòng ⟹ prompt. Sau khi gói sửa AI merge và kiểm định đạt ⟹ deploy app chính (`D17-E`).
4. **Đợt 3 B (Bảo) → 3b → Đợt 4** theo thứ tự ở §2.
5. Theo dõi PR #256 tới khi Owner merge.
6. Còn mở từ handoff trước: kiểm VPS 22/12; tài liệu API cho FE; Docs còn thiếu (giao Sonnet); backlog 101–110; runbook deploy Đợt 3 (§11.3.5: xóa DB rồi migrate + seed, Owner chạy).

## 4. Đã trả lời Owner (để không hỏi lại)

- 1c: hướng C (`D17-A`), sàn 1 triệu (`D17-F`), app chính deploy sau kiểm định (`D17-E`).
- Kiểm định AI: đủ 3 tính năng × 3 lượt, credit đủ, dữ liệu tổng hợp (`D17-D`); gửi bản 4 không thêm vòng (`D17-G`).
- Sửa AI: một SPEC gộp, dựng sau khi kiểm định xong (`D18-A`, `D18-C`).
- Đợt 4: `N` đang chờ trong `GET /license-assignments` **Giữ** (`D17-B`); bảng đường đọc §21 (`D17-C`).
- Đợt 3: GAP-2 A-req chấp nhận (`D18-B`); A-cat R-2 chỉ kiểm tier khi vẫn K2, nhánh AI `tests/…` (`D18-D`); Neon sửa A-cat (`D18-E`); thứ tự merge A-cat ⟹ A-req.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 17–18/12 lượt 3. Trả lời **tiếng Việt**, làm Skill Preflight trước khi hành động, tuân `D:/FPT/FALL2026/AGENTS.md` + `CLAUDE.md`: EGM 7 vòng; Codex review dùng `gpt-6.2-sol` effort `high`; review code chuẩn đầy đủ §4 với checklist 16 dòng (`D16-Y`) + phản biện chéo Opus cho làn lớn; prompt giao code chép khối GAP (`D16-AC`/`D16-AF`); phân vai `D16-AE`.
> Đọc trước BE `docs/reviews/coordinator/2026-12-18/HANDOFF-CHAT-11.md` và các tệp nó liệt kê (nếu PR #256 chưa merge, đọc ở worktree `D:/FPT/FALL2026/Code/_docs-1217` nhánh `docs/coordinator-2026-12-17c`), rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: PR mở (#256), `origin/dev`, `origin/main`, nhánh `feat/d3-a-cat`, `feat/d3-a-req`, `tests/ai-audit-1217` (BE) và `test/ai-audit-1217` (AI-module), `git worktree list`, `D:/FPT/FALL2026/NOTE MD/logs.txt`.
> Vai trò: SPEC/PLAN/PROMPT, tài liệu, review code chuẩn đầy đủ, merge khi review đạt (squash, rồi PR `merged-migrations.txt` khi có migration). Không code; không tự quyết — verify rồi hỏi Owner; hỏi trước khi push tài liệu; không lộ IP/khóa VPS hay token Modal.
> Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 của handoff theo thứ tự: review phần sửa A-cat (Neon) ⟹ merge A-cat ⟹ rebase + review + merge A-req; review báo cáo kiểm định AI rồi dựng một SPEC/PLAN sửa AI gộp.
