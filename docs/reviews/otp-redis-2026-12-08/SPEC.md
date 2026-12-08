# SPEC 1.2 — Mã xác nhận qua email (OTP) chuyển sang Redis, DB giữ dấu vết và chốt chặn

- Phiên bản: **SPEC 1.2** (08/12/2026). Nền: `origin/dev` `eb0f61cb4` (= code `main` `41e7196fe` + seed).
- 1.1 sửa theo review độc lập (`REVIEW-SPEC-1.0.md`): vị trí file, thứ tự quota, đồng hồ/TTL Lua, tiền tố khóa, migration hai bước,
  quyền DB role, audit hóa đơn, mã lỗi, danh sách file. Owner chốt thêm `D-5`…`D-7`.
- 1.2: điều phối tự review vòng 2 (mô phỏng VD trên code người gọi thật): kiểm `confirmation_uses` trước Lua, vòng đời client Redis, tên FK, chấp nhận thêm 2 ca.
- Người code: Neon (`PROMPT-NEON.md` 1.2). Review: điều phối. Owner duyệt trước khi giao.

## 1. Mục tiêu

GVHD nhận xét: hệ thống đã có Redis nhưng lưu OTP (sống 10 phút) trong **2 bảng PostgreSQL** (`confirmation_challenges`,
`purchase_invoice_signing_challenges`). Cách thông dụng: **dữ liệu tạm có hạn sống ở Redis, dữ liệu phải chứng minh ở DB**.

Sau gói này:

1. Mã đang sống (hash, số lần sai, trạng thái, hạn), cooldown 60 giây, đếm 5 mã/giờ/đối tượng **ở Redis**.
2. DB **không còn bảng OTP**. DB giữ sự kiện trong `audit_events` (gửi mã, nhập sai, khóa, bị thay, đã dùng) và bảng
   `confirmation_uses` (mỗi lần ký thành công một dòng, PK `challenge_id`) làm **chốt chặn cuối**: một mã không bao giờ dùng hai lần.
3. Bốn luồng dùng **một** service: ký hóa đơn mua, ký rà soát ngân sách quý, *Chuyển* ngân sách, ban hành phiên bản ngân sách.
4. **Luật OTP giữ nguyên** (mục 5.1). FE chỉ thêm 2 mã 409 (mục 5.3).

## 2. Quyết định

### 2.1. Owner chốt (08/12/2026)

| Mã | Câu hỏi | Owner chọn |
| --- | --- | --- |
| `D-1` | Dấu vết và chốt chặn | Sự kiện ở `audit_events` + bảng `confirmation_uses` (PK `challenge_id`) ghi trong cùng transaction lúc ký |
| `D-2` | Redis sập | **Chặn**, trả 503; không lùi về DB. Bộ nhớ trong chỉ cho test |
| `D-3` | 2 bảng cũ | Chuyển các lần ký thành công cũ sang `confirmation_uses`, rồi **xóa 2 bảng** |
| `D-4` | Phạm vi | **Một service chung** cho cả 4 luồng |
| `D-5` | Mã 503 | Dùng **503 chung `SERVICE_UNAVAILABLE`** có sẵn (`src/infrastructure/http/errors/service-unavailable.ts`), không thêm mã 503 riêng |
| `D-6` | Audit OTP hóa đơn | **Vẫn gắn vào hóa đơn**: `resourceType = 'PURCHASE_INVOICE'`, `resourceId` = id hóa đơn (như cũ); tên hành động đổi sang `CONFIRMATION.*` |
| `D-7` | Kiểm Lua | Ngoại lệ riêng gói này: coder được chạy **một** container `redis:8-alpine` cổng `56379` (không Postgres) để chạy spec Redis của store và đột biến Lua trên máy |

### 2.2. Điều phối chọn (Owner xem, sửa được)

