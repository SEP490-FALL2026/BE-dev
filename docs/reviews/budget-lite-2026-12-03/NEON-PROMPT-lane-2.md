# Prompt lane 2 — budget-lite A (trần 20 % dự phòng mỗi Request, chỉ ở lần kiểm đầu)

> **Người làm: Owner (qua Neon, chat 2).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.1** (`budget-lite-2026-12-03`, đã áp review lượt 1 và lượt 2 —
> `REVIEW-APPLIED.md`). **Owner chốt Q-9 = B (03/12):** trần chỉ ở lần kiểm đầu. **A-T2 code theo Q-10 = B (Owner chốt 03/12)** (gửi/trình lại sau _Trả về_ chỉ kiểm trần nếu Request chưa từng
> qua). Đây là **lane tiền** — PR có review Opus riêng. Song song: chat 1 (lane B), chat 3 (lane C).

Bạn làm lane **A** của gói ngân sách gọn: luật trần 20 % dự phòng. Trả lời tiếng Việt; giữ tiếng Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/docs/coordinator-2026-12-03c` (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/budget-lite-2026-12-03/`):
   - `SPEC.md` 1.1 — §1 H2 (**bảng chỗ gọi lần đầu/lần lại**), §2 giả định 4–5, **§3.2 toàn bộ** (công thức, khi nào kiểm trần, `passedBefore`, đồng thời, ví dụ a–j), §6, §7 mục 2,
     §9 A, §10 AC-4…AC-9, AC-19, AC-20, §12, §16 Q-9, Q-10.
   - `PLAN.md` 1.1 — Global Constraints, §Neo, Thứ tự/checkpoint, **Lane A** (A-T1…A-T4, có code mẫu).
   - `REVIEW-APPLIED.md` (C-1, C-2, lượt 2 K-1).
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/rules/operational-commands.md` (seed).
3. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `superpowers:systematic-debugging` khi đỏ lạ, `superpowers:verification-before-completion`; repo
   skill `be-quick-check`, `create-migration`.

**Worktree/nhánh:**

```text
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/budget-lite-a D:/FPT/FALL2026/Code/budget-lite-a origin/dev
```

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.1 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. Đặc biệt: **không** kiểm trần ở lần kiểm lại; **không** đổi định
   nghĩa "Request đang chờ" / `remainingBase`.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (sửa ca theo SPEC §11). Việc đỏ ⟹ lưu vá WIP (`git diff --output=…-wip.patch`), khôi phục file của việc đó,
   không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`,
   integration/e2e đầy đủ local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần:
   `git fetch origin && git merge --no-edit origin/feat/budget-lite`; xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh,
   `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột file khác ⟹ dừng, báo. Push nhánh mình; `gh workflow run ci.yml --ref feat/budget-lite-a` —
   **mọi job xanh**. Không PR. Không push `dev`/`main`/`feat/budget-lite`.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.1, ghi `docs/reviews/budget-lite-2026-12-03/OVERNIGHT-DECISIONS-lane-2.md` (D-n: quyết định, lý do, cách lùi),
   làm tiếp. Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### A-T1 — hàm thuần (PLAN A-T1)

`src/core/reserve-draw.ts` (`reserveDrawOf(costWithEarlier, overBase)`, `reserveDrawCapOf` = **floor** 20 %, `isOverReserveDrawCap` = `draw > cap`); `checkBudget` nhận
`applyReserveCap` (bắt buộc) + `earlierTicketCostMinor`, lý do `RESERVE_DRAW_OVER_CAP` loại trừ `OVER_RESERVE`/`NO_APPROVED_BUDGET`, `reserveDrawMinor`. Test AC-4. Commit phải
typecheck xanh (truyền tạm `applyReserveCap: false` ở service).

### A-T2 — lần đầu / lần lại, migration, integration (PLAN A-T2; **code theo Q-10 = B**)

- `computeOn` nhận `trigger`; **một** quy tắc `applyReserveCap = trigger === 'SUBMISSION' && !passedBefore` (`passedBefore` = `BudgetCheckRepo.hasPassedSubmission`: đã có kiểm
  `SUBMISSION` ra `WITHIN_BASE`/`USES_RESERVE`). Lần đầu: trình lô, gửi Request một bước, kế nhiệm, sau IT đánh giá, xem trước hàng chờ trưởng phòng (`spend-queue-outcome.service.ts:35`);
  gửi/trình lại sau _Trả về_ chỉ khi chưa từng qua. Lần lại: xác nhận dự phòng, duyệt (từng mục, hàng loạt, theo người nhóm), màn Người duyệt chi (SPEC §1 bảng). **Không** sửa
  các file gọi — chỉ `budget-check.service.ts` + `budget-check.repo.ts`. Nếu Owner chọn Q-10 = A: điều phối báo, chỉ bỏ vế `!passedBefore`.
- `earlierTicketCost` (Σ `cost_minor` mục trước cùng phiếu đã qua, mọi kết quả, năm theo `GREATEST(y.year, currentYear)` như `queryPending`; **không** đọc `over_base_by_minor` — C-1);
  `latestSubmissionDraws`; ghi `reserve_draw_minor` chỉ khi đã kiểm trần.
- Migration `20261224000200_budget_lite_reserve_draw_cap` (SQL đủ ở PLAN, gồm CHECK `reserve_draw_first_check`); Prisma `reserveDrawMinor`.
- **Khóa:** không thêm — `run` đã `lockBudgetYears` (`pg_advisory_xact_lock`, `budget-check.repo.ts:158-165`) trước khi đọc số ⟹ hai lần đầu cùng (Cost Center, năm) tuần tự. AC-20.
- Integration (CI): AC-5, **AC-6** (ca g, ca j, Q-10 (1) Request bị chặn trần trình lại sau khi giảm còn 13 tr ⟹ qua / 14,5 tr ⟹ vẫn chặn; Q-10 (2) Request đã qua bị _Trả về_,
  trình lại khi phần vượt 7 tr ⟹ không kiểm trần), **AC-7** (ca h: duyệt A thành công; ca i: thêm cam kết 19 tr ⟹ 409 `OVER_RESERVE`), AC-8, AC-19, AC-20 — assert `error.code` /
  giá trị cột.

### A-T3 — contract, nhãn, AI (PLAN A-T3)

Enum `RESERVE_DRAW_OVER_CAP` ở mọi DTO/union (danh sách file ở PLAN), `reserveDraw` (kiểm `SUBMISSION` mới nhất có `reserve_draw_minor`) + `reserveDrawCap`; mô tả API theo PLAN; nhãn
ở `notification-labels.types.ts` (sau `OVER_RESERVE`); AI chỉ sửa hàm `estimate`. AC-9.

### A-T4 — seed trần (PLAN A-T4)

`git fetch origin && git merge --no-edit origin/feat/budget-lite`; nếu B1 chưa vào `feat/budget-lite` ⟹ `git merge --no-edit origin/feat/budget-lite-b` và ghi D-n. Đo lại phòng
"chặt" (`budget.steps.ts` **chỉ :280-322**, `budget-targets.ts` trừ :24-25, `budget.steps.spec.ts` **chỉ :20-35**) để `USES_RESERVE` có `draw` ≤ trần lúc trình; bước mới
`budget-lite-cap.steps.ts` (2 Request `RESERVE_DRAW_OVER_CAP`) — **không** đăng ký `index.ts`. Sinh + commit file sinh, đồng bộ, push, CI xanh ⟹ báo điều phối (**CP-2**).

## Phối hợp

- **File của lane A:** `src/core/reserve-draw.ts`, `requests/spend/*`, `requests/budget-check/*`, `requests/spend-approval-view/*`, `requests/access-request/access-request.dto.ts`,
  `requests/group-request/group-request.http-errors.ts`, mô tả lỗi ở `spend-approval/spend-approvals.controller.ts`, `group-line-decisions/group-lines.controller.ts`,
  `requests/README.md`, `prisma/models/requests.prisma`, `notification-labels.types.ts`, hàm `estimate` của `ai-assist/decision-analysis/facts/analysis-facts.service.ts`, seed như A-T4.
- **Không sửa:** file lane B — `budgets/budget/*`, `budgets/version/*`, `operating-parameters/*`, `budgets/review/reminder/*`, `budgets/adjustment*`, seed `budget-files.ts`,
  `file-builders.ts`, `budget.steps.ts:130-141`, `budget-targets.ts:24-25`, `budget.steps.spec.ts:70-85`, `shared-demo-v5/finance.ts`, `test/support/budget-harness.ts`,
  `test/support/openapi-example-route-codes-budgets.ts`, `test/support/openapi-example-manifest.ts`; file lane C — `budgets/shared-pool-line/*`, `stock-*`, `test/support/*budget-lite-stock*`.
  Không sửa file đăng ký thông báo (lý do mới đi qua `REQUEST_BUDGET_BLOCKED` có sẵn).
- Thứ tự merge vào `feat/budget-lite`: **B1 → A → B2 → C ⟹ J**. Migration A = `…000200`, không đổi số giữa lane.
- **Song song ngoài gói** (đã kiểm nhánh thật): `origin/feat/plan-switch` **cũng sửa** `access-request.dto.ts`, `notification-labels.types.ts`, `request-resubmission.service.ts`,
  `prisma/models/requests.prisma` (model `AccessRequest`), migration `20261223…` — hunk khác, git tự gộp; plan-switch **không** sửa `analysis-facts.service.ts`,
  `requests/README.md`. Request đổi gói đi qua `SUBMISSION` ⟹ tự nhận trần, **không** sửa code plan-switch. `fix/pre-demo-pass1` (seed `documents.ts`, `catalog.ts`,
  `EXPECTED_COUNTS`, listener ghost seat): lane A không sửa các file này. Lane A **không** tự đồng bộ `dev`; J làm.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-budget-lane-2.txt`

Theo từng việc (A-T1…A-T4): xong/dở/chặn, hash, file chính, test mới (tên + AC chứng minh), lệnh kiểm + kết quả; link CI (mọi job); kết quả AC-20 (10/10 lần); bảng chỗ gọi
`BudgetCheckService` đã đối chiếu (trigger thật trong code); xung đột khi đồng bộ; D-n mới (kể cả nếu đã merge `feat/budget-lite-b`); `git log --oneline origin/dev..HEAD`. Ghi rõ
"pnpm check toàn bộ chỉ chạy trên CI GitHub".
