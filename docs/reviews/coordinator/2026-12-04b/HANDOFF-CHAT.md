# HANDOFF — chat điều phối 04/12/2026 (lượt 5) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `DECISIONS.md` (cùng thư mục — **mọi** quyết định Owner 04/12 lượt 5; mục sau thắng mục trước) ⟹
> `../invoice-period-2026-12-04/{SPEC.md, PLAN.md}` ⟹ `../tool-vendor-2026-12-02/v2/{SPEC-2.2.md, PLAN-2.2.md}` ⟹ `../../audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md`
> ⟹ memory `MEMORY.md` (mọi `feedback_*`). Worktree điều phối: `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-04-r5`.
> Demo hội đồng **07/12/2026 (thứ Hai)** — chỉ để quyết có được ra hội đồng chính thức: happy case + vài exception 5 MF + vài flow phụ.

## 1. Cách làm (không đổi)

- Claude điều phối: SPEC/PLAN, review (1–2 Opus, không fan-out), verify, prompt coder, mô tả API, đồng bộ tài liệu, mở PR khi CI xanh. Coder: Neon / Codex / Sonnet (Owner dán prompt) + Bảo.
  Mọi SPEC/PLAN/prompt qua review độc lập trước khi giao; phát hiện C/I tự đọc code kiểm trước khi báo Owner.
- Owner muốn **hiểu nghiệp vụ trước** (đi qua luồng, hỏi từng điểm có phương án + khuyến nghị bằng AskUserQuestion) rồi mới viết SPEC. Không nhảy sang SPEC khi Owner chưa nói "chốt".
- Không chạy test local nặng; CI GitHub. Không push `dev`/`main`; Owner merge; CI `main` tự deploy VPS. Không lộ IP VPS/tên key.
- Owner từng chặn một lệnh `git commit && git push` lượt này ⟹ **hỏi trước khi push** nhánh điều phối; commit local thì được.

## 2. Trạng thái (04/12 khuya)