| Mã | Chọn | Lý do |
| --- | --- | --- |
| `C-1` | `supersedeScope`: ngân sách `PURPOSE` (mọi mã cùng mục đích của người đó), hóa đơn `SUBJECT` (chỉ mã của đúng hóa đơn đó) | Như cũ |
| `C-2` | `mail`: `{ kind: 'GENERIC', title, lines }` (mẫu `CONFIRMATION_CODE`) hoặc `{ kind: 'CUSTOM', enqueue(tx, { recipient, code, expiresAt }) }`; hóa đơn dùng `CUSTOM` gọi `PurchaseInvoiceSigningMailService` (mẫu `PURCHASE_INVOICE_SIGNING_CODE`) | Thư như cũ |
| `C-3` | Quota 20/giờ/tài khoản giữ trên `AccountRateLimiter`, tham số `accountBucket`: ngân sách `confirmation-code`, hóa đơn `purchase-invoice-signing-code`; **chỉ trừ quota sau khi cooldown và 5/giờ đã qua** | Như cũ, kể cả thứ tự (review R-3 trong code cũ) |
| `C-4` | Mã đúng ⟹ `VERIFYING` tối đa **30 000 ms**; gửi lại trong khoảng đó ⟹ 409 `CODE_IN_PROGRESS`; quá 30 s chưa chốt ⟹ coi như `PENDING` | Chống bấm "Ký" hai lần; không kẹt |
| `C-5` | Người gọi giữ `settleToken` **ngoài** closure `runner.run`, gọi `settle(challengeId, token, committed)` trong `finally`; commit ⟹ xóa mã; rollback/không rõ ⟹ `PENDING`. Lỗi `settle` chỉ log | Không có hook after-commit; đúng đắn đã có C-4 + PK |
| `C-6` | Mọi luồng dùng `CONFIRMATION.CODE_SENT`, `CONFIRMATION.CODE_REJECTED` (`outcome` `INVALID`/`LOCKED`), thêm `CONFIRMATION.CODE_SUPERSEDED`, `CONFIRMATION.CODE_USED`. Hành động cũ `PURCHASE_INVOICE.SIGNING_CODE_SENT/REJECTED` thôi ghi mới, giữ trong danh mục | Một bộ sự kiện |
| `C-7` | Mã đang chờ lúc deploy bị mất; người dùng xin lại | Mã sống 10 phút |
| `C-8` | Không ghi sự kiện "hết hạn" (suy từ `CODE_SENT` không có kết thúc) | Không cần job |
| `C-9` | Cấu hình `CONFIRMATION_CODE_STORE` = `redis` \| `memory`. Production chỉ `redis` ⟹ production **luôn** cần Redis (đổi so với nay: trước đây `RATE_LIMIT_STORE=memory` + `BACKGROUND_JOBS_TRANSPORT=poll` cho chạy không Redis). `NODE_ENV=test` mặc định `memory`; còn lại mặc định `redis`. Seed/demo **bắt buộc** `redis` (CLI seed và API là hai tiến trình, cùng `REDIS_HOST` + `REDIS_KEY_PREFIX`) | D-2 |
| `C-10` | Chỉ thay mã cũ đang `PENDING`. Mã `LOCKED` và `VERIFYING` giữ nguyên tới hết hạn (con trỏ `cur` vẫn chuyển sang mã mới) | Như cũ: `supersedeOpen` chỉ đóng mã chưa dùng, chưa thay, chưa khóa |
| `C-11` | FK `purchase_invoice_decision_records.signing_challenge_id` ⟹ `confirmation_uses(challenge_id)`, giữ quan hệ Prisma (chéo module, **không** repo nào `select`/`include` qua quan hệ này). Module `requests` hỏi "mã đã dùng chưa" qua `ConfirmationChallengesApi.wasUsed` | Giữ toàn vẹn; đúng luật module |
| `C-12` | Tên migration: `20261231000100_confirmation_uses` (tạo bảng), `20261231000200_drop_otp_tables` (chép dữ liệu, trỏ lại FK, xóa trigger/function/2 bảng) | Phải đứng sau migration mới nhất `20261230000100_…` |
| `C-14` | `MemoryConfirmationCodeStore` giữ trạng thái **dùng chung cho cả tiến trình** (một `Map` cấp module, khóa có tiền tố `REDIS_KEY_PREFIX`), không theo từng instance; có hàm `resetForTests()` | Seed trong test (`test/support/flows/flow-template.ts:86-142`, `test/integration/installation/seed*.integration-spec.ts`) chạy API (`createHttpTestApp`) và `SeedGraphModule` là **hai** app context trong một tiến trình: seed đọc mã qua `findOutboxId` của context kia |
| `C-13` | Client Redis của store: `createFailFastRedisClient(..., { lazyConnect: true, commandTimeoutMs: 1000 })`, store cài `OnApplicationBootstrap` (`connectQuietly`) và `OnApplicationShutdown` (`quit`) như `FallbackThrottlerStorage`; **không** đưa vào readiness health (Redis sập chỉ làm OTP trả 503) | Theo mẫu repo |

## 3. Hiện trạng (đã đối chiếu `origin/dev` `eb0f61cb4`)

- Service chung `src/modules/identity-access/confirmation/confirmation-challenge.service.ts`: `issue(tx)` — `enforceLimits` (khóa
  advisory, cooldown + 5/giờ đếm dòng DB, **rồi** `rateLimiter.consume` — dòng 137-162), `supersedeOpen(actor, purpose)`, thư
  `CONFIRMATION_CODE`, tạo dòng, audit `CONFIRMATION.CODE_SENT` (`resourceType = 'CONFIRMATION_CHALLENGE'`); `verify(tx)` —
  `SELECT … FOR UPDATE`, `confirmationRefusalOf` (policy 71-85), sai ⟹ `countWrongAttempt` trả `WRONG` (người gọi commit rồi ném
  `refusalOf`), đúng ⟹ `markConsumed`.
- Người gọi: `budgets/review/budget-review-signature.service.ts` (chứa `runner.run`), `budgets/version/issuance/version-issuance.service.ts`
  (chứa `runner.run`), *Chuyển*: `budgets/adjustment/budget-transfer-confirmation.service.ts` (bọc issue/verify) + **`budget-adjustment-create.service.ts:46-58`** (chứa `runner.run`).
