# HANDOFF — chat điều phối 02–03/12/2026 → chat điều phối sau

> Đọc file này trước, rồi `../coordinator-2026-12-03/DECISIONS.md` (mọi quyết định Owner 03/12) và memory `MEMORY.md`
> (đặc biệt `feedback_neon_codes_claude_reviews`, `feedback_api_docs_not_wait_fe`, `feedback_opus_review_budget`, `project_post_demo_backlog`).

## 1. Cách làm (Owner 03/12)

- **Neon (hoặc Bảo) code; Claude chỉ SPEC/PLAN, review độc lập (1 Opus/lượt), verify, tìm lỗi, mở PR khi CI xanh.** Prompt code ở `../coordinator-2026-12-03/NEON-PROMPT-*.md` (dòng đầu ghi "Người làm").
- **PR không chờ FE/Mobile** — điều phối viết **mô tả API kỹ** (Docs `Figma UI-UX/API-Integration/`) cho mọi thay đổi contract, kèm chỗ FE/Mobile đang dựa vào giá trị cũ.
- Mỗi Neon báo xong ⟹ 1 Opus review code (đọc diff thật, truy đường kích hoạt, nhãn hiện tại/lý thuyết) ⟹ sửa ⟹ review nhỏ ⟹ CI xanh ⟹ PR vào `dev` ⟹ Owner accept ⟹ mô tả API.
- Owner tự lo gói **tool-vendor + MF-5** (sửa theo yêu cầu cô); **Bảo** nhận gói flow phụ (file giao việc `D:/FPT/FALL2026/NOTE MD/tasks.md`).

## 2. Trạng thái các gói của chat này

| Gói                                                                                             | SPEC/PLAN                                 | Review                                                                         | Code               | PR                                                                                 |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------ | ------------------ | ---------------------------------------------------------------------------------- |
| Thuế 0 `NO_PROFILE`                                                                             | —                                         | ✅                                                                             | ✅                 | **#132 merged**                                                                    |
| OCR deskew (AI-SERVICE)                                                                         | —                                         | ✅ 2 lượt (Docker Tesseract)                                                   | ✅ Neon            | **AI-SERVICE #5** chờ Owner merge + `modal deploy` (prompt giữ `inv-prompt-v1`)    |
| Hậu kiểm AI: DEPT lặp tên ứng dụng                                                              | —                                         | ✅                                                                             | ✅ `a9f406ef7`     | **#133** mở; còn lượt 2 (S-5 + đồng nghiệp + chạy lại B)                           |
| PR #133 lượt 2 — S-5 `quotesTool` + `DEPT_HAS_EQUIVALENT` chỉ đếm đồng nghiệp + chạy lại nhóm B | prompt                                    | ✅ prompt review lượt 4                                                        | ⏳ Owner giao Neon | #133                                                                               |
| `NO_PRICE` / `NOT_APPLICABLE`                                                                   | prompt                                    | ✅ prompt review                                                               | ⏳ Owner           | nhánh mới `fix/no-price-zero`                                                      |
| F-1 tháng ranh giới (B1 có điều kiện + F-2, F-3)                                                | 2.1                                       | ✅ 2 lượt                                                                      | ⏳ **Bảo**         | —                                                                                  |
| Bằng chứng IT có tệp (31 chỗ/24 route)                                                          | 2.3                                       | ✅ 3 lượt                                                                      | ⏳ **Bảo**         | —                                                                                  |
| Hóa đơn một chạm + Finance ký OTP email + nhắc + tỷ giá VCB                                     | 2.4                                       | ✅ 4 lượt                                                                      | ⏳ Owner (phần a)  | —                                                                                  |
| Đổi gói cùng phần mềm (GH-4 + tự thu hồi)                                                       | 2.0 + prompt `NEON-PROMPT-plan-switch.md` | ✅ lượt 1 (1.0); ✅ lượt 2 (2.0) ⟹ đã áp thành **2.1** (R2-1…R2-6) — giao được | chưa               | merge **cuối** trong 4 gói                                                         |
| Docs: SPEC/review/prompt/quyết định                                                             | —                                         | —                                                                              | —                  | nhánh `docs/specs-2026-12-03` ⟹ PR vào `dev` (xem §4)                              |
| Docs repo `main`                                                                                | —                                         | —                                                                              | —                  | `04eadde` giải thích flow ngân sách; 6 commit mô tả API #122–#127 — **Owner push** |

