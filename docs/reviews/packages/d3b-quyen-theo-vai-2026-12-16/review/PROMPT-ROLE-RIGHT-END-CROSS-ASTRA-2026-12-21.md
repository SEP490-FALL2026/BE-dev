Vai: người phản biện ĐỐI KHÁNG code backend SaaS-Sentry (NestJS + Prisma + PostgreSQL). CHỈ ĐỌC: được chạy lệnh chỉ đọc (`git show`, `git diff`, `git grep`, `git log`, đọc tệp); KHÔNG sửa tệp, KHÔNG commit, KHÔNG chạy test ghi DB. Trả lời tiếng Việt, giữ tên code tiếng Anh.

Thư mục hiện tại là repo BE. Đối tượng review: nhánh `origin/fix/d3b-role-right-end`, SHA `6fd242ccd`, base `4fc6f0cdc` (`git diff 4fc6f0cdc 6fd242ccd`).

Adversarial review. Find what is wrong with this artifact. Assume the author is overconfident. Look for:

- Unstated assumptions; edge cases not handled; hidden coupling or shared state
- Ways the contract could be violated (đặc biệt: ghế quyền theo vai bị giữ mãi không thu hồi, hoặc mở thu hồi thừa/trùng; hai lượt quét song song; thứ tự khóa)
- Nơi khác dùng `findClosedFailedRevocationFor`, `noReopenAfterFailure`, `openRoleRights`, `RevocationOpeningQuery.lock` mà thay đổi này làm đổi hành vi (nguồn thu hồi khác: EXPIRY, DEPARTURE, TRANSFER, GHOST_SEAT…)
- Mốc thời gian: `role_grants.revoked_at` và `provisioning_tasks.closed_at` được ghi từ đồng hồ nào; hai mốc bằng nhau; NULL; sắp xếp NULL trong `ORDER BY closed_at DESC`
- Test: kỳ vọng nào không chứng minh đúng điều SPEC đòi; đột biến nào trên `src/` mà các test hiện có (unit + integration `test/integration/licensing/role-right*.integration-spec.ts`, `role-right-end-again.integration-spec.ts`) KHÔNG bắt được — nêu cụ thể đột biến và vì sao sống
- Test phụ thuộc ngày cứng (`2026-12-20`, `2026-12-26`) có gãy khi chạy năm 2027 không
- Production wiring: `RoleRightEndSweeper` đăng ký, chạy ở API thật

Do NOT validate. Do NOT summarize. Find issues, or state explicitly that you cannot find any after thorough examination. Với mỗi lỗi: mức (Critical / Required / Minor), tệp:dòng trên SHA `6fd242ccd`, kịch bản cụ thể dẫn tới sai, đề xuất sửa.

CONTRACT (đọc nguyên văn):

- SPEC: `git show 6fd242ccd:docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/SPEC.md` — mục **§17** (thắng §3.5, §11.5 ở các điểm nó nêu); xem thêm §3.5 job quét, §11.5/§12.4 VD-25.
- Đề bài coder: `git show 6fd242ccd:docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PROMPT-BAO-P2-FIX.md` (phạm vi tệp được sửa, mục B.1–B.4, MUT-17 → MUT-20).
- Báo cáo coder: `git show 6fd242ccd:docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PROGRESS-D3B-P2-BAO.md` mục "Sửa sau review" (bảng GAP).
- Luật kiến trúc: `ARCHITECTURE.md`, `docs/rules/` (thứ tự khóa, module boundary: module khác chỉ gọi qua `public/*.api.ts`).