- Hóa đơn riêng `requests/purchase-invoice/signing/*` + `confirmation/purchase-invoice-confirmation.service.ts`: khóa dòng, `NOT_FOUND`/
  `NOT_SUBMITTED`/`SAME_PERSON` trước khi xin mã; `enforceInvoiceRateLimits` rồi `consume` (59-71); `SIGNER_EMAIL_MISSING` ⟹
  `SIGNING_CODE_EXPIRED`; audit `PURCHASE_INVOICE.SIGNING_CODE_*` với `resourceType 'PURCHASE_INVOICE'`, `resourceId` = id hóa đơn;
  `recordConfirmedDecision` ghi `signingChallengeId`, `verifiedVia 'EMAIL_OTP'`, `verifiedEmail = sentTo` **đầy đủ**; HTTP
  `SIGNING_CODE_*` 422, `SIGNING_CODE_RATE_LIMITED` 429 (`purchase-invoice.http-errors.ts:34-38`).
- FK `purchase_invoice_decision_records.signing_challenge_id` ⟹ `purchase_invoice_signing_challenges` (`…invoice_signing_records/migration.sql:124`);
  trigger cấm xóa 2 bảng (`…brv2_confirmation_challenges/migration.sql:38-97`, `…invoice_signing_records/migration.sql:136-193`).
- Quyền DB role: `src/infrastructure/database/database-role-judgement.ts:54-56` liệt kê 2 bảng với `INSERT, SELECT, UPDATE`.
- Seed: CLI gọi API đang chạy để xin mã, đọc `outboxId` qua `findOutboxId` rồi giải mã payload thư (`cli/seed/seed-run.ts:244-256,311`,
  `installation/public/demo-accounts.api.ts:69-85`, `notifications/public/local-demo-outbox-reader.api.ts`). Payload thư mã hóa, xóa sau khi gửi.
- Redis: `src/infrastructure/redis/*` (`createFailFastRedisClient` gắn `keyPrefix` ở client); luật `no-redis-in-modules`
  (`.dependency-cruiser.cjs:33-43`): **module không được import `ioredis`**. Gate `module-layout` chỉ nhận hậu tố cố định
  (`test/gates/module-layout.gate-spec.ts:28-63`). Test Redis: `test/support/redis-harness.ts`; CI có Redis ở `integration`, `integration-inband`.
- 503 chung: `src/infrastructure/http/errors/service-unavailable.ts` (`TransientDatabaseError`, `ObjectStorageUnavailableError`).

## 4. Thiết kế

### 4.1. Vị trí code

- **Hạ tầng** `src/infrastructure/confirmation-code/` (không import module nào — luật `infrastructure-knows-no-module`):
  `confirmation-code-store.port.ts` (interface, kiểu generic, `ConfirmationStoreUnavailableError`, token DI),
  `redis-confirmation-code-store.ts` + `confirmation-code-store.lua.ts` (3 script), `memory-confirmation-code-store.ts`,
  `confirmation-code-store.module.ts` (chọn theo `CONFIRMATION_CODE_STORE`). Tên file theo quy ước của `src/infrastructure/` hiện có.
- **Bộ test hợp đồng** `test/support/confirmation-code-store.contract.ts` (`describeConfirmationCodeStoreContract(name, factory)`),
  chạy cho Memory (unit, cạnh file) và Redis (spec Redis, cạnh file hoặc `test/integration/platform/`).
- **Module** `identity-access/confirmation/*` dùng port qua DI; không import `ioredis`.
- `ConfirmationStoreUnavailableError` thêm vào `toUnavailableApiException` ⟹ 503 `SERVICE_UNAVAILABLE` (D-5).

### 4.2. Khóa Redis

Store dùng client **không** có `keyPrefix` (hoặc tự ghép): mọi khóa = `{REDIS_KEY_PREFIX}:otp:…`, tiền tố truyền vào Lua qua
`ARGV` để Lua tự dựng khóa phụ (ioredis chỉ gắn `keyPrefix` cho `KEYS`, không cho khóa dựng trong script). Command timeout riêng
**1 000 ms** (không dùng 150 ms của throttler). Lệnh timeout mà Lua đã chạy ⟹ chấp nhận (mục 4.6).

| Khóa | Kiểu | Nội dung | Hạn |
| --- | --- | --- | --- |
| `otp:ch:{challengeId}` | HASH | `org`, `purpose`, `subject`, `actorEmp`, `actorUser`, `sentTo` (đầy đủ), `codeHash`, `stmtVer`, `outboxId`, `attempts`, `state` (`PENDING`\|`VERIFYING`\|`LOCKED`), `verifyToken`, `verifyingUntil`, `issuedAt`, `expiresAt` (ms) | `PEXPIRE (expiresAt − now) + 60 000` |
| `otp:cur:{org}:{actorEmp}:{purpose}` (PURPOSE) / `…:{purpose}:{subject}` (SUBJECT) | STRING | `challengeId` mới nhất | như `ch` |
| `otp:hr:{org}:{actorEmp}:{purpose}:{subject}` | ZSET | member = `challengeId`, score = `issuedAt` (ms) | `PEXPIRE 3 600 000 + 60 000` |

