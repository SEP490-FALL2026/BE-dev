# Prompt lane 3 — budget-lite C (rà soát kho + việc kho cho IT ở ngưỡng 10 %)

> **Người làm: Owner (qua Neon, chat 3).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.1** (`budget-lite-2026-12-03`, đã áp review lượt 1 và lượt 2 —
> `REVIEW-APPLIED.md`). Owner sửa H5 (03/12): bỏ ngưỡng "seat Trống > 30 ngày", chỉ còn tỷ lệ chi phí seat/khóa Trống > 10 %. Song song: chat 1 (lane B), chat 2 (lane A).

Bạn làm lane **C** của gói ngân sách gọn: H4 rà soát kho, H5 việc kho cho IT Admin. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/dev` (sau khi PR tài liệu merge) (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/budget-lite-2026-12-03`):
   - `SPEC.md` 1.1 — §1 H4/H5, §3.4, §3.5, §6 (3 route kho), §6.1 (`STOCK_IDLE_TASK.*`), §7 mục 4, §8 (dòng C), §9 C, §10 AC-13…AC-17, §12.
   - `PLAN.md` 1.1 — Global Constraints, §Neo, Thứ tự/checkpoint, **Lane C** (C-T1…C-T4, có code mẫu).
   - `REVIEW-APPLIED.md` (C-3, N-2, N-6, lượt 2).
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/rules/security-jobs.md`, `docs/rules/operational-commands.md`.
3. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`; repo
   skill `be-quick-check`, `create-migration`.

**Worktree/nhánh:**

```text
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/budget-lite-c D:/FPT/FALL2026/Code/budget-lite-c origin/dev
```

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.1 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. Đặc biệt: **không** thêm ngưỡng 30 ngày, **không** chặn mua khi có
   việc kho, **không** tự giảm/cấp seat từ việc kho.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (ca cảnh báo cũ `IDLE_SEAT_COST_RATIO_HIGH` sửa thành ca việc, không xóa). Việc đỏ ⟹ lưu vá WIP
   (`git diff --output=…-wip.patch`), khôi phục file của việc đó, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`,
   integration/e2e đầy đủ local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần:
   `git fetch origin && git merge --no-edit origin/feat/budget-lite`; xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh,
   `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột file khác ⟹ dừng, báo. Push nhánh mình; `gh workflow run ci.yml --ref feat/budget-lite-c` —
   **mọi job xanh**. Không PR. Không push `dev`/`main`/`feat/budget-lite`.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.1, ghi `docs/reviews/packages/budget-lite-2026-12-03/OVERNIGHT-DECISIONS-lane-3.md` (D-n: quyết định, lý do, cách lùi),
   làm tiếp. Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### C-T1 — `trailingVacantDays` + trường mới của dòng kho (PLAN C-T1)

Tính **theo từng dòng gói** (mỗi dòng `dailySeats`, `minimumSeats` riêng), chỉ trong tháng đã hết. Thêm vào `SharedPoolLineDetail`: `vacantSeatsAtMonthEnd`, `trailingVacantDays`,
`vendorMinimumSeats`, `nextAdjustmentOn`, `endedSeats`. Test ở **file mới** `shared-pool-line-facts-vacancy.spec.ts` + AC-14 (gồm: dòng A dư 1 seat từ 21/04 tới 30/04, dòng B
đủ ⟹ 10).

### C-T2 — rà soát kho (PLAN C-T2)

`GET /v1/stock-reviews` (`stockReviewList`, `FINANCE`/`IT_ADMIN`; tháng chưa hết ⟹ 422), `linesOfMonth(month, undefined, 500)` rồi phân trang trong bộ nhớ; `vacatedFrom` (phòng
qua dòng seat-tháng mới nhất — `seat-month.repo.ts`); lô bản tối giản. Không tên người giữ. AC-13. Test đăng ký — **file riêng** của C: `test/support/openapi-example-messages-budget-lite-stock.ts`,
`test/support/openapi-example-route-codes-budget-lite-stock.ts`, `test/support/api-collection-registry-nested-budget-lite-stock.ts`; ở file gộp chỉ 1 import + 1 spread
(`openapi-example-manifest.ts` sau `SUCCESS_MESSAGES_USAGE` và sau `ROUTE_ERROR_CODES_USAGE`; `api-collection-registry-nested.ts` sau mục cuối hiện có).

### C-T3 — việc kho (PLAN C-T3)

