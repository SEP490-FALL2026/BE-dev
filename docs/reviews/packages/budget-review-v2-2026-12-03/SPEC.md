# SPEC 1.1 — Rà soát ngân sách v2 (`budget-review-v2`): chỉ rà soát quý, chỉ _Chuyển_, Finance ký bằng OTP, ban hành phiên bản MF-4

> **Skill Preflight (đã đọc đủ `SKILL.md` trong lượt này):** `agent-skills:spec-driven-development` (khung SPEC: mục tiêu, hành vi đúng, contract, ranh giới, AC đo được,
> câu hỏi mở), `superpowers:writing-plans` + `agent-skills:planning-and-task-breakdown` (cho `PLAN.md` và prompt lane: task S/M, phụ thuộc, checkpoint, lane không trùng file),
> `superpowers:verification-before-completion` (bản 1.0 đọc trên `origin/dev` `2f4e4f99d`; bản 1.1 kiểm lại trên **`origin/feat/budget-lite`
> `8a768eaf13af0fa4de96dbb7f3c78f9877084226`** (đã có B1, A, C) và `origin/feat/budget-lite-b2` `cff440a6c`; điều chưa chạy ghi **chưa xác minh**). Chỉ đọc tĩnh: không sửa code,
> không chạy test/DB, không commit. **Neo theo tên** (hàm, khóa, mục), số dòng chỉ để tham khảo và có thể lệch.
>
> **Lịch sử:** 1.0 (03/12 tối) — bản đầu. **1.1 (03/12 khuya)** — áp `REVIEW-SPEC-opus.md` (I-1…I-11, M-1…M-9, N-1…N-3) và câu Owner O-1…O-5 ở
> `docs/reviews/coordinator/2026-12-03d/DECISIONS.md` mục "Rà soát ngân sách v2 — câu sau review SPEC 1.0": O-1 = A (đóng quý tính lại seat-tháng 3 tháng), O-2 = A (rà soát kho/việc kho
> giữ hằng tháng), O-3 = A (giữ D-37, seed v5 không có kỳ rà soát), O-4 = A (phòng chưa có ngân sách hiện hành được gửi `ASK`), O-5 = B (bỏ D-12).

| Mục      | Giá trị                                                                                                                                                                    |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phạm vi  | **Chỉ** R1–R5 của `docs/reviews/coordinator/2026-12-03c/DECISIONS.md` mục cuối "Rà soát ngân sách v2 (Owner 03/12 tối)". Không thêm gì ngoài R1–R5                         |
| Gốc code | `origin/feat/budget-lite` `8a768eaf1` (đã có B1, A, C + J của gói gọn). B2 `origin/feat/budget-lite-b2` `cff440a6c` bị giữ: v2 **tái dùng có chọn lọc** phần đề nghị + báo |
| Thay B2  | B2 (báo trưởng phòng hằng tháng, đề nghị `SUPPLEMENT`/`RETURN`) **không** merge; v2 làm lại theo R1–R4 (quý; đề nghị _Chuyển_ hai chiều)                                   |
| Nhánh    | Tích hợp `feat/budget-review-v2` (PLAN §Nhánh); 4 lane + bước ghép J                                                                                                       |
| Hạn      | Code xong đêm 03/12 (một chat điều phối + subagent song song, `PROMPT-orchestrator.md`); demo 07/12                                                                        |
| Câu hỏi  | §15 — mỗi câu có khuyến nghị; **PLAN code theo khuyến nghị**, Owner đổi thì sửa task tương ứng                                                                             |

---

## 1. Hiện trạng (đã kiểm trên `origin/feat/budget-lite` `8a768eaf1`)

**Gói gọn đã có ở gốc.** B1 (Finance nhập dự phòng bằng số: `budget.policy.ts`, `version.service.ts`, `version-figures.service.ts`, `budget.dto.ts`, `version.repo.ts`, `budget.steps.ts`
`prepareTurn`), A (trần 20 % dự phòng: `requests/spend/*`, `budget-lite-cap.steps.ts`), C (rà soát kho `stock-review/*` đọc theo tháng bất kỳ; việc kho `stock-idle-task/*` được mở từ
`SharedPoolLineAlertService.warnIdleRatioForMonth`, do `noticeDue` → `warnIdleRatio` gọi **mỗi lượt**; `budget-lite-stock.steps.ts`). v2 **không** sửa file nào của A, C; L4 chỉ đụng
B1 ở danh sách trạng thái (neo theo tên).

**Seed v5.** `src/cli/seed/seed-steps.ts`: `NOT_IN_V5 = {'demo.budget-reviews'}` (D-37) ⟹ seed v5 **không** đóng/ký kỳ rà soát nào; bước được đăng ký ở `allSteps` của file này
(`...afterRequests([...BUDGET_ADJUSTMENT_STEPS, ...DEMO_STEPS], fixture)`, `AFTER_EVERY_REQUEST`), **không** ở `shared-demo-v5/index.ts`. Seed-rerun khóa số ở
`test/integration/installation/seed-rerun.integration-spec.ts` (`budgetAdjustments: { PENDING: 1, APPROVED: 1 }`, `stockIdleTasks`, `budgetVersionsOfTheYear`).

**Seat-tháng khi đóng kỳ.** `BudgetReviewSnapshotService.close` gọi `chargeSeatMonths` ⟹ `SeatMonthService.chargeMonth(<tháng đóng>)` **tính lại** seat-tháng của tháng đó (thay đổi seat ghi
sau cuối tháng được đưa vào). `SeatMonthSweeper` hằng giờ chỉ tính tháng đã hết **chưa có** seat-tháng. Bỏ đóng tháng mà không bù ⟹ 8 tháng/năm không bao giờ được tính lại (O-1).

**Rà soát (R1, R4a).** `POST /v1/budget-review-periods` (`budgetReviewPeriodClose`, `review/budget-review.controller.ts:51`) nhận tháng 1–12 (`budget-review.dto.ts`
`createReviewPeriodBodySchema`); `reviewKindOf` (`budget-review.policy.ts:142`) cho `QUARTER` ở 3/6/9, `MONTH` còn lại; quý mở giải trình (`budget-review-snapshot.service.ts:62`).
Ký: `POST /:id/signature` (`budget-review.controller.ts:150`, body `{ note? }`) ⟹ `BudgetReviewSignatureService.sign` (khóa kỳ, đóng dòng chưa giải trình, ghi
`BUDGET_REVIEW.PERIOD_SIGNED`, báo Người duyệt chi `BUDGET_REVIEW_SUMMARY`) — **không** OTP. Nhắc: `BudgetReviewReminderService.noticeDue` (`reminder/budget-review-reminder.service.ts:36`)
gọi `reviewReminderFor` (`budget-review.policy.ts:157`) ⟹ ngày làm việc thứ 5 **mọi** tháng báo Finance `BUDGET_REVIEW_DUE`; cùng lượt: cảnh báo dòng kho (`warnAboutPool`), tỷ lệ seat Trống
(`warnIdleRatio`), nhắc giải trình. Seat-tháng tính **hằng giờ** độc lập (`seat-month/seat-month.job.ts` `SeatMonthSweeper`); ngưỡng 80/100 % chạy theo sự kiện (`threshold/`).
**Đèn chỉ có trong ảnh chụp kỳ** (`budget-review-figures.service.ts` `linesOf`/`lineOf` ⟹ `reviewFiguresOf`); màn xem số hiện có (`budgetMine`, `budgetTable`, `budgetSummary`) **không** có đèn.
`BudgetReviewFiguresService.forecastsOf` (dùng cho sàn điều chỉnh) tính được dòng "tới tháng vừa hết" mà không ghi gì.

**Điều chỉnh (R2, R3, R4b).** 4 loại (`adjustment/budget-adjustment.types.ts`, DTO `kind` enum 4 giá trị); Finance lập `PENDING` (`budget-adjustment-create.service.ts`), Người duyệt chi
`POST /:id/decision` (`budget-adjustment.controller.ts:140`, `budget-adjustment-decision.service.ts`: khóa grant → kỳ → điều chỉnh → năm; `CONFLICT_OF_INTEREST` = SoD người lập ≠ người
duyệt); duyệt ⟹ `BudgetAdjustmentApplyService.apply` (tạo phiên bản `ADJUSTMENT` cho phòng nhận chưa có ngân sách, R-48) + ngưỡng nguồn (`watchSourceBase`/`settleSourceBase`). Luật
sàn thuần `judgeAdjustment` (`budget-adjustment.policy.ts`): `OVER_BASE`, `BELOW_FORECAST_FLOOR`, `OVER_REMAINING` (đổi CC), `NO_BUDGET`, `OVER_UNALLOCATED` (chỉ Bổ sung/Giảm Trần).
DB `budget_adjustments` (`20261113101800_ad1_budget_adjustments`): CHECK `decision_check` cho phép chèn thẳng `APPROVED` với `decided_by/at`; trigger chỉ chặn UPDATE/DELETE. Ngân sách hiệu lực
= phiên bản hiện hành + điều chỉnh `APPROVED`.

**B2 (tái dùng).** Bảng `budget_adjustment_requests` (`20261224000300…`), `adjustment/budget-adjustment-request.repo.ts`, `adjustment/budget-adjustment-request-link.service.ts` (khóa kỳ →
năm → hàng đề nghị, `requestMismatchOf`), capability `adjustment-request/` (submit/list/decline), `review/reminder/budget-review-month-ask.service.ts` (báo trưởng phòng mọi CC có ngân sách).

**MF-4 (R5).** `VersionDecisionWriter.write` (`version/version-decision-writer.service.ts:45,72`): Duyệt ⟹ `setState('APPROVED')` (= hiện hành, INV-21: index `budget_versions_current_key`
`WHERE state='APPROVED'`) + `attachWaiting` (cam kết chờ ngân sách gắn vào) + ngưỡng. `decisionOutcomeOf` (`budget/budget.policy.ts:138`). Index "đang làm" `budget_versions_in_flight_key`
`WHERE state IN ('DRAFT','SENT','CHANGES_REQUESTED') AND detached_at IS NULL` (`20261029100600…:294-296`). Danh sách trạng thái lặp (neo theo tên; số dòng ở `8a768eaf1`):
`budget/budget-facts.repo.ts` `allocatedOfYear` (:111), `budget/version.repo.ts` truy vấn "đang làm" (:253, :265), `countedInYear` (:414), đóng năm (:456), `cycle/cycle-deadline.service.ts` (:110),
`cycle/package.service.ts` (:48), `budget/budget.policy.ts` `VersionState` (:29) + hàm `neverCurrent` (:110), `budget/proposal.repo.ts` `inProgressOf` (:167), DTO `budget/budget.dto.ts` (:125, :194, :387),
`cycle/cycle.dto.ts` (:228), `version/budget-history.dto.ts` (:28). Chỗ `one.state === 'APPROVED'` đơn lẻ (`version-access.service.ts` `countedWithAdjustments`, `package.service.ts`
`adjustmentsOfCounted`) là đọc **hiện hành** ⟹ không đổi. Kiểm ngân sách Request đọc phiên bản `APPROVED` (qua `BudgetsApi`) ⟹ không có ⟹ `NO_APPROVED_BUDGET`; `requests` không liệt kê
trạng thái phiên bản. Test duyệt phiên bản qua route đi qua `test/support/budget-harness.ts` `decideVersion` (14 suite, §11).

