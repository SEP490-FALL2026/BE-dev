# PLAN 1.2 — OTP sang Redis (thực hiện SPEC 1.2)

> **Cho agent code:** làm tuần tự bằng `superpowers:executing-plans` + `superpowers:test-driven-development`; trước khi báo xong mỗi
> task: `superpowers:verification-before-completion`. Đánh dấu `- [ ]` khi xong. Không worktree, không agent con.

**Goal:** mã OTP sống ở Redis; DB chỉ giữ `audit_events` + `confirmation_uses`; 4 luồng dùng một service.

**Architecture:** port `ConfirmationCodeStore` ở `src/infrastructure/confirmation-code/` (Redis + Lua, Memory cho test);
`ConfirmationChallengeService` viết lại trên port; luồng hóa đơn chuyển sang service chung cùng lúc đổi FK; 2 migration.

**Tech:** NestJS 11, Prisma 7, ioredis 5.11, Jest. **Spec:** `docs/reviews/packages/otp-redis-2026-12-08/SPEC.md` (**SPEC 1.2**).
Nhánh `feat/otp-redis` từ `origin/dev` mới nhất.

## Global Constraints

- Luật giữ nguyên SPEC 5.1 (TTL 600 000 ms, 5 lần sai, cooldown 60 000 ms — đúng 60 s là được, 5 mã/giờ/đối tượng, 20 mã/giờ/tài
  khoản theo bucket và **chỉ trừ sau cooldown + 5/giờ**). Hash HMAC tiền tố `confirmation:v1:`, pepper `AUTH_THROTTLE_PEPPER`.
- Khóa `{REDIS_KEY_PREFIX}:otp:…` (SPEC 4.2), tiền tố qua `ARGV`; client OTP timeout 1 000 ms; Lua so thời gian bằng `now` truyền vào.
- `VERIFYING` 30 000 ms. Chỉ thay mã `PENDING`.
- Mã lỗi mới: `CONFIRMATION.CODE_IN_PROGRESS` (409), `PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS` (409). Redis sập ⟹ 503 `SERVICE_UNAVAILABLE` chung.
- Audit mới `CONFIRMATION.CODE_SUPERSEDED`, `CONFIRMATION.CODE_USED`; hóa đơn `auditResource = { 'PURCHASE_INVOICE', invoiceId }`.
- Purpose hóa đơn `PURCHASE_INVOICE_SIGN`, subject id hóa đơn, scope `SUBJECT`, bucket `purchase-invoice-signing-code`.
- `CONFIRMATION_CODE_STORE` = `redis` | `memory`; production chỉ `redis`; test mặc định `memory`.
- Mỗi `VD-n` của SPEC mục 6 ⟹ ≥ 1 test, tên bắt đầu `VD-n`.
- Module không import `ioredis`; file module chỉ dùng hậu tố gate `module-layout` cho phép.

## Review Focus

1. Hai yêu cầu ký đồng thời (VD-11) — integration trên Redis thật, `Promise.all`.
2. Tiến trình chết trước `settle` (VD-12) — gọi `verify` + commit, bỏ `settle`, đồng hồ +31 s.
3. Cooldown không đốt quota tài khoản (VD-3b).
4. `SUBJECT_MISMATCH` hóa đơn ⟹ `SIGNING_CODE_EXPIRED` (VD-15b).
5. Migration 2 trên DB có dữ liệu (VD-20, VD-20b).

---

### Task 1: Port, Memory store, bộ hợp đồng, cấu hình, 503

**Files:**

- Create `src/infrastructure/confirmation-code/confirmation-code-store.port.ts`, `memory-confirmation-code-store.ts` (+ `.spec.ts`), `confirmation-code-store.module.ts`
- Create `test/support/confirmation-code-store.contract.ts` (≤ 400 dòng; tách file nếu dài)
- Modify `src/infrastructure/redis/redis.config.ts` (+ spec): key `CONFIRMATION_CODE_STORE`; `usesRedis`/`withoutRedis` tính cả key này; production chỉ `redis`
- Modify `src/infrastructure/config/env-schema.ts` (+ `env-schema.spec.ts`, `env-matrix.spec.ts`), `.env.example`
- Modify `src/infrastructure/http/errors/service-unavailable.ts` (+ spec): `ConfirmationStoreUnavailableError` ⟹ 503

