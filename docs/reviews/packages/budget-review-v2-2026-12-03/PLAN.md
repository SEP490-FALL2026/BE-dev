# PLAN 1.1 — Rà soát ngân sách v2 (`budget-review-v2`) — Implementation Plan theo lane

> **Lịch sử:** 1.0 (03/12 tối). **1.1 (03/12 khuya)** — áp `REVIEW-SPEC-opus.md` (I-1…I-11, M-1…M-9, N-1…N-3) và O-1…O-5 của
> `docs/reviews/coordinator/2026-12-03d/DECISIONS.md`; gốc `origin/feat/budget-lite` `8a768eaf13af0fa4de96dbb7f3c78f9877084226` (đã có B1, A, C). Neo **theo tên**, số dòng chỉ tham khảo.
> **1.1 (bổ sung 03/12 đêm, Owner):** giao bằng **một** prompt `PROMPT-orchestrator.md` cho **một chat điều phối** — chat đó chia subagent song song theo lane, tự review và merge lane vào nhánh
> tích hợp, tự làm J; thay 4 prompt lane cũ (đã xóa). Thêm L4-T4 (chữ `POL-MF4`). Nội dung task không đổi.

> **For agentic workers:** chat điều phối: `superpowers:dispatching-parallel-agents` + `superpowers:subagent-driven-development`; mỗi subagent lane: `superpowers:executing-plans` (làm tuần tự lane của mình). Mỗi task: `superpowers:test-driven-development` +
> `agent-skills:incremental-implementation`; API: `agent-skills:api-and-interface-design`; migration: skill repo `create-migration`; kiểm nhanh: skill repo `be-quick-check`; đỏ lạ:
> `superpowers:systematic-debugging`; cuối lane: `superpowers:verification-before-completion`. Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết PLAN:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`.

**Goal:** R1–R5 của SPEC 1.1 trong một đêm: một chat điều phối, L1 trước rồi 3 subagent L2–L4 song song, chat điều phối ghép (J).

**Architecture:** Lõi OTP dùng chung ở `identity-access` (T2) với cửa `public/` (`ConfirmationChallengesApi`, zod, lỗi, mapper HTTP) — budgets (T5) gọi, requests không đổi. R1/R4a trong
`budgets/review/`; R2/R3/R4b trong `budgets/adjustment/` + `budgets/adjustment-request/` (port B2); R5 trong `budgets/version/` + `budgets/budget/` (trạng thái `APPROVED_AWAITING_ISSUE`).

**Tech Stack:** NestJS + Prisma + PostgreSQL, Zod DTO, Jest (unit local; integration/http/flows/seed trên CI GitHub).

**Spec:** `SPEC.md` 1.1 (mọi §, AC-n là của SPEC). Câu hỏi §15: code theo khuyến nghị (Q-1…Q-8 = A); O-1…O-5 đã chốt (SPEC §15 cuối).

## Global Constraints

- **Repo gốc:** `D:/FPT/FALL2026/Code/BE-dev-software-license-management`. Worktree mỗi lane `D:/FPT/FALL2026/Code/brv2-<otp|review|transfer|issue>`; J: `D:/FPT/FALL2026/Code/brv2-j`.
- Subagent lane push **nhánh lane của mình**; không push `feat/budget-review-v2`. **Chat điều phối** review diff từng lane theo SPEC rồi **tự merge** lane vào `feat/budget-review-v2` và push nhánh
  đó; không push `dev`/`main`/`feat/budget-lite`; không mở PR (điều phối Claude mở PR `feat/budget-review-v2` → `dev` sau review; Owner merge PR đó). Không rebase nhánh đã push, không force push.
- Commit `feat(budgets|identity-access|notifications): … (brv2 L<n>-T<m>)` · `test(...)` · `docs: …`. Không dòng co-author/AI.
- Mã đúng chữ (SPEC §3, §6.1, §8): purpose `BUDGET_REVIEW_SIGN`/`BUDGET_TRANSFER`/`BUDGET_VERSION_ISSUE`; statement `BR-SIGN-1`/`BT-EXEC-1`/`BV-ISSUE-1`; trạng thái `APPROVED_AWAITING_ISSUE`,
  `SUBMITTED|TRANSFERRED|DECLINED`, `GIVE|ASK`; lỗi `CONFIRMATION.*`, `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`, `BUDGET_ADJUSTMENT.{KIND_RETIRED,DECISION_RETIRED}`,
  `BUDGET_ADJUSTMENT_REQUEST.{NOT_HEAD,OPEN_EXISTS,NOT_FOUND,NOT_OPEN,MISMATCH}`, `BUDGET_VERSION.NOT_AWAITING_ISSUE`; operationId SPEC §6.
- **Migration** (SPEC §7): L1 `20261225000100`, L3 `20261225000200`, L4 `20261225000300` + `20261225000400`; L2 không. **Không** đổi số giữa lane; chỉ J đổi tên nếu `dev` đã có số lớn hơn.
- **File sinh** (`openapi.json`, `docs/generated/*`): mỗi lane sinh và **commit** (`pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`). Khi chat điều phối merge lane vào tích hợp
  (hoặc merge `dev`/`feat/budget-lite` mới): xung đột **chỉ** ở file sinh ⟹ `git checkout --theirs openapi.json docs/generated`, chạy lại 3 lệnh, `git add`, kết thúc
  merge. Xung đột ở **file đăng ký chung** (bảng §Neo) mà cả hai phía **chỉ thêm dòng** ⟹ giữ cả hai, ghi D-n. **Xung đột số route** ở
  `test/http/platform/openapi-presentation.http-spec.ts` (`expect(operations).toHaveLength(N)`) ⟹ tự giải: N = số của `origin/feat/budget-review-v2` + số route **mới của lane mình**
  (L1 +0, L2 +2, L3 +4, L4 +2; gốc 491, sau ghép đủ **499**), ghi D-n, không dừng. Xung đột khác ⟹ chat điều phối sửa tối thiểu, ghi D-n. CI lane **xanh mọi job** trước khi merge.
- **Neo:** mỗi lane chỉ chèn ngay sau mục neo của mình (§Neo), không sắp lại, không sửa dòng lane khác. Neo **theo tên** (hàm/khóa/mục), không theo số dòng.
- **Trần 400 dòng `test/support`** (`test/gates/test-support-structure.gate-spec.ts`): không thêm vào `openapi-example-manifest.ts` (398), `api-coverage-manifest.ts` (397),
  `api-collection-registry-nested.ts` (367), `budget-harness.ts` (394). Mỗi lane ghi vào file support **của lane** (§Neo); L1 tạo sẵn file + dòng spread (Pha 1).
- **Gate audit** kiểm đúng số dòng callee (`budget-facts.service.ts` `budgetAuditEvent`): hàm mới của `BudgetFactsService` chỉ thêm **cuối class**.
- ADR-0019: `budgets` **không** import `requests`; `identity-access` không import `budgets`; budgets dùng lõi OTP **chỉ** qua `identity-access/public/*` + `IdentityAccessConfirmationFacadeModule`.
- Error test assert `error.code`. Luật tiền + OTP có integration DB thật. **Không xóa test** — sửa theo SPEC §11. Máy: chỉ `be-quick-check`.
- Lane 2–4 dùng **interface chốt** SPEC §3.0; nhánh lane tạo **sau khi** L1 đã ở nhánh tích hợp (Pha 2) nên `ConfirmationChallengesApi` đã có từ đầu.
- Không 2 subagent sửa cùng file nghiệp vụ; file đăng ký chung (§Neo) mỗi lane chỉ thêm dòng ở neo riêng. Subagent không chạy test cần DB (không dùng chung DB test). D-n do subagent trả về, chat điều phối ghi một file `OVERNIGHT-DECISIONS.md`.

## Nhánh (một chat điều phối)

- **Nhánh tích hợp `feat/budget-review-v2`** đã tạo từ `c19dfbcaa` (tip `feat/budget-lite`, gói gọn CI 8/8; chứa `8a768eaf1` + sửa seed `peopleOverTheWeeklyCap` của J gói gọn). Chat điều phối sở
  hữu nhánh này; `origin/dev` / `origin/feat/budget-lite` đi tiếp (PR gói gọn #152 chờ Owner) ⟹ chat điều phối merge vào.
- Nhánh lane (subagent, worktree riêng): `feat/brv2-otp` (L1), `feat/brv2-review` (L2), `feat/brv2-transfer` (L3), `feat/brv2-issue` (L4).
- **Pha 1:** L1 tạo từ tip tích hợp ⟹ quick check + CI xanh ⟹ chat điều phối review diff, merge L1 vào tích hợp, push.
- **Pha 2:** **sau khi** L1 đã ở tích hợp, tạo 3 nhánh L2, L3, L4 từ tip tích hợp, 3 subagent chạy song song (không cần chờ/đồng bộ trong lúc làm). Lane xong (quick check + CI xanh nhánh lane) ⟹ chat
  điều phối review diff, merge **lần lượt, xong trước vào trước**, sau mỗi merge sinh lại file sinh + quick check + push.
- **Pha 3:** J do chat điều phối (§J) ⟹ CI toàn bộ `feat/budget-review-v2` 8/8 ⟹ báo cáo `D:/FPT/FALL2026/NOTE MD/logs-brv2.txt`.

## Neo (file đăng ký chung)

| File                                                                                                                                                                                                                                                                                                                                                                                         | L1 (OTP)                                                                                   | L2 (review)                                  | L3 (transfer)                                                            | L4 (issue)                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `src/modules/notifications/public/notifications.types.ts`                                                                                                                                                                                                                                                                                                                                    | `EmailTemplate` sau `'PURCHASE_INVOICE_SIGNED_RECEIPT'`                                    | code sau `'BUDGET_REVIEW_DUE'`               | code sau `'BUDGET_ADJUSTMENT_DECIDED'`                                   | code sau `'BUDGET_VERSION_DECIDED'`                                                                |
| `src/modules/notifications/inbox/inbox.policy.ts`                                                                                                                                                                                                                                                                                                                                            | —                                                                                          | sau `BUDGET_REVIEW_DUE`                      | sau `BUDGET_ADJUSTMENT_DECIDED`                                          | sau `BUDGET_VERSION_DECIDED`                                                                       |
| `src/modules/notifications/inbox/notification-target.policy.ts`                                                                                                                                                                                                                                                                                                                              | —                                                                                          | sau `BUDGET_REVIEW_DUE`                      | sau `BUDGET_ADJUSTMENT_DECIDED`                                          | sau `BUDGET_THRESHOLD_REACHED`                                                                     |
| `notification-text/notification-texts-budget.types.ts`                                                                                                                                                                                                                                                                                                                                       | —                                                                                          | sửa khối `BUDGET_REVIEW_DUE` + thêm ngay sau | sau khối `BUDGET_ADJUSTMENT_DECIDED`                                     | sửa khối `BUDGET_VERSION_DECIDED` + thêm ngay sau                                                  |
| `notification-text/notification-labels.types.ts`                                                                                                                                                                                                                                                                                                                                             | —                                                                                          | —                                            | sau `BUDGET_ADJUSTMENT_DECIDED`                                          | —                                                                                                  |
| `notification-text/notification-text.*.spec.ts` (domains/absent nếu đòi)                                                                                                                                                                                                                                                                                                                     | —                                                                                          | dòng của mã mình                             | dòng của mã mình                                                         | dòng của mã mình                                                                                   |
| `src/modules/notifications/email/email-templates.mapper.ts`                                                                                                                                                                                                                                                                                                                                  | case sau `'PURCHASE_INVOICE_SIGNED_RECEIPT'`                                               | —                                            | —                                                                        | —                                                                                                  |
| `src/modules/budgets/budgets.module.ts` dòng `import {…}` đầu file                                                                                                                                                                                                                                                                                                                           | sau `import { IdentityAccessFacadeModule }`                                                | sau import `BudgetReviewReminderService`     | sau import `BudgetAdjustmentQueryService`                                | sau import `VersionDecisionWriter`                                                                 |
| `budgets.module.ts` `imports`                                                                                                                                                                                                                                                                                                                                                                | `IdentityAccessConfirmationFacadeModule` sau `IdentityAccessFacadeModule`                  | —                                            | —                                                                        | —                                                                                                  |
| `budgets.module.ts` `controllers`                                                                                                                                                                                                                                                                                                                                                            | —                                                                                          | sau `BudgetReviewExplanationController`      | sau `BudgetAdjustmentController`                                         | sau `BudgetVersionsController`                                                                     |
| `budgets.module.ts` `providers`                                                                                                                                                                                                                                                                                                                                                              | —                                                                                          | sau `BudgetReviewReminderService`            | sau `BudgetAdjustmentQueryService`                                       | sau `VersionDecisionWriter`                                                                        |
| `src/modules/audit/action-catalog/audit-action-catalog-budgets.types.ts`                                                                                                                                                                                                                                                                                                                     | —                                                                                          | — (chỉ sửa mô tả `PERIOD_SIGNED` nếu có)     | sau khối `BUDGET_ADJUSTMENT.*`                                           | sau `BUDGET_VERSION.APPROVED`                                                                      |
| `audit-action-catalog-identity.types.ts`                                                                                                                                                                                                                                                                                                                                                     | `CONFIRMATION.*` cuối file                                                                 | —                                            | —                                                                        | —                                                                                                  |
| `audit-action-catalog.policy.ts` `DYNAMIC_ACTION_FAMILIES` (+ `.spec.ts` ca "all N families")                                                                                                                                                                                                                                                                                                | thêm family `CONFIRMATION.` (nếu ghi động) ở **cuối** mảng                                 | —                                            | **chỉ** sửa `source` của family `BUDGET_ADJUSTMENT.` (M-5)               | —                                                                                                  |
| `test/gates/architecture-boundaries.gate-spec.ts` `PRISMA_MODEL_OWNER`                                                                                                                                                                                                                                                                                                                       | `ConfirmationChallenge: 'identity-access'` cạnh model identity                             | —                                            | `BudgetAdjustmentRequest: 'budgets'` sau `BudgetAdjustment`              | —                                                                                                  |
| `docs/rules/database-business.md` bảng thứ tự khóa                                                                                                                                                                                                                                                                                                                                           | dòng `confirmation_challenges` (khóa sau cùng) — cuối bảng                                 | —                                            | hàng 11 `budget_adjustment_requests` (B2 D-16) — trước dòng L1 nếu đã có | —                                                                                                  |
| **File support riêng (trần 400 dòng)** — L1 tạo ở L1-T3: `test/support/openapi-example-messages-brv2.ts`, `openapi-example-route-codes-brv2.ts`, `api-collection-registry-nested-brv2.ts`, `api-coverage-manifest-brv2.ts` (mỗi file 3 khối có chú thích `// L2`, `// L3`, `// L4`, rỗng) + **một dòng spread/đăng ký** mỗi file ở manifest/registry gốc (theo mẫu `*-budget-lite-stock.ts`) | tạo file + spread                                                                          | chỉ thêm trong khối `// L2`                  | chỉ thêm trong khối `// L3`                                              | chỉ thêm trong khối `// L4`                                                                        |
| `test/http/platform/openapi-presentation.http-spec.ts` `toHaveLength(N)`                                                                                                                                                                                                                                                                                                                     | +0                                                                                         | +2                                           | +4                                                                       | +2 (sau ghép 499; luật tự giải ở Global)                                                           |
| `prisma/models/budgets.prisma`                                                                                                                                                                                                                                                                                                                                                               | —                                                                                          | —                                            | model mới sau `model BudgetAdjustment` + 1 dòng quan hệ trong nó         | chỉ `enum BudgetVersionState`                                                                      |
| `src/infrastructure/security/account-rate-limit.ts`, `src/infrastructure/database/database-role-judgement.ts` (+spec)                                                                                                                                                                                                                                                                        | union `bucket` + `'confirmation-code'`; `RUNTIME_TABLE_EXCEPTIONS.confirmation_challenges` | —                                            | —                                                                        | —                                                                                                  |
| `src/cli/seed/demo-run.types.ts`, `seed-run.ts`, `seed.command.ts`                                                                                                                                                                                                                                                                                                                           | cổng `readConfirmationCode`                                                                | —                                            | —                                                                        | —                                                                                                  |
| `src/cli/seed/seed-steps.ts`, `seed-steps.spec.ts`                                                                                                                                                                                                                                                                                                                                           | —                                                                                          | không sửa (giữ `NOT_IN_V5`, O-3)             | đăng ký bước đề nghị trong `afterRequests` + `AFTER_EVERY_REQUEST`       | —                                                                                                  |
| `test/integration/installation/seed-rerun.integration-spec.ts`                                                                                                                                                                                                                                                                                                                               | —                                                                                          | —                                            | `budgetAdjustments` + dòng `budgetAdjustmentRequests` (SPEC §9)          | chỉ khi số phiên bản đổi (không dự kiến)                                                           |
| `src/cli/seed/fixture/shared-demo-v5/README.md` §5                                                                                                                                                                                                                                                                                                                                           | J                                                                                          | không sửa                                    | không sửa                                                                | không sửa                                                                                          |
| `src/cli/seed/steps/budget.steps.ts`                                                                                                                                                                                                                                                                                                                                                         | —                                                                                          | —                                            | —                                                                        | `versionTurn` (nhánh chờ ban hành) + hàm ban hành mới + import; không `prepareTurn`, không năm sau |

(Neo theo **tên mục**; số dòng của 1.0 đã bỏ vì gốc nay là `8a768eaf1`.)

## Thứ tự, checkpoint

| Pha | Lane | Task                                                                                   | Cỡ  | Phụ thuộc   | AC                  |
| --- | ---- | -------------------------------------------------------------------------------------- | --- | ----------- | ------------------- |
| 1   | L1   | L1-T1 bảng + repo + policy mã                                                          | M   | —           | AC-2                |
| 1   | L1   | L1-T2 service + `public/` + facade module + email + audit                              | M   | T1          | —                   |
| 1   | L1   | L1-T3 seed reader + test support + integration lõi ⟹ **CP-1**                          | M   | T2          | AC-1, AC-14         |
| 2   | L2   | L2-T1 chỉ quý (đóng kỳ + nhắc Finance/trưởng phòng)                                    | M   | —           | AC-3, AC-4          |
| 2   | L2   | L2-T2 `GET /budget-review-figures`                                                     | M   | —           | AC-6                |
| 2   | L2   | L2-T3 ký quý bằng OTP                                                                  | M   | CP-1        | AC-5                |
| 2   | L2   | L2-T4 seed rà soát (chỉ hàm `reviews` + spec; v5 không chạy, O-3)                      | S   | T3          | —                   |
| 2   | L3   | L3-T1 chỉ _Chuyển_ + `DECISION_RETIRED` + sửa test loại cũ                             | M   | —           | AC-7                |
| 2   | L3   | L3-T2 đề nghị GIVE/ASK (migration, repo, capability, link)                             | M   | T1          | một phần AC-10      |
| 2   | L3   | L3-T3 thực hiện _Chuyển_ bằng OTP                                                      | M   | CP-1, T2    | AC-8, AC-9, AC-10   |
| 2   | L3   | L3-T4 seed chuyển + đề nghị                                                            | M   | T3          | một phần AC-13      |
| 2   | L4   | L4-T1 trạng thái mới: migration + mọi danh sách trạng thái (chưa đổi hành vi duyệt)    | M   | —           | AC-12               |
| 2   | L4   | L4-T2 duyệt ⟹ chờ ban hành + ban hành OTP + helper test                                | M   | CP-1, T1    | AC-11               |
| 2   | L4   | L4-T3 seed ban hành                                                                    | S   | T2          | một phần AC-13      |
| 2   | L4   | L4-T4 chữ `POL-MF4` theo B1 + R1/R3/R4/R5 (chỉ chữ, `pol-mf4.types.ts`)                | S   | —           | —                   |
| 3   | J    | J ghép: kiểm đăng ký seed + số seed-rerun, file sinh, README, DOCS-CHANGES, CI toàn bộ | S   | L1–L4 merge | AC-13 (kiểm), AC-14 |

- **CP-1 (cuối Pha 1):** L1 push `feat/brv2-otp` (commit cuối tag `(brv2 L1-T3)`) + CI xanh ⟹ chat điều phối review diff, merge vào `feat/budget-review-v2`, push. Chỉ sau đó mới tạo nhánh L2–L4.
- **CP-2 (Pha 2):** mỗi lane L2–L4 xong task + seed, CI nhánh lane xanh ⟹ chat điều phối review diff, merge lần lượt vào tích hợp.
- **CP-3 (Pha 3):** J trên `feat/budget-review-v2` ⟹ CI toàn bộ 8/8 ⟹ báo cáo. Điều phối Claude review (L3, L4 kỹ — lane tiền/quyền) rồi mở PR `feat/budget-review-v2` → `dev`; Owner merge.

---

## Lane 1 (subagent L1) — lõi OTP `identity-access/confirmation`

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
- Modify: `src/infrastructure/security/account-rate-limit.ts` (union `bucket` thêm `'confirmation-code'`), `src/infrastructure/database/database-role-judgement.ts` (+ spec:
  `confirmation_challenges: ['INSERT','SELECT','UPDATE']`), `test/gates/architecture-boundaries.gate-spec.ts` (`PRISMA_MODEL_OWNER.ConfirmationChallenge = 'identity-access'`),
  `docs/rules/database-business.md` (dòng `confirmation_challenges`, khóa sau cùng)
- Create: `test/support/confirmation-challenge.ts`, `test/integration/identity-access/confirmation-challenge.integration-spec.ts`
- Create (cho L2–L4, I-5): `test/support/openapi-example-messages-brv2.ts`, `openapi-example-route-codes-brv2.ts`, `api-collection-registry-nested-brv2.ts`, `api-coverage-manifest-brv2.ts` — mỗi file
  ba khối rỗng có chú thích `// L2 review`, `// L3 transfer`, `// L4 issue`, + **một dòng** spread/đăng ký ở file gốc tương ứng (mẫu `*-budget-lite-stock.ts`); gate `test-support-structure` xanh
- Modify nếu gate đòi: `test/support/process-graphs.ts`, `test/support/module-export-consumers.ts`

### L1-T1 — bảng, repo, policy mã (M)

- [ ] Viết `confirmation-code.policy.spec.ts` trước: `generateConfirmationCode()` 6 số; `hashConfirmationCode(pepper, {purpose, subjectKey, challengeId, code})` khác nhau khi đổi
      từng phần; `verifyConfirmationCode` đúng/sai (độ dài khác ⟹ false, không ném); `maskEmail('abc@x.com') === 'ab***@x.com'`, `maskEmail('a@x.com') === 'a***@x.com'`.
- [ ] Hiện thực (mẫu `requests/purchase-invoice/signing/signing-code.policy.ts`, prefix `confirmation:v1:`), hằng số `CONFIRMATION_CODE_TTL_MS = 10*60*1000`, `…_RESEND_COOLDOWN_MS = 60*1000`,
      `…_HOURLY_PER_SUBJECT_LIMIT = 5`, `…_HOURLY_PER_ACCOUNT_LIMIT = 20`, `…_HOURLY_WINDOW_MS`, `…_MAX_ATTEMPTS = 5`.
- [ ] Migration (SPEC §7.1) — SQL mẫu `20261221000000_invoice_signing_records` phần `purchase_invoice_signing_challenges`, thêm `purpose`, `subject_key`, `organization_id`; `CREATE TABLE IF NOT EXISTS`,
      CHECK đặt tên `confirmation_challenges_*`; index; **trigger guard** chép luật `pi_signing_challenges_guard` (+ `_truncate`). Model Prisma `@@map("confirmation_challenges")` +
      `PRISMA_MODEL_OWNER`; `RUNTIME_TABLE_EXCEPTIONS`. `pnpm prisma generate` (theo skill `create-migration`).
- [ ] Repo: `findRecent(tx, actorEmployeeId, purpose, subjectKey, since)`, `supersedeOpen(tx, actorEmployeeId, purpose, at)`, `create(tx, row)`, `lockById(tx, id)` (`SELECT … FOR UPDATE` rồi
      `findUnique`), `recordFailedAttempt(tx, id, attempts, lockedAt)`, `markConsumed(tx, id, at)`, `findOutboxId(id)`.
- [ ] `be-quick-check` các file đụng; commit `feat(identity-access): confirmation challenge table and code policy (brv2 L1-T1)`.

### L1-T2 — service, `public/`, facade module, email, audit (M)

- [ ] `account-rate-limit.ts`: thêm `'confirmation-code'` vào union `bucket`; facade module import `AccountRateLimitModule`.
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
- [ ] Tạo 4 file support `…-brv2.ts` (ba khối rỗng `// L2 review`, `// L3 transfer`, `// L4 issue`) + một dòng spread/đăng ký ở mỗi file gốc; gate `test-support-structure` + các gate
      manifest xanh với khối rỗng.
- [ ] Sinh + commit file sinh; đồng bộ `origin/feat/budget-review-v2`; commit cuối mang tag `(brv2 L1-T3)`; push `feat/brv2-otp`; `gh workflow run ci.yml --ref feat/brv2-otp` — mọi job xanh ⟹
      trả SHA tip + run id CI cho chat điều phối ⟹ **CP-1** (chat điều phối merge vào tích hợp).

---

## Lane 2 (subagent L2) — R1 chỉ quý + R4a ký quý OTP + đèn xem lúc nào cũng được

**Files:** `src/modules/budgets/review/` — `budget-review.policy.ts`(+spec), `budget-review-snapshot.service.ts`, `budget-review.errors.ts`, `budget-review.http-errors.ts`, `budget-review.dto.ts`,
`budget-review.controller.ts`, `budget-review-signature.service.ts`, `reminder/budget-review-reminder.service.ts`(+spec), **mới** `reminder/budget-review-quarter-ask.service.ts`(+spec),
**mới** `budget-review-figures.controller.ts`, `budget-review-live.service.ts`, `budget-review-live.dto.ts`; neo thông báo/module (§Neo); khối `// L2` của 4 file support `…-brv2.ts`;
`openapi-presentation.http-spec.ts` (+2); seed `src/cli/seed/steps/demo.steps.ts` (chỉ `reviews`, `quartersToSign`) + `budget-reviews.steps.spec.ts`; test
`test/integration/budgets/budget-review*.integration-spec.ts`, `seat-month-recorded-price.integration-spec.ts`, `test/http/budgets/budget-review-periods.http-spec.ts`. **Không** sửa
`seed-steps.ts` (giữ `NOT_IN_V5`, O-3), `stock-review/*`, `stock-idle-task/*`, `shared-pool-line/*` (O-2).

### L2-T1 — chỉ quý (M)

- [ ] Spec policy trước: `isQuarterMonth(3|6|9) === true`, khác false; `reviewReminderFor` (AC-4).
- [ ] `budget-review.policy.ts`: `export const QUARTER_MONTHS = [3, 6, 9] as const; export function isQuarterMonth(month)`; `reviewReminderFor` trả `null` nếu tháng trước ∉ `QUARTER_MONTHS`.
- [ ] `BudgetReviewNotQuarterError(month)` ⟹ mapper 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH` `details {month, quarterMonths:[3,6,9]}` + example; `snapshot.close` ném **trước** `reviewedMonthHasEnded`.
- [ ] **O-1 = A:** `BudgetReviewSnapshotService.chargeSeatMonths` gọi `seatMonths.chargeMonth` cho `month−2`, `month−1`, `month` (tuần tự, cùng `now`; lỗi ⟹ `BudgetReviewSeatMonthsError` như cũ,
      gộp `subscriptionIds`). Liệt kê guard cũ của `close` trong commit message (LUẬT 2). Integration AC-3 phần seat-tháng: seat-tháng tháng 8 đã tính ⟹ ghi thay đổi seat hiệu lực trong tháng 8
      ⟹ đóng quý 9 ⟹ hàng tháng 8 đổi (mẫu dựng dữ liệu: `seat-month-recorded-price.integration-spec.ts`).
- [ ] DTO: mô tả `month` ("3, 6 or 9 …"), `kind` (`MONTH` = cũ); controller `close` mô tả + lỗi 422 mới; route codes `budgetReviewPeriodClose` thêm mã.
- [ ] `budget-review-quarter-ask.service.ts` (port B2 `budget-review-month-ask.service.ts` — `git show origin/feat/budget-lite-b2:src/modules/budgets/review/reminder/budget-review-month-ask.service.ts`):
      `askToClose` giữ mã `BUDGET_REVIEW_DUE`; `askHeadsToReview` ⟹ `BUDGET_QUARTER_REVIEW_HEAD`, `eventKey budgetQuarterReviewHead:<cc>:<yyyy-mm>`. **D-17:** người nhận = trưởng phòng **hôm nay**
      (inject `OrganizationReadApi` thẳng vào `budget-review-quarter-ask.service.ts`, gọi một lần `getDepartmentHeads(departmentIds, today, tx)` — không sửa `budgets/budget/**` của L4),
      **không** `currentHeadOf` của B2 (trả cả người sắp nhận).
      Ca unit: phòng chỉ có người sắp nhận ⟹ 0 thông báo. `noticeDue` gọi `ask(due, today)` khi `due !== null` (thay `askToClose`); `warnAboutPool`, `warnIdleRatio`, nhắc giải trình giữ mỗi
      lượt (O-2 = A; ca unit: ngày làm việc thứ 5 tháng 5 ⟹ không thông báo quý nhưng `warnIdleRatio` vẫn được gọi).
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
- [ ] Khối `// L2` của file support `…-brv2.ts`, `openapi-presentation.http-spec.ts` +1 (route figures), http-spec vai (403 cho EMPLOYEE/IT_ADMIN), integration AC-6 (năm nay).
- [ ] `be-quick-check`; commit `feat(budgets): read the figures and the light of every Cost Center at any time (brv2 L2-T2)`.

### L2-T3 — ký quý bằng OTP (M, sau CP-1)

- [ ] (Nhánh lane tạo từ tích hợp sau CP-1 ⟹ L1 đã có; không cần đồng bộ.)
- [ ] Hằng `BUDGET_REVIEW_SIGN_STATEMENT = { version: 'BR-SIGN-1', text: '…' }` (SPEC §3.0) trong `budget-review-signature.service.ts` (hoặc `budget-review.policy.ts`).
- [ ] `issueSignCode(actor, id)`: `requireFinance`; tx: `findExclusiveLocked` (404), `state === 'SIGNED'` ⟹ `BudgetReviewSignedError`; `confirmations.issue(tx, { purpose: 'BUDGET_REVIEW_SIGN',
subjectKey: id, statement, mail: { title: 'Ký biên bản rà soát quý', lines: [`Kỳ tháng ${month}/${year}`] }, … })`.
- [ ] `sign(actor, id, body)`: tx: khóa kỳ → `verify` (subject id) → `WRONG` trả ra → như cũ + audit `after.challengeId` ⟹ ngoài tx ném `refusalOf`.
- [ ] DTO body ký: `z.strictObject({ note: …, ...confirmationFieldsShape })`; response challenge `createZodDto(successEnvelopeSchema(confirmationChallengeSchema))`. Controller: route
      `POST ':id/confirmation-challenges'` (operationId `budgetReviewPeriodSignChallengeCreate`, 201, message `BUDGET_REVIEW.SIGNING_CODE_SENT`, lỗi 404/409/429); route ký thêm 422 `CONFIRMATION.*`;
      mapper `toConfirmationApiException(error) ?? toBudgetReviewApiException(error)`. `openapi-presentation.http-spec.ts` +1 (route challenge); khối `// L2` của file support.
- [ ] Test cũ ký (`budget-review-signature.integration-spec.ts`, `budget-review.integration-spec.ts`, http-spec) ⟹ đi qua challenge + `decryptConfirmationCode`; thêm AC-5.
- [ ] `be-quick-check`; commit `feat(budgets): Finance signs the quarterly review with an email code (brv2 L2-T3)`.

### L2-T4 — seed rà soát (S)

- [ ] `demo.steps.ts` `reviews` (bước này **không** chạy trên v5 — `NOT_IN_V5`, D-37, O-3 = A; không sửa `seed-steps.ts`): vòng `for` chỉ tháng `isQuarterMonth`; ký quý cũ:
      `POST …/confirmation-challenges` ⟹ `ctx.accounts.readConfirmationCode(challengeId)` ⟹ `POST …/signature` kèm 4 trường. Không có `readConfirmationCode` ⟹ ném lỗi rõ như `readSigningCode`.
      **Không** gọi `noticeDue`, không thêm cổng seed thông báo quý (O-5 = B, D-12 bỏ).
- [ ] `budget-reviews.steps.spec.ts`: ca "chỉ quý", "ký bằng mã". Sinh + commit file sinh; đồng bộ; push `feat/brv2-review`; CI xanh ⟹ báo **CP-2**.

---

## Lane 3 (subagent L3) — R2/R3 chỉ _Chuyển_, Finance thực hiện bằng OTP, đề nghị hai chiều

**Files:** `src/modules/budgets/adjustment/` — `budget-adjustment.controller.ts`, `.dto.ts`, `.errors.ts`, `.http-errors.ts`, `.types.ts`, `.policy.ts`(+spec: chỉ **thêm** ca),
`budget-adjustment-create.service.ts`, `budget-adjustment-decision.service.ts`, `budget-adjustment-notifier.service.ts`, `budget-adjustment-query.service.ts`, `budget-adjustment.repo.ts`,
**mới** `budget-adjustment-request.repo.ts`, `budget-adjustment-request-link.service.ts`(+spec), `budget-transfer-confirmation.service.ts`, `budget-transfer.policy.ts`(+spec);
**mới** `src/modules/budgets/adjustment-request/` (controller, dto, errors, http-errors, service + spec); `prisma/models/budgets.prisma` (neo), migration `20261225000200_brv2_adjustment_requests`;
neo thông báo/audit/module/manifest; seed `budget-adjustments.steps.ts`(+spec), `fixture/shared-demo-v5/finance.ts` (khối `budgetAdjustments`), `fixture/demo-fixture.types.ts`
(`DemoBudgetAdjustment`), **mới** `budget-adjustment-requests.steps.ts`(+spec); test `test/support/adjustment-calls.ts`, `test/integration/budgets/budget-adjustment*.integration-spec.ts`,
`budget-threshold-alert.integration-spec.ts`, `test/integration/requests/budget-adjustment-effective.integration-spec.ts`, `test/http/budgets/budget-adjustments.http-spec.ts`, **mới**
`test/integration/budgets/budget-transfer.integration-spec.ts`, `budget-adjustment-request.integration-spec.ts`, `test/http/budgets/budget-adjustment-requests.http-spec.ts`.
Thêm (1.1): `budget-adjustment-judge.service.ts` (mở `requireReceiverReady` thành công khai, **không sửa thân**), khối `// L3` của 4 file support `…-brv2.ts`, `openapi-presentation.http-spec.ts`
(+4), `audit-action-catalog.policy.ts` (**chỉ** `source` của family `BUDGET_ADJUSTMENT.`), `PRISMA_MODEL_OWNER`, `docs/rules/database-business.md` (hàng 11),
`test/integration/budgets/budget-adjustment-table.integration-spec.ts` (TRUNCATE, B2 D-16), `src/cli/seed/seed-steps.ts` + `seed-steps.spec.ts`, `test/integration/installation/seed-rerun.integration-spec.ts`.

Nguồn port: `git diff origin/feat/budget-lite-b...origin/feat/budget-lite-b2 -- src/modules/budgets test prisma src/cli/seed/steps/budget-lite-adjustment.steps*` (đọc, chép có chọn lọc; **không**
merge nhánh B2, không lấy `budget-review-month-ask.service.ts` — của L2).

### L3-T1 — chỉ _Chuyển_, khóa route quyết định (M)

- [ ] Spec: `create` với `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` ⟹ `BudgetAdjustmentKindRetiredError(kind)` (ngay sau `requireFinance`, trước money và mọi khóa);
      `decide` ⟹ `BudgetAdjustmentDecisionRetiredError` (sau guard vai của route).
- [ ] Errors + mapper: 422 `BUDGET_ADJUSTMENT.KIND_RETIRED {kind}`, 409 `BUDGET_ADJUSTMENT.DECISION_RETIRED`; examples.
- [ ] `decision.service.ts`: `decide()` ném ngay `DecisionRetiredError` (giữ class, bỏ phụ thuộc không còn dùng — liệt kê guard cũ trong commit message theo LUẬT 2). Dòng ghi audit động
      `BUDGET_ADJUSTMENT.${state}` biến mất ⟹ sửa `source` của family `BUDGET_ADJUSTMENT.` trong `DYNAMIC_ACTION_FAMILIES` sang chỗ còn ghi động (hoặc ghi chuỗi tĩnh, giữ family cho dữ liệu cũ),
      gate `audit-action-catalog` xanh. Controller decision:
      `@ApiOperation({ deprecated: true, … })`, mô tả + chỉ còn 403 vai + 409 mới; route codes `budgetAdjustmentDecide` chỉ còn mã mới.
- [ ] DTO `kind` mô tả: "Only TRANSFER is made; the other values are kept to read adjustments made before". Controller create: mô tả + lỗi (bỏ `OVER_UNALLOCATED`, thêm `KIND_RETIRED`).
- [ ] Sửa test loại cũ theo SPEC §11 (a)/(b)/(c); `adjustment-calls.ts`: giữ `supplement`/`giveBack` trả response (để ca `KIND_RETIRED`), `decide` cho ca `DECISION_RETIRED`.
- [ ] `be-quick-check`; commit `feat(budgets): only transfers are made, the spending approver no longer decides adjustments (brv2 L3-T1)`.

### L3-T2 — đề nghị GIVE/ASK (M)

- [ ] Migration SPEC §7.2 (port SQL B2, đổi `kind` → `direction`, thêm `counterpart_cost_center_id` + 2 CHECK, `ADJUSTMENT_CREATED` → `TRANSFERRED`); model Prisma (neo); `PRISMA_MODEL_OWNER`
      (B2 D-15); ca TRUNCATE `budget-adjustment-table.integration-spec.ts` + hàng 11 `database-business.md` (B2 D-16).
- [ ] `adjustment/budget-adjustment-request.repo.ts` (port B2: `insert`, `openOf`, `lockById`, `answer`, `page`; thêm `direction`, `counterpartCostCenterId`, lọc `direction`).
- [ ] `adjustment-request/` (port B2): DTO `{ year, costCenterId, direction, counterpartCostCenterId?, amount, reason }` với `superRefine` (GIVE ⟹ có counterpart ≠ costCenterId; ASK ⟹ không có)
      ⟹ `VALIDATION_ERROR` path `counterpartCostCenterId`; service `submit` thêm kiểm counterpart `facts.costCenterInUse`; **O-4 = A:** `GIVE` giữ kiểm ngân sách hiện hành (422 `NO_BUDGET`);
      `ASK` **bỏ** kiểm đó — CC chưa có ngân sách hiện hành thì gọi `judge.requireReceiverReady(tx, year, costCenterId)` (409 `VERSION_IN_FLIGHT` / `BUDGET_IN_PREPARATION` / `FINANCE.SETUP_INCOMPLETE`),
      trong cùng thứ tự khóa (kỳ → năm → hàng đề nghị); `list` (lọc `direction`), `decline`; controller 3 route (operationId SPEC §6).
- [ ] `policy`: `requestMismatchOf(request, adjustment)` theo SPEC §3.2 (GIVE ⟹ `fromCostCenterId`, ASK ⟹ `toCostCenterId`) + spec. `budget-adjustment-request-link.service.ts` (port B2;
      `answeredBy` ghi `TRANSFERRED`, audit `BUDGET_ADJUSTMENT_REQUEST.TRANSFERRED`).
- [ ] Notifier: `requestSubmitted` (Finance), `requestAnswered` (trưởng phòng) — mã + đăng ký (neo), nhãn `direction`/`answer` ở `notification-labels.types.ts`. Audit catalog (neo).
- [ ] Spec service + integration `budget-adjustment-request.integration-spec.ts` phần gửi/trùng/không phải trưởng phòng/từ chối + **O-4** (phòng chưa có ngân sách: `ASK` 201, có phiên bản đang làm
      409 `VERSION_IN_FLIGHT`, có BM-10 chờ 409 `BUDGET_IN_PREPARATION`; `GIVE` 422 `NO_BUDGET`); http-spec vai. Khối `// L3` của file support; `openapi-presentation.http-spec.ts` +3.
- [ ] `be-quick-check`; commit `feat(budgets): a head proposes a transfer either way, Finance answers it (brv2 L3-T2)`.

### L3-T3 — thực hiện _Chuyển_ bằng OTP (M, sau CP-1)

- [ ] (Nhánh lane tạo từ tích hợp sau CP-1 ⟹ L1 đã có; không cần đồng bộ.)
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
      201 `BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT`; mapper `toConfirmationApiException(e) ?? toBudgetAdjustmentApiException(e)`. `openapi-presentation.http-spec.ts` +1.
- [ ] `adjustment-calls.ts`: `transfer(...)` = challenge ⟹ `decryptConfirmationCode` ⟹ create kèm 4 trường; integration AC-8, AC-9, AC-10 phần chuyển-từ-đề-nghị (gồm chuyển từ `ASK` của phòng chưa
      có ngân sách ⟹ phiên bản `ADJUSTMENT`, R-48); `budget-threshold-alert`,
      `budget-adjustment-effective` dùng `transfer` mới.
- [ ] `be-quick-check`; commit `feat(budgets): Finance makes a transfer at once with an email code, the spending approver is told (brv2 L3-T3)`.

### L3-T4 — seed (M)

- [ ] `DemoBudgetAdjustment`: bỏ `decision`, `kind` chỉ `'TRANSFER'`, thêm `transferReason?`, `fromRequest?: 'GIVE' | 'ASK'`. `finance.ts`: 3 chuyển SPEC §9.
- [ ] `budget-adjustments.steps.ts`: chuyển = challenge ⟹ `readConfirmationCode` ⟹ create; tìm sẵn theo tag như cũ; bỏ `approve`. Spec bước.
- [ ] Bước mới `budget-adjustment-requests.steps.ts` (`key: 'demo.budget-adjustment-requests'`, `needs` như bước điều chỉnh + bước điều chỉnh): 2 `SUBMITTED` (GIVE ENG→DES, ASK FIN), 2 `TRANSFERRED`
      (1 mỗi chiều, mỗi cái một chuyển OTP), 2 `DECLINED`; mỗi trưởng phòng một đề nghị mở/CC ⟹ chọn CC theo fixture cho hợp. Spec bước (plan/apply/present; chạy lại ⟹ `present`).
- [ ] **Đăng ký** (I-3): `src/cli/seed/seed-steps.ts` — thêm bước vào `afterRequests([...BUDGET_ADJUSTMENT_STEPS, <bước mới>, ...DEMO_STEPS], fixture)` và key vào `AFTER_EVERY_REQUEST`;
      `seed-steps.spec.ts` theo. **Không** sửa `shared-demo-v5/index.ts` (file ráp fixture, không đăng ký bước).
- [ ] **Seed-rerun** (I-4): `test/integration/installation/seed-rerun.integration-spec.ts` — `budgetAdjustments: { APPROVED: 5 }` (3 chuyển + 2 từ đề nghị), thêm
      `budgetAdjustmentRequests: { SUBMITTED: 2, TRANSFERRED: 2, DECLINED: 2 }` (truy vấn `SELECT state::text AS k, count(*) AS n FROM budget_adjustment_requests GROUP BY 1`); kiểm
      `spendQueue`/`blockedByTheReserveCap`/`stockIdleTasks` **không đổi** (chuyển chạy sau mọi Request seed).
- [ ] Sinh + commit file sinh; đồng bộ; push `feat/brv2-transfer`; CI xanh (gồm seed v5 + seed-rerun) ⟹ **CP-2**.

---

## Lane 4 (subagent L4) — R5 MF-4 chờ ban hành + Finance ban hành OTP

**Files:** migrations `20261225000300_brv2_version_awaiting_issue_value`, `20261225000400_brv2_version_awaiting_issue_index`; `prisma/models/budgets.prisma` (chỉ enum); `src/modules/budgets/budget/`
— `budget.policy.ts` (`VersionState`, `decisionOutcomeOf`, hàm `neverCurrent`), `version.repo.ts` (hai truy vấn in-flight, `countedInYear`, truy vấn đóng năm + `lockAwaitingIssue`),
`budget-facts.repo.ts` (`allocatedOfYear`), `budget.dto.ts` (ba enum trạng thái), `budget.errors.ts`, `budget.http-errors.ts`, `budget-notifier.service.ts` (`versionIssued`);
`cycle/cycle-deadline.service.ts`, `cycle/package.service.ts`, `cycle/cycle.dto.ts`; `version/` — `version-decision-writer.service.ts`, `budget-history.dto.ts`, `budget-versions.controller.ts`
(mô tả decide), **mới** `version-issuance.controller.ts`, `version-issuance.service.ts`(+spec), `version-issuance.dto.ts`; year-end (`year-end/year-end.service.ts` nếu đóng phiên bản ở đó); neo
thông báo/audit/module (§Neo); khối `// L4` của 4 file support `…-brv2.ts`; `openapi-presentation.http-spec.ts` (+2); seed `budget.steps.ts` (`versionTurn` + hàm ban hành) + `budget.steps.spec.ts`;
test `test/support/builders/budget.builder.ts`, **mới** helper ban hành ở file support riêng (vd `test/support/budget-issuance.ts`; `budget-harness.ts` 394/400 dòng ⟹ chỉ thêm 1 dòng import/ủy quyền
nếu cần), `test/flows/mf4-budget.flow-spec.ts`, `test/http/budgets/budget-bm10-routes.http-spec.ts`, **14 suite** dùng `harness.decideVersion` (SPEC §11), **mới**
`test/integration/budgets/budget-version-issuance.integration-spec.ts`.

### L4-T1 — trạng thái mới, chưa đổi hành vi duyệt (M)

- [ ] Migration 3 (chỉ `ALTER TYPE … ADD VALUE IF NOT EXISTS`), migration 4 (index SPEC §7.4); enum Prisma; `pnpm prisma generate`.
- [ ] `rg -n "CHANGES_REQUESTED" src` ⟹ bảng trong commit message: mỗi chỗ thuộc nhóm "đang làm" / "tính trần + đã gửi" / "hết năm" / "DTO" ⟹ thêm `APPROVED_AWAITING_ISSUE`; chỗ đọc
      "hiện hành" (`state: 'APPROVED'` đơn) **không** đổi. `neverCurrent` của phiên bản chờ ban hành hết năm = `true`.
- [ ] Spec: `allocatedOfYear` tính cả phiên bản chờ ban hành (AC-12) — unit nếu hàm thuần, không ⟹ integration ở T2.
- [ ] `be-quick-check`; commit `feat(budgets): a version can wait for Finance to issue it (brv2 L4-T1)`.

### L4-T2 — duyệt ⟹ chờ ban hành; ban hành bằng OTP (M, sau CP-1)

- [ ] (Nhánh lane tạo từ tích hợp sau CP-1 ⟹ L1 đã có; không cần đồng bộ.)
- [ ] `decisionOutcomeOf('APPROVE')` ⟹ `{ decision: 'APPROVED', state: 'APPROVED_AWAITING_ISSUE' }` (spec cập nhật). `VersionDecisionWriter.write`: bỏ `attachWaiting` (chuyển sang service ban hành, giữ
      nguyên thân hàm + audit `BUDGET_COMMITMENT.ATTACHED` + ngưỡng).
- [ ] `version-issuance.service.ts`: hằng `BUDGET_VERSION_ISSUE_STATEMENT` (`BV-ISSUE-1`); `subjectKeyOf(ids)` (sắp, nối `,`, sha256); `issueCode(actor, ids)` và `issue(actor, body)` theo SPEC §3.5
      (khóa **mọi** hàng version của mọi (CC, năm) theo **id tăng** → khóa năm từng CC theo **id CC tăng** → verify → kiểm lại → `setState('APPROVED')` → `attachWaiting` → audit
      `BUDGET_VERSION.ISSUED` → `notifier.versionIssued`; không lấy hàng version nào sau khóa năm — luật `budget-year-lock.repo.ts`; ca integration đồng thời: ban hành 2 CC ‖ chuyển giữa 2 CC đó
      ⟹ không deadlock); lỗi
      `BudgetVersionNotAwaitingIssueError(versionId, state)` ⟹ 409. Mail: `title 'Ban hành ngân sách'`, mỗi dòng `<CC code> năm <year>`.
- [ ] DTO `{ versionIds: z.array(z.uuid()).min(1).max(50) }` + refine không trùng; body ban hành thêm `...confirmationFieldsShape`; response `{ versions: VersionWire[] }`. Controller mới
      `@Controller({ path: 'budget-version-issuances', version: '1' })`: `POST 'confirmation-challenges'` (`budgetVersionIssueChallengeCreate`, 201 `BUDGET_VERSION.ISSUE_CODE_SENT`), `POST` (`budgetVersionIssue`,
      200 `BUDGET_VERSION.ISSUED`); mapper `toConfirmationApiException(e) ?? toBudgetApiException(e)`. Mô tả `budgetVersionDecide`: "APPROVE leaves the version APPROVED_AWAITING_ISSUE until Finance issues it".
- [ ] Thông báo `BUDGET_VERSION_ISSUED` (neo; subject `null`, target `budgetMine`); sửa chữ `BUDGET_VERSION_DECIDED` (duyệt ⟹ chờ ban hành). Audit catalog (neo).
- [ ] Helper test: `approvedBudget` (`test/support/builders/budget.builder.ts`) ⟹ sau duyệt gọi challenge + `decryptConfirmationCode` + ban hành (Finance token có sẵn trong input); helper
      `issueVersions(ctx, financeAccount, ids)` ở file support mới cho suite dùng `harness.decideVersion`. Chạy `rg -n "decideVersion\(|budget-versions/.*/decision" test src/cli` ⟹ với từng file
      (14 suite SPEC §11 + `mf4-budget.flow-spec.ts`, `budget-bm10-routes.http-spec.ts`): ca cần ngân sách hiện hành sau duyệt ⟹ thêm ban hành; ca chỉ kiểm quyết định ⟹ assert
      `APPROVED_AWAITING_ISSUE`; liệt kê từng ca trong commit message. Integration AC-11 (gồm Request `NO_APPROVED_BUDGET` trước ban hành, cam kết gắn sau ban hành, 409 không đổi gì).
      Khối `// L4` của file support; `openapi-presentation.http-spec.ts` +2.