**OTP sẵn có (hóa đơn).** `requests/purchase-invoice/signing/*`: mã 6 số `randomInt`, HMAC-SHA256 với `AUTH_THROTTLE_PEPPER` + `timingSafeEqual`, hạn 10', chờ gửi lại 60 s, 5 mã/giờ/hóa đơn,
20 mã/giờ/tài khoản (`AccountRateLimiter`), 5 lần sai ⟹ khóa; mail `PURCHASE_INVOICE_SIGNING_CODE` qua `NotificationsApi.enqueueEmail` (payload mã hóa); lần sai **commit** số lần rồi mới ném
(`confirmation/purchase-invoice-confirmation.service.ts:66-82`). Bảng `purchase_invoice_signing_challenges` có trigger guard (chỉ tăng `attempts` + một mốc kết thúc, cấm
DELETE/TRUNCATE) và quyền runtime `['INSERT','SELECT','UPDATE']` (`src/infrastructure/database/database-role-judgement.ts` `RUNTIME_TABLE_EXCEPTIONS`). `AccountRateLimiter`
(`src/infrastructure/security/account-rate-limit.ts`) nhận `bucket` là union đóng `'ai-invoice-reading' | 'purchase-invoice-signing-code'`, cung cấp qua `AccountRateLimitModule`
(không có `ThrottlerStorage` ⟹ fail-open, chỉ ở graph CLI). Seed đọc mã từ outbox (`notifications/public/local-demo-outbox-reader.api.ts` đọc `payload.code`). **Tầng (ADR-0019,
`scripts/arch/tiers.cjs`):** `budgets` và `requests` cùng T5, chỉ cạnh `requests → budgets` ⟹ **budgets không được import requests**. `identity-access` (T2) dưới cả hai, đã có
`findLoginEmailOfEmployee`; `notifications` (T1). Tiền lệ `public/*.http-errors.ts` + zod trong `public/*.types.ts`: `policies/public/policy-checklist.*`.

## 2. Giả định

1. "Finance" = người giữ vai `FINANCE` (tối đa một người — `QĐ-52d`); route ký/chuyển/ban hành có `@RequireRoles('FINANCE')` + `facts.requireFinance`.
2. OTP gửi tới email đăng nhập của người ký; một mã ràng buộc **người + mục đích + đối tượng** (subject key); đổi nội dung ⟹ xin mã mới.
3. Tiền: _Chuyển_ không đổi tổng ngân sách các phòng; Trần năm sau khóa **không đổi được** trong hệ thống (bỏ _Giảm Trần năm_ — R3).
4. Dữ liệu cũ (kỳ `MONTH`, điều chỉnh `PENDING`/`SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION`): đọc được, không migrate; VPS `seed:reset` sau merge (Q-3). Điều chỉnh `PENDING` cũ **đứng
   yên** (route quyết định luôn 409, không còn từ chối được sau hết năm như AD1-07) — chấp nhận vì `seed:reset`.
5. Integration/http/flows chỉ chạy trên CI GitHub; máy chỉ `be-quick-check`.

## 3. Hành vi đúng

### 3.0. Lõi OTP dùng chung (đặt ở `identity-access`, T2)

Capability mới `src/modules/identity-access/confirmation/` + cửa `public/`. **Không** đổi gì ở `requests/purchase-invoice/signing/*` (Q-6 = A: hợp nhất sau demo).

| Bước     | Hành vi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `issue`  | Trong `tx` của bên gọi: chờ 60 s và 5 mã/giờ theo (người, mục đích, subject key) ⟹ hạn mức tài khoản `AccountRateLimiter` bucket `confirmation-code` 20/giờ (lượt bị từ chối vì chờ không mất hạn mức — review R-3, Owner đồng ý 04/12) ⟹ email đăng nhập (không có ⟹ `NO_LOGIN_EMAIL`) ⟹ đánh dấu `superseded_at` mọi mã mở của (người, mục đích) ⟹ sinh mã ⟹ `enqueueEmail` template `CONFIRMATION_CODE` ⟹ chèn hàng ⟹ audit `CONFIRMATION.CODE_SENT`                                                       |
| `verify` | Khóa hàng `FOR UPDATE`; thứ tự: `statementAccepted !== true` ⟹ `STATEMENT_NOT_ACCEPTED`; không có / khác người / khác mục đích / khác tổ chức / hết hạn / đã dùng / đã thay ⟹ `CODE_EXPIRED`; đã khóa ⟹ `CODE_LOCKED`; khác subject key ⟹ `SUBJECT_MISMATCH`; phiên bản cam kết khác (body ≠ hàng, hoặc hàng ≠ bản hiện hành) ⟹ `STATEMENT_OUTDATED`; mã sai ⟹ `attempts+1` (đủ 5 ⟹ `locked_at`), audit `CONFIRMATION.CODE_REJECTED`, trả `{ kind:'WRONG' }`; đúng ⟹ `consumed_at = now`, trả `{ kind:'OK' }` |