- **Hạn và cooldown tính bằng `now` truyền vào Lua** (so `expiresAt <= now`, `verifyingUntil > now`, cooldown từ phần tử mới nhất
  của ZSET), **không** dựa vào việc Redis xóa khóa; TTL Redis chỉ để dọn rác (có đệm). Nhờ vậy test dùng đồng hồ giả được.
- Cooldown: chặn khi `newest + 60 000 > now` (đúng 60 s là **được** xin — như `resendWaitSeconds`).
- Mã chỉ lưu hash (HMAC, pepper `AUTH_THROTTLE_PEPPER`, tiền tố `confirmation:v1:`). Redis giữ email đầy đủ 10 phút (AOF bật) — như DB cũ.

### 4.3. Xin mã — `issue(tx, input)`

Input thêm: `supersedeScope`, `accountBucket`, `mail` (C-2), `auditResource?: { type: string; id: string }` (mặc định
`{ 'CONFIRMATION_CHALLENGE', challengeId }`; hóa đơn truyền `{ 'PURCHASE_INVOICE', invoiceId }` — D-6).

1. Người gọi đã kiểm nghiệp vụ, giữ khóa của mình (như cũ).
2. `store.checkLimits(key, now)` (**chỉ đọc**): cooldown / 5 mã/giờ ⟹ `RATE_LIMITED` + `retryAfterSeconds` (công thức `resendWaitSeconds`).
3. `accountRateLimiter.consume({ bucket: accountBucket, limit: 20, windowMs: 3 600 000 })` ⟹ hết ⟹ `RATE_LIMITED` (C-3: sau bước 2).
4. Email đăng nhập; không có ⟹ `NO_LOGIN_EMAIL` (hóa đơn: `SIGNING_CODE_EXPIRED` + `SIGNER_EMAIL_MISSING` như cũ).
5. Sinh `challengeId`, mã, `expiresAt = now + 600 000`; enqueue thư **trong `tx`** ⟹ `outboxId`.
6. **Lua `issue`** (nguyên tử): kiểm lại cooldown + 5/giờ (chặn đua giữa bước 2 và 6) ⟹ `RATE_LIMITED`; đọc `cur`: mã cũ `PENDING`
   ⟹ xóa hash, trả `supersededId`; `LOCKED`/`VERIFYING` ⟹ để nguyên (C-10); ghi hash mới, `cur`, ZSET.
7. Audit trong `tx`: `CONFIRMATION.CODE_SUPERSEDED` (nếu có), `CONFIRMATION.CODE_SENT` (payload như cũ: `purpose`, `subjectKey`,
   `statementVersion`, `expiresAt`, `sentToMasked`), `resource` theo `auditResource`.
8. Trả `IssuedConfirmation` như cũ.

### 4.4. Ký — `verify(tx, input)` rồi `settle`

1. `statementAccepted !== true` ⟹ `STATEMENT_NOT_ACCEPTED` (trước mọi thứ; hóa đơn: rồi `SIGNING_CODE_REQUIRED` như cũ).
2. **Trong `tx`, trước Lua:** `confirmation_uses` đã có `challengeId` ⟹ gọi `store.settle(…, committed=true)` (dọn Redis) rồi ném
   `CODE_EXPIRED`. Nhờ vậy yêu cầu thứ hai chờ khóa dòng của yêu cầu đầu nhận `CODE_EXPIRED` (như cũ), không nhận nhầm `IN_PROGRESS`.
3. TS tính `candidateHash`. **Lua `verify`** theo đúng thứ tự `confirmationRefusalOf`: không có hash / khác `org` / `actorEmp` /
   `purpose` / `expiresAt <= now` ⟹ `EXPIRED`; `LOCKED` ⟹ `LOCKED`; khác `subject` ⟹ `SUBJECT_MISMATCH`; `stmtVer` khác bản gửi lên
   hoặc khác bản hiện hành ⟹ `STATEMENT_OUTDATED`; `VERIFYING` và `verifyingUntil > now` ⟹ `IN_PROGRESS`; hash khác ⟹
   `attempts += 1` (đủ 5 ⟹ `LOCKED`) trả `WRONG` + `attemptsLeft`; hash đúng ⟹ `VERIFYING`, `verifyToken` mới,
   `verifyingUntil = now + 30 000`, trả `OK`.
4. `WRONG` ⟹ audit `CONFIRMATION.CODE_REJECTED` (`outcome`, `attemptsLeft`) trong `tx`, trả `WRONG` như cũ. Lần sai đã đếm ở Redis.
5. `OK` ⟹ `INSERT confirmation_uses` trong `tx`; trùng PK (đua hiếm sau bước 2) ⟹ `store.settle(…, committed=true)` rồi ném `CODE_EXPIRED`; audit
   `CONFIRMATION.CODE_USED`; trả `{ kind:'OK', challengeId, verifiedEmail (masked), sentTo (đầy đủ), statementVersion, settleToken }`.
