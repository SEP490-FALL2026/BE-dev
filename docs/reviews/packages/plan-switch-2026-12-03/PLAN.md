# PLAN 2.2 — Đổi gói của một người (GH-4 + "thay cho" + tự mở thu hồi) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (một chat làm tuần tự). Mỗi task: `superpowers:test-driven-development` +
> `agent-skills:incremental-implementation`; kiểm nhanh BE: skill `be-quick-check`; migration: `/create-migration` (+ agent `prisma-migration-reviewer` nếu có); API:
> `agent-skills:api-and-interface-design`; đỏ lạ: `superpowers:systematic-debugging`; cuối gói: `superpowers:verification-before-completion`. Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết PLAN:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`, `superpowers:receiving-code-review`,
> `superpowers:verification-before-completion`. Bản 2.1 áp `REVIEW-opus.md` lượt 1 và lượt 2 R2-1…R2-6 (bảng: `REVIEW-APPLIED.md`) và **Owner chốt 03/12 Q-1…Q-9** (`OPEN-QUESTIONS.md`).

**Goal:** Một người không giữ/xin hai gói `K1`/`K2` của cùng ứng dụng; Request cấp mới khai "thay cho" quyền đang giữ; cấp xong hệ thống tự mở (hoặc thêm lý do vào) thu hồi gói cũ;
cấp đổi gói trên cùng thuê bao bị từ chối rõ.

**Architecture:** Luật GH-4 thuần ở `requests/plan-switch/plan-switch.policy.ts`; dữ kiện qua `CatalogApi` (gói cùng ứng dụng) + `LicensingApi.getSeatsHeldInPlans` + `grantsOfChains`
(nhận diện quyền theo vai) + `RequestLimitsRepo`. Request lưu cột mới `access_requests.switch_from_assignment_id`. Licensing có API đi tới `liveSuccessorOf`. Hoàn tất cấp khóa
employee + tác vụ thu hồi của bản ghi sống **trước** `reportOutcome`; requests mở `openRevocation(source 'PLAN_SWITCH')`. Writer từ chối cùng thuê bao.

**Tech Stack:** NestJS + Prisma + PostgreSQL, Zod DTO, Jest (unit local; integration/http trên CI GitHub).

**Spec:** `SPEC.md` 2.2 (2.2 chỉ sửa AC-18 theo Q-A1) · **Nghiên cứu:** `RESEARCH.md` · **Quyết định:** `OPEN-QUESTIONS.md` (Owner chốt 03/12).

## Global Constraints

- Nhánh `feat/plan-switch` từ `origin/dev` mới nhất, **sau khi** `it-evidence-file`, `invoice-one-touch`, `f1-boundary-month` đã vào `dev` (gói này merge **cuối**); nếu chưa vào, code
  từ `dev` hiện có và rebase trước khi push lần cuối. Push nhánh được; **không** push `dev`/`main`, không mở PR.
- Commit: `feat(requests|licensing): … (plan-switch Tn)` · `test(...)` · `docs: … (plan-switch Tn)`. Không dòng co-author.
- Mã đúng chữ: `ACCESS_REQUEST.HOLDS_OTHER_PLAN`, `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`, `ACCESS_REQUEST.SWITCH_SOURCE_INVALID` (422), `ACCESS_REQUEST.SWITCH_SOURCE_BUSY` (409),
  `RENEWAL_REQUEST.SWITCH_PENDING`, `PROVISIONING.SWITCH_SAME_SUBSCRIPTION`; lý do mục phiếu `DUPLICATE_APPLICATION_IN_TICKET`; lý do dòng nhóm `HOLDS_OTHER_PLAN`; nguồn
  `PLAN_SWITCH`; Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` (mode `REVOKE_AFTER_GRANT` | `NOTHING_TO_REVOKE` | `NOT_REVOKED`).
