# PLAN 1.0 — Rà soát ngân sách v2 (`budget-review-v2`) — Implementation Plan theo lane

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (mỗi chat làm tuần tự lane của mình). Mỗi task: `superpowers:test-driven-development` +
> `agent-skills:incremental-implementation`; API: `agent-skills:api-and-interface-design`; migration: skill repo `create-migration`; kiểm nhanh: skill repo `be-quick-check`; đỏ lạ:
> `superpowers:systematic-debugging`; cuối lane: `superpowers:verification-before-completion`. Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết PLAN:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`.

**Goal:** R1–R5 của SPEC 1.0 trong một đêm, 4 chat song song + bước ghép J.

**Architecture:** Lõi OTP dùng chung ở `identity-access` (T2) với cửa `public/` (`ConfirmationChallengesApi`, zod, lỗi, mapper HTTP) — budgets (T5) gọi, requests không đổi. R1/R4a trong
`budgets/review/`; R2/R3/R4b trong `budgets/adjustment/` + `budgets/adjustment-request/` (port B2); R5 trong `budgets/version/` + `budgets/budget/` (trạng thái `APPROVED_AWAITING_ISSUE`).

**Tech Stack:** NestJS + Prisma + PostgreSQL, Zod DTO, Jest (unit local; integration/http/flows/seed trên CI GitHub).

**Spec:** `SPEC.md` 1.0 (mọi §, AC-n là của SPEC). Câu hỏi §15: code theo khuyến nghị (Q-1…Q-8 = A).

## Global Constraints

- **Repo gốc:** `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Worktree mỗi lane `D:/FPT/FALL2026/Code/brv2-<otp|review|transfer|issue>`; J: `D:/FPT/FALL2026/Code/brv2-j`.
- Lane push **nhánh của mình**; không PR (điều phối review + mở PR lane → `feat/budget-review-v2`, Owner merge); không push `dev`/`main`/`feat/budget-lite`/`feat/budget-review-v2` — trừ J.
  Đồng bộ bằng `git merge --no-edit origin/feat/budget-review-v2` (không rebase nhánh đã push, không force push).
- Commit `feat(budgets|identity-access|notifications): … (brv2 L<n>-T<m>)` · `test(...)` · `docs: …`. Không dòng co-author/AI.
- Mã đúng chữ (SPEC §3, §6.1, §8): purpose `BUDGET_REVIEW_SIGN`/`BUDGET_TRANSFER`/`BUDGET_VERSION_ISSUE`; statement `BR-SIGN-1`/`BT-EXEC-1`/`BV-ISSUE-1`; trạng thái `APPROVED_AWAITING_ISSUE`,
  `SUBMITTED|TRANSFERRED|DECLINED`, `GIVE|ASK`; lỗi `CONFIRMATION.*`, `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`, `BUDGET_ADJUSTMENT.{KIND_RETIRED,DECISION_RETIRED}`,
  `BUDGET_ADJUSTMENT_REQUEST.{NOT_HEAD,OPEN_EXISTS,NOT_FOUND,NOT_OPEN,MISMATCH}`, `BUDGET_VERSION.NOT_AWAITING_ISSUE`; operationId SPEC §6.
- **Migration** (SPEC §7): L1 `20261225000100`, L3 `20261225000200`, L4 `20261225000300` + `20261225000400`; L2 không. **Không** đổi số giữa lane; chỉ J đổi tên nếu `dev` đã có số lớn hơn.
- **File sinh** (`openapi.json`, `docs/generated/*`): mỗi lane sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Trước mỗi lần báo xong:
  `git fetch origin && git merge --no-edit origin/feat/budget-review-v2`; xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh, `git add`, kết thúc
  merge. Xung đột ở **file đăng ký chung** (bảng §Neo) mà cả hai phía **chỉ thêm dòng** ⟹ giữ cả hai, ghi D-n. Xung đột khác ⟹ dừng, báo. CI lane **xanh mọi job**.
- **Neo:** mỗi lane chỉ chèn ngay sau mục neo của mình (§Neo), không sắp lại, không sửa dòng lane khác.
- ADR-0019: `budgets` **không** import `requests`; `identity-access` không import `budgets`; budgets dùng lõi OTP **chỉ** qua `identity-access/public/*` + `IdentityAccessConfirmationFacadeModule`.
- Error test assert `error.code`. Luật tiền + OTP có integration DB thật. **Không xóa test** — sửa theo SPEC §11. Máy: chỉ `be-quick-check`.
- Lane 2–4 dùng **interface chốt** SPEC §3.0; trước CP-1 không gọi `ConfirmationChallengesApi` (chưa có) — làm task không OTP trước.

## Nhánh

- Điều phối tạo **`feat/budget-review-v2`** từ tip `origin/feat/budget-lite` **trước khi phát prompt**. Điều kiện chuẩn: B1, A, C đã merge vào `feat/budget-lite`. Nếu lúc phát prompt chưa
  đủ (hôm nay `feat/budget-lite` = `dev` `2f4e4f99d`): vẫn tạo từ tip hiện tại; khi B1/A/C vào `feat/budget-lite`, điều phối `git merge origin/feat/budget-lite` vào `feat/budget-review-v2`
  (lane tự nhận qua bước đồng bộ). **J chỉ chạy khi:** B1, A, C đã ở `feat/budget-review-v2` **và** L1–L4 đã merge vào nó.
- Lane: `feat/brv2-otp` (L1, chat 1), `feat/brv2-review` (L2, chat 2), `feat/brv2-transfer` (L3, chat 3), `feat/brv2-issue` (L4, chat 4) — đều từ `origin/feat/budget-review-v2`.
- Sau **CP-1** (L1 merge vào `feat/budget-review-v2`): L2–L4 `git merge --no-edit origin/feat/budget-review-v2` rồi làm task OTP. L1 chưa merge mà lane đã cần ⟹ `git merge --no-edit origin/feat/brv2-otp`
  (ghi D-n), không chép tay code L1.

## Neo (file đăng ký chung)

