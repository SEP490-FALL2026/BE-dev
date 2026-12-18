# HANDOFF — chat điều phối 06/12/2026 (lượt 8) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `../../audits/pre-demo-pass3-2026-12-05/OVERNIGHT-LOG.md` (nhật ký từng bước 05–06/12, cuối file là **việc chờ**) ⟹
> `../../audits/pre-demo-pass3-2026-12-05/AUDIT-PLAN.md` mục F (luật chung agent) + G (audit theo lớp) ⟹ `../../backlog/BACKLOG.md` (sổ nợ duy nhất, tới #94) ⟹
> `../2026-12-04b/DECISIONS.md` ⟹ memory `MEMORY.md`.
> Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-05-r7` (**chưa push**, xem §5). Demo hội đồng **07/12/2026 (thứ Hai)**.

## 1. Cách làm (Owner, hiện hành)

- Điều phối: SPEC/PLAN/prompt, review/verify/audit, tài liệu API, mở PR + **merge vào `dev` khi Owner đã cho phép cho gói đó** (06/12 Owner cho merge
  budget-pool, seed v6; với gói mới hỏi lại một câu). Code giao **Neon** hoặc **Codex** (Owner dán prompt). Owner: `dev` → `main`, deploy, `seed:reset`, push Docs.
- Agent: chỉ **Sonnet** tới 10/12 02:00 (hết hạn mức Opus), tối đa 2 cùng lúc, brief luôn ghi "không tạo agent con/fork"; điều phối **tự đọc code** kiểm lại mọi
  Critical/Important và lấy mẫu vài ca "Đạt". Hết hạn mức 5 giờ ⟹ agent dừng, gửi `SendMessage` cho chính agent đó làm tiếp (không tạo mới).
- Luật: mỗi SPEC/prompt có bảng `VD-n` (coder biến thành test, không sửa kỳ vọng) + `MUT-n` (coder chạy; điều phối tự chạy lại 3–5 trên worktree tách,
  nối `node_modules` bằng junction và **gỡ junction bằng `cmd /c rmdir` trước khi xóa worktree**). Mọi plan/prompt: brainstorm + tự verify từng dẫn chứng
  với code trước khi giao (memory `feedback_plan_brainstorm_then_self_verify`). Câu hỏi Owner: AskUserQuestion, có khuyến nghị, giải thích bằng ví dụ.
- CI không tự chạy khi push nhánh ⟹ `gh workflow run ci.yml --ref <nhánh>` (không deploy; deploy chỉ khi push `main`); nightly
  `gh workflow run nightly.yml -f ref=<SHA ĐẦY ĐỦ 40 ký tự>` (SHA ngắn làm checkout lỗi).
- VPS: chỉ đọc (`PGOPTIONS='-c default_transaction_read_only=on'`), không lộ IP/khóa (memory `reference_vps_access`). Không đăng nhập thay Owner.
  `pnpm seed:reset` local bị chặn với agent (wrapper gỡ biến đồng ý Prisma) — Owner tự chạy.

## 2. Trạng thái (06/12 ~16:30)

| Việc                                 | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BE `origin/dev`                      | `dcaa2693d` = budget-pool (#177) + seed v6 (#179)                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| BE `origin/main`                     | `351fdcf50` (PR #180 dev→main, có seed v6); CI/CD run `47620836385` **đang chạy** lúc viết — kiểm deploy xanh                                                                                                                                                                                                                                                                                                                                                                                                 |
| VPS                                  | Deploy lần trước (`56292f6`) xanh sau khi Owner sửa SSH. **Chưa `seed:reset` seed v6** (FE đang test dữ liệu cũ)                                                                                                                                                                                                                                                                                                                                                                                              |
| Gói Neon `fix/pre-demo-audit-r1`     | **Đang làm** — `../../audits/pre-demo-pass3-2026-12-05/PROMPT-NEON-PRE-DEMO-FIX-R1.md` (5 task, VD-1…33, MUT-1…13): T1 hàng đợi ghost seat rút gọn bằng chứng (SoD-2), T2 phiếu SaaS tự đóng (`QĐ-108h`), T4 **tổng kho theo dòng + sổ seat** (lỗi FE LIVE-01 `NOTE MD/BE-stock-summary-ledger-mismatch-20261206.txt`), T5 sáu Minor (#80 #85 #86 #89 #90 #91), T3 flow test seed v6. Nhánh đã push (`ce73613bd`/`d02ed76dc`), log `NOTE MD/logs-fix-audit-r1.txt` có CI `47618423485`, nightly `47618428280` |
| Gói Codex `fix/invoice-number-style` | **Đang làm / đã push** (`d1a50cca1`) — `../../audits/pre-demo-pass3-2026-12-05/PROMPT-CODER-INVOICE-NUMBER-STYLE.md` (VD-1…7, MUT-1…4): AI đọc hóa đơn VND viết kiểu Anh (`invoiceLocale` theo văn bản), `649,000` VND, số âm có ký hiệu tiền. Log `NOTE MD/logs-invoice-style.txt`                                                                                                                                                                                                                           |
| Audit lớp 2                          | **Xong 5/5 đợt, 131 ca**: Critical 0; Important 3 (đã vào prompt R1: ghost queue SoD-2, phiếu SaaS `QĐ-108h`) + lỗi kho FE + lỗi AI hóa đơn; Minor ⟹ nợ #80–#91. Kết quả `AUDIT-{A1,A2,B1,B2a,B2b}.md`. L1: nightly flows đỏ 9/12 do tên gói seed v6 (Task 3 R1); integration/mutation nightly đỏ từ 03/12 (nợ #84)                                                                                                                                                                                           |
| Tài liệu API (Docs)                  | budget-pool đã commit + **đã push** (`40f93e73`). `demo/*` (cách dùng seed v6) agent đã viết **chưa commit** — chờ đo số thật trên VPS sau `seed:reset` (README fixture tự mâu thuẫn ~9 chỗ, bảng ở `demo/README.md#nguon-lech`). Trong Docs có thay đổi của Owner (xóa file draw.io/pdf, zip) — không đụng                                                                                                                                                                                                   |
| Hóa đơn thật                         | `NOTE MD/Invoice-FF3VTYG0-0001.pdf` (ChatGPT Business 5 × ₫649.000, khuyến mãi ⟹ ₫0) + bản **đã che** `-redacted.pdf`. Owner chọn (a): demo làm ca **phiếu lệch**, không sửa seed. Nợ #92 (giá VND thật, loại suất Standard/Premium), #93 (mức 2 tự điền)                                                                                                                                                                                                                                                     |
| Worktree audit                       | `D:/FPT/FALL2026/Code/audit-a1`, `audit-b1` (spec nháp `zz-audit-*`) giữ để chạy lại; dọn sau khi review xong 2 gói                                                                                                                                                                                                                                                                                                                                                                                           |

## 3. Việc của chat sau (thứ tự)

1. **Review gói Neon R1** khi log có `PACKAGE READY` (hoặc push trước T1/T2/T4 lúc 20:00): đọc diff từng task, đối chiếu VD-1…33, kiểm test cũ không bị nới,
   tự chạy lại ≥ 4 `MUT-n` (ưu tiên MUT-1, MUT-3, MUT-6/7 tổng kho, MUT-13), CI + nightly job `flows` xanh ⟹ mở PR vào `dev` ⟹ hỏi Owner rồi merge.
2. **Review gói Codex invoice-number-style** tương tự (VD-1…7, MUT-1…4; kiểm VD-4 hóa đơn GTGT seed vẫn 1 lần gọi `vi`); đọc mục "Ghi nhận thêm" trong log
   (kết quả điền sẵn từng ô — `CREDIT_NOTE` vì tổng 0 là đúng luật).
3. Owner merge `dev` → `main`, deploy, `seed:reset` (kiểm trước `SEED_DEMO_FINANCE_EMAIL` là gmail thật — thư tới `@saoviet.example` bị hủy), đổi
   `SEED_ALLOW_RESET=false`.
4. **Tài liệu API + demo** (1 agent Sonnet, điều phối verify): sinh lại API-Integration theo `dev`/`main` mới (stock-summary, ghost queue, phiếu SaaS tự đóng +
   trigger `RIGHT_ENDED`/`REPORTER_LEFT`, quyền đọc phiếu, `VENDOR_ACCOUNT_REVIEW.NOT_IN_CHARGE`, mã OTP, đọc hóa đơn); đo số thật VPS (psql chỉ đọc) rồi chốt
   `demo/*` + lưu ý demo; sửa README fixture seed lệch (nợ nhỏ). Commit Docs `main`, Owner push.
5. **L4 demo thật trên VPS:** đăng nhập đủ vai, OTP Finance, `NV-ENG7`/`NV-DES5` hồ sơ đóng sau job hằng giờ, tỷ giá đồng bộ (hóa đơn USD > 7 ngày trống ô VND),
   Owner nộp hóa đơn ChatGPT bản đã che ⟹ xem AI đọc + phiếu lệch.
6. **Sáng 07/12:** `seed:reset` VPS ≥ 1 giờ trước giờ trình bày (hoặc tối 06/12 — seed v6 có cửa sổ demo D0+3 ngày làm việc); kiểm hộp thư Finance.
7. Dọn: worktree `audit-a1`, `audit-b1`, nhánh/worktree gói đã merge, log `NOTE MD/logs-fix-audit-r1.txt`, `logs-invoice-style.txt`, báo cáo FE LIVE-01
   (sau khi sửa xong) — hỏi Owner danh sách trước khi xóa.
8. **Sau demo:** nợ #94 (Docs nghiệp vụ: QĐ/BRD/MF cho mọi logic đổi từ 05/12), #76 (tier → loại suất), #92 (hóa đơn thật), #93 (mức 2 tự điền), #84
   (nightly), các Minor còn lại; Prompt 4+6.

## 4. Quyết định Owner lượt này (06/12)

- budget-pool: dự phòng kho sửa được sau khóa **tới khi phòng cuối cùng được duyệt**; _Chuyển_ **hai chiều** phòng ↔ kho (kho → phòng không dưới số đã tiêu);
  ngưỡng % **cảnh báo > 10 %, chặn > 25 %**; FE sau khóa **chỉ gửi `{ sharedPoolReserve, reason }`** (cách 1).
- Seed v6: đề xuất Y+1 = **mọi ghế đang trả tiền** (gồm ghế người đã nghỉ) + 10 %; Trần thực tế ×1,15; kho năm D0 "sắp hết" 85–95 %, Y+1 dự phòng 8 %;
  tên gói `<Tier> (<Loại suất>)`, thuê bao nhiều dòng chỉ cùng tier; giá chính hãng có nguồn (M365 $12,50, Jira $8,48, Visio $309,99).
- Audit: đủ ma trận theo lớp (881 ca; 127 ca kiểm tay). Gộp sửa 6 Minor (#80 #85 #86 #89 #90 #91); #86 = **chỉ IT phụ trách ứng dụng** quyết hồ sơ
  tài khoản ở hãng; #91 = **siết đọc phiếu báo lỗi** theo `QĐ-118d`.
- AI hóa đơn: làm **mức 1** trước demo (BE), **mức 2** ghi nợ #93; FE không phải sửa. Hóa đơn ChatGPT: phương án (a).
- Docs nghiệp vụ: **sau demo** (#94); tài liệu API cập nhật ngay khi merge.

## 5. Chưa push / chưa commit (hỏi Owner trước khi push)

- Nhánh điều phối `docs/coordinator-2026-12-05-r7`: **2 commit chưa push** (`b3197c96e` lượt 7 + commit lượt 8 chứa toàn bộ dưới đây; nhánh sau `dev` 2 commit ⟹ rebase `origin/dev` trước khi mở PR): `backlog/BACKLOG.md` (#76–#94),
  `packages/budget-pool-2026-12-05/`, `audits/pre-demo-pass3-2026-12-05/` (AUDIT-PLAN, CASES-LAYER2, AUDIT-*.md, OVERNIGHT-LOG, các PROMPT), `packages/seed-demo-2026-12-05/`
  (REVIEW-SEED-V6, PROMPT FIX-1), `coordinator/2026-12-06/` (file này) ⟹ hỏi Owner push + mở PR docs vào `dev`. Ghi mới sau handoff (log, nợ) commit thêm.
- Docs `demo/*` + `changes/2026-12-06-seed-v6-demo-data.md` + dòng CHANGELOG: chưa commit (chờ đo VPS).

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 06/12 lượt 8. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator/2026-12-06/HANDOFF-CHAT.md` (worktree `D:/FPT/FALL2026/Code/coord-1204`, nhánh
> `docs/coordinator-2026-12-05-r7`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md`. Kiểm bằng git/gh: `origin/dev`, `origin/main` + CI/CD mới
> nhất (deploy `351fdcf50`), nhánh `fix/pre-demo-audit-r1` (log `D:/FPT/FALL2026/NOTE MD/logs-fix-audit-r1.txt`) và `fix/invoice-number-style` (log
> `logs-invoice-style.txt`), Docs `git status`. Vai trò: review/verify/audit + SPEC/prompt + tài liệu; code giao Neon/Codex; agent chỉ Sonnet tới 10/12 (brief
> ghi "không tạo agent con"), tự kiểm lại mọi phát hiện quan trọng; áp `VD-n` + mutation lai; câu hỏi Owner dùng AskUserQuestion có khuyến nghị; hỏi trước
> khi push/merge. Demo hội đồng 07/12. Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi làm §3 theo thứ tự.
