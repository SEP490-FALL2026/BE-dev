# HANDOFF — chat điều phối 04–05/12/2026 (lượt 6) → chat điều phối sau

> Đọc theo thứ tự: file này ⟹ `../2026-12-04b/DECISIONS.md` (**mục sau thắng mục trước**; các mục từ "Tool-vendor lượt 2" trở xuống là của lượt này) ⟹ `../2026-12-04b/SBF-REMAINING-v2.md` ⟹
> `../../audits/docs-sync-2026-12-04/OWNER-ANSWERS.md` ⟹ `../invoice-period-2026-12-04/{REVIEW-CODE-R1-opus.md, REVIEW-CODE-R2-opus.md, PROMPT-NEON-MERGE.md}` ⟹ `../tool-vendor-2026-12-02/v2/{ERRATA-2.3.md, PROMPT-TV-BAO.md, PROMPT-TV-OWNER.md}` ⟹ memory `MEMORY.md`.
> Worktree điều phối `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-04-r6`. Demo hội đồng **07/12/2026 (thứ Hai)**: happy case + vài exception 5 MF + vài flow phụ.

## 1. Cách làm (Owner, hiện hành)

- Claude điều phối: SPEC/PLAN, review, verify, prompt coder, mô tả API, đồng bộ tài liệu, mở PR khi CI xanh. Coder: Neon / Codex / Bảo / Owner tự code (Owner dán prompt). Owner merge.
- Mọi SPEC/PLAN/prompt qua 1 review Opus trước khi giao; phát hiện C/I tự đọc code kiểm trước khi báo.
- **Agent:** tối đa **1 Opus cho 1 loại tài liệu/1 gói review**; brief luôn ghi **"không tạo agent con/fork"** (lượt này 2 agent tự đẻ 28 agent con, Owner phải dừng — hết hạn mức). Việc nhỏ làm thẳng trong chat. Tiếp tục agent cũ bằng SendMessage thay vì mở mới.
- Câu hỏi Owner: AskUserQuestion, có phương án + khuyến nghị; giải thích bằng ví dụ khi Owner hỏi "là gì". Không suy ra quyết định Owner từ log coder — ghi vào DECISIONS khi Owner chốt (kể cả chốt trong chat coder).
- **Hỏi trước khi push** nhánh điều phối; Docs commit thẳng `main` local, **Owner push**. Không push `dev`/`main` BE. Không chạy test nặng local; CI GitHub.
- Luật vẽ sơ đồ (memory `feedback_diagram_drawing_rules`): dây rõ, khối không chồng, chữ sạch, không ký tự lạ, đúng chuẩn loại sơ đồ, mở PNG xem trước khi báo xong.

## 2. Trạng thái (05/12 ~02:00)

