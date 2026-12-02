# PLAN 1.0 — Đổi gói của một người (GH-4 + "thay cho" + tự mở thu hồi) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans` (một chat Sonnet làm tuần tự, memory `feedback_code_pipeline_sonnet`). Mỗi task:
> `superpowers:test-driven-development` + `agent-skills:incremental-implementation`; kiểm nhanh BE: skill `be-quick-check`; migration: `/create-migration` + agent
> `prisma-migration-reviewer`; API: `agent-skills:api-and-interface-design` + `/api-contract-sync`; cuối gói: `agent-skills:code-review-and-quality` + **một** reviewer Opus
> độc lập (memory `feedback_opus_review_budget`). Bước dùng `- [ ]`.
>
> **Skill đã đọc khi viết PLAN:** `superpowers:writing-plans`, `agent-skills:planning-and-task-breakdown`, `agent-skills:spec-driven-development`,
> `superpowers:verification-before-completion`. **Chưa code được tới khi Owner chốt `OPEN-QUESTIONS.md`** — PLAN viết theo khuyến nghị; phương án khác ⟹ sửa các task ghi ở Q.

**Goal:** Một người không giữ/xin hai gói `K1`/`K2` của cùng ứng dụng; Request cấp mới khai "thay cho" quyền đang giữ; cấp xong hệ thống tự mở thu hồi gói cũ
(hoặc đổi tại chỗ khi cùng thuê bao).

**Architecture:** Luật GH-4 thuần ở `requests/plan-switch/plan-switch.policy.ts`; dữ kiện đọc qua `CatalogApi` (gói cùng ứng dụng) + `LicensingApi.getSeatsHeldInPlans` +
`RequestLimitsRepo` (Request mở theo nhiều gói). Request lưu cột mới `access_requests.switch_from_assignment_id`. Khi cấp hoàn tất, `AccessRequestGrantListener.reportOutcome`
mở `openRevocation(source 'PLAN_SWITCH')`. Cùng thuê bao ⟹ grant writer gọi `AssignmentService.endSwitchedByGrant` (đường riêng, không dùng `endReplacedByGrant` của R-49).

**Tech Stack:** NestJS + Prisma + PostgreSQL, Zod DTO, Jest (unit local; integration/http trên CI GitHub).

**Spec:** `SPEC.md` 1.0 cùng thư mục · **Nghiên cứu:** `RESEARCH.md` · **Quyết định:** `OPEN-QUESTIONS.md`.

## Global Constraints

- Nhánh `feat/plan-switch` từ `origin/dev` mới nhất. Push nhánh được; **không** push `dev`/`main`.
- Commit: `feat(requests|licensing): … (plan-switch Tn)` · `test(...)` · `docs: … (plan-switch Tn)`.
- Mã lỗi đúng chữ: `ACCESS_REQUEST.HOLDS_OTHER_PLAN`, `ACCESS_REQUEST.OTHER_PLAN_REQUEST_OPEN`, `ACCESS_REQUEST.SWITCH_SOURCE_INVALID`, `RENEWAL_REQUEST.SWITCH_PENDING`;
  lý do phiếu `DUPLICATE_APPLICATION_IN_TICKET`; lý do dòng nhóm `HOLDS_OTHER_PLAN`; nguồn thu hồi `PLAN_SWITCH`; Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED`.
- Trường API: body `switchFromAssignmentId`; đọc `planSwitch`; preview `otherPlansHeld`. Cột: `access_requests.switch_from_assignment_id`.
- **Không** đổi hành vi hay người đọc của `replaces_assignment_id` (R-49) ngoài lọc khác gói ở `regrantedAmong` (T6a). Test R-49/MF-3 hiện có không sửa số, không xóa.
- Phạm vi GH-4: cùng `application_id`, cả hai gói `K1`/`K2`; quyền `PERSONAL`, không cờ máy. `K3`/`K4`/`K5` ngoài luật.
- Hạn tác vụ: `dueOn` = ngày hoàn tất cấp + **2 ngày làm việc** (Q-3) — dùng lịch ngày làm việc hiện có của organization (người code tìm hàm cộng ngày làm việc đang dùng cho SLA, không tự viết).
- Mỗi luật mới có spec assert `error.code`/số; refactor giữ kiểm tra cũ; spec cạnh file (memory `feedback_code_prompt_guard_rules`).
- Kiểm local: `pnpm typecheck` · `pnpm exec eslint <file đổi>` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm jest <spec>`. Integration/http **chỉ** trên CI
  (`gh workflow run ci.yml --ref feat/plan-switch`). Không chạy full suite local (memory `feedback_ci_runs_full_tests`).