| File                                                                          | L1 (OTP)                                                                         | L2 (review)                                    | L3 (transfer)                                                    | L4 (issue)                                        |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| `src/modules/notifications/public/notifications.types.ts`                     | `EmailTemplate` sau `'PURCHASE_INVOICE_SIGNED_RECEIPT'`                          | code sau `'BUDGET_REVIEW_DUE'` (:141)          | code sau `'BUDGET_ADJUSTMENT_DECIDED'` (:154)                    | code sau `'BUDGET_VERSION_DECIDED'` (:107)        |
| `src/modules/notifications/inbox/inbox.policy.ts`                             | —                                                                                | sau `BUDGET_REVIEW_DUE` (:159)                 | sau `BUDGET_ADJUSTMENT_DECIDED` (:172)                           | sau `BUDGET_VERSION_DECIDED` (:131)               |
| `src/modules/notifications/inbox/notification-target.policy.ts`               | —                                                                                | sau `BUDGET_REVIEW_DUE` (:77)                  | sau `BUDGET_ADJUSTMENT_DECIDED` (:81)                            | sau `BUDGET_THRESHOLD_REACHED` (:79)              |
| `notification-text/notification-texts-budget.types.ts`                        | —                                                                                | sửa khối `BUDGET_REVIEW_DUE` + thêm ngay sau   | sau khối `BUDGET_ADJUSTMENT_DECIDED`                             | sửa khối `BUDGET_VERSION_DECIDED` + thêm ngay sau |
| `notification-text/notification-labels.types.ts`                              | —                                                                                | —                                              | sau `BUDGET_ADJUSTMENT_DECIDED` (:298)                           | —                                                 |
| `notification-text/notification-text.*.spec.ts` (domains/absent nếu đòi)      | —                                                                                | dòng của mã mình                               | dòng của mã mình                                                 | dòng của mã mình                                  |
| `src/modules/notifications/email/email-templates.mapper.ts`                   | case sau `'PURCHASE_INVOICE_SIGNED_RECEIPT'`                                     | —                                              | —                                                                | —                                                 |
| `src/modules/budgets/budgets.module.ts` `imports`                             | `IdentityAccessConfirmationFacadeModule` sau `IdentityAccessFacadeModule` (:155) | —                                              | —                                                                | —                                                 |
| `budgets.module.ts` `controllers` (:164-176)                                  | —                                                                                | sau `BudgetReviewExplanationController` (:174) | sau `BudgetAdjustmentController` (:175)                          | sau `BudgetVersionsController` (:165)             |
| `budgets.module.ts` `providers`                                               | —                                                                                | sau `BudgetReviewReminderService`              | sau `BudgetAdjustmentQueryService`                               | sau `VersionDecisionWriter`                       |
| `src/modules/audit/action-catalog/audit-action-catalog-budgets.types.ts`      | —                                                                                | — (chỉ sửa mô tả `PERIOD_SIGNED` nếu có)       | sau khối `BUDGET_ADJUSTMENT.*`                                   | sau `BUDGET_VERSION.APPROVED`                     |
| `audit-action-catalog-identity.types.ts` + `audit-action-catalog.policy.ts`   | `CONFIRMATION.*` (cuối file / prefix mới)                                        | —                                              | —                                                                | —                                                 |
| `test/support/openapi-example-manifest.ts` `SUCCESS_MESSAGES`                 | —                                                                                | sau `budgetReviewPeriodSign` (:121)            | sau `budgetAdjustmentList` (:125)                                | sau `budgetVersionDecide` (:147)                  |
| `test/support/openapi-example-route-codes-budgets.ts`                         | —                                                                                | key `budgetReview*` của mình                   | key `budgetAdjustment*` của mình                                 | key `budgetVersion*` của mình                     |
| `test/support/api-coverage-manifest-review.ts`, `api-collection-registry*.ts` | —                                                                                | dòng route mình (sau route review cuối)        | dòng route mình (sau `budgetAdjustmentList`)                     | dòng route mình (sau `budgetVersionDecide`)       |
| `prisma/models/budgets.prisma`                                                | —                                                                                | —                                              | model mới sau `model BudgetAdjustment` + 1 dòng quan hệ trong nó | chỉ `enum BudgetVersionState` (:51-65)            |
| `src/cli/seed/demo-run.types.ts`, `seed-run.ts`, `seed.command.ts`            | cổng `readConfirmationCode`                                                      | —                                              | —                                                                | —                                                 |
| `src/cli/seed/fixture/shared-demo-v5/index.ts`, README §5                     | J                                                                                | không sửa                                      | không sửa (J đăng ký bước mới)                                   | không sửa                                         |
| `src/cli/seed/steps/budget.steps.ts`                                          | —                                                                                | —                                              | —                                                                | **chỉ** hàm `approve` (:96-102) + import          |

(Số dòng theo `origin/dev` `2f4e4f99d`; khi B1/A/C vào, neo theo **tên mục**, không theo số.)

## Thứ tự, checkpoint

| Chat | Lane | Task                                                                                | Cỡ  | Phụ thuộc            | AC                |
| ---- | ---- | ----------------------------------------------------------------------------------- | --- | -------------------- | ----------------- |
| 1    | L1   | L1-T1 bảng + repo + policy mã                                                       | M   | —                    | AC-2              |
| 1    | L1   | L1-T2 service + `public/` + facade module + email + audit                           | M   | T1                   | —                 |
| 1    | L1   | L1-T3 seed reader + test support + integration lõi ⟹ **CP-1**                       | M   | T2                   | AC-1, AC-14       |
| 2    | L2   | L2-T1 chỉ quý (đóng kỳ + nhắc Finance/trưởng phòng)                                 | M   | —                    | AC-3, AC-4        |
| 2    | L2   | L2-T2 `GET /budget-review-figures`                                                  | M   | —                    | AC-6              |
| 2    | L2   | L2-T3 ký quý bằng OTP                                                               | M   | CP-1                 | AC-5              |
| 2    | L2   | L2-T4 seed rà soát                                                                  | S   | T3                   | một phần AC-13    |
| 3    | L3   | L3-T1 chỉ _Chuyển_ + `DECISION_RETIRED` + sửa test loại cũ                          | M   | —                    | AC-7              |
| 3    | L3   | L3-T2 đề nghị GIVE/ASK (migration, repo, capability, link)                          | M   | T1                   | một phần AC-10    |
| 3    | L3   | L3-T3 thực hiện _Chuyển_ bằng OTP                                                   | M   | CP-1, T2             | AC-8, AC-9, AC-10 |
| 3    | L3   | L3-T4 seed chuyển + đề nghị                                                         | M   | T3                   | một phần AC-13    |
| 4    | L4   | L4-T1 trạng thái mới: migration + mọi danh sách trạng thái (chưa đổi hành vi duyệt) | M   | —                    | AC-12             |
| 4    | L4   | L4-T2 duyệt ⟹ chờ ban hành + ban hành OTP + helper test                             | M   | CP-1, T1             | AC-11             |
| 4    | L4   | L4-T3 seed ban hành                                                                 | S   | T2                   | một phần AC-13    |
| 1    | J    | J ghép: đăng ký seed, file sinh, README, DOCS-CHANGES, CI toàn bộ                   | S   | L1–L4 merge + B1/A/C | AC-13, AC-14      |