**Produces:**

```ts
// confirmation-code-store.port.ts (generic, không kiểu của module)
export type SupersedeScope = 'PURPOSE' | 'SUBJECT';
export interface CodeKey { organizationId: string; actorEmployeeId: string; purpose: string; subjectKey: string; scope: SupersedeScope }
export interface StoredCode extends CodeKey { challengeId: string; actorAppUserId: string; sentTo: string; codeHash: string;
  statementVersion: string; emailOutboxId: string; issuedAt: Date; expiresAt: Date }
export type LimitResult = { kind: 'ALLOWED' } | { kind: 'RATE_LIMITED'; retryAfterSeconds: number };
export type IssueResult = { kind: 'ISSUED'; supersededId: string | null } | { kind: 'RATE_LIMITED'; retryAfterSeconds: number };
export type VerifyResult =
  | { kind: 'EXPIRED' | 'LOCKED' | 'SUBJECT_MISMATCH' | 'STATEMENT_OUTDATED' | 'IN_PROGRESS' }
  | { kind: 'WRONG'; attemptsLeft: number; locked: boolean }
  | { kind: 'OK'; code: StoredCode; settleToken: string };
export interface ConfirmationCodeStore {
  checkLimits(key: CodeKey, now: Date): Promise<LimitResult>;
  issue(code: StoredCode, now: Date): Promise<IssueResult>;
  verify(input: { challengeId: string; organizationId: string; actorEmployeeId: string; purpose: string; subjectKey: string;
    statementVersion: string; currentStatementVersion: string; candidateHash: string; now: Date }): Promise<VerifyResult>;
  settle(challengeId: string, settleToken: string, committed: boolean, now: Date): Promise<void>;
  findOutboxId(challengeId: string): Promise<string | null>;
}
export class ConfirmationStoreUnavailableError extends Error {}
export const CONFIRMATION_CODE_STORE = Symbol('CONFIRMATION_CODE_STORE');
```

- [ ] **Step 1:** bộ hợp đồng phủ VD-2, VD-2b, VD-3, VD-4, VD-4b, VD-5, VD-6, VD-7/VD-8 (mức store), VD-13, VD-14, VD-15, VD-16,
  `IN_PROGRESS` trong 30 s, quá 30 s so lại, `settle(false)` ⟹ dùng lại được, `settle(true)` ⟹ `EXPIRED`, `findOutboxId`.
- [ ] **Step 2:** `pnpm jest src/infrastructure/confirmation-code/memory-confirmation-code-store.spec.ts` ⟹ FAIL.
- [ ] **Step 3:** cài Memory store (`Map` cấp module dùng chung tiến trình, khóa có tiền tố, `resetForTests()` — C-14; thời gian từ `now`), thứ tự kiểm SPEC 4.4 bước 3; cấu hình + 503 (VD-23).
- [ ] **Step 4:** PASS; kiểm nhanh; commit `feat(infra): confirmation code store port with an in-memory store`.

### Task 2: Redis store (Lua)

**Files:** Create `src/infrastructure/confirmation-code/redis-confirmation-code-store.ts`, `confirmation-code-store.lua.ts`
(`issue`, `verify`, `settle`, `checkLimits` đọc), spec Redis cạnh file (dùng `test/support/redis-harness.ts`, `redisTestSettings`,
`unreachableRedisSettings`); module chọn store theo config.

- [ ] **Step 1:** spec Redis = bộ hợp đồng + VD-11 (2 `verify` đồng thời ⟹ đúng một `OK`) + Redis không truy cập được ⟹ mọi hàm ném
  `ConfirmationStoreUnavailableError` trong ≤ 1 500 ms.
- [ ] **Step 2:** cài: client `createFailFastRedisClient(settings, 'confirmation-code', { lazyConnect: true, commandTimeoutMs: 1000 })` không `keyPrefix`; store cài `OnApplicationBootstrap` (`connectQuietly`) + `OnApplicationShutdown` (`quit`) như `FallbackThrottlerStorage` (C-13); (tự ghép, tiền tố qua `ARGV`), `commandTimeout` 1 000 ms, mỗi thao tác một
  `EVALSHA` (nạp lại khi `NOSCRIPT`); member ZSET = `challengeId`; TTL bằng `PEXPIRE` tương đối có đệm 60 000 ms.