- Trường API: body `switchFromAssignmentId`; đọc `planSwitch`; preview `otherPlansHeld`. Cột: `access_requests.switch_from_assignment_id`. Migration ngày **≥ `20261223`** và > migration cuối của `dev`.
- **Không** đọc/ghi `replaces_assignment_id` (R-49) cho đổi gói; test R-49/MF-3 hiện có không sửa số, không xóa. **Không** hiện thực đổi tại chỗ (Q-6).
- GH-4: cùng `application_id`, cả hai gói `K1`/`K2`; quyền `PERSONAL`, mở, không cờ máy, **không phải quyền theo vai** (SPEC §3.6); quyền đang có tác vụ thu hồi sống **vẫn tính và vẫn làm nguồn được** (Q-8).
- Hạn tác vụ: `dueOn` = ngày hoàn tất cấp + **2 ngày làm việc** (Q-3) — `addWorkingDays(date, 2, nonWorkingDates)` (`src/core/working-days.ts:29`), ngày nghỉ lấy như các nơi đang gọi hàm này. `fromPaidThroughOn` = `k1PaidThroughOn(billingAnchorOn, today, personalCommitmentMonths)`
  (`src/core/term-limit.ts:282-292`; một trong hai cột null ⟹ null; file này cũng bị `f1-boundary-month` sửa — rebase).
- Bằng chứng hoàn tất thu hồi **bắt buộc tệp** (gói `it-evidence-file`): test hoàn tất tác vụ `PLAN_SWITCH` gắn tệp theo helper test của gói đó.
- Mỗi luật mới có spec assert `error.code`/số; refactor giữ kiểm tra cũ; spec cạnh file; không đổi nghiệp vụ ngoài SPEC.
- Kiểm local mỗi task: `pnpm typecheck` · `pnpm exec eslint <file đổi>` · `pnpm rules:check` · `pnpm arch:check` · `pnpm jest <spec>`; task có route thêm `pnpm test:http -- <tên>`;
  migration/gate thêm `pnpm test:gates`. **Không** chạy full suite local; integration trên CI (`gh workflow run ci.yml --ref feat/plan-switch`).

## Review Focus

1. **Người đã giữ 2 gói cùng ứng dụng (dữ liệu cũ)** ⟹ preview liệt kê cả hai, gửi chỉ được khi khai một; quyền còn lại không bị đụng; Request tiếp tục trễ không bị GH-4 — T1, T3a.
2. **Bản ghi của quyền cũ đổi giữa lúc gửi và lúc cấp** (hết hạn, Request tiếp tục nối record, **gia hạn thuê bao `RENEWAL_CARRY`**, bàn giao sang người khác) ⟹ thu hồi đúng bản ghi sống của
   **cùng người**, hoặc không gì — T5a, T5b (AC-9, AC-16).
3. **Hoàn tất cấp song song ghi nghỉ việc / MF-5 mở thu hồi cùng seat** ⟹ một tác vụ sống, đủ lý do, không 40P01 — T5b (AC-17).
4. **Quyền cũ đang bị thu hồi trước lúc gửi** (ghost seat trong ân hạn, hết hạn nhà thầu) ⟹ vẫn gửi được, cấp xong thêm lý do — T1, T5b (AC-8).
5. **Gửi lại sau _Trả về_** khi người dùng đã mất quyền cũ hoặc có Request khác ⟹ kiểm lại GH-4 và `X`; không đổi được `switchFromAssignmentId` — T3a.

---

## Đồ thị phụ thuộc

```text
T1 (policy) ─┬─ T3a (submit) ─ T3b (preview) ─ T4 (phiếu/nhóm) ─ CK-1
T2 (migration)┘
CK-1 ─ T5a (licensing liveSuccessorOf + khóa trước reportOutcome) ─ T5b (requests mở PLAN_SWITCH) ─ T5c (thông báo theo nguồn) ─ T6 (cùng thuê bao) ─ T7 (Request tiếp tục) ─ CK-2
CK-2 ─ T8a (đọc + OpenAPI) ─ T8b (AI SAME_GROUP_HELD) ─ T9 (seed) ─ T10 (docs) ─ CK-3
```

Thứ tự: T1 ⟹ T2 ⟹ T3a ⟹ T3b ⟹ T4 ⟹ CK-1 ⟹ T5a ⟹ T5b ⟹ T5c ⟹ T6 ⟹ T7 ⟹ CK-2 ⟹ T8a ⟹ T8b ⟹ T9 ⟹ T10 ⟹ CK-3.