| Việc                              | Trạng thái                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BE `origin/main`                  | `86d075778` (đã deploy; #165)                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| BE `origin/dev`                   | `a5f4da87f` (#166, #167 docs điều phối đã merge)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Nhánh điều phối r6                | **3 commit chưa push** (`e4b646fdb` docs-sync phase 1, `4301f70c0` errata E-2 DES2 Jira, `436c562ea` review code R1/R2 + prompt ghép + nợ sau demo) + file handoff này ⟹ hỏi Owner, push, mở PR docs vào `dev`                                                                                                                                                                                                                                                    |
| **Gói hóa đơn từng kỳ**           | 7 lane đã code; review R1 (L3/L2/L5A merge được) + R2 (L1b **2 Critical** F-1 DI boot, F-2 `@Optional` reconcile lặng lẽ; L1a/L4/L5B Important). **Chat Neon ghép** đang chạy theo `PROMPT-NEON-MERGE.md` (bản 2 sau review): nhánh tích hợp `feat/invoice-period-all` (worktree `D:/FPT/FALL2026/Code/invoice-all`), log `NOTE MD/logs-invoice-merge.txt` — mới `LANE L3 IN sha=63dcd5654`. CI 2 lần (sau L1a+L1b, cuối). Xong ⟹ `PACKAGE READY sha=… ci=…`      |
| **Gói tool-vendor/MF-5**          | Hai chat: Bảo TV-A ⟹ TV-C (máy Bảo, log `LOG-tv-a.md`/`LOG-tv-c.md` trên nhánh lane), Owner TV-B ⟹ TV-S (log `NOTE MD/logs-tool-vendor-tv-{b,s}.txt`). Nhánh đã push: `feat/tv-chatgpt-window` (16 commit), `feat/tv-mf5-rules` (16), `feat/tv-control-retention` (7; CI `47375321502` đang chạy lúc viết; B7 chờ TV-A merge). TV-S chưa push. TV-T (Tool-SEP) **sau demo**                                                                                       |
| **Docs** (`D:/FPT/FALL2026/Docs`) | Lượt đồng bộ QĐ-121 → QĐ-135 **xong**, commit local tới **`8612392f`**, **Owner chưa push**. Sổ QĐ tới `QĐ-135n` + `QĐ-122k`; BRD 4.20 (mục 10.4 nợ sau demo `SD-01…SD-19`); scope 2.16; US 0.21 (205 Story, 2 095 AC); 21 SBF (bỏ `SBF-07a`); 7 SM UML; FDD 7 nhánh/26 lá; Context 10/51; ERD Conceptual 24 / Logical 35 (3 bảng AI); mọi checker xanh (`PHASE8-FINAL-AUDIT.md`). 4 file `Research-AI/archive/*` đang bị xóa chưa commit — của Owner, không đụng |

## 3. Quyết định Owner lượt này (chi tiết ở DECISIONS / OWNER-ANSWERS)

- **Tool-vendor:** 2 chat (Bảo A→C, Owner B→S); người nhập file vendor = IT phụ trách **ứng dụng HOẶC thuê bao còn cấp ghế**; ứng dụng `claude` có 1 gói K1; bỏ DES2 khỏi roster Jira (R45 cấp thất bại); P3006 shadow DB ⟹ bảng metadata rỗng trong `template1` (ERRATA E-8).
- **Flow phụ chưa code** (`SBF-REMAINING-v2.md`): bỏ #3, #9, #11b, O-2 (+ Shadow IT #5/#6/O-1/O-3); **thu gọn** #1 quyền theo vai (IT ghi thẳng từ kho, Super Admin/Người duyệt chi vẫn không gửi Request) và #2 `SBF-10`; **giữ sau demo** #4 thu máy PC khi điều chuyển, #7 hạn thu hồi 3 nguồn, #8 lời mời; **SLA cấp giữ** (đã code #134/#137). Gói flow phụ sau demo = 5 việc.
- **Docs:** 16 điểm M-1…M-16 + R-1/R-4 + OQ-36…38 + phần chưa phân bổ + cắt ngân sách giữa năm (`QĐ-122k`) + FDD 7 nhánh + 7 SM + ERD 24/35 + MF-1 dùng L0 khi in + ERD Logical 1 trang + `US-15-06` DEFERRED.
- **Hóa đơn:** D-2/D-3 của L3 (chốt trong chat coder, đã ghi DECISIONS); P-14 tự gia hạn chưa có kỳ kế ⟹ không cờ `OUTSIDE_TERM` (sửa trong lượt ghép); **merge một lần** qua `feat/invoice-period-all`.
- **Nợ sau demo gói hóa đơn** gom một bảng ở DECISIONS (F-5, P-15/17/18, so tên hãng, Q-3, I-4/M-1, K4 ×3, chặn Request K1 năm có sẵn, M-7 nhãn `decider_role`, AI hóa đơn, F-8/F-13/M-L3-1/M-L2-5, K1 12⟹1). Câu trả lời hội đồng gợi ý: luồng chính đã code + test; các mục này là ca ngoại lệ đã phân tích, ghi BRD 10.4, hệ thống xử lý an toàn (cờ/kiểm tay).

## 4. Việc của chat sau (thứ tự)

1. **Hỏi Owner push** nhánh điều phối r6 (3 commit + handoff) ⟹ PR docs vào `dev`. Nhắc Owner push Docs `main` (`8612392f`).
2. **Gói hóa đơn:** theo dõi `NOTE MD/logs-invoice-merge.txt`; trả lời `WAITING`; khi `PACKAGE READY`: 1 Opus review nhánh `feat/invoice-period-all` (đối chiếu R1/R2 đã sửa đủ, P-14, T1a.7/T1b.6/T5B.3, CI xanh) ⟹ mở **một** PR ⟹ Owner merge.
3. **Gói tool-vendor:** đọc log TV-B/TV-S (NOTE MD) và `LOG-tv-a.md`/`LOG-tv-c.md` trên nhánh Bảo; khi lane `DONE`: 1 Opus review gói (theo `ERRATA-2.3.md` + SPEC/PLAN 2.2) ⟹ PR theo thứ tự TV-A ⟹ TV-B ⟹ TV-C ⟹ TV-S (TV-S sau gói hóa đơn vì chung file seed; HĐ-13 `seed-rerun`). Sau khi TV-C merge: vẽ lại nhánh "nghỉ dài tạm dừng" ở SM-07 (hiện nét đứt "sau demo").
4. **Merge-audit** sau cả hai gói (`prisma migrate deploy` DB rỗng + drift + file nhiều lane sửa + CI) ⟹ `dev` ⟹ `main` ⟹ deploy (06/12).
5. **Mô tả API** cho FE/Mobile (Docs `Figma UI-UX/API-Integration`) các route mới: tác vụ hóa đơn, PDF chính sách, cờ hóa đơn, ChatGPT nguồn, hồ sơ thành viên, tham số `REVOCATION_DUE_WORKING_DAYS`.
6. **Audit toàn hệ thống + full test** luồng/API/nghiệp vụ trên seed mới (pass-2: `../../audits/pre-demo-pass2-2026-12-04/INPUT-BACKLOG.md`); **làm lại seed** theo kịch bản demo (Owner duyệt; không tạo gói K1 năm; 2–3 bản ghi mỗi trạng thái).
7. **06/12 deploy; 07/12 sáng `seed:reset`** ≥ 1 giờ trước thuyết trình; kiểm hộp thư FIN (OTP).
8. Docs còn mở (sau demo nếu không kịp): 85 phát hiện audit US 25/11 + 10 câu Owner (`PHASE7A-US-FINISH-REPORT.md`), điểm Owner ở `PHASE7B-DOCS-FINISH-REPORT.md` mục 5, `SD-09` chưa có luật, 3 chỗ BRD 5.12.3 lệch code (SM-02/SM-04/SM-05) — `PHASE8-FINAL-AUDIT.md`.

## 5. Sau demo

Gói hóa đơn (bảng nợ DECISIONS), gói flow phụ 5 việc (`SBF-REMAINING-v2.md` §2), Prompt 4+6 (code chết, flow/logic đã bỏ — `SBF-07a`, Shadow IT, `ROLE_RIGHT` cũ…), TV-T + Tool T-1…T-3, KPI-1 code, nhãn `decider_role` (M-7), chặn Request gói K1 năm.

## 6. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 04–05/12 lượt 6. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở `D:/FPT/FALL2026/CLAUDE.md`).
> Đọc trước: BE `docs/reviews/coordinator/2026-12-05/HANDOFF-CHAT.md` (worktree `D:/FPT/FALL2026/Code/coord-1204`, nhánh `docs/coordinator-2026-12-04-r6`), rồi các file nó liệt kê ở dòng đầu, rồi memory `MEMORY.md` (mọi `feedback_*`).
> Kiểm bằng git/gh: `origin/dev`, `origin/main` + CI/CD mới nhất, nhánh `feat/invoice-period-all` và log `D:/FPT/FALL2026/NOTE MD/logs-invoice-merge.txt`, nhánh `feat/tv-*` + log `logs-tool-vendor-*.txt` và `LOG-tv-*.md` trên nhánh Bảo, Docs `git log` (đã push `8612392f` chưa).
> Vai trò: chỉ review/verify/audit code + SPEC/PLAN + đồng bộ tài liệu; code giao chat coder bằng prompt; tối đa 1 Opus agent cho 1 loại tài liệu/1 gói review, brief luôn ghi "không tạo agent con"; câu hỏi Owner dùng AskUserQuestion có phương án + khuyến nghị; hỏi trước khi push.
> Mở đầu bằng tóm tắt trạng thái 5 dòng (gói nào xong/đang chờ/đỏ), rồi làm §4 theo thứ tự.