6. Người gọi: `let settle` khai **ngoài** closure; `finally` sau `runner.run`: commit xong ⟹ `settle(true)`; mọi lỗi (kể cả
   `TransientDatabaseError` lúc COMMIT, kết quả không rõ) ⟹ `settle(false)` — an toàn vì PK `confirmation_uses` chặn dùng lại.
   `settle(true)`: xóa `ch`, xóa `cur` nếu còn trỏ tới mã này. `settle(false)`: nếu `verifyToken` khớp ⟹ `PENDING`.

Thêm vào `ConfirmationChallengesApi`: `settle(challengeId, settleToken, committed)`, `wasUsed(tx, challengeId, purpose, subjectKey): Promise<boolean>`.

### 4.5. `confirmation_uses` và 2 migration

```sql
CREATE TABLE confirmation_uses (
  challenge_id uuid PRIMARY KEY, organization_id uuid NOT NULL, purpose text NOT NULL, subject_key text NOT NULL,
  actor_employee_id uuid NOT NULL, actor_app_user_id uuid NOT NULL, sent_to_masked text NOT NULL,
  email_outbox_id uuid NOT NULL, statement_version text NOT NULL,
  issued_at timestamptz(3) NOT NULL, used_at timestamptz(3) NOT NULL
);
-- trigger chỉ-thêm: cấm UPDATE, DELETE, TRUNCATE (mẫu guard của confirmation_challenges)
-- index (actor_employee_id, used_at DESC), (organization_id, purpose, subject_key)
```

**Migration 1 `20261231000100_confirmation_uses`** (cùng task với service chung): tạo bảng, trigger, function guard, index.

**Migration 2 `20261231000200_drop_otp_tables`** (cùng task với việc chuyển luồng hóa đơn — FK phải đổi cùng lúc code hóa đơn đổi):

1. Mọi `INSERT` bên dưới dùng `ON CONFLICT (challenge_id) DO NOTHING`.
2. Chép `confirmation_challenges` có `consumed_at IS NOT NULL` (`sent_to` ⟹ mask SQL đúng `maskEmail`: không có `@` hoặc `@` ở đầu ⟹
   `***`; phần trước `@` dài ≤ 2 ⟹ 1 ký tự, ngược lại 2 ký tự; + `***` + `@domain`; `created_at` ⟹ `issued_at`, `consumed_at` ⟹ `used_at`).
3. Chép `purchase_invoice_signing_challenges` có `consumed_at IS NOT NULL`, `purpose = 'PURCHASE_INVOICE_SIGN'`, `subject_key = purchase_invoice_id::text`.
4. Kiểm: mọi `purchase_invoice_decision_records.signing_challenge_id` khác NULL có dòng ở `confirmation_uses` ⟹ thiếu ⟹ `RAISE EXCEPTION`.
5. Bỏ FK cũ, thêm FK **cùng tên** `purchase_invoice_decision_records_signing_challenge_id_fkey` ⟹ `confirmation_uses(challenge_id)`
   `ON DELETE RESTRICT ON UPDATE CASCADE` (tên và hành vi Prisma tự sinh, để CI không báo lệch). Prisma: `ConfirmationUse` có trường
   ngược `purchaseInvoiceDecisionRecords PurchaseInvoiceDecisionRecord[]` (định nghĩa chéo module được phép; truy cập qua quan hệ thì không).
6. `DROP TRIGGER`, `DROP FUNCTION confirmation_challenges_guard()`, `pi_signing_challenges_guard()`, `DROP TABLE` 2 bảng.

- SQL viết tay khớp Prisma schema; CI job `quality` kiểm drift + chạy trên DB rỗng.
- Quyền: `database-role-judgement.ts` thêm `confirmation_uses: ['INSERT', 'SELECT']`, bỏ 2 dòng cũ. **Không** `GRANT` trong migration;
  deploy chạy `ops:db-roles` (Owner, mục 10).

### 4.6. Chấp nhận (ghi để không ai "sửa")

- Transaction người gọi rollback sau Lua `issue`: Redis còn mã không ai nhận thư (hết hạn sau 10 phút), mã `PENDING` cũ đã bị thay,
  ZSET/cooldown đã đếm (có thể phải chờ 60 s dù không nhận thư).
- Lệnh Redis timeout mà Lua đã chạy: trạng thái Redis đã đổi, người dùng nhận 503 và thử lại.
- `WRONG` đếm ở Redis; nếu ghi audit `CODE_REJECTED` lỗi thì mất dòng audit đó (số lần sai vẫn đúng).
- Hai lần bấm "xin mã" gần như cùng lúc: cả hai qua `checkLimits` và trừ quota, Lua chỉ nhận một (lần kia 429, thư rollback) ⟹
  mất 1 lượt quota.
