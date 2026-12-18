# HANDOFF — chat điều phối 05/12/2026 (lượt 7) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `../2026-12-04b/DECISIONS.md` (mục sau thắng mục trước; các mục từ "Chat điều phối 05/12"
> trở xuống là của lượt này) ⟹ `../../backlog/BACKLOG.md` (sổ nợ duy nhất) ⟹ `../seed-demo-2026-12-05/{SEED-AUDIT.md,PROMPT-NEON-SEED-DEMO.md}`
> ⟹ `../../audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md` ⟹ BE `docs/guides/quy-trinh-code-ai.md` (bước 1 bảng `VD-n`, bước 5 mutation) ⟹ memory
> `MEMORY.md` (mọi `feedback_*`, `project_opus_limit_2026_12_05`, `project_post_demo_backlog`).
> Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-05-r7` (tách từ `origin/dev`). Demo hội đồng
> **07/12/2026 (thứ Hai)**: happy case + vài ngoại lệ 5 MF + vài flow phụ.

## 1. Cách làm (Owner, hiện hành)

- Claude điều phối: SPEC/PLAN, prompt coder, review/verify/audit, mô tả API, đồng bộ tài liệu, mở PR khi CI xanh. Coder: Neon (Owner dán
  prompt). **Owner merge.** Hỏi trước khi push nhánh điều phối; Docs commit `main` local, **Owner push**. Không push `dev`/`main` BE, không
  đụng VPS/`.env*` (chỉ được đọc **tên biến**, không in giá trị).
- **Hết hạn mức Opus tới 10/12 02:00 (ICT):** agent chỉ dùng **Sonnet**, brief luôn ghi "không tạo agent con/fork"; điều phối **tự đọc
  code kiểm lại** mọi phát hiện Critical/Important trước khi báo Owner. Việc nhỏ làm thẳng trong chat.
- **Hai luật mới (05/12, đã ghi BE guide + `AGENTS.md`):** (1) SPEC/prompt có bảng **Ví dụ nghiệp vụ `VD-n`** → coder biến thành test,
  không sửa kỳ vọng; (2) **mutation kiểu lai**: điều phối đặt danh sách `MUT-n` (file tiền/quyền/thu hồi), coder chạy + bịt bằng test, điều
  phối **tự chạy lại 3–5 đột biến** trong worktree tách riêng trước khi mở PR.
- Câu hỏi Owner: AskUserQuestion, có phương án + khuyến nghị; giải thích bằng ví dụ. Nợ mới ⟹ thêm một dòng vào `backlog/BACKLOG.md`.
- Bài học lượt này: trước khi báo lỗi, kiểm **kiểu dữ liệu/validation** liên quan (lần "K1 + 6 tháng" là sai vì kỳ chỉ `1 | 12`).

## 2. Trạng thái (05/12 ~17:30)

| Việc                          | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BE `origin/main`              | **`47b999637`** (merge #176) — **đã deploy** (run `47504092245` lần 2; lần 1 lỗi `.env.app` dòng 84 tên biến `*`, Owner đã sửa)                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| BE `origin/dev`               | `6831c3448` + PR docs #173/#174 (đều đã merge). CI đầy đủ trên `dev` run `47499886438` xanh 8/8                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Đã merge lượt này             | #169 (docs + luật VD/mutation), #170 hóa đơn từng kỳ (+D-7, F-13, N-2, 10 test mutation), #171 K2 `startedMonths`, #172 tool-vendor/MF-5 (TV-A/B/C/S, 7 test mutation), #173 docs, #174 sổ nợ, #175 mail (MX + Resend), #176 dev→main                                                                                                                                                                                                                                                                                                                           |
| Docs (`D:/FPT/FALL2026/Docs`) | Owner đã push tới `48a32244`; **chờ Owner push** `dfe2f1ef` + `ef100e7a` (mô tả API `main` `47b999637`, 505 operation, đã deploy)                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `.env` production             | Đã kiểm (chỉ tên biến): `MAIL_PROVIDER=resend` + `RESEND_API_KEY`, bỏ `MAIL_ALLOWED_*`, chỉ còn `SEED_DEMO_FINANCE_EMAIL` trong `.env.app`, Super Admin qua `SEED_SUPER_ADMIN_EMAIL` ở `.env.seed`, `SEED_ALLOW_RESET=true` (đổi `false` sau reset). `SMTP_HOST` Owner bỏ ⟹ muốn quay về SMTP phải thêm lại                                                                                                                                                                                                                                                     |
| **Seed v6**                   | Neon đang làm theo `../../packages/seed-demo-2026-12-05/PROMPT-NEON-SEED-DEMO.md` (nhánh `fix/seed-demo-v6`, worktree `D:/FPT/FALL2026/Code/seed-v6`, log `NOTE MD/logs-seed-v6.txt`). Owner chốt: đề xuất Y+1 theo ghế + 10 %, thuê bao bắt đầu ~D0−100 + đủ hóa đơn từng kỳ, hóa đơn GTGT của nhà phân phối giả định (PDF Unicode), giữ 4 phòng/mã NV, 8 app (ChatGPT+Codex, Claude Team 2 dòng + Claude Code, Figma, Canva, Google Workspace, M365, Jira, GitHub; bỏ Slack/Zoom/Adobe), giá USD × 25.000 đ, ≥ 2 bản ghi mỗi trạng thái. 11 `VD-n`, 6 `MUT-n` |
| Gửi thử thư trên VPS          | **Chưa xác nhận** — nhắc Owner tạo tài khoản test bằng gmail thật                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## 3. Việc của chat sau (thứ tự)

1. **Review seed v6** khi log `PACKAGE READY`: đọc diff (chỉ `src/cli/seed/**`, fixture, PDF/font, test seed, docs seed — không đụng
   `src/modules/**`), kiểm 11 assertion `VD-n` có trong spec seed, đọc `SEED-RUN-V6.md` (ngân sách từng phòng năm D0 và Y+1 ≥ 0, chênh lệch
   cấp công ty ≤ 5 %), mở vài PDF xem đúng dấu/khớp DB, **tự chạy lại 3–5 `MUT-n`**, CI xanh ⟹ mở PR ⟹ Owner merge `dev` → `main` → deploy.
2. **VPS:** Owner `seed:reset` (`scripts/ops/seed.sh` với `.env.seed`) sau khi seed v6 deploy; gửi thử thư (lời mời + OTP Finance); đổi
   `SEED_ALLOW_RESET=false`. Cập nhật trang `demo/*` của API-Integration theo seed v6 (Sonnet làm, điều phối kiểm).
3. **Gói check/review/audit toàn hệ thống trước demo** trên seed v6 (đã deploy): đi happy case + ngoại lệ chính của MF-1…MF-5 và flow phụ
   theo `../../audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md` + kịch bản demo của Owner; gọi API thật bằng tài khoản seed (local hoặc VPS chỉ đọc),
   đối chiếu nghiệp vụ BRD/QĐ. Mỗi lỗi: mức, trigger, file:dòng, nhãn current/legacy; lỗi chặn demo ⟹ prompt Neon nhỏ (có `VD-n` +
   `MUT-n`) ⟹ review ⟹ PR; lỗi không chặn ⟹ `backlog/BACKLOG.md`. Dùng Sonnet cho từng nhóm luồng (≤ 1–2 agent một lúc), điều phối kiểm lại.
4. **Sáng 07/12:** `seed:reset` VPS ≥ 1 giờ trước thuyết trình; kiểm hộp thư Finance nhận OTP; kiểm đăng nhập các vai.
5. Sau demo: `backlog/BACKLOG.md` (74 mở; WS-1…WS-6 nhiều workspace, F-8, SD-n…), Prompt 4+6 (code chết), TV-T/Tool-SEP.

## 4. Quyết định Owner lượt này (chi tiết ở DECISIONS)

D-7 chặn K1 + 12 ⟹ K1 kỳ khác khi còn quyền đang chạy (409); K1 năm ⟹ K2 vẫn được (nợ); K2 `startedMonths` = min(tổng, số tháng xin);
mail gửi mọi miền có MX, chặn miền giả, Resend HTTPS, 4 biến email seed (Owner chỉ dùng Finance + Super Admin); trả lời 11 câu tài liệu
(`audits/docs-sync-2026-12-05/OWNER-ANSWERS-2026-12-05.md`, sổ `QĐ-121k…n`, `QĐ-129m…n`, `QĐ-131m…n`, `SD-20…25`); một hãng có nhiều
workspace được, lỗi gom seat/nguồn dữ liệu ⟹ nợ WS-1…WS-6; seed v6 như mục 2.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 05/12 lượt 7. Trả lời tiếng Việt, Skill Preflight trước khi hành
> động (bảng skill ở `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-05b/HANDOFF-CHAT.md` (worktree
> `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-05-r7`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`.
> Kiểm bằng git/gh: `origin/dev`, `origin/main` + CI/CD mới nhất, nhánh `fix/seed-demo-v6` và log `D:/FPT/FALL2026/NOTE MD/logs-seed-v6.txt`,
> Docs `git log` (đã push `ef100e7a` chưa). Vai trò: chỉ review/verify/audit + SPEC/prompt + tài liệu; code giao Neon; agent chỉ Sonnet tới
> 10/12 (brief ghi "không tạo agent con"), tự kiểm lại mọi phát hiện quan trọng; áp 2 luật `VD-n` + mutation lai; câu hỏi Owner dùng
> AskUserQuestion có khuyến nghị; hỏi trước khi push. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự.
