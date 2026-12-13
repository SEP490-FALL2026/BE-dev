# Prompt — code sửa lỗi ngân sách theo audit (Neon)

Dán vào một phiên Neon. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, mã lỗi, code.

Bạn code các task trong `docs/reviews/audits/budget-audit-2026-12-02/PLAN.md` theo `SPEC.md` (đọc kèm `AUDIT.md`) cho SaaS-Sentry BE. Làm tuần tự, không dừng
để hỏi; câu hỏi Q1–Q5: làm theo **mục "Owner chốt"** cuối file này (nếu chưa có thì theo khuyến nghị trong SPEC và ghi vào thân commit).

1. Worktree: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin && git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b fix/w8-budget-audit D:/FPT/FALL2026/Code/w8-budget-audit origin/int/redesign-w8`;
   `pnpm install --frozen-lockfile --prefer-offline && pnpm prisma:generate`.
2. Skill Preflight (đọc đủ `SKILL.md`): `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`,
   repo `.claude/skills/be-quick-check/SKILL.md`. Đọc `AGENTS.md`, `CLAUDE.md`, `docs/rules/*.md`.
3. Mỗi task: test đỏ trước → sửa tối thiểu → bộ kiểm nhanh (`pnpm typecheck`; lint file sửa với `NODE_OPTIONS=--max-old-space-size=4096`;
   `pnpm arch:check`; `pnpm rules:check`; `pnpm test:gates`; `pnpm jest <spec sửa>` với `CI=true --maxWorkers=2`) → commit
   `fix(budgets|requests): … (budget-audit Tn)` (không dòng attribution AI) → push `origin fix/w8-budget-audit`.
   Không đụng phần chi phí năm sau Y+1 (nhánh `fix/w8-budget-next-year`).
4. Không chạy test http/integration/e2e/flows, Docker, DB ở máy. Sau cùng: `gh workflow run ci.yml --ref fix/w8-budget-audit --repo SEP490-FALL2026/BE-dev`,
   so tên test đỏ với run mới nhất của `int/redesign-w8` (dòng `● … › …` từ `gh run view <id> --log-failed`): **0 tên đỏ mới**.
5. Luật cứng: không đổi nghiệp vụ ngoài SPEC/QĐ; không nới test/gate, không `skip/only`; spec cạnh file; test lỗi assert `error.code`;
   `logger.error` không nhận object Error; tôn trọng gate cỡ file và thư mục.
6. Báo cáo cuối ghi đè `D:/FPT/FALL2026/NOTE MD/logsNeon.txt`: commit → task → test (đỏ→xanh), CI id + so tên, `D-n`.

## Owner chốt

Owner 02/12/2026 chọn theo khuyến nghị (ghi QĐ mới ở lượt tài liệu cuối):

- **Q1 = A:** `issuedOn` ≤ hôm nay (ngày nghiệp vụ); `servicePeriodMonth` trong ±12 tháng quanh tháng của `issuedOn`; sai ⟹ 422
  `PURCHASE_INVOICE.ISSUED_IN_FUTURE` / `PURCHASE_INVOICE.SERVICE_MONTH_OUT_OF_RANGE`. Không viết script sửa hóa đơn `0023-10` (seed lại v5 xóa).
- **Q2 = A:** luôn thử lại seat-month tháng 12 năm trước; chỉ đóng sổ năm cũ khi tháng 12 đủ run; quá 01/02 chỉ cảnh báo, không nhả cam kết.
- **Q3 = A:** pending của năm cũ tính vào năm hiện tại.
- **Q4 = A:** giữ chặn đổi cost center khi còn cam kết (QĐ-116ai chưa hiện thực) — ghi nợ, không code.
- **Q5 = A:** kiểm Trần năm tiếp tục tính phiên bản đang bị trả về sửa; ghi xác nhận vào QĐ.