- `confirmation_uses` không có FK tới `organizations` nên `test/support/reset-installation.ts` không xóa nó (như bảng cũ); test dùng id riêng.

### 4.7. Đổi ở người gọi

- 3 luồng ngân sách: truyền `supersedeScope: 'PURPOSE'`, `accountBucket: 'confirmation-code'`, `mail: GENERIC`; giữ `settleToken` ngoài
  closure + `finally` ở `budget-review-signature.service.ts`, `version-issuance.service.ts`, `budget-adjustment-create.service.ts`.
- Hóa đơn: purpose `PURCHASE_INVOICE_SIGN`, subject id hóa đơn, `SUBJECT`, bucket `purchase-invoice-signing-code`, `CUSTOM`,
  `auditResource PURCHASE_INVOICE`. Map lỗi: `CODE_EXPIRED` và `SUBJECT_MISMATCH` ⟹ `SIGNING_CODE_EXPIRED`; `CODE_LOCKED` ⟹
  `SIGNING_CODE_LOCKED`; `WRONG` ⟹ `SIGNING_CODE_INVALID`/`SIGNING_CODE_LOCKED`; `RATE_LIMITED` ⟹ `SIGNING_CODE_RATE_LIMITED`;
  `IN_PROGRESS` ⟹ `SIGNING_CODE_IN_PROGRESS`; `STATEMENT_*` giữ; `NO_LOGIN_EMAIL` ⟹ `SIGNING_CODE_EXPIRED` + `SIGNER_EMAIL_MISSING`.
  `isConsumedChallengeForInvoice` ⟹ `wasUsed(...)`. `verifiedEmail` của quyết định = `sentTo` đầy đủ như cũ.
- Seed/demo: `findOutboxId` đọc từ store.

## 5. Hành vi đúng

### 5.1. Không đổi

TTL 10 phút; 5 lần sai thì khóa; xin lại sau 60 giây (đúng 60 s là được); 5 mã/giờ/đối tượng; 20 mã/giờ/tài khoản theo bucket và **chỉ
trừ khi cooldown + 5/giờ đã qua**; mã 6 số; hash; thứ tự `confirmationRefusalOf`; thứ tự kiểm nghiệp vụ của từng người gọi; route,
body, response; mã lỗi đang có; nội dung thư; mã sai được tính dù nghiệp vụ rollback; mã `LOCKED` không bị thay; audit hóa đơn gắn vào hóa đơn.

### 5.2. Đổi

- Mã sống ở Redis; 2 bảng OTP bị xóa; có `confirmation_uses`; audit thêm 2 hành động; audit hóa đơn đổi tên hành động sang `CONFIRMATION.*`.
- Ký lần hai khi lần một đang xử lý ⟹ 409 (5.3) (trước: chờ khóa dòng rồi `CODE_EXPIRED`).
- Redis không truy cập được ⟹ 503 `SERVICE_UNAVAILABLE`.
- **Production luôn cần Redis** (C-9).
- Hóa đơn, ca biên: mã **đã khóa** của H1 đem ký H2 ⟹ `SIGNING_CODE_LOCKED` (trước `SIGNING_CODE_EXPIRED`). Cả hai đều từ chối.

### 5.3. Mã lỗi mới (FE)

| Luồng | Tình huống | HTTP | Mã đầy đủ |
| --- | --- | --- | --- |
| Ngân sách (3 luồng) | ký lần hai trong lúc lần đầu đang xử lý | 409 | `CONFIRMATION.CODE_IN_PROGRESS` |
| Hóa đơn | như trên | 409 | `PURCHASE_INVOICE.SIGNING_CODE_IN_PROGRESS` |

Thêm vào kiểu `ConfirmationRefusal`, `PurchaseInvoiceRefusal`, bảng HTTP status, thông điệp vi/en (`src/app/messages/*`), ví dụ OpenAPI.

## 6. Ví dụ nghiệp vụ (`VD-n`) — mỗi dòng ≥ 1 test, **không sửa kỳ vọng**

`t0` = lúc xin mã. Finance `F1`, `F2`. Hóa đơn `H1`, `H2`. Kỳ rà soát `P1`, `P2`.