E2E AI (BE local + Modal thật): lượt 02/12 B 93,9 % (trượt cổng do S-2 BE), C 100 %, C-OCR 90,5 %, D 100 %, E 92,7 %; lượt 03/12 (PR #133) B 97 %, trượt 1 ca X08 do S-5 ⟹ sửa ở lượt 2. Harness `D:/FPT/FALL2026/NOTE MD/e2e-w5/w8/` (README, RESULTS-_, REVIEW-_-opus.md).

## 3. Việc của chat sau (thứ tự)

1. **Mọi việc code còn lại giao Neon/Bảo từ chat này** (Owner đổi tài khoản, không quay lại chat cũ). Prompt sẵn ở `../coordinator-2026-12-03/`:
   - Owner (song song): `NEON-PROMPT-dept-equivalent-colleagues.md` (PR #133 lượt 2 + chạy lại B), `NEON-PROMPT-no-price-zero.md`, `NEON-PROMPT-invoice-one-touch.md` phần (a); sau 3 gói kia: `NEON-PROMPT-plan-switch.md` (SPEC 2.1).
   - Bảo (song song): `NEON-PROMPT-f1-boundary.md`, `NEON-PROMPT-it-evidence-file.md` (giao việc ở `D:/FPT/FALL2026/NOTE MD/tasks.md`).
   - Không giao lại: `NEON-PROMPT-ocr-deskew.md`, `NEON-PROMPT-e2e-rerun-b.md` (đã xong).
     SPEC đổi gói 2.1 đã qua review lượt 2 và áp đủ (giao được, merge cuối).
2. Nhận báo cáo Neon/Bảo từng gói ⟹ 1 Opus review code mỗi gói ⟹ PR vào `dev`. Thứ tự merge gợi ý: #133 lượt 2 ⟹ `no-price-zero` ⟹ F-1 ⟹ it-evidence-file ⟹ invoice-one-touch ⟹ plan-switch (cuối). Rebase theo `dev` khi đụng seed/`requests.prisma`/file thông báo/`openapi.json`.
3. Review **PR #134** `feat/grant-sla-overdue` (người khác mở, trùng việc #8 flow phụ của Bảo) trước khi Owner accept.
4. **Mô tả API cho FE** theo từng PR merge (Docs `API-Integration/changes/`), 1 Opus review, commit Docs `main` (Owner push; không `git add -A` vì `Research-AI/archive/*` đang xóa dở của Owner).
5. **Audit code** các gói của chat này sau khi merge (đúng SPEC, không test giả, quyền/tiền/khóa).
6. **Đồng bộ tài liệu (QĐ-121+)**: gom `../coordinator-2026-12-02/DECISIONS.md` + `../coordinator-2026-12-03/DECISIONS.md` vào sổ QĐ, BRD, US: OCR deskew, F-1 B1 có điều kiện, thuế 0/`NO_PRICE`/`NOT_APPLICABLE`, hóa đơn một chạm + ký OTP + tỷ giá VCB + phí thẻ, bằng chứng có tệp, "phòng đã có" chỉ đếm đồng nghiệp, đổi gói (thay F-16 của QĐ-90d), F3 làm thay tạm, Super Admin không phòng, kỳ 2027 khóa. Chạy `docs-sync-check`.
7. SPEC/PLAN gói **flow phụ cho Bảo** (`../coordinator-2026-12-03/SBF-REMAINING.md` mục "Chia gói"; hỏi Owner O-2, O-3).
8. Sau đó: **Prompt 4+6** (review/audit toàn hệ thống — `../coordinator-2026-11-30/PROMPT-4-6-TASKS.md`).

## 4. Dọn / lưu ý

- Worktree còn: `Code/specs-1203` (nhánh docs), `Code/ai-postcheck` (PR #133), `Code/seed-notax` (PR #132 đã merge — gỡ được). Working tree chính BE có thay đổi dở của Owner (`requests.prisma`, `audit-action-catalog-requests-steps.types.ts`, `provisioning-task.repo.ts`) — không đụng.
- Docker Desktop cần bật cho E2E/Tesseract. Token AI chỉ đọc từ `.env` BE chính, không in ra log.
- Bài học 03/12: subagent trùng tên phiên bản prompt (deskew vs SPEC) — kiểm số phiên bản AI ở mọi SPEC; review prompt trước khi giao bắt được lỗi thật (phạm vi `NO_PRICE`, lọc đồng nghiệp theo lô); Opus lượt 1 có thể sai (seat nền F-1) — lượt 2 phân xử.

## 5. Prompt mở chat điều phối mới (Owner dán)

> Bạn là chat điều phối mới của đồ án SaaS-Sentry (SEP), kế thừa chat 02–03/12. Trả lời tiếng Việt, Skill Preflight trước khi hành động (bảng skill ở
> `D:/FPT/FALL2026/CLAUDE.md`). Đọc trước: BE `docs/reviews/coordinator-2026-12-03/HANDOFF-CHAT.md` (trên `dev` nếu PR docs đã merge, nếu chưa thì nhánh
> `origin/docs/specs-2026-12-03`), rồi `docs/reviews/coordinator-2026-12-03/DECISIONS.md`, rồi memory `MEMORY.md` (mọi `feedback_*`). Kiểm bằng git/gh:
> `origin/dev`, PR đang mở (#133, #134, PR docs), AI-SERVICE #5, CD gần nhất. Vai trò: **chỉ review/verify/audit code + SPEC/PLAN + đồng bộ tài liệu; code giao Neon/Bảo
> bằng prompt**; PR không chờ FE (viết mô tả API kỹ). Mở đầu bằng tóm tắt trạng thái 5 dòng, rồi hỏi Owner ưu tiên giữa: (1) review code Neon/Bảo vừa báo,
> (2) review SPEC 2.0 đổi gói, (3) đồng bộ tài liệu QĐ-121+, (4) SPEC flow phụ cho Bảo.