## Review Focus

1. **Người đã giữ 2 gói cùng ứng dụng (dữ liệu cũ)** ⟹ preview liệt kê cả hai, gửi chỉ được khi khai một trong hai; quyền còn lại không bị đụng — T1, T3a.
2. **Quyền cũ thay đổi giữa lúc gửi và lúc cấp xong** (hết hạn, được Request tiếp tục nối record mới, đã có thu hồi ghost/nghỉ việc) ⟹ thu hồi đúng record sống ở đuôi chuỗi,
   hoặc không gì; không lỗi làm hỏng hoàn tất cấp — T5.
3. **Hai giao dịch cùng seat cũ** (hoàn tất cấp mở `PLAN_SWITCH` song song MF-5 mở `GHOST_SEAT`) ⟹ một tác vụ sống, hai lý do, không deadlock — T5 (integration song song).
4. **Đổi tại chỗ thất bại/hủy** ⟹ quyền cũ mở lại, seat dòng cũ hết Trống, tiền đã trả lại được giữ lại đúng — T6b.
5. **Gửi lại sau _Trả về_** khi người dùng đã mất quyền cũ hoặc có Request khác ⟹ kiểm lại GH-4 và `X`; không đổi được `switchFromAssignmentId` — T3a.

---

## Đồ thị phụ thuộc

```text
T1 (policy) ─┬─ T3a (submit) ─ T3b (preview) ─ T4 (phiếu/nhóm) ─┐
T2 (migration)┘                                                ├─ CK-1 ─ T5 (cấp xong ⟹ thu hồi) ─ T7 (Request tiếp tục) ─ CK-2
                                                               │
T2 ─ T6a (licensing đổi tại chỗ) ─ T6b (writer + audit) ────────┘ (sau CK-1)
CK-2 ─ T8 (đọc + OpenAPI) ─ T9 (seed) ─ T10 (docs) ─ CK-3 ─ T11 (review + CI)
```

Thứ tự đề nghị: T1 ⟹ T2 ⟹ T3a ⟹ T3b ⟹ T4 ⟹ CK-1 ⟹ T5 ⟹ T6a ⟹ T6b ⟹ T7 ⟹ CK-2 ⟹ T8 ⟹ T9 ⟹ T10 ⟹ CK-3 ⟹ T11. Q-6 = "hoãn đổi tại chỗ" ⟹ bỏ T6a/T6b, thay bằng
T6' (S): grant writer trả `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` (409) thay vì 23P01 khi đích cùng thuê bao với `X`.

## Bước 0

- [ ] `git switch -c feat/plan-switch origin/dev`; đọc SPEC §1–§8, §11 và `OPEN-QUESTIONS.md` (đã chốt).
- [ ] Baseline xanh: `pnpm jest src/modules/requests/request-intake src/modules/requests/request-limits src/modules/requests/grant src/modules/licensing/assignment src/modules/licensing/provisioning/tasks`.
- [ ] Ghi tên migration mới nhất của nhánh (hiện `20261216000000_…`); hai migration của gói lấy ngày sau đó.

---

## T1 (S) — Luật GH-4 và kiểm `X` (thuần)

**Files:** Create `src/modules/requests/plan-switch/plan-switch.policy.ts` + `.spec.ts`.

**Interfaces — Produces:**