| Mã | Đầu vào | Kết quả mong đợi |
| --- | --- | --- |
| `VD-1` | F1 xin mã ký H1 lúc t0 | 200; Redis có `otp:ch:{id}`; audit `CONFIRMATION.CODE_SENT` gắn `PURCHASE_INVOICE`/H1; DB không có bảng/dòng OTP; thư mẫu `PURCHASE_INVOICE_SIGNING_CODE` |
| `VD-2` | F1 xin lại mã H1 lúc t0+30″ | 429 `SIGNING_CODE_RATE_LIMITED`, `retryAfterSeconds = 30` |
| `VD-2b` | F1 xin lại mã H1 lúc đúng t0+60″ | 200 |
| `VD-3` | F1 xin mã H1 lúc t0, +1′, +2′, +3′, +4′; lần 6 lúc t0+5′ | lần 6: 429, `retryAfterSeconds = 3300` |
| `VD-3b` | F1 bấm "gửi lại" 25 lần trong 30 s sau VD-1, rồi xin lại lúc t0+61″ | 25 lần đều 429 cooldown; lần t0+61″ **200** (quota tài khoản chưa bị trừ bởi các lần bị cooldown chặn) |
| `VD-4` | Sau VD-1, F1 xin mã H1 lúc t0+61″ | 200; dùng mã cũ ⟹ `SIGNING_CODE_EXPIRED`; audit `CODE_SUPERSEDED` cho mã cũ |
| `VD-4b` | Mã cũ của H1 đã `LOCKED`; F1 xin mã mới lúc t0+61″; rồi gửi lại mã cũ | mã mới dùng được; mã cũ vẫn trả `SIGNING_CODE_LOCKED`; **không** có audit `CODE_SUPERSEDED` cho mã cũ |
| `VD-5` | F1 có mã H1, xin mã H2 | mã H1 vẫn dùng được (`SUBJECT`) |
| `VD-6` | F1 có mã ký P1; xin mã *Chuyển* ngân sách; rồi xin mã ký P2 | mã P1 vẫn sống sau khi xin mã *Chuyển*; bị thay khi xin mã P2 (`PURPOSE`) |
| `VD-7` | F1 nhập sai 2 lần rồi đúng | 422 `SIGNING_CODE_INVALID` `attemptsLeft 4`, rồi `3`; lần 3: `CONFIRMED`, 1 dòng `confirmation_uses`, audit `CODE_REJECTED`×2 + `CODE_USED` (gắn H1), Redis không còn `otp:ch:{id}` |
| `VD-8` | F1 nhập sai 5 lần, lần 6 đúng | lần 5 `SIGNING_CODE_LOCKED` (`outcome LOCKED`); lần 6 `SIGNING_CODE_LOCKED` |
| `VD-9` | Lua đếm sai lần 1, rồi ghi audit `CODE_REJECTED` trong tx bị lỗi (giả lập) | số lần sai vẫn 1 (lần sau `attemptsLeft 3`) |
| `VD-10` | Ký P1: mã đúng, transaction lỗi nghiệp vụ sau `verify` | lỗi nghiệp vụ như cũ; `settle(false)` ⟹ `PENDING`; nhập lại đúng mã **ngay** ⟹ ký được |
| `VD-11` | Hai yêu cầu ký P1 cùng mã đúng, đồng thời | yêu cầu đầu ký; yêu cầu sau (chờ khóa kỳ) nhận `CONFIRMATION.CODE_EXPIRED` (bước 2 thấy `confirmation_uses`); `confirmation_uses` 1 dòng. Hóa đơn: yêu cầu sau `SIGNING_CODE_EXPIRED`. Mức store (không khóa dòng): hai `verify` đồng thời ⟹ đúng một `OK`, kia `IN_PROGRESS` |
| `VD-12` | Ký P1 thành công, **không** gọi `settle`; 31″ sau gửi lại cùng mã | bước 2 thấy `confirmation_uses` ⟹ `CONFIRMATION.CODE_EXPIRED`; Redis không còn mã; không có lần ký thứ hai |
| `VD-13` | Dùng mã lúc t0+10′ | `EXPIRED` |
| `VD-14` | F2 dùng `challengeId` của F1 | `EXPIRED` |
| `VD-15` | *Chuyển*: xin mã cho nội dung A, ký nội dung B | `SUBJECT_MISMATCH` như cũ |
| `VD-15b` | Hóa đơn: mã của H1 đem ký H2 | `SIGNING_CODE_EXPIRED` |
| `VD-16` | `statementVersion` khác bản của mã | `STATEMENT_OUTDATED` (+ `currentVersion`) |
| `VD-16b` | `statementAccepted = false` kèm mã sai | `STATEMENT_NOT_ACCEPTED`; không đếm lần sai |
| `VD-17` | Redis không truy cập được khi xin mã H1 | 503 `SERVICE_UNAVAILABLE`; không thư (rollback); không audit `CODE_SENT` |
| `VD-18` | Redis không truy cập được khi ký P1 | 503 `SERVICE_UNAVAILABLE`; P1 không đổi |
| `VD-19` | 20 mã ngân sách trong 1 giờ (nhiều đối tượng), lần 21 | 429 `RATE_LIMITED`; vẫn xin được mã ký hóa đơn (bucket riêng) |
| `VD-19b` | Finance không có email đăng nhập xin mã P1 / H1 | ngân sách `CONFIRMATION.NO_LOGIN_EMAIL` (HTTP như cũ); hóa đơn `SIGNING_CODE_EXPIRED` + `SIGNER_EMAIL_MISSING` |
| `VD-19c` | F1 ký H1 thành công | quyết định có `verified_email` = email **đầy đủ**; `confirmation_uses.sent_to_masked` = bản mask |
| `VD-20` | Migration 2 trên DB có ký cũ (hóa đơn + kỳ rà soát) | số dòng `confirmation_uses` = số dòng `consumed_at` cũ; FK trỏ đúng; 2 bảng không còn |
| `VD-20b` | Mask SQL: `ab@x.vn`, `abc@x.vn`, `@x.vn`, `noat` | `a***@x.vn`, `ab***@x.vn`, `***`, `***` |
| `VD-21` | `UPDATE`/`DELETE`/`TRUNCATE` `confirmation_uses` | DB từ chối (trigger) — test integration |
| `VD-22` | Seed local (store `redis`) ký hóa đơn và kỳ rà soát | seed chạy hết, đọc được mã qua `outboxId` từ store |
| `VD-22b` | Seed trong test (store `memory`, API và `SeedGraphModule` là hai app context cùng tiến trình): `seed*.integration-spec.ts`, nightly `flows` | seed chạy hết; context seed đọc được mã do context API sinh |
| `VD-23` | `NODE_ENV=production`, `CONFIRMATION_CODE_STORE=memory` | khởi động bị từ chối |

