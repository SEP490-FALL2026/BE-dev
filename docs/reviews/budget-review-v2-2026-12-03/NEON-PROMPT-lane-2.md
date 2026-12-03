# Prompt lane 2 — budget-review-v2 L2 (chỉ rà soát quý, ký quý bằng OTP, đèn xem lúc nào cũng được)

> **Người làm: Owner (qua Neon/Sonnet/Codex, chat 2).** Dán nguyên văn. Chạy qua đêm được. Phiên bản: SPEC/PLAN **1.0** (`budget-review-v2-2026-12-03`). Song song: chat 1 (L1 lõi OTP — bạn
> **chờ CP-1** của chat 1 cho L2-T3), chat 3 (L3 _Chuyển_), chat 4 (L4 ban hành MF-4).

Bạn làm lane **L2**: R1 (bỏ chốt tháng, chỉ còn rà soát quý 3/6/9, nhắc theo quý cho Finance + trưởng phòng, route xem đèn) và R4a (Finance ký biên bản quý bằng OTP). Trả lời tiếng Việt; giữ tiếng
Anh cho tên file, hàm, lệnh, commit message.

## Đọc trước

1. `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin`, rồi đọc trên nhánh `origin/dev` (sau khi PR tài liệu merge) (nếu chưa có trên remote: thư mục
   `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/budget-review-v2-2026-12-03/`):
   - `SPEC.md` 1.0 — §1 (rà soát), §3.0 (interface OTP — **chỉ dùng**, không viết), **§3.1**, **§3.4**, §6 (dòng review), §6.1 (`NOT_A_QUARTER_MONTH`, `CONFIRMATION.*`), §8 (`BUDGET_QUARTER_REVIEW_HEAD`),
     §9 (lane 2), §10, §11 AC-3…AC-6, AC-14, danh sách "test cũ phải sửa", §15 Q-1, Q-3.
   - `PLAN.md` 1.0 — Global Constraints, §Nhánh, **§Neo** (cột L2), Thứ tự/checkpoint, **Lane 2**.
2. Luật repo: `AGENTS.md`, `docs/rules/module-structure.md`, `docs/rules/api-contract.md`, `docs/rules/database-business.md`, `docs/rules/operational-commands.md` (seed).
3. Nguồn port: `git show origin/feat/budget-lite-b2:src/modules/budgets/review/reminder/budget-review-month-ask.service.ts` (và spec reminder của B2) — **không** merge nhánh B2.
4. Skill: `superpowers:executing-plans`, `superpowers:test-driven-development`, `agent-skills:api-and-interface-design`, `superpowers:systematic-debugging` khi đỏ lạ,
   `superpowers:verification-before-completion`; repo skill `be-quick-check`.

**Worktree/nhánh:**

```text
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/brv2-review D:/FPT/FALL2026/Code/brv2-review origin/feat/budget-review-v2
# sau CP-1 (chat 1 báo L1 đã merge vào feat/budget-review-v2):
git -C D:/FPT/FALL2026/Code/brv2-review fetch origin && git -C D:/FPT/FALL2026/Code/brv2-review merge --no-edit origin/feat/budget-review-v2
```

## LUẬT CỨNG

1. Không đổi nghiệp vụ ngoài SPEC 1.0 "Hành vi đúng", dù thấy hay hơn ⟹ ghi D-n "cần Owner", giữ hành vi cũ. Giải trình quý, cảnh báo dòng kho, cảnh báo tỷ lệ seat Trống, seat-tháng,
   ngưỡng 80/100 % **giữ nguyên**.
2. Refactor/gộp: liệt kê mọi kiểm tra (guard, đọc lại sau khóa, mã lỗi) của code cũ trong commit message và giữ hết.
3. Unit spec đặt cạnh file nó test; test lỗi assert `error.code`, không chỉ HTTP status.
4. Không nới test/gate/manifest để xanh; **không xóa test** đã có (sửa ca theo SPEC §11: ca đóng tháng không phải quý ⟹ đổi sang tháng quý hoặc thành ca `NOT_A_QUARTER_MONTH`). Việc đỏ ⟹ lưu vá
   WIP (`git diff --output=…-wip.patch`), khôi phục file của việc đó, không commit code đỏ; không `git stash` chéo worktree.
5. Tự đọc `git diff` file nghiệp vụ và kiểm từng mục dưới đây trước khi ghi `xong`; không `xong` khi còn dở.
6. Kiểm nhanh theo skill `be-quick-check` (typecheck, lint, arch:check, rules:check, test:gates, openapi:export, jest file đụng tới). Không chạy `pnpm check`, `test:http`, integration/e2e đầy đủ
   local. **File sinh:** sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước khi báo xong mỗi lần: `git fetch origin && git merge --no-edit origin/feat/budget-review-v2`;
   xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh sinh, `git add openapi.json docs/generated`, kết thúc merge (không sửa tay); xung đột ở file
   đăng ký chung (PLAN §Neo) mà hai phía chỉ thêm dòng ⟹ giữ cả hai, ghi D-n; xung đột khác ⟹ dừng, báo. Push nhánh mình; `gh workflow run ci.yml --ref <nhánh>` — **mọi job xanh**. Không PR.
   Không push `dev`/`main`/`feat/budget-lite`/`feat/budget-review-v2`.