## Bước 0

- [ ] Worktree riêng, nhánh `feat/plan-switch` từ `origin/dev`; `pnpm install --frozen-lockfile && pnpm typecheck` xanh.
- [ ] Ghi sha gốc + `ls prisma/migrations | tail -3` + trạng thái 3 gói đi trước (đã vào `dev` chưa) vào `docs/reviews/packages/plan-switch-2026-12-03/PROGRESS.md` (tạo mới trên nhánh code).
- [ ] Baseline xanh: `pnpm jest src/modules/requests/request-intake src/modules/requests/request-limits src/modules/requests/grant src/modules/licensing/assignment src/modules/licensing/provisioning/tasks`.

---

## T1 (S) — Luật GH-4 và kiểm `X` (thuần)

**Files:** Create `src/modules/requests/plan-switch/plan-switch.policy.ts` + `.spec.ts`.

**Produces:**

```ts
export interface HeldOtherPlan {
  assignmentId: string;
  planId: string;
  planName: string;
  provisioningType: 'K1' | 'K2';
  revocationUnderWay: boolean;
  renewalOpenRequestId: string | null;
  beingSwitchedByRequestId: string | null;
}
export interface OtherPlanFacts {
  targetType: string;
  held: HeldOtherPlan[];
  openOtherPlanRequest: { requestId: string; planId: string } | null;
}
export type SwitchSourceInvalid =
  'NOT_HELD' | 'NOT_SAME_APPLICATION' | 'SAME_PLAN' | 'TYPE_NOT_SWITCHABLE' | 'NOT_GRANTED' | 'ROLE_RIGHT';
export type SwitchSourceBusy = 'RENEWAL_OPEN' | 'ALREADY_BEING_SWITCHED';
export type Gh4Verdict =
  | { ok: true; switchFrom: HeldOtherPlan | null; untouched: HeldOtherPlan[] }
  | { ok: false; code: 'HOLDS_OTHER_PLAN'; held: HeldOtherPlan[] }
  | { ok: false; code: 'OTHER_PLAN_REQUEST_OPEN'; requestId: string; planId: string }
  | { ok: false; code: 'SWITCH_SOURCE_INVALID'; reason: SwitchSourceInvalid }
  | { ok: false; code: 'SWITCH_SOURCE_BUSY'; reason: SwitchSourceBusy; requestId: string };
export function judgeGh4(
  facts: OtherPlanFacts,
  switchFromAssignmentId: string | null,
  invalidSource: SwitchSourceInvalid | null,
): Gh4Verdict;
```

`held` đã **loại** quyền theo vai (T3a lọc); `invalidSource` là kết quả kiểm `X` không nằm trong `held` (người khác/khác ứng dụng/cùng gói/K4/chưa cấp xong/theo vai), T3a tính.

- [ ] Test (bảng SPEC §3.1): đích `K4` ⟹ `ok` kể cả có `held`; không `held` + không khai ⟹ `ok, switchFrom null`; không `held` + khai ⟹ `SWITCH_SOURCE_INVALID NOT_HELD`; một `held` không khai
      ⟹ `HOLDS_OTHER_PLAN`; hai `held` khai cái thứ hai ⟹ `ok`, `untouched.length 1`; `openOtherPlanRequest` ⟹ `OTHER_PLAN_REQUEST_OPEN` **trước** mọi kiểm `X`; `held[0].revocationUnderWay = true`
      và khai nó ⟹ **`ok`** (Q-8); `renewalOpenRequestId` ⟹ `SWITCH_SOURCE_BUSY RENEWAL_OPEN` + `requestId`; `beingSwitchedByRequestId` ⟹ `ALREADY_BEING_SWITCHED`; `invalidSource` ⟹ trả đúng `reason`.
- [ ] `pnpm jest src/modules/requests/plan-switch` FAIL ⟹ hiện thực ⟹ PASS; commit.

## T2 (S) — Migration, enum nguồn, Prisma