- **CP-1 (~3 giờ sau khi bắt đầu):** L1 push + CI xanh ⟹ điều phối PR `feat/brv2-otp` → `feat/budget-review-v2`, review nhanh, merge. Báo chat 2–4.
- **CP-2:** mỗi lane L2–L4 xong task OTP + seed, đồng bộ, CI xanh ⟹ điều phối PR lane → `feat/budget-review-v2` (L3, L4 review Opus riêng — lane tiền/quyền), merge theo thứ tự xong trước.
- **CP-3:** J trên `feat/budget-review-v2` ⟹ CI toàn bộ ⟹ điều phối mở PR `feat/budget-review-v2` → `dev`.

---

## Lane 1 (chat 1) — lõi OTP `identity-access/confirmation`

**Files:**

- Create: `prisma/migrations/20261225000100_brv2_confirmation_challenges/migration.sql`
- Modify: `prisma/models/identity-access.prisma` (model `ConfirmationChallenge` cuối file)
- Create: `src/modules/identity-access/confirmation/confirmation-code.policy.ts` (+ `.spec.ts`), `confirmation-challenge.repo.ts`, `confirmation-challenge.service.ts` (+ `.spec.ts`)
- Create: `src/modules/identity-access/public/confirmation.types.ts`, `confirmation.errors.ts`, `confirmation.http-errors.ts`, `confirmation-challenges.api.ts`,
  `local-demo-confirmation-challenge.api.ts`
- Create: `src/modules/identity-access/identity-access-confirmation-facade.module.ts`; Modify: `identity-access-local-seed-facade.module.ts` (provider + export facade seed)
- Modify: `src/modules/notifications/public/notifications.types.ts` (`EmailTemplate`), `notifications/email/email-templates.mapper.ts` (+ renderer, file riêng nếu mapper > giới hạn dòng)
- Modify: `src/modules/audit/action-catalog/audit-action-catalog-identity.types.ts`, `audit-action-catalog.policy.ts` (prefix `CONFIRMATION.` → nguồn service)
- Modify: `src/modules/budgets/budgets.module.ts` (**chỉ** 1 import + 1 dòng `imports`)
- Modify: `src/cli/seed/demo-run.types.ts`, `src/cli/seed/seed-run.ts`, `src/cli/seed/seed.command.ts`
- Create: `test/support/confirmation-challenge.ts`, `test/integration/identity-access/confirmation-challenge.integration-spec.ts`
- Modify nếu gate đòi: `test/support/process-graphs.ts`, `test/support/module-export-consumers.ts`, `test/gates/architecture-boundaries.gate-spec.ts`

### L1-T1 — bảng, repo, policy mã (M)

- [ ] Viết `confirmation-code.policy.spec.ts` trước: `generateConfirmationCode()` 6 số; `hashConfirmationCode(pepper, {purpose, subjectKey, challengeId, code})` khác nhau khi đổi
      từng phần; `verifyConfirmationCode` đúng/sai (độ dài khác ⟹ false, không ném); `maskEmail('abc@x.com') === 'ab***@x.com'`, `maskEmail('a@x.com') === 'a***@x.com'`.
- [ ] Hiện thực (mẫu `requests/purchase-invoice/signing/signing-code.policy.ts`, prefix `confirmation:v1:`), hằng số `CONFIRMATION_CODE_TTL_MS = 10*60*1000`, `…_RESEND_COOLDOWN_MS = 60*1000`,
      `…_HOURLY_PER_SUBJECT_LIMIT = 5`, `…_HOURLY_PER_ACCOUNT_LIMIT = 20`, `…_HOURLY_WINDOW_MS`, `…_MAX_ATTEMPTS = 5`.
- [ ] Migration (SPEC §7.1) — SQL mẫu `20261221000000_invoice_signing_records` phần `purchase_invoice_signing_challenges`, thêm `purpose`, `subject_key`, `organization_id`; `CREATE TABLE IF NOT EXISTS`,
      CHECK đặt tên `confirmation_challenges_*`; index. Model Prisma `@@map("confirmation_challenges")`. `pnpm prisma generate` (theo skill `create-migration`).
- [ ] Repo: `findRecent(tx, actorEmployeeId, purpose, subjectKey, since)`, `supersedeOpen(tx, actorEmployeeId, purpose, at)`, `create(tx, row)`, `lockById(tx, id)` (`SELECT … FOR UPDATE` rồi
      `findUnique`), `recordFailedAttempt(tx, id, attempts, lockedAt)`, `markConsumed(tx, id, at)`, `findOutboxId(id)`.
- [ ] `be-quick-check` các file đụng; commit `feat(identity-access): confirmation challenge table and code policy (brv2 L1-T1)`.

### L1-T2 — service, `public/`, facade module, email, audit (M)

- [ ] `confirmation-challenge.service.spec.ts` trước (repo/notifications/rate limiter giả): `issue` gọi limiter bucket `confirmation-code`; cooldown 60 s ⟹ `ConfirmationRefusedError('RATE_LIMITED',
{retryAfterSeconds})`; không email ⟹ `NO_LOGIN_EMAIL`; supersede trước khi tạo; `verify` theo **đúng thứ tự** SPEC §3.0 (mỗi nhánh một ca); sai lần 5 ⟹ `locked_at` + `WRONG attemptsLeft 0`;
      `refusalOf({attemptsLeft:2})` ⟹ `CODE_INVALID {attemptsLeft:2}`, `refusalOf({attemptsLeft:0})` ⟹ `CODE_LOCKED`.
- [ ] Hiện thực service (mẫu `purchase-invoice-signing.service.ts` + `purchase-invoice-verify-signing.service.ts`); email qua `IdentityAccessApi.findLoginEmailOfEmployee` (hoặc repo nội bộ cùng
      module), `NotificationsApi.enqueueEmail({ template: 'CONFIRMATION_CODE', locale: 'vi', actionTokenHash: null, payload: { code, expiresAt, title, lines, statement, timeZone } })`; audit
      `CONFIRMATION.CODE_SENT` / `CODE_REJECTED` resource `CONFIRMATION_CHALLENGE` id = challengeId, `after` có `purpose`, `subjectKey`, `sentToMasked`/`attemptsLeft` (không mã, không hash).