```ts
export type SwitchableType = 'K1' | 'K2';
export interface HeldOtherPlan {
  assignmentId: string;
  planId: string;
  planName: string;
  provisioningType: SwitchableType;
  revocationUnderWay: boolean;
  renewalOpen: boolean;
  beingSwitchedByRequestId: string | null;
}
export interface OtherPlanFacts {
  targetType: string;
  held: HeldOtherPlan[];
  openOtherPlanRequest: { requestId: string; planId: string } | null;
}
export type Gh4Verdict =
  | { ok: true; switchFrom: HeldOtherPlan | null; untouched: HeldOtherPlan[] }
  | { ok: false; code: 'HOLDS_OTHER_PLAN'; held: HeldOtherPlan[] }
  | { ok: false; code: 'OTHER_PLAN_REQUEST_OPEN'; requestId: string; planId: string }
  | { ok: false; code: 'SWITCH_SOURCE_INVALID'; reason: SwitchSourceProblem };
export type SwitchSourceProblem =
  | 'NOT_HELD'
  | 'NOT_SAME_APPLICATION'
  | 'SAME_PLAN'
  | 'TYPE_NOT_SWITCHABLE'
  | 'REVOCATION_UNDER_WAY'
  | 'RENEWAL_OPEN'
  | 'ALREADY_BEING_SWITCHED';
export function judgeGh4(
  facts: OtherPlanFacts,
  switchFromAssignmentId: string | null,
  sourceProblem: SwitchSourceProblem | null,
): Gh4Verdict;
```

- [ ] Test (bảng SPEC §3.1): đích `K4` ⟹ `ok` kể cả có `held`; không `held` + không khai ⟹ `ok, switchFrom null`; không `held` + khai ⟹ `SWITCH_SOURCE_INVALID NOT_HELD`;
      một `held` không khai ⟹ `HOLDS_OTHER_PLAN` (held.length 1); hai `held` khai cái thứ hai ⟹ `ok`, `untouched.length = 1`; `openOtherPlanRequest` ⟹ `OTHER_PLAN_REQUEST_OPEN`
      **trước** mọi kiểm `X`; `held[0].renewalOpen` + khai nó ⟹ `RENEWAL_OPEN`; `revocationUnderWay` ⟹ `REVOCATION_UNDER_WAY`; `beingSwitchedByRequestId` ⟹ `ALREADY_BEING_SWITCHED`;
      `sourceProblem` truyền vào (người khác/khác ứng dụng/cùng gói/K4 — đọc ở T3a) ⟹ trả đúng `reason`.
- [ ] Chạy `pnpm jest src/modules/requests/plan-switch` ⟹ FAIL; hiện thực; PASS; commit.

## T2 (M) — Migration, enum nguồn thu hồi, Prisma

**Files:** Create `prisma/migrations/<ngày>000100_requests_plan_switch/migration.sql`, `<ngày>000200_licensing_revocation_source_plan_switch/migration.sql`;
Modify `prisma/models/requests.prisma` (cột + relation `RequestSwitchesFromAssignment`), `prisma/models/licensing.prisma` (back-relation, enum),
`src/modules/licensing/public/licensing.types.ts:281-299` (`'PLAN_SWITCH'` cuối danh sách, chú thích), `src/modules/licensing/provisioning/revocation-open/provisioning-revocation-open.service.ts:16-21`.

- [ ] Migration 1 theo SPEC §6.1 (`IF NOT EXISTS`, `DO $$` cho FK, hai CHECK, index). Migration 2: chỉ `ALTER TYPE … ADD VALUE IF NOT EXISTS 'PLAN_SWITCH'`.
- [ ] Spec: `REVOCATION_SOURCES` chứa `PLAN_SWITCH`; `REVOCATION_TASK_OPENED_SOURCES.has('PLAN_SWITCH')`. Test migration theo bộ kiểm migration hiện có (gates).
- [ ] `pnpm prisma validate` · `pnpm typecheck` · `pnpm test:gates`; agent `prisma-migration-reviewer`; commit.

## T3a (M) — Gửi Request cá nhân: GH-4 + lưu `switch_from_assignment_id`

**Files:** Modify `requests/access-request/access-request.dto.ts:37-41` (`switchFromAssignmentId: z.uuid().optional()`), `requests/access-request/request-facts.service.ts`
(đọc `OtherPlanFacts`), `requests/request-limits/request-limits.repo.ts` (Request mở theo danh sách gói), `requests/request-intake/access-request.service.ts:181-215`
(gọi `judgeGh4` sau `requireNotHeld`, trước `limits.requireForOne`), `requests/request-intake/access-request-submission.mapper.ts` + `access-request/access-request.repo.ts:92`
(ghi cột), `access-request.errors.ts` + `access-request.http-errors.ts` + `src/app/messages/requests-need.messages.ts` (3 mã mới + ví dụ OpenAPI), resubmission
(`request-intake/request-resubmission.dto.ts` **không** nhận trường; service kiểm lại GH-4 với `switch_from` đã lưu).