| Việc                                                    | Trạng thái                                                                                                                         |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Deploy `main` `86d075778` (#165: #164 AI hóa đơn r2–r3) | **Đã deploy**, CI/CD `47274399039` xanh                                                                                            |
| AI Modal app demo `saas-sentry-ai`                      | **v9** (AI `main` `ea2ad51`, `inv-prompt-v4`, `ara-prompt-v2`)                                                                     |
| E2E AI ↔ BE dữ liệu thật                                | Xong: mọi nhóm chính ≥ 90 % (B, C, C-OCR, D, E 100 %; OT 98,6 %), 0 `VERIFIED` sai — `NOTE MD/e2e-w5/w8/RESULTS-2026-12-04.md`     |
| Tài liệu API (Docs)                                     | Đã push tới `3d26bd1` (gồm #157/#158/#160/#164 + mobile mở rộng). Gói mới sẽ cần lượt mô tả sau merge                              |
| **Gói hóa đơn từng kỳ**                                 | SPEC/PLAN **1.3a** sau 3 lượt review (SPEC r1, r2, prompt) ⟹ 3 prompt **sẵn sàng giao** — §3                                       |
| **Gói tool-vendor/MF-5**                                | SPEC/PLAN **2.2** + 5 prompt đã viết; **review lượt 2 chưa có** (agent bị safeguards dừng) ⟹ chưa giao — §4                        |
| Mobile mở rộng                                          | Quyết xong; mô tả API mobile đã push (`948faa2`, `3d26bd1`); cần QĐ mới (§6)                                                       |
| Nhánh điều phối                                         | Commit local sau `04c5f3e79` (đã push) — **chưa push**: các commit DECISIONS + SPEC/PLAN/prompt. Hỏi Owner rồi push + PR vào `dev` |

## 3. Gói hóa đơn từng kỳ — giao 3 chat (Owner điền "Người làm")

| Chat          | Prompt                                                                   | Lane (tuần tự, mỗi lane một nhánh) |
| ------------- | ------------------------------------------------------------------------ | ---------------------------------- |
| CHAT-A Neon 1 | `docs/reviews/packages/invoice-period-2026-12-04/PROMPT-CHAT-A-neon1.md` | L2 → L5A → L5B                     |
| CHAT-B Neon 2 | `.../PROMPT-CHAT-B-neon2.md`                                             | L1a → L1b (HĐ-8 push ~4 giờ)       |
| CHAT-C Codex  | `.../PROMPT-CHAT-C-codex.md`                                             | L3 → L4                            |

Migration: L3 `20261227000100`, L1a `20261227000200` (tạo `--create-only` ⟹ đổi tên ⟹ áp). Báo cáo coder: `NOTE MD/logs-invoice-chat-<A|B|C>.txt` (mốc `HD1-READY`, `HD8 sha=`,
`LANE … DONE`, `WAITING …`). Phạm vi: tác vụ nộp hóa đơn K2/K1/K4, bỏ K1 năm + K1 1–12 tháng, hóa đơn lần mua seat chỉ IT phụ trách thuê bao, sửa cờ/hóa đơn (F-2/F-3/F-4/F-7,
P-12, P-14), tiền I-1/I-2/I-3, PDF chính sách (không audit), seed lùi ngày.

## 4. Gói tool-vendor/MF-5 (trước demo = BE + seed + Tool phần nhẹ)

Prompt `docs/reviews/packages/tool-vendor-2026-12-02/v2/`: `PROMPT-TV-A-bao.md` (Bảo), `PROMPT-TV-B.md`, `PROMPT-TV-C.md`, `PROMPT-TV-S.md` (cần Docker DB tạm), `PROMPT-TV-T-tool.md`
(repo `Tool-SEP`, Phú review) — **mỗi lane một chat mới** (không dùng lại chat gói hóa đơn kỳ). Migration `20261228*`. Báo cáo `NOTE MD/logs-tool-vendor-<lane>.txt`.
Phạm vi: ChatGPT Members + Leaderboard (ghép roster), `NO_ASSIGNMENT` từ danh sách thành viên (I-2) + cấm IT tự quyết/đóng hồ sơ về mình + báo/cho Super Admin xem (C-1, R-15),
cờ tài khoản máy báo Super Admin, định danh `DISMISSED` không chặn G3, Q-7, #10 nghỉ dài tạm dừng, #7 hạn thu hồi (tham số `REVOCATION_DUE_WORKING_DAYS`), #11a, job xóa dữ liệu
collector 6 tháng (C-2), người nhập file vendor = IT phụ trách ứng dụng, seed (3 bẫy TC-2, ChatGPT 4 khoảng — FIN1 G4, DES1 G3, `NO_ASSIGNMENT` ENG1 + ITA2, collector 6 máy Codex +
Claude Code + agy, STALE, văn bản minh bạch đúng sự thật), Tool che email/dọn dữ liệu/gỡ Enterprise Analytics/sửa tài liệu.
**Sau demo:** T-1/T-2/T-3 + kênh tài khoản BE + thông báo cờ email; DPAPI/ACL Tool; gỡ sạch SBF-07a/Shadow IT (gói deprecation).

**Trạng thái review:** lượt 1 (SPEC 2.1) xong — `v2/REVIEW-SPEC-2.1-opus.md` 1 C · 8 I · 17 M, đã áp đủ R-1…R-26 vào SPEC/PLAN **2.2** + 5 prompt. **Lượt 2 (SPEC 2.2 + 5 prompt) CHƯA CÓ** —
agent review bị API safeguards dừng (`req_011ChgX1cBnjt8TakvEgrnYn`). ⟹ **Việc đầu tiên của chat sau:** chạy lại review lượt 2 (1 Opus ngữ cảnh mới; đề bài: kiểm R-1…R-26 đã sửa đúng code,
5 prompt tự đủ + không chồng lane gói hóa đơn kỳ, thứ tự merge xen kẽ + mốc migration, chỗ coder dễ hiểu sai) ⟹ sửa ⟹ mới giao 5 lane.

**Thứ tự merge xen kẽ hai gói (khuyến nghị):** L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ TV-A ⟹ TV-B ⟹ L1b ⟹ TV-C ⟹ L4 ⟹ L5B ⟹ TV-S (TV-T repo riêng, merge độc lập).
Mỗi lần merge: lane sau rebase, xuất lại `openapi.json`, CI. Sau lần cuối: **merge-audit** (`prisma migrate deploy` DB rỗng + drift + đọc file cả hai bên sửa + CI) rồi `dev` ⟹ `main`.
Đường găng ~T0+29 giờ; mốc muộn nhất TV-S S6 **06/12 08:00** (dự phòng: đo trên `dev` hiện có nếu L5B chưa merge).

## 5. Việc của chat sau (thứ tự)

0. **Chạy lại review lượt 2 gói tool-vendor** (§4), sửa, rồi giao 5 lane (Owner mở chat mới mỗi lane; TV-A cho Bảo).
1. Đọc log coder (`NOTE MD/logs-invoice-chat-*`, `logs-tool-vendor-*`), trả lời `WAITING`, báo lane khi lane trước merge, review code từng lane (1 Opus/lane — tiền + quyền: Fable nếu cần, có lý do),
   CI xanh sau commit cuối ⟹ PR vào `dev` ⟹ Owner merge theo thứ tự §4.
2. Merge-audit + deploy `dev` ⟹ `main` (06/12). Mô tả API cho FE/Mobile các route mới (tác vụ hóa đơn, PDF chính sách, ChatGPT nguồn, hồ sơ, tham số).
3. **Lượt 2 rà soát trước demo** (`audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md` + sửa câu BE "Only Finance closes a month" ⟹ "…a quarter") trên seed mới.
4. **Làm lại seed gọn** (Owner: "sửa lại toàn bộ seed sau"): kịch bản demo happy + exception 5 MF ⟹ Owner duyệt ⟹ seed; Q-9 (seed chạy 01/01–~10/04 thiếu tác vụ K2).
5. **Đồng bộ tài liệu QĐ-121+:** bỏ Shadow IT (PP-4 viết lại "kiểm soát tài khoản trong workspace công ty", giữ KPI-1 cho PP-3, SBF-11a sang PP-3), K1 chỉ tháng 1–12, tác vụ hóa đơn
   kỳ (sửa QĐ-111x), người nộp hóa đơn lần mua seat, QĐ mở rộng mobile (sửa QĐ-61b, QĐ-66o, QĐ-82l(16)), BR collector chỉ cài cho người dùng 3 công cụ AI, văn bản minh bạch BRD
   Phụ lục D, các QĐ ngân sách/bằng chứng/đổi gói 03–04/12 (`packages/budget-review-v2-2026-12-03/DOCS-CHANGES.md`, `packages/plan-switch-2026-12-03/DOCS-CHANGES.md`); BRD, sơ đồ MF-1/MF-4/MF-5/SBF-08/
   SBF-11/SBF-19/SBF-20, ERD. Tài liệu giải thích mới: Docs `Requiments/giai-thich-thoi-gian-dung.md`.
6. **06/12 deploy; 07/12 sáng `seed:reset`** ≥ 1 giờ trước thuyết trình (không seed tối 06/12). Kiểm hộp thư FIN (OTP qua Resend).

## 6. Sau demo (đã ghi trong DECISIONS)

AI hóa đơn: mẫu trống, `incl. GST`, `pcs.`/cột thuế suất. Hóa đơn kỳ: F-5 gói năm gia hạn trễ, P-15 cờ lô K4, P-17, so tên hãng, Q-3 seat-tháng theo giá từng tháng, I-4/M-1 thuế/phí kho + credit memo,
3 ca K4 (key theo người có kỳ ⟹ K2, key theo máy có kỳ, bảo trì). Tool-vendor: như §4. Mobile: các màn "sau demo". Gói flow phụ (`coordinator/2026-12-03/SBF-REMAINING.md`).

## 7. Ghi nhớ vận hành

- Repo BE chính `BE-dev-software-license-management` đang ở `dev` local **ahead `origin/dev` 15 commit** — chưa ai kiểm; chat làm trực tiếp ở đó nên kiểm trước.
- Worktree đã dọn (chỉ còn repo chính + `coord-1204`). Nhánh remote đã merge chưa xóa (Owner tự dọn trên GitHub).
- Modal: tổng metered ~3,17 USD (trần test 15 USD). OTP: 10', 60 s, 5/giờ/việc, 20/giờ/tài khoản; `seed:reset` dùng ~9 mã Finance.

## 8. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 04/12 lượt 5. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở `D:/FPT/FALL2026/CLAUDE.md`).
> Đọc trước: BE `docs/reviews/coordinator/2026-12-04b/HANDOFF-CHAT.md` (worktree `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-04-r5`), rồi `DECISIONS.md` cùng thư mục,
> SPEC/PLAN hai gói (`packages/invoice-period-2026-12-04/`, `packages/tool-vendor-2026-12-02/v2/` bản 2.2), rồi memory `MEMORY.md` (mọi `feedback_*`). Kiểm bằng git/gh: `origin/dev`, `origin/main` + CI/CD mới nhất,
> các nhánh lane đã push (`feat/invoice-period-*`, `feat/tv-*`), log coder trong `D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-*.txt` và `logs-tool-vendor-*.txt`. Vai trò: chỉ review/verify/audit
> code + SPEC/PLAN + đồng bộ tài liệu; code giao chat coder bằng prompt; PR không chờ FE; câu hỏi Owner dùng AskUserQuestion có phương án + khuyến nghị; hỏi trước khi push. Mở đầu bằng
> tóm tắt trạng thái 5 dòng (lane nào xong/đang chờ/đỏ), rồi làm §5 theo thứ tự.