- [ ] `be-quick-check`; commit `feat(budgets): Finance issues approved versions with one email code, they become current (brv2 L4-T2)`.

### L4-T3 — seed ban hành (S)

(L4-T4 thêm 03/12: chữ `POL-MF4` theo B1 + R1/R3/R4/R5 — xem `PROMPT-orchestrator.md` Brief L4, L4-T4; nguồn `packages/budget-lite-2026-12-03/REVIEW-PACKAGE-opus.md` I-1.)

- [ ] `budget.steps.ts`: `approve` giữ chỉ duyệt; hàm mới `issue(ctx, versionId)` = Finance (`as(ctx, financePerson(ctx))`) `POST /budget-version-issuances/confirmation-challenges {versionIds:[id]}` ⟹
      `ctx.accounts.readConfirmationCode` ⟹ `POST /budget-version-issuances`; **`versionTurn`** thêm nhánh `version.state === 'APPROVED_AWAITING_ISSUE' && stage === 'APPROVED'` ⟹
      `act(ctx, 'Finance ban hành phiên bản', () => issue(ctx, version.id))` (chạy lại sau lỗi giữa duyệt và ban hành vẫn tới đích — I-10). Kiểu `Row` thêm trạng thái mới nếu khai. Ca cuối
      `budget.steps.spec.ts`: "đang chờ ban hành ⟹ ban hành", "đã `APPROVED` ⟹ present". Không đụng `prepareTurn` (B1), bước năm sau, phần của A.
