Vai: reviewer **implementation-readiness** của EGM — đọc persona gốc `C:/Users/Asus/.claude/plugins/cache/egm/egm/0.2.0/agents/implementation_readiness.md` và làm đúng vai đó. Model gpt-6.2-sol, effort high. Được chạy lệnh **chỉ đọc** (`git show`, `git grep`, `git log`, `git diff`, đọc tệp); KHÔNG sửa tệp, KHÔNG commit. Trả lời tiếng Việt, giữ tên code tiếng Anh.

Thư mục hiện tại: repo BE. Đối tượng: **làn S Đợt 4** (đổi gói tại chỗ, coder Neon) trong gói `docs/reviews/packages/d4-chu-va-doi-goi-2026-12-17/` — SPEC 1.4 (`SPEC.md`, gồm §15, §20–§23 sửa sau readiness), `PLAN.md` (mục "Làn S", allowlist S1–S4, điều kiện bắt đầu `D18-AI`), `PROMPT-NEON.md`, egm/25–27. Đọc các tệp này trên `origin/dev`.

**SHA giao dự kiến:** `<SHA_S>` = `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e` (`origin/dev`). SPEC/PLAN được viết và kiểm trên `4fc6f0cdc`. Từ đó tới `8e28d5dc8` đã merge: #278 (test ngày), #279 (T5 test budgets), #280 (ai-assist), #281 (làn T Đợt 4: chữ, mô tả tham số, `usage-overview` khoảng 1 năm, `openapi.json`), #282 (licensing: `role-right-end`, cổng `RevocationOpeningQuery.lock` thêm `reopenFailedClosedUntil`, `RevocationReadRepo.findClosedFailedRevocationFor` trả `closedAt`, `AssignmentRepo.openRoleRights`, `IdentityAccessApi.lastSpendingApproverEndedAt`). Xem `git log --oneline 4fc6f0cdc..8e28d5dc8` và `git diff 4fc6f0cdc 8e28d5dc8 --stat`.

**Giá trị điều phối định điền:**

- `<N_OPENAPI>` = 511 (đếm operation của `openapi.json` trên `8e28d5dc8`) — kiểm lại.
- `<MIGRATION_D4>` = `20261231010600_<tên theo SPEC>` (migration mới nhất trên `dev` là `20261231010500_licensing_role_right_flag`) — kiểm thứ tự, tên, và không đụng migration đã merge (`scripts/verify/merged-migrations.txt`).

**Việc:** trả lời "Neon code làn S được ngay trên `<SHA_S>` không":

1. Mọi tệp / hàm / dòng / tên test mà SPEC + PLAN + PROMPT-NEON nhắc cho làn S còn đúng trên `8e28d5dc8` không (đặc biệt `role-right-grant.service.ts`, `role-right.http-errors.ts`, `provisioning-grant-writer.service*`, `provisioning-complete-lock.service*`, cổng khóa Requests §22.6, guard bất biến / EXCLUDE, helper chờ khóa, `recovery-target.policy.ts`, `migration-preflight.repo.ts`, `Dockerfile`, runbook recovery). Mỗi chỗ lệch: tệp:dòng, cũ ⟹ thực tế, ảnh hưởng.
2. Thay đổi của #281 và #282 có va chạm với allowlist / hành vi làn S không (cùng tệp, cùng thứ tự khóa, cùng mã lỗi, `openapi.json`, `requests-spend.messages.ts`).
3. Các placeholder còn lại trong PROMPT-NEON / PLAN ngoài 3 giá trị trên.
4. Mọi chỗ coder sẽ phải tự chọn (hai nghĩa) ở vùng nhạy cảm (tiền, quyền, thu hồi, khóa, migration, hợp đồng API).

**Đầu ra:** bảng phát hiện (Critical / Required / Minor), mỗi dòng tệp:dòng trên `8e28d5dc8` + đề xuất sửa SPEC/PROMPT; kết luận **SẴN SÀNG / CHƯA** kèm danh sách bản sửa tối thiểu. Không bịa kết quả lệnh chưa chạy.