- [ ] `public/` đúng chữ SPEC §3.0 (types + zod `confirmationFieldsShape`, `confirmationChallengeSchema`; errors; `ConfirmationChallengesApi` ủy quyền service; `toConfirmationApiException`
      status SPEC §6.1, `details` đúng khóa; `CONFIRMATION_ERROR_EXAMPLES` tạo bằng chính mapper — mẫu `policies/public/policy-checklist.http-errors.ts`).
- [ ] `IdentityAccessConfirmationFacadeModule` (SPEC §3.0) export **chỉ** `ConfirmationChallengesApi`; `budgets.module.ts` import nó (neo).
- [ ] Email: `EmailTemplate` thêm `'CONFIRMATION_CODE'`; mapper case + renderer vi/en (tiêu đề "Mã xác nhận SaaS-Sentry: <title>", thân: mã, hạn theo `timeZone`, các dòng, câu cam kết, "không chia sẻ mã").
      Spec renderer (mẫu spec của `PURCHASE_INVOICE_SIGNING_CODE` nếu có).
- [ ] Audit catalog identity + policy prefix. `pnpm arch:check`, `pnpm test:gates` (extension-wiring, module-graph, R10) — sửa đăng ký gate **đúng luật**, không nới.
- [ ] `be-quick-check`; commit `feat(identity-access): shared email confirmation codes behind public API (brv2 L1-T2)`.

### L1-T3 — seed reader, test support, integration (M) ⟹ CP-1

- [ ] `LocalDemoConfirmationChallengeApi.findOutboxId(challengeId)` (repo) trong local-seed facade module; `demo-run.types.ts` thêm `readConfirmationCode?(challengeId: string): Promise<string>`;
      `seed-run.ts` nối như `readSigningCode` (outbox reader `readSigningCode(outboxId)` đọc `payload.code`); `seed.command.ts` lấy facade. Spec seed-run nếu có ca `readSigningCode` ⟹ thêm ca tương tự.
- [ ] `test/support/confirmation-challenge.ts`: `decryptConfirmationCode(ctx, challengeId)` (SQL join `confirmation_challenges` ↔ `email_outbox`, `PayloadCipher.decrypt` — mẫu
      `test/support/purchase-invoice-signing.ts`), `confirmationBody(issued, code)` trả 4 trường.
- [ ] Integration AC-1: gọi `ConfirmationChallengesApi` trực tiếp trong `TransactionRunner` của app test (không cần route): issue → decrypt → verify OK; dùng lại ⟹ `CODE_EXPIRED`; sai 4 lần
      (mỗi lần một transaction, kiểm `attempts` trong DB sau mỗi lần) ⟹ lần 5 `CODE_LOCKED`; khác subject ⟹ `SUBJECT_MISMATCH`; `now + 11'` ⟹ `CODE_EXPIRED`; issue lần 2 < 60 s ⟹ `RATE_LIMITED`;
      issue mới (sau cooldown, `now` giả) ⟹ mã cũ `CODE_EXPIRED`.
- [ ] Sinh + commit file sinh; đồng bộ `origin/feat/budget-review-v2`; push `feat/brv2-otp`; `gh workflow run ci.yml --ref feat/brv2-otp` — mọi job xanh ⟹ báo điều phối **CP-1**.

---

## Lane 2 (chat 2) — R1 chỉ quý + R4a ký quý OTP + đèn xem lúc nào cũng được

**Files:** `src/modules/budgets/review/` — `budget-review.policy.ts`(+spec), `budget-review-snapshot.service.ts`, `budget-review.errors.ts`, `budget-review.http-errors.ts`, `budget-review.dto.ts`,
`budget-review.controller.ts`, `budget-review-signature.service.ts`, `reminder/budget-review-reminder.service.ts`(+spec), **mới** `reminder/budget-review-quarter-ask.service.ts`(+spec),
**mới** `budget-review-figures.controller.ts`, `budget-review-live.service.ts`, `budget-review-live.dto.ts`; neo thông báo/module/manifest (§Neo); seed `src/cli/seed/steps/demo.steps.ts` (chỉ
`reviews`, `quartersToSign`) + `budget-reviews.steps.spec.ts`; test `test/integration/budgets/budget-review*.integration-spec.ts`, `seat-month-recorded-price.integration-spec.ts`,
`test/http/budgets/budget-review-periods.http-spec.ts`.

### L2-T1 — chỉ quý (M)