7. Commit nhỏ, không attribution AI.
8. Chạy qua đêm: cần chọn ⟹ phương án an toàn nhất theo SPEC 1.0, ghi `docs/reviews/budget-review-v2-2026-12-03/OVERNIGHT-DECISIONS-lane-2.md` (D-n: quyết định, lý do, cách lùi), làm tiếp.
   Chỉ dừng khi phải xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Việc phải làm (theo thứ tự)

### L2-T1 — chỉ quý (PLAN L2-T1)

`QUARTER_MONTHS`, `isQuarterMonth`, `reviewReminderFor` chỉ quý (AC-4); `BudgetReviewNotQuarterError` ⟹ 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH` `details {month, quarterMonths}` ném **trước**
`MONTH_NOT_ENDED` (AC-3); DTO/controller/route codes; `reminder/budget-review-quarter-ask.service.ts` (port B2: Finance `BUDGET_REVIEW_DUE` nếu quý chưa đóng + mọi trưởng phòng
`BUDGET_QUARTER_REVIEW_HEAD`, `eventKey budgetQuarterReviewHead:<cc>:<yyyy-mm>`); `noticeDue` dùng nó, phần cảnh báo khác giữ; đăng ký thông báo (neo) + chữ vi/en; sửa chữ
`BUDGET_REVIEW_DUE`. Sửa test cũ đóng tháng không phải quý. Commit.

### L2-T2 — `GET /v1/budget-review-figures` (PLAN L2-T2; Q-1 = A)

Controller mới path `budget-review-figures`, operationId `budgetReviewFiguresGet`, vai `FINANCE`/`SPENDING_APPROVER`/`MANAGER` (Manager chỉ CC phòng mình); service chỉ đọc gọi
`BudgetReviewFiguresService.linesOf(tx, year, asOfMonth, currency, today)` (`asOfMonth` SPEC §3.1); response SPEC §3.1; manifest (neo); http-spec vai; integration AC-6. Commit.

### L2-T3 — ký quý bằng OTP (PLAN L2-T3, **sau CP-1**)

Merge `origin/feat/budget-review-v2`. Route `POST /v1/budget-review-periods/:id/confirmation-challenges` (`budgetReviewPeriodSignChallengeCreate`, 201 `BUDGET_REVIEW.SIGNING_CODE_SENT`);
body ký thêm `...confirmationFieldsShape`; `sign` verify trong cùng transaction (purpose `BUDGET_REVIEW_SIGN`, subject = id kỳ, statement `BR-SIGN-1`), `WRONG` ⟹ trả ra rồi ném `refusalOf` ngoài
transaction; audit `PERIOD_SIGNED` thêm `challengeId`; mapper `toConfirmationApiException(e) ?? toBudgetReviewApiException(e)`. Sửa test ký cũ qua `decryptConfirmationCode`; integration AC-5. Commit.

### L2-T4 — seed rà soát (PLAN L2-T4)

`src/cli/seed/steps/demo.steps.ts` hàm `reviews`: chỉ đóng tháng quý; ký quý cũ bằng challenge + `ctx.accounts.readConfirmationCode` + signature. `budget-reviews.steps.spec.ts`. Sinh + commit file sinh,
đồng bộ `origin/feat/budget-review-v2`, push `feat/brv2-review`, CI xanh ⟹ báo điều phối (CP-2).

## Phối hợp

- **Neo** (PLAN §Neo, cột L2): mã sau `'BUDGET_REVIEW_DUE'` ở `notifications.types.ts`/`inbox.policy.ts`/`notification-target.policy.ts`; chữ ở khối `BUDGET_REVIEW_DUE` của
  `notification-texts-budget.types.ts`; `budgets.module.ts` `controllers` sau `BudgetReviewExplanationController`, `providers` sau `BudgetReviewReminderService`; manifest `SUCCESS_MESSAGES` sau
  `budgetReviewPeriodSign`; route codes key `budgetReview*`; coverage/registry dòng route review của mình.
- **Không sửa:** `src/modules/identity-access/**`, `notifications/email/**` (L1); `src/modules/budgets/adjustment*/**`, `budget-adjustments.steps.ts`, `adjustment-calls.ts`, `shared-demo-v5/finance.ts` (L3);
  `src/modules/budgets/version/**`, `budgets/budget/**`, `cycle/**`, `budget.steps.ts`, `builders/budget.builder.ts`, `prisma/**` (L4/L1); `shared-demo-v5/index.ts` (J); file của gói budget-lite
  (B1/A/C — `requests/spend/*`, `shared-pool-line/*`, `stock-*`). `reminder/budget-review-reminder.service.ts` là **của bạn** (B2 bị giữ, không merge).
- Thứ tự merge vào `feat/budget-review-v2`: **L1 → L2/L3/L4 (xong trước vào trước) ⟹ J**. L2 không có migration.

## Báo cáo (một lần) — ghi đè `D:/FPT/FALL2026/NOTE MD/logs-brv2-lane-2.txt`

Theo từng việc (L2-T1…T4): xong/dở/chặn, hash, file chính, test mới (tên + chứng minh AC nào), test cũ đã đổi (tên ca cũ → mới), lệnh kiểm + kết quả; link CI từng lần chạy (mọi job); xung đột khi
đồng bộ và cách xử lý; D-n mới; `git log --oneline origin/feat/budget-review-v2..HEAD` của `feat/brv2-review`. Ghi rõ "pnpm check toàn bộ chỉ chạy trên CI GitHub".