- [ ] **Step 3:** chạy local theo D-7: `docker run -d --name otp-redis-test -p 56379:6379 redis:8-alpine` rồi
  `pnpm jest <spec Redis>`; xong `docker rm -f otp-redis-test`.
- [ ] **Step 4:** kiểm nhanh; commit `feat(infra): redis confirmation code store with lua scripts`.

### Task 3: Migration 1 + service chung + 3 luồng ngân sách + seed đọc mã ngân sách

**Files:**

- `prisma/migrations/20261231000100_confirmation_uses/migration.sql` (SPEC 4.5), model `ConfirmationUse` trong `prisma/models/identity-access.prisma`; `test/gates/architecture-boundaries.gate-spec.ts` (map model ⟹ `identity-access`)
- `src/infrastructure/database/database-role-judgement.ts` (+ spec): thêm `confirmation_uses: ['INSERT','SELECT']`
- `identity-access/confirmation/confirmation-challenge.service.ts`, `confirmation-challenge.repo.ts` (chỉ `confirmation_uses`), `confirmation-code.policy.ts`, `public/confirmation-challenges.api.ts` (+`settle`, `wasUsed`), `public/confirmation.types.ts`, `public/confirmation.errors.ts`, `public/confirmation.http-errors.ts` (+ `CODE_IN_PROGRESS`), `identity-access-confirmation-facade.module.ts`, `public/local-demo-confirmation-challenge.api.ts`, `identity-access-local-seed-facade.module.ts`, `src/modules/identity-access/README.md`
- `budgets/review/budget-review-signature.service.ts`, `budgets/adjustment/budget-transfer-confirmation.service.ts`, `budgets/adjustment/budget-adjustment-create.service.ts`, `budgets/version/issuance/version-issuance.service.ts` (+ các `.spec.ts`)
- `audit/action-catalog/*` (2 hành động), `src/app/messages/*` (vi/en `CONFIRMATION.CODE_IN_PROGRESS`), `test/support/openapi-example-route-codes-{budgets,brv2}.ts`
- Test cũ đọc `confirmation_challenges`: `test/support/confirmation-challenge.ts`, integration `budget-transfer`, `budget-review-signature`, `budget-adjustment-decision`, `budget-version-issuance`, `confirmation-challenge` (test trigger cũ ⟹ test trigger `confirmation_uses`, VD-21)

**Consumes:** Task 1–2. **Produces:** `ConfirmationChallengesApi.settle(challengeId: string, settleToken: string, committed: boolean): Promise<void>`,
`wasUsed(tx: DbTx, challengeId: string, purpose: string, subjectKey: string): Promise<boolean>`; OK outcome thêm `sentTo`, `settleToken`;
`IssueConfirmationInput` thêm `supersedeScope`, `accountBucket`, `mail`, `auditResource?`.

- [ ] **Step 1:** test: VD-1 (phần ngân sách), VD-3b, VD-6, VD-9, VD-10, VD-11 (ngân sách), VD-12, VD-15, VD-16, VD-16b, VD-18, VD-19,
  VD-19b (ngân sách), VD-21, VD-22 (phần kỳ rà soát), VD-22b (`test/integration/installation/seed*.integration-spec.ts` xanh với store `memory`); ≥ 1 integration mỗi luồng ngân sách với `CONFIRMATION_CODE_STORE: 'redis'`.
- [ ] **Step 2:** FAIL. **Step 3:** cài theo SPEC 4.3/4.4/4.7; `settleToken` ngoài closure + `finally` ở 3 file chứa `runner.run`.
- [ ] **Step 4:** PASS; commit message liệt kê **mọi kiểm cũ** (`confirmationRefusalOf`, `enforceLimits` + thứ tự quota, `NO_LOGIN_EMAIL`,
  khóa advisory ⟹ Lua, mẫu trả `WRONG` ra khỏi tx) và chỗ giữ chúng.