- [ ] Spec policy trước: `isQuarterMonth(3|6|9) === true`, khác false; `reviewReminderFor` (AC-4).
- [ ] `budget-review.policy.ts`: `export const QUARTER_MONTHS = [3, 6, 9] as const; export function isQuarterMonth(month)`; `reviewReminderFor` trả `null` nếu tháng trước ∉ `QUARTER_MONTHS`.
- [ ] `BudgetReviewNotQuarterError(month)` ⟹ mapper 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH` `details {month, quarterMonths:[3,6,9]}` + example; `snapshot.close` ném **trước** `reviewedMonthHasEnded`.
- [ ] DTO: mô tả `month` ("3, 6 or 9 …"), `kind` (`MONTH` = cũ); controller `close` mô tả + lỗi 422 mới; route codes `budgetReviewPeriodClose` thêm mã.
- [ ] `budget-review-quarter-ask.service.ts` (port B2 `budget-review-month-ask.service.ts` — `git show origin/feat/budget-lite-b2:src/modules/budgets/review/reminder/budget-review-month-ask.service.ts`):
      `askToClose` giữ mã `BUDGET_REVIEW_DUE`; `askHeadsToReview` ⟹ `BUDGET_QUARTER_REVIEW_HEAD`, `eventKey budgetQuarterReviewHead:<cc>:<yyyy-mm>`. `noticeDue` gọi `ask(due, today)` khi `due !== null`
      (thay `askToClose`); phần còn lại giữ.
- [ ] Đăng ký thông báo (neo): `notifications.types.ts`, `inbox.policy.ts` `['costCenterId','year','month']`, target `route('budgetMine')`, chữ vi/en ("Quý {quý}/{year} đã kết thúc: xem ngân sách
      của phòng; cần chuyển phần dư hoặc xin thêm thì gửi đề nghị chuyển"); sửa chữ `BUDGET_REVIEW_DUE` thành "đóng kỳ rà soát quý".
- [ ] Test cũ đóng tháng không phải quý (integration/http/seat-month-recorded-price) ⟹ đổi sang tháng quý hoặc thành ca `NOT_A_QUARTER_MONTH` (ghi commit). Spec reminder AC-4 (chạy 2 lần ⟹ 1 thông báo).
- [ ] `be-quick-check`; commit `feat(budgets): only the quarterly review is closed, heads are told each quarter (brv2 L2-T1)`.

### L2-T2 — `GET /v1/budget-review-figures` (M)

- [ ] Spec service trước: `asOfMonthOf(year, today)` (năm sau ⟹ 1; năm nay ⟹ `max(1, m−1)`; năm qua ⟹ 12); Manager chỉ CC phòng mình (dùng phạm vi như `BudgetReviewQueryService`); sắp RED, YELLOW, UNDER, GREEN.
- [ ] Service đọc trong `runner.run` (chỉ đọc): `figures.linesOf(tx, year, asOfMonth, currency, today)`; map dòng như dòng kỳ (không giải trình); `pacePercent` = `paceBasisPoints / 100` dạng chuỗi
      "112.50" hoặc `null`. Phân trang trong bộ nhớ.
- [ ] Controller mới `@Controller({ path: 'budget-review-figures', version: '1' })`, `@RequireRoles('FINANCE','SPENDING_APPROVER','MANAGER')`, operationId `budgetReviewFiguresGet`, message
      `BUDGET_REVIEW.FIGURES_RETRIEVED`, mô tả rõ "tính lúc gọi, không phải ảnh chụp; đèn chỉ cảnh báo".
- [ ] Manifest (neo), http-spec vai (403 cho EMPLOYEE/IT_ADMIN), integration AC-6.
- [ ] `be-quick-check`; commit `feat(budgets): read the figures and the light of every Cost Center at any time (brv2 L2-T2)`.

### L2-T3 — ký quý bằng OTP (M, sau CP-1)

- [ ] `git merge --no-edit origin/feat/budget-review-v2` (có L1).
- [ ] Hằng `BUDGET_REVIEW_SIGN_STATEMENT = { version: 'BR-SIGN-1', text: '…' }` (SPEC §3.0) trong `budget-review-signature.service.ts` (hoặc `budget-review.policy.ts`).
- [ ] `issueSignCode(actor, id)`: `requireFinance`; tx: `findExclusiveLocked` (404), `state === 'SIGNED'` ⟹ `BudgetReviewSignedError`; `confirmations.issue(tx, { purpose: 'BUDGET_REVIEW_SIGN',
subjectKey: id, statement, mail: { title: 'Ký biên bản rà soát quý', lines: [`Kỳ tháng ${month}/${year}`] }, … })`.
- [ ] `sign(actor, id, body)`: tx: khóa kỳ → `verify` (subject id) → `WRONG` trả ra → như cũ + audit `after.challengeId` ⟹ ngoài tx ném `refusalOf`.
- [ ] DTO body ký: `z.strictObject({ note: …, ...confirmationFieldsShape })`; response challenge `createZodDto(successEnvelopeSchema(confirmationChallengeSchema))`. Controller: route
      `POST ':id/confirmation-challenges'` (operationId `budgetReviewPeriodSignChallengeCreate`, 201, message `BUDGET_REVIEW.SIGNING_CODE_SENT`, lỗi 404/409/429); route ký thêm 422 `CONFIRMATION.*`;
      mapper `toConfirmationApiException(error) ?? toBudgetReviewApiException(error)`.
- [ ] Test cũ ký (`budget-review-signature.integration-spec.ts`, `budget-review.integration-spec.ts`, http-spec) ⟹ đi qua challenge + `decryptConfirmationCode`; thêm AC-5.
- [ ] `be-quick-check`; commit `feat(budgets): Finance signs the quarterly review with an email code (brv2 L2-T3)`.

### L2-T4 — seed rà soát (S)

- [ ] `demo.steps.ts` `reviews`: vòng `for` chỉ tháng `isQuarterMonth`; ký quý cũ: `POST …/confirmation-challenges` ⟹ `ctx.accounts.readConfirmationCode(challengeId)` ⟹ `POST …/signature` kèm 4 trường.
      Không có `readConfirmationCode` ⟹ ném lỗi rõ như `readSigningCode`. `noticeDue` cho quý mới nhất nếu seed có đường gọi service (SPEC §14; không ⟹ D-n).
- [ ] `budget-reviews.steps.spec.ts`: ca "chỉ quý", "ký bằng mã". Sinh + commit file sinh; đồng bộ; push `feat/brv2-review`; CI xanh ⟹ báo **CP-2**.

---

## Lane 3 (chat 3) — R2/R3 chỉ _Chuyển_, Finance thực hiện bằng OTP, đề nghị hai chiều

**Files:** `src/modules/budgets/adjustment/` — `budget-adjustment.controller.ts`, `.dto.ts`, `.errors.ts`, `.http-errors.ts`, `.types.ts`, `.policy.ts`(+spec: chỉ **thêm** ca),
`budget-adjustment-create.service.ts`, `budget-adjustment-decision.service.ts`, `budget-adjustment-notifier.service.ts`, `budget-adjustment-query.service.ts`, `budget-adjustment.repo.ts`,
**mới** `budget-adjustment-request.repo.ts`, `budget-adjustment-request-link.service.ts`(+spec), `budget-transfer-confirmation.service.ts`, `budget-transfer.policy.ts`(+spec);
**mới** `src/modules/budgets/adjustment-request/` (controller, dto, errors, http-errors, service + spec); `prisma/models/budgets.prisma` (neo), migration `20261225000200_brv2_adjustment_requests`;
neo thông báo/audit/module/manifest; seed `budget-adjustments.steps.ts`(+spec), `fixture/shared-demo-v5/finance.ts` (khối `budgetAdjustments`), `fixture/demo-fixture.types.ts`
(`DemoBudgetAdjustment`), **mới** `budget-adjustment-requests.steps.ts`(+spec); test `test/support/adjustment-calls.ts`, `test/integration/budgets/budget-adjustment*.integration-spec.ts`,
`budget-threshold-alert.integration-spec.ts`, `test/integration/requests/budget-adjustment-effective.integration-spec.ts`, `test/http/budgets/budget-adjustments.http-spec.ts`, **mới**
`test/integration/budgets/budget-transfer.integration-spec.ts`, `budget-adjustment-request.integration-spec.ts`, `test/http/budgets/budget-adjustment-requests.http-spec.ts`.

Nguồn port: `git diff origin/feat/budget-lite-b...origin/feat/budget-lite-b2 -- src/modules/budgets test prisma src/cli/seed/steps/budget-lite-adjustment.steps*` (đọc, chép có chọn lọc; **không**
merge nhánh B2, không lấy `budget-review-month-ask.service.ts` — của L2).

### L3-T1 — chỉ _Chuyển_, khóa route quyết định (M)

- [ ] Spec: `create` với `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` ⟹ `BudgetAdjustmentKindRetiredError(kind)` (ngay sau `requireFinance`, trước money và mọi khóa);
      `decide` ⟹ `BudgetAdjustmentDecisionRetiredError` (sau guard vai của route).
- [ ] Errors + mapper: 422 `BUDGET_ADJUSTMENT.KIND_RETIRED {kind}`, 409 `BUDGET_ADJUSTMENT.DECISION_RETIRED`; examples.
- [ ] `decision.service.ts`: `decide()` ném ngay `DecisionRetiredError` (giữ class, bỏ phụ thuộc không còn dùng — liệt kê guard cũ trong commit message theo LUẬT 2). Controller decision:
      `@ApiOperation({ deprecated: true, … })`, mô tả + chỉ còn 403 vai + 409 mới; route codes `budgetAdjustmentDecide` chỉ còn mã mới.
- [ ] DTO `kind` mô tả: "Only TRANSFER is made; the other values are kept to read adjustments made before". Controller create: mô tả + lỗi (bỏ `OVER_UNALLOCATED`, thêm `KIND_RETIRED`).
- [ ] Sửa test loại cũ theo SPEC §11 (a)/(b)/(c); `adjustment-calls.ts`: giữ `supplement`/`giveBack` trả response (để ca `KIND_RETIRED`), `decide` cho ca `DECISION_RETIRED`.
- [ ] `be-quick-check`; commit `feat(budgets): only transfers are made, the spending approver no longer decides adjustments (brv2 L3-T1)`.

### L3-T2 — đề nghị GIVE/ASK (M)

- [ ] Migration SPEC §7.2 (port SQL B2, đổi `kind` → `direction`, thêm `counterpart_cost_center_id` + 2 CHECK, `ADJUSTMENT_CREATED` → `TRANSFERRED`); model Prisma (neo).
- [ ] `adjustment/budget-adjustment-request.repo.ts` (port B2: `insert`, `openOf`, `lockById`, `answer`, `page`; thêm `direction`, `counterpartCostCenterId`, lọc `direction`).
- [ ] `adjustment-request/` (port B2): DTO `{ year, costCenterId, direction, counterpartCostCenterId?, amount, reason }` với `superRefine` (GIVE ⟹ có counterpart ≠ costCenterId; ASK ⟹ không có)
      ⟹ `VALIDATION_ERROR` path `counterpartCostCenterId`; service `submit` thêm kiểm counterpart `facts.costCenterInUse`; `list` (lọc `direction`), `decline`; controller 3 route (operationId SPEC §6).
- [ ] `policy`: `requestMismatchOf(request, adjustment)` theo SPEC §3.2 (GIVE ⟹ `fromCostCenterId`, ASK ⟹ `toCostCenterId`) + spec. `budget-adjustment-request-link.service.ts` (port B2;
      `answeredBy` ghi `TRANSFERRED`, audit `BUDGET_ADJUSTMENT_REQUEST.TRANSFERRED`).
- [ ] Notifier: `requestSubmitted` (Finance), `requestAnswered` (trưởng phòng) — mã + đăng ký (neo), nhãn `direction`/`answer` ở `notification-labels.types.ts`. Audit catalog (neo).
- [ ] Spec service + integration `budget-adjustment-request.integration-spec.ts` phần gửi/trùng/không phải trưởng phòng/từ chối; http-spec vai.
- [ ] `be-quick-check`; commit `feat(budgets): a head proposes a transfer either way, Finance answers it (brv2 L3-T2)`.

### L3-T3 — thực hiện _Chuyển_ bằng OTP (M, sau CP-1)

- [ ] Đồng bộ `origin/feat/budget-review-v2` (có L1).
- [ ] `budget-transfer.policy.ts`: `transferSubjectKey({ year, fromCostCenterId, toCostCenterId, amountMinor, transferReason, adjustmentRequestId, reason })` = `createHash('sha256')
.update(JSON.stringify([year, from, to, amountMinor.toString(), transferReason ?? null, adjustmentRequestId ?? null, reason])).digest('hex')`; hằng `BUDGET_TRANSFER_STATEMENT` (`BT-EXEC-1`). Spec: đổi
      một trường ⟹ key khác.
- [ ] `budget-transfer-confirmation.service.ts` `issue(actor, body)`: `requireFinance`, kind check, money; tx: today/year, `links.lock` (kỳ → năm → đề nghị), CC tồn tại, `judge.require` ⟹
      `confirmations.issue(… purpose 'BUDGET_TRANSFER', subjectKey, mail: { title: 'Chuyển ngân sách', lines: ['Từ <code from>', 'Sang <code to>', 'Số tiền <amount>', 'Lý do …'] })`.
- [ ] `create.service.ts`: thứ tự SPEC §3.3: … `links.lock` → `confirmations.verify` (WRONG ⟹ trả) → CC tồn tại → `judge.require` → `applier.watchSourceBase` → `repo.insert({ …, state: 'APPROVED',
decidedByEmployeeId: actor.employeeId, decidedAt: now })` (sửa `repo.insert` nhận trạng thái) → `applier.apply` → `repo` ghi `createdVersionId` nếu có (**trước** khi rời PENDING — xem trigger: chèn
      thẳng `APPROVED` kèm `createdVersionId` ⟹ phải tạo phiên bản **trước** insert; hoặc insert `PENDING` rồi `repo.decide` như `writeDecision` cũ — chọn cách giữ CHECK `created_version_check`, ghi D-n)
      → `applier.settleSourceBase` → `links.answeredBy` → audit `BUDGET_ADJUSTMENT.TRANSFERRED` (`auditOf` + `challengeId`) → notifier `transferred` (Người duyệt chi + trưởng phòng hai CC, mã
      `BUDGET_ADJUSTMENT_TRANSFERRED`). Bỏ `notifier.requested` khỏi luồng mới (giữ hàm nếu còn dùng; không ⟹ gỡ, ghi commit).
- [ ] DTO create: `...confirmationFieldsShape`, `adjustmentRequestId?`; DTO challenge = schema create **không** 4 trường; wire thêm `adjustmentRequestId`. Controller: route
      `POST 'confirmation-challenges'` (**khai báo trước** `@Post(':id/decision')` — không trùng đoạn path nhưng giữ thứ tự cho rõ), operationId `budgetAdjustmentTransferChallengeCreate`,
      201 `BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT`; mapper `toConfirmationApiException(e) ?? toBudgetAdjustmentApiException(e)`.
- [ ] `adjustment-calls.ts`: `transfer(...)` = challenge ⟹ `decryptConfirmationCode` ⟹ create kèm 4 trường; integration AC-8, AC-9, AC-10 phần chuyển-từ-đề-nghị; `budget-threshold-alert`,
      `budget-adjustment-effective` dùng `transfer` mới.
- [ ] `be-quick-check`; commit `feat(budgets): Finance makes a transfer at once with an email code, the spending approver is told (brv2 L3-T3)`.

### L3-T4 — seed (M)

- [ ] `DemoBudgetAdjustment`: bỏ `decision`, `kind` chỉ `'TRANSFER'`, thêm `transferReason?`, `fromRequest?: 'GIVE' | 'ASK'`. `finance.ts`: 3 chuyển SPEC §9.
- [ ] `budget-adjustments.steps.ts`: chuyển = challenge ⟹ `readConfirmationCode` ⟹ create; tìm sẵn theo tag như cũ; bỏ `approve`. Spec bước.
- [ ] Bước mới `budget-adjustment-requests.steps.ts` (`key: 'demo.budget-adjustment-requests'`, `needs` như bước điều chỉnh): 2 `SUBMITTED` (GIVE ENG→DES, ASK FIN), 2 `TRANSFERRED` (1 mỗi chiều),
      2 `DECLINED`; mỗi trưởng phòng một đề nghị mở/CC ⟹ chọn CC theo fixture cho hợp. **Không** đăng ký `index.ts` (J). Spec bước (plan/apply/present).
- [ ] Sinh + commit file sinh; đồng bộ; push `feat/brv2-transfer`; CI xanh ⟹ **CP-2**.

---

## Lane 4 (chat 4) — R5 MF-4 chờ ban hành + Finance ban hành OTP

**Files:** migrations `20261225000300_brv2_version_awaiting_issue_value`, `20261225000400_brv2_version_awaiting_issue_index`; `prisma/models/budgets.prisma` (chỉ enum); `src/modules/budgets/budget/`
— `budget.policy.ts` (`VersionState`, `decisionOutcomeOf`, hàm `neverCurrent`), `version.repo.ts` (:255,:267,:417,:459 + `lockAwaitingIssue`), `budget-facts.repo.ts:111`, `budget.dto.ts`
(:144,:213,:408), `budget.errors.ts`, `budget.http-errors.ts`, `budget-notifier.service.ts` (`versionIssued`); `cycle/cycle-deadline.service.ts:110`, `cycle/package.service.ts:48,164`, `cycle/cycle.dto.ts:228`;
`version/` — `version-decision-writer.service.ts`, `version-access.service.ts:132-136`, `budget-history.dto.ts:28`, `budget-versions.controller.ts` (mô tả decide), **mới** `version-issuance.controller.ts`,
`version-issuance.service.ts`(+spec), `version-issuance.dto.ts`; year-end (`year-end/year-end.service.ts` nếu đóng phiên bản ở đó); neo thông báo/audit/module/manifest; seed `budget.steps.ts` (`approve`)

- `budget.steps.spec.ts` (ca cuối file); test `test/support/builders/budget.builder.ts`, `test/flows/mf4-budget.flow-spec.ts`, `test/integration/requests/budget-decisions.integration-spec.ts`,
  `test/http/budgets/budget-bm10-routes.http-spec.ts`, **mới** `test/integration/budgets/budget-version-issuance.integration-spec.ts`.

### L4-T1 — trạng thái mới, chưa đổi hành vi duyệt (M)

- [ ] Migration 3 (chỉ `ALTER TYPE … ADD VALUE IF NOT EXISTS`), migration 4 (index SPEC §7.4); enum Prisma; `pnpm prisma generate`.
- [ ] `rg -n "CHANGES_REQUESTED" src` ⟹ bảng trong commit message: mỗi chỗ thuộc nhóm "đang làm" / "tính trần + đã gửi" / "hết năm" / "DTO" ⟹ thêm `APPROVED_AWAITING_ISSUE`; chỗ đọc
      "hiện hành" (`state: 'APPROVED'` đơn) **không** đổi. `neverCurrent` của phiên bản chờ ban hành hết năm = `true`.
- [ ] Spec: `allocatedOfYear` tính cả phiên bản chờ ban hành (AC-12) — unit nếu hàm thuần, không ⟹ integration ở T2.
- [ ] `be-quick-check`; commit `feat(budgets): a version can wait for Finance to issue it (brv2 L4-T1)`.

### L4-T2 — duyệt ⟹ chờ ban hành; ban hành bằng OTP (M, sau CP-1)

- [ ] Đồng bộ `origin/feat/budget-review-v2` (có L1).
- [ ] `decisionOutcomeOf('APPROVE')` ⟹ `{ decision: 'APPROVED', state: 'APPROVED_AWAITING_ISSUE' }` (spec cập nhật). `VersionDecisionWriter.write`: bỏ `attachWaiting` (chuyển sang service ban hành, giữ
      nguyên thân hàm + audit `BUDGET_COMMITMENT.ATTACHED` + ngưỡng).
- [ ] `version-issuance.service.ts`: hằng `BUDGET_VERSION_ISSUE_STATEMENT` (`BV-ISSUE-1`); `subjectKeyOf(ids)` (sắp, nối `,`, sha256); `issueCode(actor, ids)` và `issue(actor, body)` theo SPEC §3.5
      (khóa theo id tăng → năm từng (CC, năm) theo thứ tự module → verify → kiểm lại → `setState('APPROVED')` → `attachWaiting` → audit `BUDGET_VERSION.ISSUED` → `notifier.versionIssued`); lỗi
      `BudgetVersionNotAwaitingIssueError(versionId, state)` ⟹ 409. Mail: `title 'Ban hành ngân sách'`, mỗi dòng `<CC code> năm <year>`.
- [ ] DTO `{ versionIds: z.array(z.uuid()).min(1).max(50) }` + refine không trùng; body ban hành thêm `...confirmationFieldsShape`; response `{ versions: VersionWire[] }`. Controller mới
      `@Controller({ path: 'budget-version-issuances', version: '1' })`: `POST 'confirmation-challenges'` (`budgetVersionIssueChallengeCreate`, 201 `BUDGET_VERSION.ISSUE_CODE_SENT`), `POST` (`budgetVersionIssue`,
      200 `BUDGET_VERSION.ISSUED`); mapper `toConfirmationApiException(e) ?? toBudgetApiException(e)`. Mô tả `budgetVersionDecide`: "APPROVE leaves the version APPROVED_AWAITING_ISSUE until Finance issues it".
- [ ] Thông báo `BUDGET_VERSION_ISSUED` (neo; subject `null`, target `budgetMine`); sửa chữ `BUDGET_VERSION_DECIDED` (duyệt ⟹ chờ ban hành). Audit catalog (neo).
- [ ] Helper test: `approvedBudget` (`test/support/builders/budget.builder.ts`) ⟹ sau duyệt gọi challenge + `decryptConfirmationCode` + ban hành (Finance token có sẵn trong input). `mf4-budget.flow-spec.ts`,
      `budget-decisions.integration-spec.ts:324`, `budget-bm10-routes.http-spec.ts` theo trạng thái mới. Integration AC-11 (gồm Request `NO_APPROVED_BUDGET` trước ban hành, cam kết gắn sau ban hành, 409 không đổi gì).
- [ ] `be-quick-check`; commit `feat(budgets): Finance issues approved versions with one email code, they become current (brv2 L4-T2)`.

### L4-T3 — seed ban hành (S)

- [ ] `budget.steps.ts` hàm `approve` (:96-102): sau `decision APPROVE` ⟹ Finance (`as(ctx, financePerson(ctx))`) `POST /budget-version-issuances/confirmation-challenges {versionIds:[id]}` ⟹
      `readConfirmationCode` ⟹ `POST /budget-version-issuances`. Ca cuối `budget.steps.spec.ts`. Không đụng `:130-141` (B1), `:280-322` (A).
- [ ] Sinh + commit file sinh; đồng bộ; push `feat/brv2-issue`; CI xanh ⟹ **CP-2**.

---

## J — ghép (chat 1, chỉ khi điều kiện §Nhánh đủ)

1. Worktree `D:/FPT/FALL2026/Code/brv2-j` trên `feat/budget-review-v2` (`pull --ff-only`); `git log --oneline origin/dev..HEAD` đủ commit B1, A, C, L1–L4.
2. `origin/dev` đã đi tiếp ⟹ `git merge --no-edit origin/dev`: file sinh lấy `origin/dev` rồi sinh lại; migration `20261225…` nhỏ hơn migration mới nhất của `dev` ⟹ `git mv` lên lớn hơn, giữ thứ tự
   L1 < L3 < L4(300) < L4(400). Không sửa `scripts/verify/merged-migrations.txt`.
3. Đăng ký `budget-adjustment-requests.steps.ts` ở `shared-demo-v5/index.ts` ngay sau bước điều chỉnh; README §5; spec seed assert AC-13 (kể cả `EXPECTED_COUNTS` nếu có).
4. `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`; `git diff --stat origin/dev -- openapi.json` chỉ gồm SPEC §6 (+ budget-lite). `src/modules/budgets/README.md`, `src/modules/identity-access/README.md`.
5. `docs/reviews/budget-review-v2-2026-12-03/DOCS-CHANGES.md` (SPEC §12 + §10 theo code thật, gồm mô tả FE cần viết), `PROGRESS.md` (lane, hash, CI).
6. `be-quick-check` đủ; commit; **push `feat/budget-review-v2`** (chỉ bước này); `gh workflow run ci.yml --ref feat/budget-review-v2`; mọi job xanh (unit, integration, http, flows, gates, seed v5).
   Đỏ ⟹ sửa tối thiểu, ghi lỗi thuộc lane nào. Báo điều phối mở PR vào `dev`; sau merge: deploy + `seed:reset`.

## Risks and Mitigations

| Rủi ro                                                                             | Mức  | Giảm                                                                                                              |
| ---------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------- |
| L4 đổi nghĩa "duyệt" ⟹ suite dựng ngân sách qua route quyết định đỏ diện rộng      | Cao  | Sửa **một** helper `approvedBudget`; `rg "budget-versions/.*decision"` trong `test/`; CI flows + integration ở L4 |
| CP-1 trễ ⟹ L2–L4 chờ                                                               | Vừa  | L2–L4 làm T1/T2 không OTP trước; interface chốt ở SPEC §3.0                                                       |
| Trigger/CHECK `budget_adjustments` khi chèn thẳng `APPROVED` kèm phiên bản tạo mới | Vừa  | L3-T3 chọn thứ tự tạo phiên bản trước hoặc PENDING→decide trong cùng tx; integration AC-9                         |
| Xung đột neo đăng ký chung                                                         | Thấp | Neo riêng mỗi lane; chỉ-thêm-dòng ⟹ giữ cả hai                                                                    |
| Gate DI/module-graph với facade module mới                                         | Vừa  | L1 chạy `pnpm arch:check`, `pnpm test:gates` trước CP-1                                                           |
| B1 sửa gần hunk L4 (`version.repo.ts`)                                             | Thấp | Đồng bộ `feat/budget-review-v2` sau khi B1 vào; xung đột chỉ ở danh sách trạng thái ⟹ giữ cả hai thay đổi         |

## Open Questions

SPEC §15 Q-1…Q-8 — code theo **A**. Owner đổi: Q-1 B ⟹ bỏ L2-T2; Q-2 B ⟹ L3-T1 gỡ route + manifest; Q-4 B ⟹ L4-T2 không chặn Request (đổi lớn, hỏi lại); Q-5 B ⟹ L4-T3 thêm 2 phòng
năm sau; Q-7 B ⟹ `requestMismatchOf` kiểm cả bên kia.