- Model `StockIdleTask` ở **file mới** `prisma/models/budgets-stock.prisma` (không quan hệ Prisma sang model khác); migration `20261224000400_budget_lite_stock_idle_tasks`.
- Mở việc **thay 1:1** cảnh báo IT cũ trong `SharedPoolLineAlertService` (thuê bao `exceedsIdleRatioThreshold` + lô `idleAlertsForMonth`); mã cũ giữ trong enum/chữ, không gửi
  mới. SQL `INSERT … SELECT … WHERE NOT EXISTS (… state = 'OPEN') ON CONFLICT DO NOTHING` (không target, **không** bắt `23505` trong transaction chung). `dueOn` +5 ngày làm việc;
  `STOCK_IDLE_TASK_OPENED`; nhắc quá hạn ngày đầu + mỗi thứ Hai **trong lượt của `SharedPoolLineAlertService`** (không sửa `budget-review-reminder.service.ts`).
- `GET /v1/stock-idle-tasks`, `POST /v1/stock-idle-tasks/:id/outcome` (khóa hàng; `NOT_ASSIGNEE` 403, `ALREADY_DONE` 409, `NOT_FOUND` 404); Audit `STOCK_IDLE_TASK.OPENED`/`.DONE`;
  2 route thêm vào cùng 3 file test đăng ký riêng của C.
- Integration/http (CI): AC-15 (kể cả "đối tượng còn việc mở + đối tượng khác vẫn tạo được cùng lượt"), AC-16, AC-17.

### C-T4 — seed kho (PLAN C-T4)

Bước mới `budget-lite-stock.steps.ts` (≥ 3 thuê bao có seat Trống tháng vừa hết: 2 > 10 %, 1 dưới; 2 việc `OPEN` (1 quá hạn) + 2 `DONE`), tạo qua service — **không** đăng ký
`index.ts`. Sinh + commit file sinh, đồng bộ `origin/feat/budget-lite`, push, CI xanh ⟹ báo điều phối (CP-2/CP-3). Không đổi số migration.

## Phối hợp

- **Neo** (PLAN §Neo): sau `'LICENSE_LOT_IDLE_COST_HIGH'` ở `notifications.types.ts` (:145) và `inbox.policy.ts` (:163); **cuối** map ở `notification-target.policy.ts`; chữ ở
  `notification-texts-subscription.types.ts` sau :280; `budgets.module.ts` `providers` sau `SharedPoolLineAlertService`, `controllers` sau `SeatMonthChargesController`; **cuối** file
  catalog audit; test đăng ký như C-T2. Không sắp lại, không sửa dòng lane khác.
- **File của lane C:** `budgets/shared-pool-line/*` (policy, facts, alert), `budgets/seat-month/seat-month.repo.ts`, `budgets/stock-review/*`, `budgets/stock-idle-task/*`,
  `prisma/models/budgets-stock.prisma`, `test/support/*budget-lite-stock*`, seed `budget-lite-stock.steps.ts`.
- **Không sửa:** module `licensing` (chỉ đọc API public); file lane A/B — `requests/*`, `src/core/reserve-draw.ts`, `budgets/budget/*`, `budgets/version/*`, `budgets/adjustment*`,
  `budgets/review/*`, `prisma/models/budgets.prisma`, `prisma/models/requests.prisma`, `notification-labels.types.ts`, `notification-texts-budget.types.ts`; seed + test/support của B1
  (`budget-files.ts`, `file-builders.ts`, `budget.steps.ts`, `budget-targets.ts`, `budget.steps.spec.ts`, `shared-demo-v5/finance.ts`, `test/support/budget-harness.ts`,
  `test/support/openapi-example-route-codes-budgets.ts`) và phần `SUCCESS_MESSAGES` budgets của `openapi-example-manifest.ts`.
- Thứ tự merge vào `feat/budget-lite`: **B1 → A → B2 → C ⟹ J** (C xong trước B2 thì vào trước; không đổi số migration).
- **Song song ngoài gói** (đã kiểm nhánh thật): `origin/feat/plan-switch` sửa `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, migration `20261223…` —
  hunk khác, git tự gộp. F-1 (`fix/f1-boundary-month`) sửa `shared-pool-line-facts*.spec.ts`, `licensing-seat-month.*` — bạn chỉ đọc API, test ở file mới. `fix/pre-demo-pass1`
  (seed `documents.ts`, `catalog.ts`, `EXPECTED_COUNTS`, `optimization/ghost-seat/ghost-seat-revocation.listener.ts`): lane C không sửa. Lane C **không** tự đồng bộ `dev`; J làm.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-budget-lane-3.txt`

Theo từng việc (C-T1…C-T4): xong/dở/chặn, hash, file chính, test mới (tên + AC chứng minh), lệnh kiểm + kết quả; link CI (mọi job); xung đột khi đồng bộ; số migration cuối; D-n
mới; `git log --oneline origin/dev..HEAD`. Ghi rõ "pnpm check toàn bộ chỉ chạy trên CI GitHub".