**Files:** Create `prisma/migrations/<≥20261223>000100_requests_plan_switch/migration.sql`, `<cùng ngày>000200_licensing_revocation_source_plan_switch/migration.sql`; Modify
`prisma/models/requests.prisma` (cột + relation `RequestSwitchesFromAssignment`), `prisma/models/licensing.prisma` (back-relation `switchedByRequests`, giá trị enum),
`src/modules/licensing/public/licensing.types.ts:281-297` (`'PLAN_SWITCH'` cuối, chú thích), `provisioning-revocation-open.service.ts:17-21`.

- [ ] Migration theo SPEC §6 (`IF NOT EXISTS`, `DO $$` FK, 2 CHECK, index); migration enum riêng.
- [ ] Spec: `REVOCATION_SOURCES` chứa `PLAN_SWITCH`; `REVOCATION_TASK_OPENED_SOURCES.has('PLAN_SWITCH')`; gate migration hiện có xanh.
- [ ] `pnpm prisma validate` · `pnpm typecheck` · `pnpm test:gates`; commit.

## T3a (M) — Gửi Request cá nhân: GH-4 + lưu cột

**Files:** `requests/access-request/access-request.dto.ts:37-41` (`switchFromAssignmentId: z.uuid().optional()`); `requests/access-request/request-facts.service.ts` (thêm `otherPlanFacts`);
`requests/request-limits/request-limits.repo.ts` (Request mở theo danh sách gói); `requests/request-intake/access-request.service.ts:176-205` (gọi `judgeGh4` sau `requireNotHeld`, trước
`limits.requireForOne`; **bỏ qua** khi `options.toleratedSeatId` có — Request tiếp tục trễ); `access-request-submission.mapper.ts` (ghi cột; `submittedAuditDetail` `:67` thêm trường);
`access-request/access-request.repo.ts:92`; `access-request.errors.ts`, `access-request.http-errors.ts` (4 mã + ví dụ OpenAPI); `src/app/messages/requests-need.messages.ts`; resubmission giữ cột đã lưu, kiểm lại.

**Produces:** `RequestFactsService.otherPlanFacts(tx, { employeeId, planId, today, switchFromAssignmentId }): Promise<{ facts: OtherPlanFacts; invalidSource: SwitchSourceInvalid | null }>`
— đọc gói `K1`/`K2` cùng ứng dụng qua `CatalogApi`, quyền đang giữ qua `getSeatsHeldInPlans` (lọc cờ máy — `pageHeldOfPlans` không lọc, review M-5), loại quyền theo vai bằng
`LicensingApi` (`grantsOfChains` không có Request) + vai hiện tại (`IdentityAccessApi`), tác vụ thu hồi sống, Request tiếp tục chờ, Request đổi gói mở cùng `X`, tác vụ cấp chưa xong của `X`.
API mới (R2-6): `LicensingApi.hasPendingGrantTask(tx: DbTx, assignmentId: string): Promise<boolean>` — có tác vụ `kind = 'GRANT'` của `assignmentId` với
`status NOT IN ('COMPLETED','CANCELLED','CLOSED_FAILED')`; spec repo kèm (thêm file `licensing/public/licensing.api.ts` + repo tác vụ vào Files của T3a).
Lỗi: `AccessRequestHoldsOtherPlanError(held)`, `AccessRequestOtherPlanRequestOpenError(requestId, planId)`, `AccessRequestSwitchSourceInvalidError(reason)`, `AccessRequestSwitchSourceBusyError(reason, requestId)`.

- [ ] Test unit: AC-1, AC-2 (cột + Audit), AC-3, AC-4, AC-5 (mỗi `reason`), AC-8 nửa gửi, AC-18 (ca Người duyệt chi gửi Request ⟹ 422 `REQUEST_PARTY.INELIGIBLE`, assert `error.code`; SPEC 2.2), AC-19, `NOT_GRANTED` qua `hasPendingGrantTask`; GH-1 cùng gói vẫn `ALREADY_HOLDS_ACCESS` trước GH-4; ân hạn cùng gói không dính GH-4;
      gửi lại khi quyền cũ đã hết ⟹ `NOT_HELD`; seat cờ máy không tính.
