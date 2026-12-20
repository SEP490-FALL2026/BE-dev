# HANDOFF 15 — chat điều phối 19–20/12/2026 → chat điều phối sau

> **Đọc theo thứ tự:** (1) tệp này; (2) `../2026-12-13/DECISIONS.md` dòng `D19-9` → `D20-4`; (3) tệp gắn với từng việc ở §3; (4) memory `MEMORY.md`. Handoff trước: `../2026-12-19/HANDOFF-CHAT-14.md`.

## 1. Trạng thái (20/12/2026, 23:58)

| Hạng mục | Trạng thái |
| --- | --- |
| `origin/dev` | `4fc6f0cdc`, CI xanh. Merge trong chat: #273 tài liệu, #274 3b P2-Bảo, #275 T5. `main` vẫn `7198f8f7c` |
| Bảo | Đã nhận prompt; nhánh `fix/d3b-role-right-end` **chưa đẩy**. SPEC 3b 1.0 §17 (thôi vai lần nữa) + đăng ký sweeper |
| Neon chat 2 | `fix/d3b-cost-tests` `435aea788`, CI run `50650517902` đang chạy; chưa báo xong |
| Neon chat 1 | `fix/ai-fix-g3` `585308ac8`, CI run `50650849168` đang chạy; sau đó một bộ `tune/` 3 lượt; AI khóa `c4c93804c` |
| Đợt 4 | Làn T giao được ngay, chưa giao. Làn S chờ T và `fix/d3b-role-right-end` merge |
| Đợt 5 | Có đề bài nghiên cứu, **chưa chạy xong lượt nào** |
| Docs | `main` hơn `origin/main` 3 commit: `b1de0825`, `778c144b`, `ec21388d`. **Owner chưa push**, chờ đợt 7 |

**Không đưa `dev` lên `main`** tới khi hai nhánh sửa 3b merge (`D20-3`). Bản có T5 deploy trước 01/01/2027 (`D19-12`, runbook `../2026-12-18/RUNBOOK-DEPLOY-DOT3.md`).

## 2. Luật và bài học mới

- `D20-1`: điều phối tự review và tự phản biện; Opus chỉ khi quá tải, tối đa 1 cho cả đợt. `D20-4`: Opus review code `high`; phản biện tài liệu `medium`.
- Sonnet hết hạn mức tuần tới **24/12 02:00**: gọi thẳng `codex exec` (không qua agent bọc), tuần tự từng lượt. Ghi Docs trong worktree tạm, điều phối đọc diff rồi mới đưa vào `Docs`.
- Review phải soát thêm: nơi dùng khác ngoài SPEC, lần xảy ra thứ hai, danh sách phải đăng ký (`SWEEPER_OVERRIDES`, `docs/rules/security-jobs.md`), đột biến không test nào bắt. Dòng checklist chỉ đánh `[x]` khi đã đọc hết.
- Xóa worktree: liệt kê liên kết ở gốc trước (`find <wt> -maxdepth 1 -type l`). Trong chat này xóa worktree cũ đã làm rỗng `node_modules` của BE chính và `AI-module-SEP/.venv` (đã cài lại, test AI 297 đạt). `Code/ai-fix-g2-audit/.venv` nối tới `AI-module-SEP/.venv`.
- Thư mục không thuộc git: liệt kê tệp cho Owner xem trước khi xóa (`Code/images` mất ngày 19/12, không khôi phục được).
- Hình do Owner chỉnh tay, không ghi đè: ERD Conceptual, vị trí *Review Access Need* ở Use Case.

## 3. Việc của chat sau (theo thứ tự)

1. **Chạy hai lượt Codex** (chat cũ đã dừng cả hai theo yêu cầu Owner, **chưa có kết quả nào**). Chạy nền, lượt sau nối tiếp lượt trước, chỉ đọc tệp báo cáo, không đọc log. `<BE>` = `D:/FPT/FALL2026/Code/BE-dev-software-license-management`, `<SP>` = scratchpad của chat mới; `git show origin/docs/coordinator-2026-12-20:<tệp>` để lấy đề bài nếu PR #276 chưa merge.
   - Docs đợt 7 trước (Owner đang chờ push):
     `git -C D:/FPT/FALL2026/Docs worktree add --detach <SP>/docs7 main`, rồi
     `codex exec --sandbox workspace-write -m gpt-6.2-sol -c model_reasoning_effort="high" -C <SP>/docs7 -o <SP>/7.md - < PROMPT-DOCS-WAVE7-FIX-codex.md`
     (đề bài ở `docs-sync/`; báo cáo lỗi nó đọc có sẵn ở `D:/FPT/FALL2026/.dev/docs/docs-sync-2026-12-20/`).
   - Nghiên cứu Đợt 5:
     `codex exec --sandbox read-only --skip-git-repo-check -m gpt-6.3-astra -c model_reasoning_effort="high" -C D:/FPT/FALL2026 -o <SP>/d5.md - < D5-RESEARCH-BRIEF.md`