- [ ] Sinh + commit file sinh; đồng bộ; push `feat/brv2-issue`; CI xanh ⟹ **CP-2**.

---

## J — ghép (chat điều phối, Pha 3)

1. Worktree `D:/FPT/FALL2026/Code/brv2-j` trên `feat/budget-review-v2` (`pull --ff-only`); `git merge-base --is-ancestor 8a768eaf1 HEAD` (gói gọn) và `git log --oneline origin/dev..HEAD` đủ commit
   B1, A, C, L1–L4.
2. `origin/dev` đã đi tiếp ⟹ `git merge --no-edit origin/dev`: file sinh lấy `origin/dev` rồi sinh lại; migration `20261225…` nhỏ hơn migration mới nhất của `dev` ⟹ `git mv` lên lớn hơn, giữ thứ tự
   L1 < L3 < L4(300) < L4(400). Không sửa `scripts/verify/merged-migrations.txt`.
3. **Kiểm** (không tự đặt): bước `demo.budget-adjustment-requests` đã ở `src/cli/seed/seed-steps.ts` (`afterRequests` + `AFTER_EVERY_REQUEST`, L3); seed-rerun có số SPEC §9 / AC-13 (L3, L4);
   `openapi-presentation.http-spec.ts` = **499**; `NOT_IN_V5` vẫn có `demo.budget-reviews`. Sai ⟹ sửa tối thiểu, ghi lane. README `shared-demo-v5/README.md` §5.