- [ ] Integration (CI): AC-1, AC-2 qua HTTP; hai lần gửi song song Team/Plus cho một người ⟹ một 201, một 409.
- [ ] Commit.

## T3b (S) — Xem trước

**Files:** `requests/request-submission/request-preview.dto.ts:36-125` + service preview.

- [ ] Test: giữ Plus, preview Team không khai ⟹ `otherPlansHeld.length 1` (có `paidThroughOn`), `limits.refusal 'HOLDS_OTHER_PLAN'`, `canSubmit false`; khai ⟹ `refusal null`, `canSubmit true`;
      Request mở gói khác ⟹ `OTHER_PLAN_REQUEST_OPEN` + `openRequestId`; quyền đang thu hồi ⟹ `revocationUnderWay true`, vẫn `canSubmit` khi khai. Commit.

## T4 (S) — Phiếu nhiều mục và Request nhóm

**Files:** `requests/request-ticket/request-ticket.dto.ts`; `request-ticket-submission/request-ticket-precheck.service.ts:40-70` (map 4 lỗi; `DUPLICATE_APPLICATION_IN_TICKET` cạnh
`findDuplicates`); `group-request/group-request.policy.ts:70-145`, `group-request.dto.ts:45`, `group-request-submission/group-submission-facts.service.ts:170-180`.

- [ ] Test: AC-12 hai nửa; phiếu một mục khai thay hợp lệ ⟹ gửi được; dòng nhóm của người không giữ gói khác ⟹ không đổi. Commit.

## Checkpoint CK-1 (sau T1–T4)