2. **Docs đợt 7:** đọc diff, chạy đủ bộ kiểm, xuất PNG cần thiết, commit `Docs`, xóa worktree ⟹ báo Owner push. Nguồn lỗi: `docs-sync/12-wave6-cross-review-astra.md`.
3. **Giao làn T** (nếu Owner chưa giao): `../../packages/d4-chu-va-doi-goi-2026-12-17/GIAO-LAN-T-2026-12-20.md`.
4. **Review khi coder báo xong** (checklist 16 dòng, ≥ 5 đột biến, CI + nightly đúng SHA):
   - Neon T5: chỉ các mục trong `PROMPT-NEON-T5-FIX.md`; tự chạy MUT-15, MUT-16 ⟹ merge.
   - Bảo: `PROMPT-BAO-P2-FIX.md`, SPEC §17; kỹ phần cổng thu hồi, VD-29 → VD-29h, MUT-17 → MUT-20 ⟹ merge ⟹ bỏ chữ "đang chờ code" ở `QĐ-146d` và US-07-14 AC-16.
   - Neon Gói 3: **review đầy đủ từ đầu** cả BE và AI (chưa làm; mới đọc diff BE của `b7218cac8`). `tune/` đạt 3 lượt ⟹ merge ⟹ điều phối tự chấm 3 lượt bộ giữ kín `D:/FPT/FALL2026/.dev/ai-fix-holdout/` (không cho coder xem) ⟹ Owner deploy 27/12.
5. **Seat quản trị workspace:** Owner chốt §4 ⟹ ghi quyết định, sửa Docs, SPEC nhỏ, giao Neon chat 2 sau T5.
6. **Đợt 5:** kiểm báo cáo astra trên code ⟹ trình Owner các câu cần chốt ⟹ SPEC + EGM. Tool thuộc `Code/Tool-SEP`.
7. Làn S Đợt 4: readiness trên SHA giao, điền `<SHA_S>`, `<MIGRATION_D4>` (phải lớn hơn `20261231010500`).
8. `OFFB-REVOKE-LASTDAY` (backlog 123); backlog 124–126, 128; kiểm VPS 22/12 (chỉ đọc); release `main` theo runbook.

## 4. Chờ Owner chốt — seat quản trị workspace của IT Admin

Luật cũ (`QĐ-121b`) coi seat này là quyền theo vai; Đợt 3b không làm. Điều phối đề xuất **bỏ luật cũ**:

1. Làm admin = có tên trong danh sách admin của workspace (đã có, tối thiểu 2 IT Admin). Không phải quyền, không tạo Assignment.
2. IT Admin cần dùng phần mềm, hoặc hãng tính tiền seat của admin ⟹ gửi Request như mọi nhân viên (`QĐ-103b`), chi phí về phòng IT.
3. Quyền theo vai chỉ cho Người duyệt chi (`QĐ-146a`).
4. Kiểm thành viên workspace: admin đã khai **chỉ có tên** ⟹ không mở hồ sơ; **có hoạt động** mà không có quyền ⟹ vẫn mở.

Mục 4 cần sửa code vì hiện lệch tài liệu (backlog 129): `usage/vendor-import/confirmation/vendor-import-people.service.ts` `openMemberFindings`, đọc danh sách admin qua API công khai của `catalog`. Không migration. Kiểm lại ca seed `NV-ITA2` ở ChatGPT Business khi viết SPEC.

## 5. Đã trả lời Owner (không hỏi lại)

`D19-9` → `D19-13`, `D20-1` → `D20-4`. Owner chọn phương án (b) cho ca thôi vai lần hai, và cho merge 3b trước khi xong phần sửa nhỏ.

## 6. Prompt mở chat điều phối mới

Xem `PROMPT-MO-CHAT-16.md` cùng thư mục.