- [ ] **Step 5:** kiểm nhanh; commit `feat(identity-access): confirmation codes live in the code store, uses kept in confirmation_uses`.

### Task 4: Hóa đơn dùng service chung + Migration 2 + dọn 2 bảng

**Files:**

- `requests/purchase-invoice/signing/purchase-invoice-signing.service.ts`, `purchase-invoice-verify-signing.service.ts`, `purchase-invoice-signing.repo.ts` (bỏ phần challenge), `signing-code.policy.ts` (bỏ phần trùng), `confirmation/purchase-invoice-confirmation.service.ts`, `purchase-invoice.errors.ts`, `purchase-invoice.http-errors.ts`, `purchase-invoice-decisions.controller.ts`, `requests/public/local-demo-signing-challenge.api.ts`, `requests-local-seed-facade.module.ts`, `installation/public/demo-accounts.api.ts`, `cli/seed/seed-run.ts`
- `prisma/migrations/20261231000200_drop_otp_tables/migration.sql`; bỏ model `ConfirmationChallenge`, `PurchaseInvoiceSigningChallenge`, quan hệ `PurchaseInvoice.signingChallenges`; `PurchaseInvoiceDecisionRecord.signingChallenge` ⟹ `ConfirmationUse`
- `database-role-judgement.ts` (+ spec): bỏ 2 dòng cũ; `test/gates/architecture-boundaries.gate-spec.ts`, `test/gates/module-graph.gate-spec.ts` (provider facade seed)
- `src/app/messages/requests-spend.messages.ts` (`SIGNING_CODE_IN_PROGRESS`), `test/support/openapi-example-route-codes-purchase-invoice.ts`, `test/support/purchase-invoice-signing.ts`, integration `purchase-invoice-signing`, `purchase-invoice-confirmation-b9.service.spec.ts` (audit nay `CONFIRMATION.CODE_REJECTED` gắn `PURCHASE_INVOICE`), `test/flows/purchase-invoice.flow-spec.ts`

- [ ] **Step 1:** test: VD-1 (hóa đơn), VD-2…VD-5, VD-7, VD-8, VD-11 (hóa đơn), VD-13, VD-14, VD-15b, VD-17, VD-19b (hóa đơn), VD-19c,
  VD-20, VD-20b (theo mẫu `test/integration/catalog/application-group-required-migration.integration-spec.ts`), VD-22 (hóa đơn); ≥ 1
  integration luồng hóa đơn với store `redis`; map lỗi đủ SPEC 4.7.
- [ ] **Step 2:** FAIL. **Step 3:** cài; migration 2 viết tay theo SPEC 4.5 (có `RAISE EXCEPTION`).
- [ ] **Step 4:** PASS; `rg -n "confirmation_challenges|purchase_invoice_signing_challenges|ConfirmationChallenge\b|PurchaseInvoiceSigningChallenge" src test scripts`
  chỉ còn trong migration cũ; commit message liệt kê kiểm cũ (`NOT_FOUND`, `NOT_SUBMITTED`, `SAME_PERSON`, `SIGNING_CODE_REQUIRED`,
  `STATEMENT_NOT_ACCEPTED`, `SIGNER_EMAIL_MISSING`, `checkChallengeState`, `isConsumedChallengeForInvoice`).
- [ ] **Step 5:** kiểm nhanh; commit `refactor(requests): purchase invoice signing uses the shared confirmation codes; drop the code tables`.

### Task 5: Hoàn tất

- [ ] `pnpm openapi:export`, commit `openapi.json` (2 mã 409; 503 chung; không mã nội bộ).
- [ ] Tài liệu BE: `docs/decisions/0020-redis-bullmq-outbox-relay-and-rate-limit.md` (mục OTP), `docs/rules/security-jobs.md`,
  `docs/guides/runtime-details.md`, `.env.example`.
- [ ] Chạy 17 `MUT-n` (SPEC mục 7) ⟹ `MUTATION.md` (Lua chạy với Redis local theo D-7).
- [ ] Push `feat/otp-redis`; `gh workflow run ci.yml --ref feat/otp-redis`; nightly `gh workflow run nightly.yml -f ref=<SHA 40 ký tự>`;
  ghi link + kết quả từng job vào `PROGRESS.md`.