**Interfaces — Consumes:** `judgeGh4` (T1). **Produces:** `RequestFactsService.otherPlanFacts(tx, { employeeId, planId, today }): Promise<OtherPlanFacts>`;
lỗi `AccessRequestHoldsOtherPlanError(held)`, `AccessRequestOtherPlanRequestOpenError(requestId, planId)`, `AccessRequestSwitchSourceInvalidError(reason)`.

- [ ] Test service (unit, mock repo): AC-1 (409 `HOLDS_OTHER_PLAN`, `details.held[0].assignmentId`), AC-2 (ghi `switchFromAssignmentId`), AC-3, AC-4 (K4 không dính), AC-5 (mỗi `reason`),
      GH-1 cùng gói vẫn `ALREADY_HOLDS_ACCESS` trước GH-4, ân hạn `TRANSFER_GRACE` cùng gói không bị GH-4, Review Focus 1 và 5 (gửi lại: quyền cũ đã hết ⟹ `NOT_HELD`).
- [ ] Integration (CI): AC-1, AC-2 qua HTTP; khóa người thụ hưởng trước khi đọc dữ kiện (hai lần gửi song song gói Team/Plus cho một người ⟹ một 201, một 409).
- [ ] Test Audit: `ACCESS_REQUEST.SUBMITTED` có `switchFromAssignmentId` trong chi tiết (sửa `submittedAuditDetail`, `request-intake/access-request-submission.mapper.ts:67`; gọi ở `access-request.service.ts:297`).
- [ ] Hiện thực; `pnpm jest src/modules/requests/request-intake src/modules/requests/plan-switch`; commit.

## T3b (S) — Xem trước

**Files:** `requests/request-submission/request-preview.dto.ts:36-125` (`otherPlansHeld`, `limits.refusal` thêm 2 giá trị, body nhận `switchFromAssignmentId`), service preview.

- [ ] Test: giữ Plus, xem trước Team không khai ⟹ `otherPlansHeld.length 1`, `limits.refusal = 'HOLDS_OTHER_PLAN'`, `canSubmit false`; khai ⟹ `refusal null`, `canSubmit true`;
      có Request mở gói khác ⟹ `OTHER_PLAN_REQUEST_OPEN` + `openRequestId`. Commit.

## T4 (S) — Phiếu nhiều mục và Request nhóm

**Files:** `requests/request-ticket/request-ticket.dto.ts` (mục nhận `switchFromAssignmentId`), `request-ticket-submission/request-ticket-precheck.service.ts:40-70`
(map 3 lỗi mới sang lý do mục; `DUPLICATE_APPLICATION_IN_TICKET` bên cạnh `findDuplicates`), `group-request/group-request.policy.ts:70-145` + `group-request.dto.ts:45` +
`group-request-submission/group-submission-facts.service.ts:170-180` (lý do dòng `HOLDS_OTHER_PLAN`).

- [ ] Test: AC-12 cả hai nửa; phiếu một mục khai thay hợp lệ ⟹ gửi được; dòng nhóm của người không giữ gói khác ⟹ không đổi. Commit.

## Checkpoint CK-1 (sau T1–T4)