## 7. Đột biến bắt buộc (`MUT-n`)

| Mã | Chỗ | Đổi |
| --- | --- | --- |
| `MUT-1` | Lua `verify` | bỏ kiểm `actorEmp` |
| `MUT-2` | Lua `verify` | `attempts >= 5` ⟹ `> 5` |
| `MUT-3` | Lua `verify` | bỏ nhánh `IN_PROGRESS` |
| `MUT-4` | Lua `verify` | `expiresAt <= now` ⟹ `< now` |
| `MUT-5` | `verify` (TS) | bỏ `INSERT confirmation_uses` |
| `MUT-6` | `verify` (TS) | bắt lỗi trùng PK rồi trả OK |
| `MUT-7` | Lua `issue` | bỏ kiểm cooldown |
| `MUT-8` | Lua `issue` / `checkLimits` | cooldown `>` ⟹ `>=` |
| `MUT-9` | Lua `issue` | đếm ZSET `>= 5` ⟹ `> 5` |
| `MUT-10` | Lua `issue` | thay cả mã `LOCKED` |
| `MUT-11` | `issue` (TS) | `consume` quota trước `checkLimits` |
| `MUT-12` | `settle` | rollback vẫn xóa mã |
| `MUT-13` | Map lỗi hóa đơn | `SUBJECT_MISMATCH` ⟹ trả nguyên `SUBJECT_MISMATCH` |
| `MUT-14` | Memory store | bỏ kiểm `subject` (bộ hợp đồng phải bắt cho cả hai store) |
| `MUT-15` | Chọn store | production nhận `memory` |
| `MUT-16` | `verify` (TS) | bỏ bước 2 (kiểm `confirmation_uses` trước Lua) |
| `MUT-17` | Memory store | trạng thái theo instance thay vì dùng chung tiến trình (VD-22b phải đỏ) |

## 8. Kiểm thử

- Bộ hợp đồng cho Memory (unit) và Redis (container local theo D-7; CI job integration).
- **Mỗi luồng** (hóa đơn + 3 ngân sách) có ≥ 1 integration spec đặt `CONFIRMATION_CODE_STORE: 'redis'` (mẫu
  `test/integration/platform/account-rate-limit.integration-spec.ts`), không chỉ Memory.
- Sửa các test đang đọc 2 bảng cũ (danh sách ở PLAN Task 3–6) sang store/`confirmation_uses`, **không** nới kỳ vọng nghiệp vụ.
- Migration: theo mẫu `test/integration/catalog/application-group-required-migration.integration-spec.ts` (`migrationBefore`/`deployMigrations`).
- Gate: `module-layout` (hậu tố, ≤ 25 file/thư mục, spec ≤ 400 dòng), `test-size` (integration ≤ 800 dòng), `architecture-boundaries`, `module-graph`.

## 9. Ngoài phạm vi

Đổi luật OTP, đổi FE (ngoài 2 mã 409), đổi mẫu thư, OTP đăng nhập/quên mật khẩu, retention `confirmation_uses` (giữ vĩnh viễn).

## 10. Việc đi kèm

- **Owner khi deploy:** sao lưu DB trước `migrate deploy` (migration 2 xóa bảng, không hoàn tác); chạy `ops:db-roles` reconcile; kiểm
  `.env` VPS có `CONFIRMATION_CODE_STORE=redis` (hoặc để mặc định) và Redis 128 MB `noeviction` đủ (OTP rất nhỏ).
- **Coder (trong gói):** `docs/decisions/0020-redis-bullmq-outbox-relay-and-rate-limit.md` thêm mục OTP (Redis giữ mã sống; sập ⟹ 503),
  `docs/rules/security-jobs.md`, `src/modules/identity-access/README.md`, `docs/guides/runtime-details.md`, `.env.example`.
- **Điều phối (sau merge):** Docs QĐ mới (`QĐ-136`), ERD (bỏ 2 bảng, thêm `confirmation_uses`), sơ đồ kiến trúc, API-Integration
  (`catalog/errors.md` 2 mã 409, `catalog/audit-actions.md` 2 hành động mới, ghi chú đổi).