- Mã: `String(randomInt(0, 1_000_000)).padStart(6,'0')`; hash `HMAC-SHA256(pepper, 'confirmation:v1:' + purpose + ':' + subjectKey + ':' + challengeId + ':' + code)`; so bằng `timingSafeEqual`.
  Hằng số giống hóa đơn (hạn 10', chờ 60 s, 5/giờ/đối tượng, 20/giờ/tài khoản, 5 lần sai).
- **Bên gọi** (budgets) giữ: mục đích, subject key, câu cam kết `{version, text}`, dòng mô tả trong mail. `verify` chạy **trong cùng transaction** với hành động; `WRONG` ⟹ bên gọi **trả
  kết quả để commit** rồi ném `refusalOf(outcome)` ngoài transaction (mẫu `purchase-invoice-confirmation.service.ts:66-82`). Hành động lỗi sau khi `OK` ⟹ rollback ⟹ mã chưa bị dùng.

| Mục đích (`purpose`)   | Subject key                                                                                                                   | Câu cam kết (`version` — text)                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `BUDGET_REVIEW_SIGN`   | id kỳ                                                                                                                         | `BR-SIGN-1` — "Tôi đã rà soát số liệu và giải trình của kỳ rà soát quý này và ký biên bản."                                   |
| `BUDGET_TRANSFER`      | `sha256` hex của `JSON.stringify([year, from, to, amountMinor, transferReason ?? null, adjustmentRequestId ?? null, reason])` | `BT-EXEC-1` — "Tôi xác nhận chuyển khoản ngân sách này giữa hai phòng và chịu trách nhiệm về quyết định."                     |
| `BUDGET_VERSION_ISSUE` | `sha256` hex của các id phiên bản đã sắp tăng, nối `,`                                                                        | `BV-ISSUE-1` — "Tôi ban hành các phiên bản ngân sách đã được Người duyệt chi duyệt; từ lúc này chúng là ngân sách hiện hành." |

**Interface chốt (các lane 2–4 code theo, không đợi lane 1):**

```ts
// src/modules/identity-access/public/confirmation.types.ts
export interface ConfirmationStatement { version: string; text: string }
export interface IssueConfirmationInput {
  organizationId: string;
  actor: AuthenticatedPrincipal;            // employeeId, appUserId, roles, sessionId
  purpose: string;                          // 'BUDGET_REVIEW_SIGN' | 'BUDGET_TRANSFER' | 'BUDGET_VERSION_ISSUE' (bên gọi giữ hằng)
  subjectKey: string;                       // ≤ 200 ký tự
  statement: ConfirmationStatement;
  mail: { title: string; lines: readonly string[] };   // không có bí mật; có thể có số tiền (mail riêng người ký)
  now: Date;
}
export interface IssuedConfirmation {
  challengeId: string; expiresAt: string; resendAvailableAt: string; sentTo: string /* đã che */; statement: ConfirmationStatement;
}
export interface ConfirmationFields { challengeId: string; code: string; statementVersion: string; statementAccepted: boolean }
export interface VerifyConfirmationInput {
  organizationId: string; actor: AuthenticatedPrincipal; purpose: string; subjectKey: string;
  currentStatementVersion: string; fields: ConfirmationFields; now: Date;
}
export type ConfirmationOutcome =
  | { kind: 'OK'; challengeId: string; verifiedEmail: string; statementVersion: string }
  | { kind: 'WRONG'; attemptsLeft: number };
export type ConfirmationRefusal =
  | 'STATEMENT_NOT_ACCEPTED' | 'STATEMENT_OUTDATED' | 'CODE_INVALID' | 'CODE_EXPIRED'
  | 'CODE_LOCKED' | 'SUBJECT_MISMATCH' | 'RATE_LIMITED' | 'NO_LOGIN_EMAIL';
/** Trộn vào body route bằng `...confirmationFieldsShape`. */
export const confirmationFieldsShape = {
  challengeId: z.uuid(),
  code: z.string().regex(/^\d{6}$/),
  statementVersion: z.string().trim().min(1).max(40),
  statementAccepted: z.boolean(),
};
export const confirmationChallengeSchema = z.strictObject({
  challengeId: z.uuid(), expiresAt: z.iso.datetime(), resendAvailableAt: z.iso.datetime(), sentTo: z.string(),
  statement: z.strictObject({ version: z.string(), text: z.string() }),
});

// src/modules/identity-access/public/confirmation.errors.ts
export class ConfirmationRefusedError extends Error {
  constructor(readonly reason: ConfirmationRefusal,
              readonly details?: { attemptsLeft?: number; retryAfterSeconds?: number; currentVersion?: string }) { … }
}

// src/modules/identity-access/public/confirmation-challenges.api.ts  — provider của IdentityAccessConfirmationFacadeModule
export class ConfirmationChallengesApi {
  issue(tx: DbTx, input: IssueConfirmationInput): Promise<IssuedConfirmation>;            // ném RATE_LIMITED | NO_LOGIN_EMAIL
  verify(tx: DbTx, input: VerifyConfirmationInput): Promise<ConfirmationOutcome>;        // ném các refusal khác WRONG
  refusalOf(outcome: { kind: 'WRONG'; attemptsLeft: number }): ConfirmationRefusedError; // CODE_INVALID (còn lượt) | CODE_LOCKED
}

// src/modules/identity-access/public/confirmation.http-errors.ts
export function toConfirmationApiException(error: unknown): ApiException | null;
export const CONFIRMATION_ERROR_EXAMPLES: { STATEMENT_NOT_ACCEPTED, STATEMENT_OUTDATED, CODE_INVALID, CODE_EXPIRED,
  CODE_LOCKED, SUBJECT_MISMATCH, RATE_LIMITED, NO_LOGIN_EMAIL };
```

Mẫu gọi (mọi lane):

```ts
const outcome = await this.runner.run(async (tx) => {
  /* khóa theo thứ tự module như hiện có */
  const verified = await this.confirmations.verify(tx, {
    organizationId,
    actor,
    purpose,
    subjectKey,
    currentStatementVersion: STATEMENT.version,
    fields: body,
    now,
  });
  if (verified.kind === 'WRONG') return verified;
  /* … hành động, audit kèm verified.challengeId … */
  return { kind: 'DONE' as const, result };
});
if (outcome.kind === 'WRONG') throw this.confirmations.refusalOf(outcome);
// controller: throw toConfirmationApiException(error) ?? toBudget…ApiException(error);
```

Module `src/modules/identity-access/identity-access-confirmation-facade.module.ts` (`IdentityAccessConfirmationFacadeModule`): import `DatabaseModule`, `AuditModule`,
`NotificationsModule`, `OrganizationModule`, `IdentityAccessFacadeModule`, `AccountRateLimitModule` (thêm `'confirmation-code'` vào union `bucket` của `AccountRateLimitInput`); export **chỉ**
`ConfirmationChallengesApi`. `budgets.module.ts` import nó (lane 1 thêm một dòng).
Seed: `public/local-demo-confirmation-challenge.api.ts` (`LocalDemoConfirmationChallengeApi.findOutboxId(challengeId)`) + cổng `readConfirmationCode(challengeId)` ở `src/cli/seed/demo-run.types.ts`
(đọc `payload.code` bằng `LocalDemoOutboxReaderApi.readSigningCode(outboxId)` sẵn có). Test: `test/support/confirmation-challenge.ts` (`decryptConfirmationCode(ctx, challengeId)` join
`confirmation_challenges` ↔ `email_outbox`, mẫu `test/support/purchase-invoice-signing.ts`).

### 3.1. R1 — Chỉ còn rà soát quý (tháng 3/6/9)

| Thao tác                                            | Hiện hành                                                   | Sau gói                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/budget-review-periods` `{year, month: 5}` | đóng tháng `MONTH`                                          | **422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`** `details {month: 5, quarterMonths: [3,6,9]}` (kiểm **trước** `MONTH_NOT_ENDED`); 12 cũng vậy (`QĐ-116bc`: đóng năm 01/01 thay)                                                                                                                         |
| `{year, month: 9}` sau 30/09                        | đóng `QUARTER` (tính lại seat-tháng tháng 9), mở giải trình | đóng `QUARTER`, mở giải trình như cũ; **tính lại seat-tháng cả 3 tháng của quý** (7, 8, 9) trước khi chụp số (O-1 = A)                                                                                                                                                                             |
| Ngày làm việc thứ 5 của tháng 4/7/10                | (mọi tháng) báo Finance `BUDGET_REVIEW_DUE`                 | báo Finance `BUDGET_REVIEW_DUE` (nếu quý chưa đóng) **và** trưởng phòng **đang tại chức** của mọi CC có ngân sách năm đó `BUDGET_QUARTER_REVIEW_HEAD` (một lần/CC/quý, không phụ thuộc Finance đã đóng; phòng không có trưởng hôm nay — kể cả phòng chỉ có người **sắp** nhận — ⟹ không gửi, D-17) |
| Ngày làm việc thứ 5 của các tháng khác              | báo Finance                                                 | **không** báo gì về rà soát; `warnAboutPool`, `warnIdleRatio` (mở việc kho cho IT của C), nhắc giải trình **giữ nguyên** (chạy mỗi lượt, hằng tháng — O-2 = A)                                                                                                                                     |
| Seat-tháng, ngưỡng 80/100 %, cảnh báo dòng kho      | chạy                                                        | job hằng giờ, ngưỡng, cảnh báo **không đổi**; phần "đóng kỳ tính lại seat-tháng" chuyển thành "đóng quý tính lại 3 tháng" (dòng trên)                                                                                                                                                              |
| Rà soát kho `GET /v1/stock-reviews`, việc kho (C)   | theo tháng đã hết bất kỳ                                    | **không đổi** — vẫn theo tháng, không gắn kỳ quý (O-2 = A)                                                                                                                                                                                                                                         |
| Đèn / dự kiến cuối năm giữa hai quý                 | chỉ trong ảnh chụp tháng                                    | route đọc mới `GET /v1/budget-review-figures` (Q-1 = A): dòng từng CC tính **lúc gọi** tới tháng vừa hết, không ghi gì                                                                                                                                                                             |
| Kỳ `MONTH` đã có trong DB                           | —                                                           | đọc được (list/get), ký được nếu chưa ký; không tạo mới; `seed:reset` không còn kỳ tháng                                                                                                                                                                                                           |

- `reviewReminderFor` chỉ trả `{year, month}` khi tháng trước ∈ {3,6,9}. Báo trưởng phòng: port `budget-review-month-ask.service.ts` (B2) thành `budget-review-quarter-ask.service.ts`, mã
  `BUDGET_QUARTER_REVIEW_HEAD`, `eventKey` `budgetQuarterReviewHead:<costCenterId>:<yyyy-mm>`, bấm mở `budgetMine`. **Khác B2 (D-17):** người nhận là trưởng phòng **hôm nay**
  (`OrganizationReadApi.getDepartmentHeads([departmentId], today)` qua `BudgetFactsService`) — **không** dùng `currentHeadOf` (hàm đó trả cả người sắp nhận qua `getUpcomingHeadOf`).
- **Seat-tháng khi đóng quý (O-1 = A):** `BudgetReviewSnapshotService.chargeSeatMonths` gọi `SeatMonthService.chargeMonth` cho **ba** tháng `month−2, month−1, month` (cùng `now`, tuần tự, lỗi
  ⟹ `BudgetReviewSeatMonthsError` như cũ, gộp `subscriptionIds`). Kỳ `MONTH` cũ không còn tạo nên không có nhánh một tháng.
- **Không đổi (O-2 = A):** `warnIdleRatio` + `StockIdleTaskOpeningService` (việc kho cho IT), `GET /v1/stock-reviews` vẫn theo **tháng**; `noticeDue` vẫn gọi chúng mỗi lượt.
- `GET /v1/budget-review-figures?year=&page=&pageSize=` (`budgetReviewFiguresGet`; `FINANCE`, `SPENDING_APPROVER` mọi CC; `MANAGER` CC phòng mình làm trưởng): `asOfMonth` = năm sau năm
  nay ⟹ 1; năm nay ⟹ `max(1, tháng hiện tại − 1)`; năm đã qua ⟹ 12. Dùng `BudgetReviewFiguresService.linesOf(tx, year, asOfMonth, currency, today)` trong transaction chỉ đọc; trả
  `{ year, asOfMonth, asOf, currency, items: [{ costCenter, base, reserve, spent, committed, pendingSpend, remaining, forecast, pacePercent, light }], pagination }`; năm không có ngân sách ⟹ `items: []`.
  Sắp như dòng kỳ (RED, YELLOW, UNDER, GREEN). Với **năm nay**, `forecast` trùng `BudgetReviewFiguresService.forecastsOf` của cùng CC (năm đã qua: route dùng tháng 12, `forecastsOf` không).

### 3.2. R2 — Đề nghị _Chuyển_ hai chiều của trưởng phòng (chỉ là đề nghị, Finance quyết)

| Bước                 | Ai      | Hành vi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gửi                  | Manager | `POST /v1/budget-adjustment-requests` `{ year, costCenterId, direction: 'GIVE' \| 'ASK', counterpartCostCenterId?, amount, reason }`. `GIVE` = chuyển phần dư của CC mình sang `counterpartCostCenterId` (bắt buộc, ≠ CC mình); `ASK` = xin nhận, **không** gửi counterpart (Finance chọn nguồn). Kiểm như B2: CC của phòng người gửi đang làm trưởng (403 `NOT_HEAD`), năm chưa hết (422 `BUDGET.YEAR_ENDED`), kỳ khóa (409 `BUDGET_CYCLE.NOT_OPEN`/`BUDGET_ADJUSTMENT.CYCLE_NOT_LOCKED`); **`GIVE`**: CC mình có ngân sách hiện hành (422 `BUDGET_ADJUSTMENT.NO_BUDGET` — không có gì để cho); **`ASK` (O-4 = A)**: CC mình **không cần** ngân sách hiện hành, nhưng nếu chưa có thì phải sẵn sàng nhận như phòng nhận của _Chuyển_ — phiên bản đang làm ⟹ 409 `BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT`, đề xuất BM-10 chờ ⟹ 409 `BUDGET_ADJUSTMENT.BUDGET_IN_PREPARATION`, CC đã ngừng ⟹ 409 `FINANCE.SETUP_INCOMPLETE` (cùng kiểm `requireReceiverReady` của `BudgetAdjustmentJudgeService`, mở thành hàm công khai, không sửa thân); counterpart tồn tại và đang dùng (404 `BUDGET.COST_CENTER_NOT_FOUND` / 409 `FINANCE.SETUP_INCOMPLETE`), một đề nghị `SUBMITTED`/(CC, năm) (409 `OPEN_EXISTS`). Sai cặp direction/counterpart ⟹ 422 `VALIDATION_ERROR` (path `counterpartCostCenterId`). Báo Finance |
| Thực hiện từ đề nghị | Finance | Chuyển §3.3 với `adjustmentRequestId`; đề nghị phải `SUBMITTED` (409 `NOT_OPEN`); khớp: cùng năm; `GIVE` ⟹ `fromCostCenterId` = CC đề nghị; `ASK` ⟹ `toCostCenterId` = CC đề nghị (422 `MISMATCH`, `details.field ∈ year \| fromCostCenterId \| toCostCenterId`). **Bên kia và số tiền do Finance chọn** (Q-7 = A). Cùng transaction: đề nghị ⟹ `TRANSFERRED` + `adjustmentId`; báo trưởng phòng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Từ chối              | Finance | `POST /v1/budget-adjustment-requests/:id/decline` `{ reason }` ⟹ `DECLINED`; báo trưởng phòng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Xem                  | —       | `GET /v1/budget-adjustment-requests` Finance mọi; Manager đề nghị của CC phòng mình làm trưởng                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

Ví dụ: trưởng phòng Kỹ thuật gửi `GIVE` 8 tr sang Thiết kế; Finance thực hiện _Chuyển_ 5 tr ENG → DES kèm `adjustmentRequestId` + OTP ⟹ `TRANSFERRED`, cơ sở ENG −5 tr, DES +5 tr. Trưởng phòng
Thiết kế gửi `ASK` 10 tr; Finance chọn nguồn Tài chính, chuyển 6 tr FIN → DES ⟹ `TRANSFERRED`. Phòng mới chưa có ngân sách năm (không phiên bản đang làm, không BM-10 chờ) gửi
`ASK` 4 tr ⟹ 201; Finance chuyển 4 tr ENG → phòng mới ⟹ phòng mới có phiên bản `ADJUSTMENT` hiện hành (R-48), đề nghị `TRANSFERRED`. Không có: rút/sửa đề nghị, nhiều đề nghị mở/CC
(SPEC tự chế, §3.6).

### 3.3. R3 + R4b — Điều chỉnh chỉ còn _Chuyển_, Finance **thực hiện** bằng OTP

| Thao tác                                                                                                  | Hiện hành                          | Sau gói                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /v1/budget-adjustments/confirmation-challenges` (mới) body = body chuyển, **không** trường OTP      | —                                  | Kiểm đủ như thực hiện (khóa kỳ → năm → hàng đề nghị; hình dạng; phòng nhận sẵn sàng; sàn phòng nguồn) trong transaction, **không** ghi điều chỉnh; phát mã `BUDGET_TRANSFER` ⟹ 201 challenge                                                                                                                                                                                                                                                                                         |
| `POST /v1/budget-adjustments` `kind: TRANSFER` + `challengeId, code, statementVersion, statementAccepted` | tạo `PENDING`, báo Người duyệt chi | Khóa kỳ → năm (id tăng) → hàng đề nghị → **verify OTP** (subject = digest body) → kiểm lại toàn bộ trên số hôm nay → chèn `state = APPROVED`, `decided_by = created_by = Finance`, `decided_at = now` → `apply` (phiên bản `ADJUSTMENT` cho phòng nhận chưa có, R-48) + ngưỡng nguồn → đề nghị `TRANSFERRED` → audit `BUDGET_ADJUSTMENT.TRANSFERRED` (kèm `challengeId`, email đã che) → báo `BUDGET_ADJUSTMENT_TRANSFERRED` cho **Người duyệt chi** + trưởng phòng **hai** CC ⟹ 201 |
| `kind` ∈ `SUPPLEMENT`, `RETURN`, `CEILING_REDUCTION` (cả route challenge)                                 | tạo được                           | **422 `BUDGET_ADJUSTMENT.KIND_RETIRED`** `details {kind}` (kiểm trước mọi khóa); enum giữ để đọc dữ liệu cũ                                                                                                                                                                                                                                                                                                                                                                          |
| `POST /v1/budget-adjustments/:id/decision`                                                                | Người duyệt chi duyệt/từ chối      | **409 `BUDGET_ADJUSTMENT.DECISION_RETIRED`** cho mọi lời gọi hợp lệ về quyền (`SPENDING_APPROVER`), route giữ, `deprecated: true` (Q-2 = A)                                                                                                                                                                                                                                                                                                                                          |
| Luật tiền phòng nguồn                                                                                     | —                                  | **giữ nguyên**: `OVER_BASE`, `BELOW_FORECAST_FLOOR` (sàn = dự kiến cuối năm), `COST_CENTER_CHANGE` miễn sàn nhưng ≤ phần còn lại (`OVER_REMAINING`), `NO_BUDGET`; phòng nhận: `VERSION_IN_FLIGHT`, `BUDGET_IN_PREPARATION`, `FINANCE.SETUP_INCOMPLETE`; `CYCLE_NOT_LOCKED`, `YEAR_ENDED`                                                                                                                                                                                             |
| Người duyệt chi                                                                                           | duyệt                              | chỉ **xem** (`GET` như cũ) và **nhận thông báo**                                                                                                                                                                                                                                                                                                                                                                                                                                     |

- SoD người lập ≠ người duyệt (`CONFLICT_OF_INTEREST`) **không còn áp** cho điều chỉnh (thay bằng OTP của Finance); `SoD-8` chỉ còn cho phiên bản MF-4.
- `judgeAdjustment`/`shapeRefusalOf` giữ nguyên (thuần, vẫn hiểu 4 loại); service chặn loại đã bỏ trước khi gọi.
- `OVER_UNALLOCATED` không còn đến được từ route (chỉ Bổ sung/Giảm Trần) — bỏ khỏi mô tả/route codes, giữ mapper.

### 3.4. R4a — Finance ký biên bản quý bằng OTP

`POST /v1/budget-review-periods/:id/confirmation-challenges` (`FINANCE`): kỳ phải có (404 `NOT_FOUND`), chưa ký (409 `ALREADY_SIGNED`) ⟹ phát mã `BUDGET_REVIEW_SIGN`, mail ghi "Kỳ rà soát quý
tháng M/YYYY". `POST /:id/signature` body `{ note?, challengeId, code, statementVersion, statementAccepted }`: khóa kỳ → verify OTP → như cũ (đóng dòng chưa giải trình, ký, audit
`BUDGET_REVIEW.PERIOD_SIGNED` thêm `challengeId`, `verifiedEmail` đã che, báo Người duyệt chi). Thiếu trường OTP ⟹ 422 `VALIDATION_ERROR`. Ký kỳ `MONTH` cũ chưa ký: cùng luồng.

### 3.5. R5 — MF-4: Duyệt ⟹ chờ ban hành ⟹ Finance ký ban hành bằng OTP ⟹ hiện hành

| Thao tác                                                                                                           | Hiện hành                               | Sau gói                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Người duyệt chi `APPROVE` (`POST /v1/budget-versions/:id/decision`)                                                | `APPROVED` = hiện hành; gắn cam kết chờ | **`APPROVED_AWAITING_ISSUE`** (chưa hiện hành); bản ghi quyết định `APPROVED` như cũ; **không** gắn cam kết; `BUDGET_VERSION_DECIDED` cho Finance + trưởng phòng như cũ (chữ: "đã duyệt, chờ Finance ban hành")                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `POST /v1/budget-version-issuances/confirmation-challenges` `{ versionIds: uuid[1..50] }` (mới, `FINANCE`)         | —                                       | Mỗi id: có (404 `BUDGET.VERSION_NOT_FOUND`), `APPROVED_AWAITING_ISSUE` (409 **`BUDGET_VERSION.NOT_AWAITING_ISSUE`** `details {versionId, state}`), năm chưa hết (422 `BUDGET.YEAR_ENDED`); trùng id ⟹ 422 `VALIDATION_ERROR` ⟹ phát **một** mã `BUDGET_VERSION_ISSUE` cho cả danh sách                                                                                                                                                                                                                                                                                                                                                    |
| `POST /v1/budget-version-issuances` `{ versionIds, challengeId, code, statementVersion, statementAccepted }` (mới) | —                                       | Một transaction, thứ tự khóa của module (`budget-year-lock.repo.ts`: hàng version trước khóa năm, không lấy hàng version sau khóa năm): (1) khóa **mọi** hàng version của mọi (CC, năm) liên quan theo **id tăng**; (2) khóa năm từng CC theo **id CC tăng**; (3) verify OTP (khóa hàng challenge, luôn sau cùng) → kiểm lại từng phiên bản như trên → mỗi phiên bản `APPROVED` (hiện hành) + `attachWaiting` + ngưỡng (logic chuyển từ `VersionDecisionWriter`) → audit `BUDGET_VERSION.ISSUED` từng phiên bản (kèm `challengeId`) → `BUDGET_VERSION_ISSUED` cho trưởng phòng ⟹ 200 `{ versions: VersionWire[] }`. **Tất cả hoặc không** |
| Phiên bản do _Chuyển_ tạo (origin `ADJUSTMENT`)                                                                    | `APPROVED` ngay                         | **giữ** `APPROVED` ngay (đã có OTP của lần chuyển)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Hết năm còn `APPROVED_AWAITING_ISSUE`                                                                              | —                                       | đóng như phiên bản chưa từng hiện hành (`EXPIRED`, `neverCurrent = true`, báo `BUDGET_VERSION_CLOSED_UNAPPROVED`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**Trước khi ban hành, Request dùng gì? (Q-4 = A).** Phiên bản chờ ban hành **không** là ngân sách hiện hành ⟹ kiểm ngân sách thấy "không có ngân sách" ⟹ Request của (CC, năm) bị
`NO_APPROVED_BUDGET` (lý do sẵn có), cam kết `K1`/gia hạn của năm đó **chờ** như khi chưa duyệt, gắn vào lúc ban hành; ngưỡng 80/100 % không chạy cho tới khi ban hành; điều chỉnh vào
CC đó bị `BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT`. Phiên bản chờ ban hành **vẫn tính** vào tổng ≤ Trần − Dự phòng kho (như `SENT`) và **chặn** tạo phiên bản thứ hai (index "đang làm").
Hệ quả an toàn vì MF-4 chạy trước năm (tháng 11–12) — khuyến nghị Finance ban hành cùng ngày; demo: ban hành ngay sau khi duyệt.

Danh sách trạng thái phải cập nhật (thêm `APPROVED_AWAITING_ISSUE`; neo theo tên, xem §1): "đang làm" (`version.repo.ts` hai truy vấn in-flight, index DB), "tính vào trần/đã gửi"
(`budget-facts.repo.ts` `allocatedOfYear`, `version.repo.ts` `countedInYear`, `cycle/package.service.ts`), hết năm (`version.repo.ts` truy vấn đóng năm, `cycle/cycle-deadline.service.ts`,
`budget.policy.ts` hàm `neverCurrent`), kiểu (`budget.policy.ts` `VersionState`), DTO enum (`budget.dto.ts` ba chỗ, `cycle.dto.ts`, `budget-history.dto.ts`). `proposal.repo.ts`
`inProgressOf` (OD-6, đề xuất "còn đang xử lý"): phiên bản đã được duyệt ⟹ **không** thêm (quyết định đã có; giữ như `APPROVED`). Lane 4 chạy `rg -n "CHANGES_REQUESTED" src` và quyết từng chỗ
theo các nhóm trên; chỗ đọc "hiện hành" (`'APPROVED'` đơn lẻ) **không** đổi.

### 3.6. SPEC tự chế (Owner chưa nói; giữ để code được trong đêm, Owner đổi thì sửa task tương ứng)

| #    | Luật                                                                                                                                 | Nguồn / lý do                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| ST-1 | Route đọc `GET /v1/budget-review-figures` (đèn giữa hai quý)                                                                         | Q-1 = A (diễn giải "đèn vẫn tính liên tục" của R1)                      |
| ST-2 | Một đề nghị `SUBMITTED` mỗi (CC, năm); không rút/sửa đề nghị                                                                         | Chép từ B2                                                              |
| ST-3 | Khi _Chuyển_: báo trưởng phòng **hai** CC (ngoài Người duyệt chi theo R4)                                                            | Thông báo, không đổi tiền/quyền                                         |
| ST-4 | `ASK` của phòng chưa có ngân sách: dùng lại mã `VERSION_IN_FLIGHT`/`BUDGET_IN_PREPARATION`/`FINANCE.SETUP_INCOMPLETE` của phòng nhận | O-4 = A "vẫn chặn khi phiên bản đang làm"; chọn mã có sẵn, không mã mới |
| ST-5 | `APPROVED_AWAITING_ISSUE` hết năm ⟹ `EXPIRED`, `neverCurrent = true`                                                                 | Hệ quả của R5 (chưa từng hiện hành)                                     |
| ST-6 | `proposal.repo.ts` `inProgressOf` không tính phiên bản chờ ban hành                                                                  | Quyết định của Người duyệt chi đã có                                    |
| ST-7 | Hạn mức OTP chép từ hóa đơn: hạn 10', chờ 60 s, 5 mã/giờ/việc, 20 mã/giờ/tài khoản, 5 lần sai ⟹ khóa                                 | Tiền lệ `requests/purchase-invoice/signing/*`                           |
| ST-8 | `BUDGET_VERSION_ISSUED` subject `null`, bấm mở `budgetMine` (không mở `budgetVersionGet`)                                            | Trưởng phòng đọc ngân sách của phòng mình ở `budgetMine`                |

## 4. Mục tiêu (đo bằng §11)

- **G1.** Không còn kỳ tháng mới; nhắc theo quý cho Finance + trưởng phòng; đèn xem được bất cứ lúc nào.
- **G2.** Điều chỉnh chỉ _Chuyển_, Finance thực hiện ngay bằng OTP, luật sàn giữ; Người duyệt chi chỉ xem + được báo.
- **G3.** Trưởng phòng gửi đề nghị _Chuyển_ hai chiều; Finance thực hiện từ đề nghị hoặc từ chối.
- **G4.** Ký biên bản quý, mỗi lần chuyển, ban hành phiên bản đều qua OTP email của Finance, có audit.
- **G5.** Phiên bản MF-4 chỉ thành hiện hành khi Finance ban hành (một OTP cho nhiều phiên bản); seed ban hành sẵn.

## 5. Ngoài phạm vi

- Đổi OTP hóa đơn (Q-6); đổi luật tiền của _Chuyển_; rút/sửa đề nghị; Người duyệt chi từ chối gì ở điều chỉnh; giải trình tháng; rà soát tháng 12.
- Lại _Bổ sung_/_Trả lại_/_Giảm Trần năm_ dưới tên khác; tăng/giảm Trần năm sau khóa.
- FE (chỉ mô tả API); backfill/migrate dữ liệu cũ; đổi `budgetMine`/`budgetTable`.

---

## 6. Contract API (để viết mô tả FE)

| Route (operationId, vai)                                                                                                | Thay đổi                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/budget-review-periods` (`budgetReviewPeriodClose`, FINANCE)                                                   | `month` chỉ 3/6/9; khác ⟹ 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`. Kỳ mới luôn `kind: QUARTER`; đóng quý tính lại seat-tháng 3 tháng của quý (mô tả route). Mô tả `kind`: `MONTH` = kỳ tháng cũ, không tạo nữa                                                 |
| **mới** `POST /v1/budget-review-periods/:id/confirmation-challenges` (`budgetReviewPeriodSignChallengeCreate`, FINANCE) | 201 challenge (`BUDGET_REVIEW.SIGNING_CODE_SENT`). 404 `NOT_FOUND`, 409 `ALREADY_SIGNED`/`CONFIRMATION.NO_LOGIN_EMAIL`, 429 `CONFIRMATION.RATE_LIMITED`                                                                                                        |
| `POST /v1/budget-review-periods/:id/signature` (`budgetReviewPeriodSign`)                                               | Body **bắt buộc** thêm `challengeId, code, statementVersion, statementAccepted`; lỗi thêm 422 `CONFIRMATION.*` (§6.1)                                                                                                                                          |
| **mới** `GET /v1/budget-review-figures` (`budgetReviewFiguresGet`, FINANCE/SPENDING_APPROVER/MANAGER)                   | Query `year` (bắt buộc), `page`, `pageSize ≤ 100`; 200 `BUDGET_REVIEW.FIGURES_RETRIEVED` §3.1                                                                                                                                                                  |
| `POST /v1/budget-adjustments` (`budgetAdjustmentCreate`, FINANCE)                                                       | Chỉ `kind: TRANSFER` (khác ⟹ 422 `KIND_RETIRED`); body thêm `adjustmentRequestId?` + 4 trường OTP; 201 trả điều chỉnh `state: APPROVED`, `decidedBy` = Finance; item thêm `adjustmentRequestId: uuid \| null`                                                  |
| **mới** `POST /v1/budget-adjustments/confirmation-challenges` (`budgetAdjustmentTransferChallengeCreate`, FINANCE)      | Body = body chuyển không OTP; 201 challenge (`BUDGET_ADJUSTMENT.TRANSFER_CODE_SENT`); mọi lỗi kiểm của thực hiện + 429                                                                                                                                         |
| `POST /v1/budget-adjustments/:id/decision` (`budgetAdjustmentDecide`)                                                   | `deprecated`; luôn 409 `BUDGET_ADJUSTMENT.DECISION_RETIRED` (sau kiểm vai)                                                                                                                                                                                     |
| `GET /v1/budget-adjustments`                                                                                            | Không đổi; dữ liệu mới chỉ `TRANSFER`/`APPROVED`                                                                                                                                                                                                               |
| **mới** `POST /v1/budget-adjustment-requests` (`budgetAdjustmentRequestCreate`, MANAGER)                                | §3.2 ⟹ 201 item `BUDGET_ADJUSTMENT_REQUEST.SUBMITTED`; `GIVE` không ngân sách ⟹ 422 `NO_BUDGET`; `ASK` của phòng chưa có ngân sách ⟹ 409 `VERSION_IN_FLIGHT`/`BUDGET_IN_PREPARATION` khi chưa sẵn sàng nhận                                                    |
| **mới** `GET /v1/budget-adjustment-requests` (`budgetAdjustmentRequestList`, FINANCE/MANAGER)                           | Query `year?, state?, costCenterId?, direction?`, phân trang. Item `{ id, year, costCenter{id,code,name}, direction, counterpartCostCenter{…} \| null, amount, reason, state, requestedBy, requestedAt, answeredBy, answeredAt, declineReason, adjustmentId }` |
| **mới** `POST /v1/budget-adjustment-requests/:id/decline` (`budgetAdjustmentRequestDecline`, FINANCE)                   | Body `{ reason 1–1000 }` ⟹ 200 item `BUDGET_ADJUSTMENT_REQUEST.DECLINED`                                                                                                                                                                                       |
| `POST /v1/budget-versions/:id/decision` (`budgetVersionDecide`)                                                         | `APPROVE` ⟹ `state: APPROVED_AWAITING_ISSUE` (mô tả: chưa hiện hành tới khi Finance ban hành)                                                                                                                                                                  |
| Mọi chỗ trả/lọc `state` phiên bản                                                                                       | Enum thêm `APPROVED_AWAITING_ISSUE`                                                                                                                                                                                                                            |
| **mới** `POST /v1/budget-version-issuances/confirmation-challenges` (`budgetVersionIssueChallengeCreate`, FINANCE)      | Body `{ versionIds }` ⟹ 201 challenge (`BUDGET_VERSION.ISSUE_CODE_SENT`)                                                                                                                                                                                       |
| **mới** `POST /v1/budget-version-issuances` (`budgetVersionIssue`, FINANCE)                                             | §3.5 ⟹ 200 `{ versions }` (`BUDGET_VERSION.ISSUED`)                                                                                                                                                                                                            |

Response challenge (mọi route `…/confirmation-challenges`): `{ challengeId, expiresAt, resendAvailableAt, sentTo, statement: { version, text } }` — cùng hình route hóa đơn.

### 6.1. Mã lỗi mới (một mã một HTTP status)

| Mã                                      | HTTP | Khi                                                               | `details`                                            |
| --------------------------------------- | ---- | ----------------------------------------------------------------- | ---------------------------------------------------- |
| `CONFIRMATION.STATEMENT_NOT_ACCEPTED`   | 422  | `statementAccepted` ≠ `true`                                      | —                                                    |
| `CONFIRMATION.STATEMENT_OUTDATED`       | 422  | Phiên bản câu cam kết khác                                        | `currentVersion`                                     |
| `CONFIRMATION.CODE_INVALID`             | 422  | Mã sai, còn lượt                                                  | `attemptsLeft`                                       |
| `CONFIRMATION.CODE_EXPIRED`             | 422  | Không có / hết hạn / đã dùng / đã thay / của người hoặc việc khác | —                                                    |
| `CONFIRMATION.CODE_LOCKED`              | 422  | Sai đủ 5 lần                                                      | —                                                    |
| `CONFIRMATION.SUBJECT_MISMATCH`         | 422  | Nội dung (kỳ, body chuyển, danh sách phiên bản) khác lúc xin mã   | —                                                    |
| `CONFIRMATION.RATE_LIMITED`             | 429  | Chờ 60 s / 5 mã mỗi giờ mỗi việc / 20 mã mỗi giờ mỗi tài khoản    | `retryAfterSeconds`                                  |
| `CONFIRMATION.NO_LOGIN_EMAIL`           | 409  | Người ký không có email đăng nhập                                 | —                                                    |
| `BUDGET_REVIEW.NOT_A_QUARTER_MONTH`     | 422  | Đóng kỳ tháng khác 3/6/9                                          | `month`, `quarterMonths`                             |
| `BUDGET_ADJUSTMENT.KIND_RETIRED`        | 422  | Loại khác `TRANSFER`                                              | `kind`                                               |
| `BUDGET_ADJUSTMENT.DECISION_RETIRED`    | 409  | Gọi route quyết điều chỉnh                                        | —                                                    |
| `BUDGET_ADJUSTMENT_REQUEST.NOT_HEAD`    | 403  | CC không thuộc phòng người gửi làm trưởng                         | `costCenterId`                                       |
| `BUDGET_ADJUSTMENT_REQUEST.OPEN_EXISTS` | 409  | Đã có đề nghị `SUBMITTED` cho (CC, năm)                           | `requestId`                                          |
| `BUDGET_ADJUSTMENT_REQUEST.NOT_FOUND`   | 404  | Id không có                                                       | —                                                    |
| `BUDGET_ADJUSTMENT_REQUEST.NOT_OPEN`    | 409  | Từ chối / chuyển từ đề nghị không còn `SUBMITTED`                 | `state`                                              |
| `BUDGET_ADJUSTMENT_REQUEST.MISMATCH`    | 422  | Chuyển khác năm / khác CC của đề nghị                             | `field ∈ year \| fromCostCenterId \| toCostCenterId` |
| `BUDGET_VERSION.NOT_AWAITING_ISSUE`     | 409  | Ban hành phiên bản không ở `APPROVED_AWAITING_ISSUE`              | `versionId`, `state`                                 |

Thông điệp ở `*.http-errors.ts` của capability (`CONFIRMATION.*` ở `identity-access/public/confirmation.http-errors.ts`). Tái dùng: `BUDGET.YEAR_ENDED`, `BUDGET.VERSION_NOT_FOUND`,
`BUDGET_ADJUSTMENT.NO_BUDGET` (422, chỉ `GIVE`), `BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT` / `BUDGET_IN_PREPARATION` (409, `ASK` của phòng chưa có ngân sách — ST-4), `CYCLE_NOT_LOCKED` (409). Không dùng 410 (manifest `RouteErrorStatus` không có).

## 7. Dữ liệu và migration (expand-only, chạy lại an toàn; số `20261225…` > mọi số của `dev`/`budget-lite`)

1. **Lane 1** `20261225000100_brv2_confirmation_challenges` — bảng `confirmation_challenges` (`id`, `organization_id`, `purpose text` CHECK không rỗng ≤ 60, `subject_key text` ≤ 200,
   `actor_employee_id`, `actor_app_user_id`, `sent_to`, `code_hash`, `statement_version`, `email_outbox_id`, `attempts smallint` 0–5, `expires_at`, `consumed_at`, `superseded_at`,
   `locked_at`, `created_at`); CHECK như `purchase_invoice_signing_challenges` (một trạng thái kết thúc, khóa ⟺ 5 lần, chuỗi không rỗng); index `(actor_employee_id, purpose, subject_key,
created_at DESC)`. **Trigger guard** cùng luật `pi_signing_challenges_guard` (UPDATE chỉ tăng `attempts` và đặt **một** mốc kết thúc `consumed_at`/`superseded_at`/`locked_at`; cấm DELETE,
   TRUNCATE); runtime role `RUNTIME_TABLE_EXCEPTIONS.confirmation_challenges = ['INSERT','SELECT','UPDATE']` (`src/infrastructure/database/database-role-judgement.ts` + spec). Model
   `ConfirmationChallenge` ở `prisma/models/identity-access.prisma`, chủ sở hữu `'identity-access'` trong `PRISMA_MODEL_OWNER` (`test/gates/architecture-boundaries.gate-spec.ts`). Bảng thứ tự
   khóa `docs/rules/database-business.md`: hàng challenge khóa `FOR UPDATE` **sau cùng**, sau mọi khóa nghiệp vụ của bên gọi.
2. **Lane 3** `20261225000200_brv2_adjustment_requests` — bảng `budget_adjustment_requests` theo B2 với: `direction text` CHECK `IN ('GIVE','ASK')` (thay `kind`),
   `counterpart_cost_center_id uuid NULL` CHECK `(direction = 'GIVE') = (counterpart_cost_center_id IS NOT NULL)` và `counterpart_cost_center_id <> cost_center_id`, trạng thái
   `SUBMITTED | TRANSFERRED | DECLINED` (CHECK trạng thái ⇔ cột như B2, `TRANSFERRED` ⟺ `adjustment_id` có), FK `adjustment_id` → `budget_adjustments` RESTRICT, unique một `SUBMITTED`/(CC, năm),
   unique `adjustment_id`, index `(organization_id, year, state)`. `budget_adjustments` **không** thêm cột. Model `BudgetAdjustmentRequest` + quan hệ ngược ở `prisma/models/budgets.prisma`,
   chủ sở hữu `'budgets'` trong `PRISMA_MODEL_OWNER` (B2 D-15). Port B2 D-16: ca `TRUNCATE` của `test/integration/budgets/budget-adjustment-table.integration-spec.ts` liệt kê thêm
   `budget_adjustment_requests`; hàng 11 bảng thứ tự khóa `docs/rules/database-business.md`.
3. **Lane 4** `20261225000300_brv2_version_awaiting_issue_value` — **chỉ** `ALTER TYPE "BudgetVersionState" ADD VALUE IF NOT EXISTS 'APPROVED_AWAITING_ISSUE';` (giá trị enum mới không dùng
   được trong cùng transaction tạo nó — mẫu `20261028100000_final_vocabulary_values`).
4. **Lane 4** `20261225000400_brv2_version_awaiting_issue_index` — `DROP INDEX "budget_versions_in_flight_key"; CREATE UNIQUE INDEX … WHERE "state" IN ('DRAFT','SENT','CHANGES_REQUESTED',
'APPROVED_AWAITING_ISSUE') AND "detached_at" IS NULL;`. Không cột mới (ai/khi ban hành: audit + `confirmation_challenges`).

Lane 2 không có migration. Bằng chứng ký: hàng `confirmation_challenges` đã `consumed_at` + audit có `challengeId`.

## 8. Thông báo in-app (không số tiền) và Audit

(Mail OTP gửi riêng người ký **được** có số tiền — §3.0; chỉ thông báo in-app không có số.)

| Mã mới                                | Lane | Người nhận                            | Tham số                                                                                                          | Bấm mở                        |
| ------------------------------------- | ---- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `BUDGET_QUARTER_REVIEW_HEAD`          | 2    | trưởng phòng hiện tại                 | `costCenterId`, `year`, `month`                                                                                  | `budgetMine`                  |
| `BUDGET_ADJUSTMENT_TRANSFERRED`       | 3    | Người duyệt chi + trưởng phòng hai CC | `adjustmentId`, `year`, `fromCostCenterId`, `toCostCenterId`                                                     | `budgetAdjustmentList`        |
| `BUDGET_ADJUSTMENT_REQUEST_SUBMITTED` | 3    | Finance                               | `adjustmentRequestId`, `costCenterId`, `year`, `direction`                                                       | `budgetAdjustmentRequestList` |
| `BUDGET_ADJUSTMENT_REQUEST_ANSWERED`  | 3    | trưởng phòng đã gửi                   | `adjustmentRequestId`, `costCenterId`, `year`, `direction`, `answer` (`TRANSFERRED`\|`DECLINED`), `adjustmentId` | `budgetAdjustmentRequestList` |
| `BUDGET_VERSION_ISSUED`               | 4    | trưởng phòng của CC (subject `null`)  | `versionId`, `costCenterId`, `year`                                                                              | `budgetMine`                  |

Giữ (chỉ đọc thông báo cũ): `BUDGET_ADJUSTMENT_REQUESTED`, `BUDGET_ADJUSTMENT_DECIDED`. Sửa chữ: `BUDGET_REVIEW_DUE` (quý), `BUDGET_VERSION_DECIDED` (duyệt ⟹ chờ ban hành). Email template
mới `CONFIRMATION_CODE` (lane 1, `notifications/public/notifications.types.ts` `EmailTemplate` + `email/email-templates.mapper.ts`): payload `{ code, expiresAt, title, lines, statement, timeZone }`.
Audit mới: `CONFIRMATION.CODE_SENT`, `CONFIRMATION.CODE_REJECTED` (lane 1, catalog identity, resource `CONFIRMATION_CHALLENGE`); `BUDGET_ADJUSTMENT.TRANSFERRED`,
`BUDGET_ADJUSTMENT_REQUEST.SUBMITTED|DECLINED|TRANSFERRED` (lane 3); `BUDGET_VERSION.ISSUED` (lane 4); `BUDGET_REVIEW.PERIOD_SIGNED` thêm khóa `challengeId` (lane 2).
Gate audit (`test/gates/audit-action-catalog.gate-spec.ts`): `DYNAMIC_ACTION_FAMILIES` (`audit-action-catalog.policy.ts`) có `source` trỏ `budget-adjustment-decision.service.ts:102` — L3 bỏ
dòng ghi động ở đó thì sửa `source` sang file còn ghi `BUDGET_ADJUSTMENT.${…}` (hoặc ghi chuỗi tĩnh và giữ family cho dữ liệu cũ); L1 thêm family `CONFIRMATION.` thì sửa ca
"registers all 5 dynamic action families" của `.spec.ts`. Gate kiểm **đúng số dòng** callee (`budget-facts.service.ts` `budgetAuditEvent`): hàm mới của `BudgetFactsService` chỉ thêm **cuối class**.

## 9. Seed `shared-demo-v5` (2–3 bản ghi mỗi trạng thái mới; ngày tương đối; seed đi cùng lane)

Bước seed đăng ký ở `src/cli/seed/seed-steps.ts` (`allSteps`, `AFTER_EVERY_REQUEST`) + `seed-steps.spec.ts`; số khóa ở `test/integration/installation/seed-rerun.integration-spec.ts`. Lane nào đổi
số thì **lane đó** sửa seed-rerun (CI của lane phải xanh); J chỉ kiểm.

- **Lane 1:** cổng `readConfirmationCode` (seed-run, seed.command, local-seed facade). Không dữ liệu.
- **Lane 2 (O-3 = A, O-5 = B):** v5 **không** chạy `demo.budget-reviews` (`NOT_IN_V5`, D-37 — giữ) ⟹ v5 không có kỳ rà soát nào. Chỉ sửa hàm `reviews` của `demo.steps.ts` (cho fixture khác): đóng chỉ
  tháng `isQuarterMonth` ≤ tháng vừa hết (và ≤ 10 như hiện hành), ký quý cũ bằng challenge + `readConfirmationCode`; spec `budget-reviews.steps.spec.ts`. **Không** gọi `noticeDue` từ seed, không
  thêm cổng seed thông báo quý (D-12 bỏ). Demo: Finance đóng quý 9 rồi ký bằng OTP trực tiếp.
- **Lane 3:** fixture `budgetAdjustments` chỉ `TRANSFER`, thực hiện bằng OTP: 3 chuyển `APPROVED` (ENG→DES như hiện có, FIN→DES, một `COST_CENTER_CHANGE` nếu fixture có phòng đổi CC; không có ⟹
  ENG→FIN). Bước mới `budget-adjustment-requests.steps.ts`: đề nghị 2 `SUBMITTED` (1 `GIVE`, 1 `ASK`), 2 `TRANSFERRED` (1 mỗi chiều, **mỗi cái tạo một** điều chỉnh `APPROVED` kèm OTP), 2 `DECLINED`.
  Tổng điều chỉnh: **5 `APPROVED`** (3 + 2), không còn `PENDING`. L3 đăng ký bước mới ở `seed-steps.ts` **trong** `afterRequests(...)` ngay sau `BUDGET_ADJUSTMENT_STEPS` và thêm key vào
  `AFTER_EVERY_REQUEST` (không dời tiền trước khi các Request seed được kiểm — `budgetLiteCapSteps`), sửa `seed-steps.spec.ts`, và sửa seed-rerun: `budgetAdjustments: { APPROVED: 5 }`, thêm
  `budgetAdjustmentRequests: { SUBMITTED: 2, TRANSFERRED: 2, DECLINED: 2 }` (truy vấn `budget_adjustment_requests` nhóm theo `state`).
- **Lane 4 (`budget.steps.ts`):** `approve` chỉ duyệt như cũ; **`versionTurn`** thêm nhánh `APPROVED_AWAITING_ISSUE` + `stage === 'APPROVED'` ⟹ `act('Finance ban hành phiên bản', issue)` (Finance
  challenge `{versionIds:[id]}` ⟹ `readConfirmationCode` ⟹ `POST /budget-version-issuances`) — chạy lại sau lỗi giữa duyệt và ban hành vẫn tới đích. Mọi phiên bản năm nay `APPROVED`
  (seed-rerun `budgetVersionsOfTheYear: { APPROVED: 4 }` giữ). Năm sau giữ ở đề xuất (Owner Y4 02/12) ⟹ **không** có bản ghi `APPROVED_AWAITING_ISSUE` (Q-5 = A; demo tạo trực tiếp). Không chạm
  `prepareTurn` (B1) và bước năm sau.
- **J:** kiểm đăng ký + số seed-rerun của L3/L4 (không tự đặt số), README `shared-demo-v5/README.md` §5, CI seed v5 xanh.

## 10. Ca ma trận đổi (`docs/reviews/audits/case-matrix-2026-12-03/CASE-MATRIX-A.md`)

| Ca                                                    | Đổi                                                                                                              |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| SBF-11 C1, `SBF11-H-001`                              | Chốt **quý** (ngày làm việc thứ 5 tháng 4/7/10); tháng khác không chốt                                           |
| C3, `SBF11-H-003`, `-H-011`                           | Ảnh chụp chỉ ở quý; đèn giữa quý đọc ở `budgetReviewFiguresGet`; ký bằng OTP                                     |
| C4, `SBF11-H-004`, `-E-006`                           | Ký biên bản quý bằng OTP; thêm ca OTP sai/khóa/hết hạn/khác kỳ                                                   |
| C5, `SBF11-H-005`                                     | Chỉ _Chuyển_, Finance thực hiện bằng OTP, Người duyệt chi được báo                                               |
| `SBF11-H-006`, `-E-015`, `-E-016`, `-E-025`, `-E-026` | Bỏ (Người duyệt chi không quyết) ⟹ thay bằng ca `DECISION_RETIRED` 409 và ca Finance từ chối **đề nghị**         |
| `SBF11-E-001`, `-E-009`                               | Thêm `NOT_A_QUARTER_MONTH` (tháng 1–2, 4–5, 7–8, 10–12)                                                          |
| `SBF11-E-011`                                         | Thay bằng `KIND_RETIRED` (Bổ sung/Giảm Trần)                                                                     |
| `SBF11-E-012`, `-E-013`, `-E-014`, `-H-010`, `-E-017` | Giữ, chỉ còn _Chuyển_ (sàn, vượt nguồn, đổi CC, ngưỡng nguồn)                                                    |
| mới                                                   | Đề nghị GIVE/ASK: gửi, trùng mở, không phải trưởng phòng, chuyển từ đề nghị (khớp/lệch), từ chối                 |
| MF-4 B5/B6, `MF4-E-022`                               | Duyệt ⟹ chờ ban hành; Finance ban hành OTP (nhiều phiên bản/một mã); Request trước ban hành `NO_APPROVED_BUDGET` |
| `MF4-E-009`                                           | Không còn _Giảm Trần năm_: Trần sau khóa cố định                                                                 |

## 11. Tiêu chí chấp nhận (đo được; lỗi assert `error.code`; luật tiền + OTP có integration DB thật)

| #     | Given / When / Then                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Lane            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| AC-1  | Integration lõi: `issue` ⟹ hàng + outbox có `payload.code` 6 số; `verify` đúng ⟹ `OK`, `consumed_at` có; lần 2 cùng mã ⟹ `CODE_EXPIRED`; sai 4 lần ⟹ `attemptsLeft` 4→1 và số lần **được commit**; lần 5 ⟹ `CODE_LOCKED`; khác subject ⟹ `SUBJECT_MISMATCH`; hết hạn (now + 11') ⟹ `CODE_EXPIRED`; issue lần 2 trong 60 s ⟹ `RATE_LIMITED` có `retryAfterSeconds`; issue mới ⟹ mã cũ `CODE_EXPIRED`                                                                                                                                                                                                                                                                      | 1               |
| AC-2  | Unit policy: hash khác khi đổi purpose/subject/challenge; `timingSafeEqual`; che email (`ab***@x.com`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 1               |
| AC-3  | `POST /budget-review-periods` tháng 5 ⟹ 422 `BUDGET_REVIEW.NOT_A_QUARTER_MONTH` `details.month = 5`; tháng 12 cũng vậy; tháng 9 đã hết ⟹ 201 `kind: QUARTER`. **Integration seat-tháng (O-1):** có seat-tháng tháng 8 đã tính, ghi thay đổi seat có ngày hiệu lực trong tháng 8 (sau 31/08), đóng quý 9 ⟹ hàng seat-tháng tháng 8 đổi theo (tháng 7, 8, 9 đều được tính lại)                                                                                                                                                                                                                                                                                             | 2               |
| AC-4  | Unit `reviewReminderFor`: ngày làm việc thứ 5 của 4/7/10 ⟹ quý 3/6/9; của 2, 5, 11, 1 ⟹ `null`. Unit/integration `noticeDue`: trưởng phòng **đang tại chức** của mọi CC có ngân sách nhận `BUDGET_QUARTER_REVIEW_HEAD` một lần (chạy 2 lần ⟹ vẫn 1); phòng chỉ có người **sắp** nhận ⟹ 0 thông báo (D-17); `warnIdleRatio` vẫn chạy ở ngày làm việc thứ 5 của tháng không phải quý (O-2)                                                                                                                                                                                                                                                                                 | 2               |
| AC-5  | Integration ký quý: challenge ⟹ ký với mã đúng ⟹ 200 `SIGNED`, audit có `challengeId`; mã sai ⟹ 422 `CONFIRMATION.CODE_INVALID` và kỳ vẫn chưa ký; mã của kỳ khác ⟹ `SUBJECT_MISMATCH`; kỳ đã ký ⟹ challenge 409 `ALREADY_SIGNED`; Manager gọi ⟹ 403                                                                                                                                                                                                                                                                                                                                                                                                                     | 2               |
| AC-6  | `GET /budget-review-figures?year=Y`: Finance thấy mọi CC có ngân sách với `light`; Manager chỉ CC mình; với **năm nay**, số `forecast` = `forecastsOf` của cùng CC                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2               |
| AC-7  | `POST /budget-adjustments` `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` ⟹ 422 `KIND_RETIRED`; `POST /:id/decision` ⟹ 409 `DECISION_RETIRED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 3               |
| AC-8  | Integration chuyển: cơ sở ENG 200 tr, dự kiến 150 tr; chuyển 40 tr ENG→DES với OTP ⟹ 201 `APPROVED`, `yearFacts` ENG base −40 tr, DES +40 tr, tổng không đổi; Người duyệt chi + 2 trưởng phòng có `BUDGET_ADJUSTMENT_TRANSFERRED`; chuyển 60 tr ⟹ 422 `BELOW_FORECAST_FLOOR`, không đổi gì; body đổi số tiền sau khi xin mã ⟹ `SUBJECT_MISMATCH`                                                                                                                                                                                                                                                                                                                         | 3               |
| AC-9  | Integration: chuyển cho CC chưa có ngân sách ⟹ phiên bản `ADJUSTMENT` hiện hành (R-48) như cũ; `COST_CENTER_CHANGE` vượt phần còn lại ⟹ `OVER_REMAINING`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 3               |
| AC-10 | Integration đề nghị: Manager `GIVE` thiếu counterpart ⟹ 422 `VALIDATION_ERROR`; gửi lần 2 ⟹ 409 `OPEN_EXISTS`; Finance chuyển với `adjustmentRequestId` từ CC khác ⟹ 422 `MISMATCH` `field=fromCostCenterId`; khớp ⟹ `TRANSFERRED`, trưởng phòng nhận `ANSWERED`; từ chối ⟹ `DECLINED`; từ chối lần 2 ⟹ 409 `NOT_OPEN`. **O-4:** phòng chưa có ngân sách hiện hành gửi `ASK` ⟹ 201; cùng phòng có phiên bản đang làm ⟹ 409 `BUDGET_ADJUSTMENT.VERSION_IN_FLIGHT`, có BM-10 chờ ⟹ 409 `BUDGET_IN_PREPARATION`; `GIVE` của phòng chưa có ngân sách ⟹ 422 `NO_BUDGET`; Finance chuyển từ `ASK` đó ⟹ phòng có phiên bản `ADJUSTMENT` hiện hành (R-48), đề nghị `TRANSFERRED` | 3               |
| AC-11 | Integration MF-4: Người duyệt chi duyệt ⟹ `APPROVED_AWAITING_ISSUE`; Request của CC/năm đó ⟹ chặn `NO_APPROVED_BUDGET`; tạo phiên bản thứ hai ⟹ bị chặn như đang làm; Finance ban hành 2 phiên bản bằng 1 OTP ⟹ cả hai `APPROVED`, cam kết chờ gắn vào, `BUDGET_VERSION_ISSUED`; một id không chờ ban hành ⟹ 409 `NOT_AWAITING_ISSUE` và **không** phiên bản nào đổi                                                                                                                                                                                                                                                                                                     | 4               |
| AC-12 | Tổng ≤ Trần − Dự phòng kho tính cả phiên bản chờ ban hành (unit/integration quanh `allocatedOfYear`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 4               |
| AC-13 | Seed v5 sau `seed:reset` (seed-rerun khóa số): 0 hàng `budget_review_periods` (D-37, O-3); điều chỉnh chỉ `TRANSFER`/`APPROVED` = **5**; đề nghị `SUBMITTED` 2 / `TRANSFERRED` 2 / `DECLINED` 2; mọi phiên bản năm nay `APPROVED` (4); `stockIdleTasks` không đổi; job seed v5 + seed-rerun trên CI xanh                                                                                                                                                                                                                                                                                                                                                                 | L3, L4 (J kiểm) |
| AC-14 | `pnpm arch:check` xanh: `budgets` không import `requests`; `identity-access` không import `budgets`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 1–4             |

**Test cũ phải sửa (không xóa — `AGENTS.md`):** ca dùng `SUPPLEMENT`/`RETURN`/`CEILING_REDUCTION` qua route ⟹ (a) luật dùng chung với _Chuyển_ (sàn, ngưỡng nguồn, R-48) viết lại bằng
`TRANSFER`; (b) luật chỉ của loại đã bỏ (phần chưa phân bổ, hạ trần) ⟹ thành ca `KIND_RETIRED`; ca route `decision` ⟹ ca `DECISION_RETIRED`; unit `budget-adjustment.policy.spec.ts` giữ nguyên.
File: `test/support/adjustment-calls.ts`, `test/integration/budgets/budget-adjustment.integration-spec.ts`, `budget-threshold-alert.integration-spec.ts`,
`test/integration/requests/budget-adjustment-effective.integration-spec.ts`, `test/http/budgets/budget-adjustments.http-spec.ts`, `src/cli/seed/steps/budget-adjustments.steps.spec.ts`,
`test/integration/budgets/budget-adjustment-table.integration-spec.ts` (TRUNCATE, D-16), `test/integration/installation/seed-rerun.integration-spec.ts`, `src/cli/seed/seed-steps.spec.ts` (lane 3);
`test/integration/budgets/budget-review*.integration-spec.ts`, `test/http/budgets/budget-review-periods.http-spec.ts`, `seat-month-recorded-price.integration-spec.ts`,
`src/cli/seed/steps/budget-reviews.steps.spec.ts` (lane 2); `test/support/builders/budget.builder.ts` (`approvedBudget` ⟹ duyệt + ban hành), `test/flows/mf4-budget.flow-spec.ts`,
`test/http/budgets/budget-bm10-routes.http-spec.ts`, `src/cli/seed/steps/budget.steps.spec.ts` **và 14 suite duyệt qua `harness.decideVersion`** (lane 4): `test/e2e/budget-version.e2e-spec.ts`,
`test/integration/_serial/database-runtime-role-budget-write.integration-spec.ts`, `test/integration/budgets/{budget-attachment-access, budget-lifecycle-guards, budget-version-history,
budget-version-legacy-quarters, budget-version-sod8, version-checklist}.integration-spec.ts`, `test/integration/installation/budget-rejection-compatibility.integration-spec.ts`,
`test/integration/organization/budget-notices.integration-spec.ts`, `test/integration/requests/{budget-decisions, budget-proposal-succession, budget-year-end,
budget-year-ended-writes}.integration-spec.ts`. Lệnh kiểm: `rg -n "decideVersion\(|budget-versions/.*/decision" test src/cli`. Suite nào assert `APPROVED` hoặc cần ngân sách hiện hành sau
duyệt ⟹ thêm ban hành (helper ban hành mới ở file support riêng — `budget-harness.ts` đã 394/400 dòng); suite chỉ kiểm quyết định ⟹ đổi assert sang `APPROVED_AWAITING_ISSUE`. Ghi mỗi ca đổi
trong commit message (tên ca cũ → mới).

## 12. Tài liệu phải sửa (lượt đồng bộ tài liệu, sau merge — không thuộc lane code)

- **QĐ mới** (đề xuất `QĐ-122a…e`; số chốt ở lượt đồng bộ): (a) chỉ rà soát quý — **thay phần chốt tháng của `QĐ-111ae`** (giữ quý, giữ "Chỉ Finance ký" + OTP), làm rõ `QĐ-116bc`;
  (b) điều chỉnh chỉ _Chuyển_, Finance thực hiện bằng OTP, Người duyệt chi chỉ xem + được báo — **thay `QĐ-111ag`** (bỏ 3 loại, bỏ duyệt), sửa `QĐ-114a` (chỉ Finance), `QĐ-97a` (bỏ
  _Giảm Trần năm_; Trần sau khóa cố định); (c) đề nghị _Chuyển_ hai chiều của trưởng phòng; (d) OTP Finance cho ký quý/chuyển/ban hành; (e) MF-4 Duyệt ⟹ chờ ban hành ⟹ Finance ban hành
  bằng OTP — sửa `QĐ-111ad` ("Duyệt ⟹ hiện hành"), `QĐ-97c`/`QĐ-111ag` (ngân sách hiệu lực = phiên bản **đã ban hành** + chuyển). `SoD-8`/`QĐ-82l(7)`: chỉ còn cho phiên bản.
- BRD `FR-5.15` (B6 ban hành), `FR-5.17` (chỉ quý, đèn xem lúc nào cũng được), `FR-5.18` (chỉ _Chuyển_, OTP, đề nghị); `FR-8.x` nếu có bảng vai.
- Sơ đồ: `MF-4-annual-department-budget-setting.{md,drawio,png}` (B5 → **B6 Finance ký ban hành** → hiện hành; gỡ "duyệt điều chỉnh" khỏi làn Người duyệt chi); `SBF-11-period-cost-attribution.{md,drawio,png}`
  (C1/C3 theo quý; C5 Finance thực hiện _Chuyển_ + OTP; nhánh đề nghị của trưởng phòng). SM phiên bản (thêm `APPROVED_AWAITING_ISSUE`), SM điều chỉnh, ERD (2 bảng mới).
- US/UC EP-06, EP-12 (ký, điều chỉnh); case matrix §10; mô tả FE `Docs/Figma UI-UX/API-Integration/flows/in-year-budget-review.md`, `annual-budget.md` theo §6; BE `src/modules/budgets/README.md`
  (J), `docs/rules` nếu nêu SoD điều chỉnh.

## 13. Song song và rủi ro

- **Gói ngân sách gọn đã ở gốc** (`8a768eaf1`): không lane nào sửa file của A (`requests/spend/*`, `budget-lite-cap.steps.ts`) hay C (`stock-review/*`, `stock-idle-task/*`,
  `shared-pool-line/*`, `budget-lite-stock.steps.ts`). L4 sửa danh sách trạng thái trong file B1 đã đụng (`budget.policy.ts`, `version.repo.ts`, `budget.dto.ts`) — đã ở base, không còn xung đột ghép.
- `feat/plan-switch`, `fix/pre-demo-pass1`: không đụng file của gói (migration `20261223…` < `20261225…`; **chưa xác minh** lại tip mới nhất).
- Rủi ro lớn nhất: lane 4 đổi nghĩa "duyệt" ⟹ 14 suite duyệt qua `decideVersion` + `approvedBudget` + flow MF-4 phải đi qua ban hành (§11); bỏ sót ⟹ integration đỏ diện rộng trên CI.
- **Gate đếm/trần dễ vấp lúc đêm:** `test/gates/test-support-structure.gate-spec.ts` trần **400 dòng** mỗi file `test/support` (`openapi-example-manifest.ts` 398, `api-coverage-manifest.ts` 397,
  `api-collection-registry-nested.ts` 367, `budget-harness.ts` 394) ⟹ mỗi lane đặt phần của mình ở file support riêng (PLAN §Neo); `test/http/platform/openapi-presentation.http-spec.ts`
  `toHaveLength(491)` ⟹ mỗi lane cộng số route của mình (L2 +2, L3 +4, L4 +2; sau ghép **499**); seed-rerun (§9).

## 14. Điều chưa xác minh

- `AccountRateLimiter` ở `AccountRateLimitModule` (đã kiểm); fail-open khi graph không có `ThrottlerStorage` (CLI). Lane 1 vẫn kiểm DI + gate `extension-wiring`/`module-graph`.
- Prisma chạy mỗi migration trong một transaction ⟹ tách giá trị enum (mục 7.3) là cần (theo tiền lệ repo; index dùng giá trị mới).
- Có đường nào khác (sự kiện seat) tự tính lại seat-tháng của tháng cũ không — chưa kiểm; O-1 = A bù bằng đóng quý tính lại 3 tháng.
- (Bỏ ở 1.1) "B2 gọi `noticeDue` qua service" là **sai**: B2 chỉ đi qua HTTP API (B2 D-12); D-12 bỏ theo O-5 = B, seed không gọi `noticeDue`.

## 15. Câu hỏi Owner (PLAN code theo khuyến nghị)

| #   | Câu hỏi                                                                       | A                                                                                                 | B                                                | Khuyến nghị                                                             |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------- |
| Q-1 | Đèn "tính liên tục" khi bỏ kỳ tháng                                           | Thêm `GET /v1/budget-review-figures` (đọc, không ghi)                                             | Không route; đèn chỉ ở quý                       | **A** (R1 nói đèn vẫn tính liên tục; hôm nay đèn chỉ có trong ảnh chụp) |
| Q-2 | Route `POST /budget-adjustments/:id/decision`                                 | Giữ, `deprecated`, luôn 409 `DECISION_RETIRED`                                                    | Gỡ route (404)                                   | **A** (FE cũ nhận mã rõ; không phải sửa manifest gate)                  |
| Q-3 | Dữ liệu cũ (kỳ tháng, điều chỉnh `PENDING`/3 loại bỏ)                         | Giữ đọc được, không migrate; `seed:reset` sau merge; `PENDING` cũ đứng yên (không quyết được nữa) | Migration dọn/đổi                                | **A**                                                                   |
| Q-4 | Từ lúc duyệt tới lúc ban hành                                                 | Chưa hiện hành: Request `NO_APPROVED_BUDGET`, cam kết chờ, gắn khi ban hành                       | Hiện hành ngay khi duyệt, ban hành chỉ là chữ ký | **A** (đúng chữ R5)                                                     |
| Q-5 | Seed có bản ghi `APPROVED_AWAITING_ISSUE`?                                    | Không (giữ Y4: năm sau dừng ở đề xuất; demo tạo trực tiếp)                                        | Đưa 2 phòng năm sau tới chờ ban hành             | **A**                                                                   |
| Q-6 | OTP hóa đơn                                                                   | Giữ nguyên tối nay; hợp nhất vào lõi sau demo (backlog)                                           | Chuyển hóa đơn sang lõi tối nay                  | **A** (không đổi contract hóa đơn, không rủi ro demo)                   |
| Q-7 | Đề nghị `GIVE`: Finance được chọn phòng nhận khác phòng trưởng phòng đề xuất? | Được (chỉ phòng của trưởng phòng phải khớp); `ASK` Finance chọn nguồn                             | Phải đúng phòng đề xuất                          | **A** (R2: "chỉ là đề nghị, Finance quyết")                             |
| Q-8 | Bỏ _Giảm Trần năm_ ⟹ lãnh đạo lấy tiền sau khóa không làm được trong hệ thống | Chấp nhận; Trần sau khóa cố định; sửa `QĐ-97a`                                                    | Giữ _Giảm Trần năm_                              | **A** (đúng chữ R3)                                                     |

**Đã chốt sau review 1.0** (`coordinator/2026-12-03d/DECISIONS.md`): O-1 = A (đóng quý tính lại seat-tháng 3 tháng — §3.1, AC-3), O-2 = A (rà soát kho/việc kho hằng tháng — §3.1),
O-3 = A (giữ D-37; v5 không có kỳ rà soát — §9, AC-13), O-4 = A (`ASK` của phòng chưa có ngân sách — §3.2, AC-10, ST-4), O-5 = B (bỏ D-12 — §9). Không còn câu mở.