- [ ] `pnpm typecheck` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` xanh; CI lần 1 (integration requests) xanh.
- [ ] `git grep -n "replacesAssignmentId\|replaces_assignment_id" -- src` không có dòng mới.

## T5a (M) — Licensing: `liveSuccessorOf` + khóa trước `reportOutcome`

**Files:** `licensing/assignment/assignment-chain.repo.ts` (CTE đi tới), `licensing/public/licensing.api.ts` (`liveSuccessorOf`), `licensing/public/licensing.extension-points.ts`
(`GrantRequestGateHook` thêm `switchSourceOf(tx, requestId): Promise<string | null>`), `requests/grant/access-request-grant.listener.ts` (hiện thực `switchSourceOf`),
`provisioning/tasks/provisioning.service.ts:176-177` (`beforeLock` của `complete` theo mẫu `claim` `:123-127`: `probe.kind === 'GRANT'` và `switchSourceOf` khác null ⟹
`holders.holdBeneficiaryOfTask(tx, probe.assignment.employeeId)` ⟹ `liveSuccessorOf` ⟹ `replacements.lockLiveRevocation(<sống>)`; **không** khóa thêm trong
`ProvisioningGrantCompletion.write` — R2-2).

**Produces:** `LicensingApi.liveSuccessorOf(tx: DbTx, assignmentId: string, employeeId: string): Promise<string | null>`.

- [ ] Test repo/integration (CI): X mở ⟹ X; X kết thúc bởi `RENEWAL_CARRY` ⟹ bản ghi kỳ mới; X có `valid_until` tương lai vì `RENEWAL_CARRY` ghi trước ⟹ trả bản ghi kỳ mới (chưa bắt đầu; điều kiện
      `valid_until IS NULL`, kể cả `valid_from` tương lai — R2-1); X → record Request tiếp tục ⟹ record đó; X → `HANDOVER` sang người khác ⟹ null; X hết, không nối ⟹ null;
      bản ghi failed/cancelled bị bỏ qua.
- [ ] Test unit `ProvisioningService.complete`: Request không đổi gói ⟹ `beforeLock` không đọc/khóa thêm; có ⟹ assert thứ tự gọi mock: `holdBeneficiaryOfTask` → `lockLiveRevocation` →
      `repo.lock` (tác vụ cấp) → `reportOutcome`.
- [ ] Commit.

## T5b (M) — Requests: mở/thêm lý do `PLAN_SWITCH` khi cấp xong

**Files:** Create `requests/plan-switch/plan-switch-revocation.service.ts` + spec; Modify `requests/grant/access-request-grant.listener.ts:114-148` (sau `afterGrant`, `outcome === 'COMPLETED'`);
`access-request/access-request-record.mapper.ts:20,192` (đọc cột).

**Produces:** `PlanSwitchRevocationService.afterGrantCompleted(tx, request: { id; organizationId; beneficiaryEmployeeId; switchFromAssignmentId }, grantedOn: BusinessDate, now: Date): Promise<{ mode: 'REVOKE_AFTER_GRANT' | 'NOTHING_TO_REVOKE' | 'NOT_REVOKED'; revocationTaskId: string | null; reason: string | null }>`.

- [ ] Test unit: bản ghi sống ⟹ `openRevocation` đúng input SPEC §3.3 bước 3 (`source`, `decision`, `timing.dueOn = grantedOn + 2 ngày làm việc`, `notice.holder`); null ⟹ `NOTHING_TO_REVOKE`;
      quyền theo vai ⟹ `NOT_REVOKED ROLE_RIGHT`; bảng chính sách lỗi SPEC §3.3 (mỗi lỗi một test: nuốt + Audit + thông báo, hoặc ném lại); Audit mỗi nhánh.
- [ ] Integration (CI): AC-6, AC-7 (3 ca), AC-8, AC-9, AC-14 (tệp bằng chứng), AC-16, AC-17 (hoàn tất cấp ∥ ghi nghỉ việc, 10 lần), AC-20; hoàn tất cấp ∥ MF-5 `GHOST_SEAT` cùng seat.
- [ ] Commit.

## T5c (S) — Thông báo theo nguồn

**Files:** `notifications/public/notifications.types.ts`, `notifications/inbox/notification-text/notification-texts-licensing.types.ts` (chữ người giữ "Gói X sẽ được thu hồi vì bạn đã được cấp gói Y (hạn …)";
chữ IT "Tác vụ thu hồi mới — đổi gói"; "Cần thu hồi tay" cho `NOT_REVOKED`). **Cùng file** gói `invoice-one-touch` (B12): rebase sau gói đó, giữ cả hai.

- [ ] Test bảng chữ (vi/en) theo mẫu spec chữ thông báo hiện có. Commit.

## T6 (S) — Cùng thuê bao: từ chối rõ (Q-6 hoãn)

**Files:** `provisioning/tasks/provisioning-grant-writer.service.ts:56-77` (sau `lockTarget`, trước `endReplacedRight`; so đích với `subscription_id` của **mọi** bản ghi trong chuỗi đi tới của `X` — cùng người, không failed/cancelled,
`valid_until` null hoặc > hôm nay — R2-5), `licensing/public/licensing.errors.ts`
(`ProvisioningSwitchSameSubscriptionError`), `provisioning/provisioning.http-errors.ts` (409 + ví dụ), `requests/grant/grant.policy.ts:25-62` + `GrantRequestAnswer`
(`switchFromAssignmentId`, chỉ để writer đọc; **không** dùng `replacesAssignmentId`).

- [ ] Test integration (CI): AC-11 (409, không ghi quyền, không 23P01); ca gia hạn ghi trước: X còn ở thuê bao kỳ hiện tại S1, bản ghi kỳ mới ở S2, cấp trên S1 ⟹ 409; đổi gói khác thuê bao (Plus K1 → Team K2) vẫn ghi bình thường. Commit.

## T7 (S) — Request tiếp tục

**Files:** `requests/renewal-request/renewal-request.service.ts:98-109` (`requireSendable`), `renewal-request.errors.ts` (`RenewalRequestRefusedError('SWITCH_PENDING', …, requestId)`),
`renewal-request.http-errors.ts`, messages.

- [ ] Test: AC-10 hai chiều. Commit.

## Checkpoint CK-2 (sau T5a–T7)

- [ ] CI lần 2 (integration requests + licensing) xanh; đối chiếu SPEC §3.3–§3.6 từng nhánh có test.

## T8a (M) — Đọc Request, tác vụ thu hồi, OpenAPI

**Files:** `requests/access-request/access-request.dto.ts` (`planSwitch` trong `requestSchema`), các mapper đọc Request (`git grep -n "requestSchema\b" -- src`), nhãn `PLAN_SWITCH` ở DTO danh sách
thu hồi (`licensing/provisioning/revocation-view.service.ts` + dto), `fromPaidThroughOn` (`k1PaidThroughOn`, `src/core/term-limit.ts:282-292`), `openapi.json` (`pnpm openapi:export`), `pnpm arch:docs:check`.

- [ ] Test mapper: `planSwitch` null cho Request thường; đủ trường trước/sau cấp (`outcome`, `revocationTaskId`); `fromPaidThroughOn` null cho `K2`. OpenAPI diff chỉ thêm. Commit.

## T8b (S) — AI: loại `X` khỏi `SAME_GROUP_HELD`

**Files:** nơi dựng dữ kiện `SAME_GROUP_HELD` (`git grep -n "SAME_GROUP_HELD" -- src/modules`; đọc `ai-assist/decision-analysis-model/analysis-context.policy.ts:11-14`, `ai-service/ai-contract-v2.types.ts:53,66`).
`ai-contract-v2.types.ts` cũng bị `invoice-one-touch` sửa — rebase.

- [ ] Test: Request có `planSwitch` ⟹ danh sách gói đang giữ của dữ kiện không chứa gói của `X`; gói khác cùng nhóm vẫn có. Commit.

## T9 (M) — Seed v5b

**Files:** `src/cli/seed/fixture/demo-fixture.types.ts` (`switchFrom?: string`), `shared-demo-v5/requests-extra.ts` (R49 `switchFrom: 'R39'`; R54/R55 NV-ENG5 theo SPEC §8), bước gửi seed
(truyền `switchFromAssignmentId`), `shared-demo-v5-requests.spec.ts`, `shared-demo-v5/README.md`.

- [ ] Test seed spec: R49/R55 có `switchFrom`; nguồn đứng trước Request đổi gói theo thứ tự nhóm thực tế; mỗi người × ứng dụng ≤ 1 gói `K1`/`K2` giữ/mở trừ Request có `switchFrom`.
- [ ] Seed thật trên DB Docker tạm (CK-3) theo `docs/guides/seed.md`. Commit.

## T10 (S) — Tài liệu trong BE

**Files:** `src/modules/requests/README.md`, `src/modules/licensing/README.md`, ghi chú FE `docs/reviews/packages/plan-switch-2026-12-03/FE-NOTES.md`, bản nháp QĐ + danh sách sửa Docs (SPEC §10, gồm giới
hạn quyền theo vai sau thôi vai) ở `docs/reviews/packages/plan-switch-2026-12-03/DOCS-CHANGES.md` (trên nhánh code).

- [ ] Commit.

## Checkpoint CK-3

- [ ] `pnpm typecheck` · `pnpm lint` (file đổi) · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm arch:docs:check`; CI **đủ** job `ci.yml` xanh.
- [ ] Seed thật v5b xanh; màn IT có tác vụ `PLAN_SWITCH` của R55 (đọc API).
- [ ] Bảng AC-1…AC-20 ⟹ tên test (ghi vào `PROGRESS.md`).

---

## Rủi ro và giảm

| Rủi ro                                        | Giảm                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| Không giữ được thứ tự khóa trong hoàn tất cấp | T5a assert thứ tự; AC-17; nếu không đạt ⟹ dừng báo điều phối (dự phòng: job sau commit) |
| Đụng R-49                                     | Cột riêng; không đọc `replacesAssignmentId`; test R-49 không sửa                        |
| File chung với 3 gói đi trước                 | Merge cuối; rebase; `pnpm openapi:export` lại                                           |
| FE chưa kịp                                   | Phát hành cùng đợt FE; chữ lỗi tự giải thích                                            |

## Số task

14 task: **S (9)** T1, T2, T3b, T4, T5c, T6, T7, T8b, T10; **M (5)** T3a, T5a, T5b, T8a, T9. 3 checkpoint (CK-1…CK-3).