- [ ] `pnpm typecheck` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` xanh; CI chạy integration requests xanh.
- [ ] Tự soát: không chỗ nào đọc/ghi `replaces_assignment_id` cho đổi gói (`git grep replacesAssignmentId` chỉ ở chỗ cũ).

## T5 (M) — Cấp xong ⟹ mở thu hồi `PLAN_SWITCH`

**Files:** Modify `requests/grant/access-request-grant.listener.ts:114-148` (sau `afterGrant`, khi `outcome === 'COMPLETED'` và request có `switchFromAssignmentId`);
Create `requests/plan-switch/plan-switch-revocation.service.ts` + spec; `access-request/access-request-record.mapper.ts:20,192` (đọc cột).

**Interfaces — Consumes:** `LicensingApi.listRightChainsOf(tx, ids)`, `LicensingApi.openRevocation(tx, actor, OpenRevocationInput)`. **Produces:**
`PlanSwitchRevocationService.afterGrantCompleted(tx, request: { id; organizationId; switchFromAssignmentId }, grantedOn: BusinessDate, now: Date): Promise<{ mode: 'REVOKE_AFTER_GRANT' | 'NOTHING_TO_REVOKE' | 'IN_PLACE'; revocationTaskId: string | null }>`.

- [ ] Test unit: đuôi chuỗi sống ⟹ gọi `openRevocation` với `source 'PLAN_SWITCH'`, `decision.referenceKind 'ACCESS_REQUEST'`, `referenceId = request.id`, `timing.dueOn = grantedOn + 2 ngày làm việc`,
      `notice.holder true`, actor hệ thống; `AssignmentNotOpenError` ⟹ `NOTHING_TO_REVOKE`, không ném; quyền cũ đã bị kết thúc bởi đổi tại chỗ (`valid_until` = ngày ghi, quyền mới
      `replaces_assignment_id = X`) ⟹ `IN_PLACE`; Audit `ACCESS_REQUEST.PLAN_SWITCH_APPLIED` mỗi nhánh.
- [ ] Integration (CI): AC-6, AC-7 (rút, từ chối, đóng thất bại — 3 ca), AC-8, AC-9, AC-14; Review Focus 2 (Request tiếp tục đã nối record ⟹ thu hồi record mới);
      Review Focus 3 (hai giao dịch song song: hoàn tất cấp + `openRevocation GHOST_SEAT` cùng seat ⟹ một tác vụ sống, hai lý do; không lỗi deadlock trong 10 lần lặp).
- [ ] Commit.

## T6a (M) — Licensing: kết thúc quyền cũ khi đổi tại chỗ (Q-6 = làm ngay)

**Files:** `licensing/assignment/assignment.policy.ts` (thêm `switchedByGrant(old, grant)`: cùng `COALESCE(subscription_id, plan_id)` với đích, **khác** `plan_id`, cùng người, mở,
`effectiveFrom < today`, không cờ máy, không thu hồi sống), `assignment.service.ts` (thêm `endSwitchedByGrant`, mẫu `endReplacedByGrant:330-370`; Audit `ENDED` `{ planSwitchRequestId }`),
`assignment.repo.ts:252-268` (`replacedAmong` chỉ lấy cặp **cùng** `plan_id` ⟹ `regrantedAmong` không gọi đổi gói là cấp lại).

**Produces:** `AssignmentService.endSwitchedByGrant(tx, actor, { organizationId, requestId, employeeId, switchFromAssignmentId, target, today }): Promise<string | null>`.

- [ ] Test policy (bảng: khác thuê bao ⟹ false; cùng gói ⟹ false — đó là R-49; cùng thuê bao khác dòng ⟹ true); test `regrantedAmong` không trả quyền bị đổi gói; test R-49 cũ xanh nguyên. Commit.

## T6b (M) — Grant writer: nhánh đổi tại chỗ

**Files:** `requests/grant/grant.policy.ts:25-62` (answer thêm `switchFromAssignmentId`), `licensing/public/licensing.types.ts` (`GrantRequestAnswer` thêm trường),
`provisioning/tasks/provisioning-grant-writer.service.ts:56-100` + `provisioning-replacement.service.ts` (nhánh mới **tách** khỏi `endReplacedRight`: khóa thu hồi sống của `X`
theo thứ tự chuẩn; nếu `switchedByGrant` ⟹ `endSwitchedByGrant`; `carriesOn = false`; **không** `k1TermsOfReplaced`; ghi `replacesAssignmentId = X` trên quyền mới; dòng `MEMBERS`:
`seatLedger.recordMember(oldLine, −1, today)`; `gate.reportRightReplaced` để trả tiền gói cũ).

- [ ] Integration (CI): AC-11 đủ 4 ý (không 23P01; `valid_until`; seat dòng cũ Trống / sổ `MEMBERS` −1; thất bại ⟹ `END_REVERSED` và quyền cũ mở); Review Focus 4 (tiền: sau thất bại cam kết
      của Request cũ — ghi rõ số kỳ vọng theo hành vi `giveBackReplaced` hiện có; nếu hiện có **không** giữ lại tiền đã trả ⟹ dừng, báo Owner, không tự thêm luật).
- [ ] Commit.

## T7 (S) — Request tiếp tục

**Files:** `requests/renewal-request/renewal-request.service.ts:98-110` (`requireSendable`), `renewal-request.errors.ts` (`RenewalRequestRefusedError('SWITCH_PENDING', …, requestId)`),
`renewal-request.http-errors.ts`, messages.

- [ ] Test: AC-10 cả hai chiều. Commit.

## Checkpoint CK-2 (sau T5–T7)

- [ ] CI integration requests + licensing xanh; tự đọc lại SPEC §3.3–§3.5 đối chiếu từng nhánh có test.

## T8 (M) — Đọc Request, tác vụ thu hồi, OpenAPI

**Files:** `requests/access-request/access-request.dto.ts` (`planSwitch` trong `requestSchema`), mapper đọc (chi tiết, của tôi, hàng chờ trưởng phòng/Người duyệt chi/IT cấp — người code
liệt kê bằng `git grep "requestSchema\b"`), nhãn nguồn `PLAN_SWITCH` ở DTO danh sách thu hồi (`licensing/provisioning/revocation-view.service.ts` + dto), `openapi.json` (`pnpm openapi:export`).

- [ ] Test DTO/mapper: `planSwitch` null cho Request thường; đủ trường cho Request đổi gói trước/sau khi cấp (`outcome`, `revocationTaskId`). OpenAPI diff chỉ thêm trường/giá trị. Commit.

## T9 (M) — Seed v5b

**Files:** `src/cli/seed/fixture/demo-fixture.types.ts` (`switchFrom?: string`), `shared-demo-v5/requests-extra.ts` (R49 `switchFrom: 'R39'`; kịch bản mới hoàn tất), bước gửi
(`src/cli/seed/steps/…` — truyền `switchFromAssignmentId` của quyền do Request khóa tạo), `shared-demo-v5-requests.spec.ts`, `shared-demo-v5/README.md`.

- [ ] Test seed spec: R49 có `switchFrom`; kịch bản mới kết thúc với một tác vụ `PLAN_SWITCH` mở; không Request nào khác dính GH-4 (spec duyệt fixture: mỗi người × ứng dụng có ≤ 1 gói `K1`/`K2` giữ/mở trừ Request có `switchFrom`).
- [ ] Chạy seed trên DB local **chỉ khi Owner cho phép** (memory `feedback_no_test_runs_without_asking`); mặc định để CI e2e/seed job. Commit.

## T10 (S) — Tài liệu trong BE

**Files:** `src/modules/requests/README.md` (GH-4, đổi gói), `src/modules/licensing/README.md` (nguồn `PLAN_SWITCH`, `endSwitchedByGrant`), mô tả API FE theo quy trình hiện có;
bản nháp QĐ mới + danh sách chỗ Docs phải sửa (SPEC §10) đặt ở `docs/reviews/plan-switch-2026-12-03/DOCS-CHANGES.md` để Owner/Docs áp (Docs repo commit riêng).

- [ ] Commit.

## Checkpoint CK-3

- [ ] `pnpm typecheck` · `pnpm lint` (file đổi) · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates`; CI **đủ** các job của `ci.yml` xanh (memory `feedback_full_ci_before_done`).
- [ ] Bảng AC-1…AC-15 ⟹ tên test tương ứng (ghi vào PR body).

## T11 — Review và bàn giao

- [ ] `agent-skills:code-review-and-quality` tự soát; **một** reviewer Opus độc lập (thêm `agent-skills:security-and-hardening` vì đụng quyền/tiền); áp phản hồi theo
      `superpowers:receiving-code-review`; PR vào `dev` để Owner duyệt (không tự merge).

---

## Rủi ro và giảm

| Rủi ro                                                  | Giảm                                                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Khóa chéo khi mở thu hồi trong transaction hoàn tất cấp | T5 integration song song; theo thứ tự khóa chuẩn; nếu không đạt ⟹ báo Owner trước khi chuyển sang job sau commit |
| Đụng R-49                                               | Cột riêng; đường riêng; T6a lọc `plan_id`; test R-49 không sửa                                                   |
| FE chưa kịp                                             | Phát hành cùng đợt FE; thông báo lỗi tự giải thích                                                               |

## Số task

12 task code/tài liệu + T11 review. **S (5):** T1, T3b, T4, T7, T10. **M (7):** T2, T3a, T5, T6a, T6b, T8, T9. 3 checkpoint (CK-1…CK-3).
Q-6 = hoãn đổi tại chỗ ⟹ bỏ T6a/T6b, thêm T6' (S) ⟹ 11 task.