4. `pnpm openapi:export && pnpm arch:routes && pnpm arch:graph`; `git diff --stat origin/dev -- openapi.json` chỉ gồm SPEC §6 (+ budget-lite). `src/modules/budgets/README.md`, `src/modules/identity-access/README.md`.
5. `docs/reviews/packages/budget-review-v2-2026-12-03/DOCS-CHANGES.md` (SPEC §12 + §10 theo code thật, gồm mô tả FE cần viết), `PROGRESS.md` (lane, hash, CI).
6. `be-quick-check` đủ; commit; **push `feat/budget-review-v2`** (chỉ bước này); `gh workflow run ci.yml --ref feat/budget-review-v2`; mọi job xanh (unit, integration, http, flows, gates, seed v5).
   Đỏ ⟹ sửa tối thiểu, ghi lỗi thuộc lane nào. Ghi báo cáo; điều phối Claude review rồi mở PR vào `dev` (Owner merge); sau merge: deploy + `seed:reset`.

## Risks and Mitigations

| Rủi ro                                                                             | Mức  | Giảm                                                                                                                                                             |
| ---------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L4 đổi nghĩa "duyệt" ⟹ suite dựng ngân sách qua route quyết định đỏ diện rộng      | Cao  | Helper `approvedBudget` + `issueVersions`; 14 suite `decideVersion` (SPEC §11); `rg "decideVersion\(\|budget-versions/.*/decision"`; CI flows + integration ở L4 |
| CP-1 trễ ⟹ L2–L4 chưa bắt đầu                                                      | Vừa  | L1 nhỏ, làm trước, chat điều phối tự merge ngay khi CI xanh (không chờ người)                                                                                    |
| Trigger/CHECK `budget_adjustments` khi chèn thẳng `APPROVED` kèm phiên bản tạo mới | Vừa  | L3-T3 chọn thứ tự tạo phiên bản trước hoặc PENDING→decide trong cùng tx; integration AC-9                                                                        |
| Xung đột neo đăng ký chung                                                         | Thấp | Neo riêng mỗi lane (cả dòng `import`); chỉ-thêm-dòng ⟹ giữ cả hai                                                                                                |
| Trần 400 dòng `test/support`                                                       | Cao  | File support `…-brv2.ts` do L1 tạo, mỗi lane một khối (§Neo)                                                                                                     |
| Đếm route `openapi-presentation.http-spec.ts`                                      | Cao  | Luật tự cộng (Global), sau ghép 499                                                                                                                              |
| Seed-rerun đếm số (bài học B2)                                                     | Cao  | L3 sửa số + đăng ký bước trong cùng lane; J chỉ kiểm                                                                                                             |
| Gate DI/module-graph với facade module mới                                         | Vừa  | L1 chạy `pnpm arch:check`, `pnpm test:gates` trước CP-1                                                                                                          |
| Gate audit (family động, số dòng callee)                                           | Vừa  | L3 sửa `source` family `BUDGET_ADJUSTMENT.`; hàm mới `BudgetFactsService` chỉ cuối class                                                                         |
| Deadlock ban hành nhiều CC ‖ _Chuyển_                                              | Thấp | Thứ tự khóa SPEC §3.5 + ca integration đồng thời                                                                                                                 |

## Open Questions

SPEC §15 Q-1…Q-8 — code theo **A**. Owner đổi: Q-1 B ⟹ bỏ L2-T2; Q-2 B ⟹ L3-T1 gỡ route + manifest; Q-4 B ⟹ L4-T2 không chặn Request (đổi lớn, hỏi lại); Q-5 B ⟹ L4-T3 thêm 2 phòng
năm sau; Q-7 B ⟹ `requestMismatchOf` kiểm cả bên kia. O-1…O-5 đã chốt (`coordinator/2026-12-03d/DECISIONS.md`): O-1 A ⟹ L2-T1; O-2 A ⟹ không đổi C; O-3 A ⟹ L2-T4 chỉ hàm; O-4 A ⟹ L3-T2;
O-5 B ⟹ không cổng seed thông báo quý. Luật SPEC tự chế: SPEC §3.6 (ST-1…ST-8).
