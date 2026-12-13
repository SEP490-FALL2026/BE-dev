# PLAN — Gói "notifications clarity" (bản 1.1, 02/12/2026)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Bản 1.1:** áp [REVIEW-opus.md](REVIEW-opus.md) + Owner chốt 02/12 chiều (C-1 = A, D-2 = `:name`) — xem SPEC §15 và §5 dưới đây. Thêm T2b (biến thể lồng), T12 thu nhỏ (bỏ `REQUEST_RENEWAL_*`).
>
> **Skill-first (CLAUDE.md workspace):** mỗi lượt bắt đầu bằng Skill Preflight — `superpowers:executing-plans` (hoặc `subagent-driven-development`), `agent-skills:incremental-implementation`,
> `superpowers:test-driven-development`, repo skill `.claude/skills/be-quick-check/SKILL.md`, kết thúc bằng `superpowers:verification-before-completion`. Đầu báo cáo liệt kê skill đã đọc.
> Theo dõi ở `PROGRESS-notify.md`; mỗi kỳ vọng test có sẵn đổi theo SPEC ghi một dòng ở `FIX-TEST-notify.md` (file:dòng, ca, trước → sau, mục SPEC).

- **Goal:** 28 mã thông báo (27 có sẵn + `REVOCATION_TASK_OPENED`) nói rõ "của ai, phòng nào, ai làm gì" (IT/Super Admin thấy "Họ tên (mã NV)"), người nhận đúng `QĐ-118` ở F3/F4/mã mới, câu và đích mở đúng vai ở nhánh `SUPER_ADMIN`, thông báo cũ in như hôm nay — không migration, không đổi OpenAPI.
- **Architecture:** `NameKind` `EMPLOYEE_DETAIL` chọn bằng formatter `:person`; renderer cho phép biến thể lồng một mức; emitter chỉ thêm id/số/mã đã có (hoặc một lần đọc rẻ được nêu tên); câu ở bảng `*.types.ts`, khóa mới trong `[ ]`; người đọc khác nhau tách bằng `audience` (đích mở theo `audience` ở `TARGET_BY_CODE`). Thứ tự: khối dùng chung (T1–T3, T2b) → ưu tiên 1 (T4–T10) → F4 (T11) → ưu tiên 2 (T12–T14) → lô §7.3 + F7 (T15) → CI/review (T16) → catalogue FE (T17).
- **Tech Stack:** NestJS 11, Prisma 7, PostgreSQL, Zod 4 strict → OpenAPI 3.0, Jest (unit cạnh file; integration/http chỉ trên CI GitHub), pnpm.
- **Spec:** [SPEC.md](SPEC.md) bản 1.1 — mỗi task đọc mục SPEC ghi ở task + §3 (khối dùng chung) + §11.5 (ranh giới).

## Global Constraints (mọi task ngầm gồm mục này — chép từ SPEC)

- Nhánh `feat/notify-clarity` từ `origin/dev` **sau khi đợt 8 đã squash**; chỉ push nhánh này; không merge `dev`/`main`; commit bằng identity người làm, không attribution AI.
- Commit: `feat(notifications): <việc> (notify-clarity Tn)` (task chỉ test/doc/refactor: `test(…)` / `docs(…)` / `refactor(…)`, cùng hậu tố).
- **Không migration**; **không đổi `openapi.json`**: `pnpm openapi:export` + `git diff --stat openapi.json` phải rỗng.
- Khóa mới: trong `[ … ]` hoặc là `by` có nhánh vắng = câu hôm nay; vào `PARAM_KEYS_BY_CODE` **cùng commit** với emitter; vào `MAY_BE_ABSENT` khi có thể vắng/null.
- Không khóa khớp `FIGURE_WORDS` / `FORBIDDEN_PARAM_KEY`; không số tiền.
- `:person` chỉ theo bảng SPEC §3.1 (D-2 Owner: trưởng phòng/Người duyệt chi **không** thấy mã NV — `STEP_ASSIGNED`/`STEP_CLOSED_BY_WITHDRAWAL` chỉ nhánh `IT_ASSESSMENT` dùng `:person`).
- Không câu nào bảo trưởng phòng tự gửi Request tiếp tục cho một nhân viên (`QĐ-100t`, C-1 = A).
- Người nhận theo SPEC §3.4 (mã mới: quyết Super Admin theo `actors` **trước** khi bỏ người thao tác); đích mở theo SPEC §3.5; không gửi cho người vừa thao tác; không đổi `eventKey` có sẵn.
- Không `logger.error(error)` với Error object; gói không thêm log.
- Trần: 500 dòng code/file, **60 dòng/hàm** (`max-lines-per-function`), unit spec ≤ 400 dòng **vật lý** (`test/gates/module-layout.gate-spec.ts:439`), integration ≤ 800, ≤ 25 file/thư mục;
  **không thêm file vào `src/modules/licensing/provisioning/`** (đã 25). Spec đầy: `request-status-rules.policy.spec.ts` (399), `notification-target.policy.spec.ts` (400), `inbox-notification-text.policy.spec.ts` (400),
  `test/integration/optimization/ghost-seat-g3-g4.integration-spec.ts` (800) — không làm dài thêm.
- Không `.skip`, không nới matcher, **không xóa test** (chuyển ca sang spec khác được, giữ tên + assertion, ghi `FIX-TEST-notify.md`), không suppression mới, không dependency mới.
- Comment `src` tiếng Anh, nói lý do; không mã wave.

## Review Focus (đầu vào SPEC ngụ ý mà ca chính chưa phủ — mỗi dòng có test ở task sở hữu)

1. **Thông báo đã lưu thiếu khóa mới** in đúng chuỗi hôm nay, không lỗ — test R-OLD từng mã bảng A, gồm hai dạng cũ của `SUBSCRIPTION_RENEWAL_ALERT` (T2b, T13).
2. **Request tự xin / Request nhóm / sự kiện theo dòng / tác vụ của một người trong nhóm** ⟹ đúng người (T4, T6 — I-1).
3. **Không ai dùng được → Super Admin; Super Admin cũng không có → không ghi; người thao tác là IT duy nhất → không ai** (T6, T10 — I-3, T11, T13).
4. **Tên không tra được / `employeeCode` rỗng** ⟹ "một nhân viên" / chỉ họ tên (T2, T3).
5. **Số 0 và null** (`moreBeneficiaries 0`, `purchasedQuantity null/0`, `chosenQuantity 0`, `departmentId null`) ⟹ nhóm ẩn, câu liền mạch (T4, T8, T13, T14).

---

## 0. File và trách nhiệm

| File (gốc BE)                                                                                                                                                              | Trách nhiệm                                                         | Task            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------- |
| `src/modules/notifications/public/notifications.extension-points.ts`                                                                                                       | `NameKind` + `EMPLOYEE_DETAIL`                                      | T2              |
| `…/notification-text/notification-text.types.ts`                                                                                                                           | `NAME_FALLBACK`, `NAME_KIND_BY_KEY`, kiểu `TextTemplate` lồng       | T2, T2b         |
| `…/notification-text/inbox-notification-text.policy.ts`                                                                                                                    | formatter `person`; biến thể lồng; spread `MF1_IT_TEXTS`            | T1, T2, T2b     |
| `…/notification-text/notification-texts-mf1-it.types.ts` (mới)                                                                                                             | câu 7 mã cấp/thu hồi cho IT + mã mới                                | T1, T4–T7, T10  |
| `…/notification-text/notification-texts-{mf1-sla,org,ops,licensing,subscription}.types.ts`                                                                                 | câu các mã còn lại                                                  | T8, T9, T11–T15 |
| `…/notification-text/notification-labels.types.ts`                                                                                                                         | nhãn `source` mã mới; comment F7                                    | T10, T15        |
| `src/modules/notifications/inbox/inbox.policy.ts`                                                                                                                          | `PARAM_KEYS_BY_CODE`                                                | T4–T14          |
| `src/modules/notifications/inbox/notification-target.policy.ts`                                                                                                            | `TARGET_BY_CODE` theo `audience` (SPEC §3.5)                        | T4, T6, T10     |
| `src/modules/notifications/public/notifications.types.ts`                                                                                                                  | mã mới; comment read-only F7                                        | T10, T15        |
| `src/modules/organization/employee-directory/{employee-notification-names.listener.ts, employee-directory.repo.ts}`                                                        | "Họ tên (mã NV)"                                                    | T3              |
| `src/modules/requests/status/{request-status.types.ts, request-status-recipients.service.ts}`                                                                              | `grantAudience`, comment F2/F6                                      | T4              |
| `src/modules/requests/status/rules/status-rule.policy.ts`                                                                                                                  | `requestPeopleParams`, `readyForGrant`                              | T4              |
| `…/rules/status-rules-{progress,budget-check,outcome,withdrawal,group}.policy.ts`                                                                                          | emitter MF-1                                                        | T4–T6           |
| `src/modules/requests/cancellation/beneficiary-gone-it-notice.service.ts`                                                                                                  | `REQUEST_BENEFICIARY_GONE_IT_CHECK`                                 | T7              |
| `src/modules/licensing/provisioning/grant-cancellation/provisioning-cancellation.service.ts`                                                                               | audit `PROVISIONING_TASK.CANCELLED` + `beneficiaryEmployeeId` (I-1) | T6              |
| `src/modules/licensing/provisioning/{provisioning-task-frame.service.ts, revocation-recorder.service.ts, revocation.service.ts, tasks/provisioning-grant-task.service.ts}` | `IT_ADMIN_SELF_EXECUTED`; truyền `notBefore`                        | T7, T10         |
| `…/provisioning/revocation-open/provisioning-revocation-open.service.ts`                                                                                                   | `UNPLACED_WORK_WAITING.planId`; mã mới                              | T9, T10         |
| `…/provisioning/revocation-completion/revocation-leaver-alert.service.ts`, `licensing/{licensing-alerts.service.ts, licensing-alerts.policy.ts}`                           | `LEAVER_K1…departmentId`; expiry alert `departmentId`               | T9, T12         |
| `src/modules/licensing/expiry/expiry-reminder.service.ts`                                                                                                                  | truyền `departmentId`                                               | T12             |
| `src/modules/licensing/subscription-renewal/{alerts/renewal-alerts.service.ts, lines/subscription-renewal-auto.service.ts, record/renewal-record-trail.service.ts}`        | thuê bao                                                            | T13, T14        |
| `src/modules/personnel/event-notice/personnel-notifier.service.ts`                                                                                                         | `departmentId` 2 mã                                                 | T8              |
| `src/modules/optimization/usage-rules/usage-stale-notice.service.ts`                                                                                                       | F4                                                                  | T11             |

**Spec mới (tên cố định):** `notification-text/notification-text.clarity-mf1.spec.ts` (T1, T4–T7), `notification-text.clarity-ops.spec.ts` (T8–T11, T15), `notification-text.clarity-renewal.spec.ts` (T12–T14);
`requests/status/rules/request-status-rules-people.policy.spec.ts` (T4, T5), `request-status-rules-withdrawal-people.policy.spec.ts` (T6);
`licensing/provisioning/grant-cancellation/provisioning-cancellation.service.spec.ts` (T6); `personnel/event-notice/personnel-notifier-clarity.service.spec.ts` (T8);
`licensing/provisioning/revocation-completion/revocation-leaver-alert.service.spec.ts` (T9, nếu chưa có); `optimization/usage-rules/usage-stale-notice.service.spec.ts` (T11);
integration `test/integration/licensing/revocation-task-opened-notice.integration-spec.ts` (T10), `test/integration/optimization/usage-stale-recipients.integration-spec.ts` (T11).
Fixture: `test/support/request-status-facts.ts` (65 dòng) thêm `SELF_REQUEST_PEOPLE` = `{ requesterEmployeeId: PEOPLE.requester, beneficiaryEmployeeId: null, moreBeneficiaries: 0, departmentId: <departmentId của requestFacts()> }` (T4).

**Mẫu test câu** — bảng `it.each` `[code, params, locale, title, message]`, tên tra sẵn:

```ts
const NAMES = new Map([
  ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'],
  ['EMPLOYEE_DETAIL:' + BINH, 'Trần Thị Bình (NV0002)'],
  ['EMPLOYEE:' + AN, 'Nguyễn Văn An'],
  ['EMPLOYEE:' + BINH, 'Trần Thị Bình'],
  ['REQUEST:' + REQ, 'Figma – Professional'],
  ['DEPARTMENT:' + DES, 'Thiết kế'] /* … */,
]);
expect(renderNotificationText(code, params, locale, NAMES)).toEqual({ title, message });
```

## 1. Thời gian và thứ tự

| Task     | Việc                                                                   | Giờ                        | Phụ thuộc       |
| -------- | ---------------------------------------------------------------------- | -------------------------- | --------------- |
| T0       | Chuẩn bị nhánh, đối chiếu snapshot                                     | 0,25                       | đợt 8 vào `dev` |
| T1       | Tách file câu MF-1 (chỉ chuyển)                                        | 0,5                        | T0              |
| T2       | `EMPLOYEE_DETAIL` + `:person`                                          | 1,0                        | T1              |
| T2b      | Biến thể lồng một mức (renderer)                                       | 0,75                       | T2              |
| T3       | Nguồn tên "Họ tên (mã NV)"                                             | 0,75                       | T2              |
| T4       | `requestPeopleParams` + `REQUEST_READY_FOR_GRANT` (+F2, F6, đích mở)   | 1,5                        | T3              |
| T5       | `STEP_ASSIGNED` ×8 + `STEP_CLOSED_BY_WITHDRAWAL` (D-2)                 | 1,5                        | T4              |
| T6       | Rút/hủy tác vụ cấp + F3 + I-1                                          | 1,5                        | T4              |
| T7       | `REQUEST_BENEFICIARY_GONE_IT_CHECK` + `IT_ADMIN_SELF_EXECUTED`         | 1,25                       | T2              |
| T8       | Nghỉ việc/chuyển phòng (5 mã)                                          | 1,0                        | T2              |
| T9       | `LEAVER_K1_ACCESS_RUNS_ON` + `UNPLACED_WORK_*`                         | 1,0                        | T2              |
| T10      | Mã mới `REVOCATION_TASK_OPENED`                                        | 1,5                        | T9              |
| T11      | F4 `USAGE_SOURCE_STALE`                                                | 1,0                        | T2              |
| T12      | `LICENSE_EXPIRY_REMINDER`, `RENEWAL_WINDOW_OPENED` (C-1)               | 0,75                       | T2              |
| T13      | Thuê bao: `ALERT` (tách người đọc, lồng), `RED_ALERT` (tách), `KEPT`   | 1,5                        | T2b             |
| T14      | Thuê bao: `OUTCOME_RECORDED`, `AUTO_RENEWAL_INCIDENT`, `EXPIRY_MARKED` | 1,0                        | T13             |
| T15      | Lô §7.3 còn lại + F7                                                   | 0,75                       | T2              |
| T16      | CI đầy đủ + review độc lập + sửa                                       | 2,0 (gồm chờ CI)           | T1–T15          |
| T17      | Catalogue FE (Docs)                                                    | 1,5                        | merge `dev`     |
| **Tổng** |                                                                        | **≈ 20 giờ** (code ≈ 16,5) |                 |

T7, T8, T9, T11, T12, T15 chỉ phụ thuộc T2 — chạy song song được nếu chia theo **file sở hữu** (`inbox.policy.ts`, `notification-labels.types.ts`, `notification-target.policy.ts` là chỗ xung đột chủ ý: chỉ thêm dòng, người vào sau rebase).

## 2. Bộ kiểm nhanh (mỗi task, trước commit) — `.claude/skills/be-quick-check`

1. `pnpm typecheck`
2. `pnpm exec eslint <file đã đổi…>`
3. `pnpm arch:check`
4. `pnpm rules:check`
5. `pnpm test:gates`
6. `CI=true pnpm jest <spec của task…>`
7. `pnpm openapi:export && git --no-pager diff --stat openapi.json` (rỗng).

Đỏ bước nào sửa rồi chạy lại đúng bước đó. **Không** `pnpm check`/full suite local. Integration chạy bằng CI tay `gh workflow run ci.yml --ref feat/notify-clarity` cuối T6, T10, T11, T13 hoặc gộp ở T16.

---

### Task T0: Chuẩn bị

**Files:** `docs/reviews/packages/notify-clarity-2026-12-02/{SPEC.md, PLAN.md, AUDIT.md, REVIEW-opus.md}` (đã có), `PROGRESS-notify.md`, `FIX-TEST-notify.md` (mới).

- [ ] **Step 1:** `git fetch origin && git switch -c feat/notify-clarity origin/dev`; `pnpm install --frozen-lockfile --prefer-offline`; `pnpm prisma:generate`.
- [ ] **Step 2:** `git --no-pager diff 2dea6f6af..HEAD --stat -- src/modules/notifications src/modules/requests/status src/modules/requests/cancellation src/modules/licensing/provisioning src/modules/licensing/subscription-renewal src/modules/licensing/expiry src/modules/licensing/licensing-alerts.* src/modules/personnel/event-notice src/modules/optimization/usage-rules src/modules/organization/employee-directory test/support/request-status-facts.ts`.
      File đổi: mở lại, ghi số dòng mới vào `PROGRESS-notify.md`; lệch hành vi ⟹ dừng, ghi `OVERNIGHT-DECISIONS-notify.md`.
- [ ] **Step 3 (M-4):** nếu thư mục gói chưa có trên nhánh, chép từ `int`; `pnpm exec prettier --write docs/reviews/packages/notify-clarity-2026-12-02*.md`; `pnpm rules:check` — xanh.
- [ ] **Step 4:** Commit `docs(notifications): spec and plan of notifications clarity (notify-clarity T0)`.

### Task T1: Tách file câu MF-1 (refactor giữ hành vi) — SPEC §3.6

**Files:** Create `notification-text/notification-texts-mf1-it.types.ts`; Modify `notification-texts-mf1.types.ts` (bỏ 7 mục), `inbox-notification-text.policy.ts:11-17,292-300`.

**Interfaces:** Produces `export const MF1_IT_TEXTS` (cùng kiểu `MF1_TEXTS`) đúng 7 mã SPEC §3.6.

- [ ] **Step 1: Test bảo vệ** — `notification-text.clarity-mf1.spec.ts` (mới): `it('keeps the words of the 7 moved codes')` — `baseParams` (như `notification-text.absent.spec.ts:90-95`), `names = new Map()`, 7 mã × vi/en bằng **chuỗi literal chụp từ code hôm nay**.
- [ ] **Step 2:** `CI=true pnpm jest notification-text.clarity-mf1` — PASS.
- [ ] **Step 3:** Chuyển nguyên văn 7 mục, thêm `...MF1_IT_TEXTS` vào `NOTIFICATION_TEXTS`.
- [ ] **Step 4:** `CI=true pnpm jest notification-text` — PASS (gồm `notification-text.table.spec.ts` "no code in two of the data files"). `notification-texts-mf1.types.ts` < 420 dòng code.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `refactor(notifications): move the grant and revocation sentences for IT to their own file (notify-clarity T1)`.

### Task T2: `NameKind` `EMPLOYEE_DETAIL` + formatter `:person` — SPEC §3.1, D-1

**Files:** Modify `notifications.extension-points.ts:8-17`, `notification-text.types.ts:22-62`, `inbox-notification-text.policy.ts:26,189-194,205-224,266-282`; Test `notification-text.names.spec.ts`, `notification-text.domains.spec.ts:94-108`.

**Interfaces:** `NameKind` gồm `'EMPLOYEE_DETAIL'`; `TEMPLATE_FORMATS` gồm `'person'`; hàm nội bộ `kindOf(key: string, format: string | undefined): NameKind | undefined` dùng chung cho render và `nameRefsOfTemplate`.

- [ ] **Step 1: Test đỏ** (`notification-text.names.spec.ts`): `{employeeId:person}` + names `EMPLOYEE_DETAIL:<id>` ⟹ "Nguyễn Văn An (NV0001)"; không tra được ⟹ "một nhân viên"/"an employee"; `{planId:person}` ⟹ `''`;
      `nameRefsOfTemplate` trả `EMPLOYEE_DETAIL` cho `:person`, `EMPLOYEE` cho `:name`.
      `notification-text.domains.spec.ts`: ca mới `it('uses :person only on keys whose kind is EMPLOYEE')`; ca "uses `:name` for every variable that is an id" chấp nhận `name` **hoặc** `person` (luật đổi có nguồn SPEC §3.1 ⟹ `FIX-TEST-notify.md`).
- [ ] **Step 2:** `CI=true pnpm jest notification-text.names notification-text.domains` — FAIL.
- [ ] **Step 3:** `NameKind`, `NAME_FALLBACK.EMPLOYEE_DETAIL`, `NAME_KIND_BY_KEY` + `requesterEmployeeId`, `responsibleItAdminEmployeeId` (cả hai `'EMPLOYEE'`); formatter + `kindOf`.
- [ ] **Step 4:** `CI=true pnpm jest notification-text inbox-view` — PASS (gồm `notification-text.table.spec.ts:382`).
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): add the EMPLOYEE_DETAIL name and the :person formatter (notify-clarity T2)`.

### Task T2b: Biến thể lồng một mức — SPEC §3.7 (review I-6)

**Files:** Modify `notification-text.types.ts:9` (kiểu), `inbox-notification-text.policy.ts:122-140,229-233` (`branchesOf`, `templateVariables`, `templateSyntaxIssues`, `branchOf`);
Test `notification-text.wording.spec.ts` (114 dòng), `notification-text.table.spec.ts` (392 — thêm ≤ 8 dòng, nếu vượt 400 thì đặt ca ở `wording.spec`), `notification-text.domains.spec.ts` (`variants` duyệt mức trong), `notification-text.absent.spec.ts` (`reachedWhenAbsent`, `branchParamSets` duyệt mức trong).

**Interfaces:** `type TextVariant = { by: string; cases: Readonly<Record<string, string | TextVariant>>; otherwise: string }`; `TextTemplate = string | TextVariant`; một `cases` lồng chỉ chứa chuỗi.

- [ ] **Step 1: Test đỏ:** `it('renders a variant nested in a case, and the outer otherwise when the outer key is absent')` (template thử 2 mức, 4 bộ params); `it('lists the variables of every leaf of a nested variant')`;
      `it('refuses a variant nested deeper than one level')` (kiểm cả bảng `NOTIFICATION_TEXTS`); domains/absent: ca giả lồng được duyệt.
- [ ] **Step 2:** FAIL (kiểu không cho lồng / renderer trả object).
- [ ] **Step 3:** Implement đệ quy; không mã nào dùng lồng trong task này.
- [ ] **Step 4:** `CI=true pnpm jest src/modules/notifications` — PASS.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): let one case of a sentence choose again by a second param (notify-clarity T2b)`.

### Task T3: Nguồn tên "Họ tên (mã NV)" — SPEC §3.1

**Files:** Modify `organization/employee-directory/employee-notification-names.listener.ts:10-35`, `employee-directory.repo.ts:109-118`; Test `employee-notification-names.listener.spec.ts`;
**kỳ vọng có sẵn đổi (I-4):** `test/integration/notifications/name-sources.integration-spec.ts:49-55` ("nine kinds" ⟹ 10 loại, thêm `'EMPLOYEE_DETAIL'` vào danh sách sắp xếp, đổi tên ca thành "ten kinds").

**Interfaces:** `EmployeeDirectoryRepo.labelsOf(ids: readonly string[], tx?: DbTx): Promise<Map<string, string>>`.

- [ ] **Step 1: Test đỏ:** `EMPLOYEE_DETAIL` ⟹ "full name (code)" một lần đọc (`labelsOf` gọi một lần, `namesOf` không gọi); `EMPLOYEE` vẫn họ tên; `kinds` = `['EMPLOYEE','EMPLOYEE_DETAIL']`; mã rỗng ⟹ chỉ họ tên.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement `labelsOf` + nhánh; sửa comment lớp.
- [ ] **Step 4:** PASS. Sửa `name-sources.integration-spec.ts:49-55` + thêm ca `it('names an employee by full name and code for EMPLOYEE_DETAIL')` (≤ 20 dòng, đọc qua `sources()`); `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(organization): name an employee with their code for IT-facing notices (notify-clarity T3)`.

### Task T4: `requestPeopleParams` + `REQUEST_READY_FOR_GRANT` (+F2, F6, đích mở) — SPEC §3.2, §3.5, §4.1, §8 F2/F6

**Files:** Modify `status-rule.policy.ts:21-29,69-76`, `status-rules-progress.policy.ts:75`, `status-rules-outcome.policy.ts:118`, `request-status.types.ts:31,36-47,87-103`, `request-status-recipients.service.ts:7-14,30-52,64-78`,
`inbox.policy.ts:36`, `notification-target.policy.ts:41` (`TARGET_BY_CODE.REQUEST_READY_FOR_GRANT`), `notification-texts-mf1-it.types.ts`; fixture `test/support/request-status-facts.ts`;
Test `request-status-rules-people.policy.spec.ts` (mới), `request-status-recipients.service.spec.ts`, `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`, `notification-text.absent.spec.ts`,
`notification-target.recipients.policy.spec.ts:119-145` (`AUDIENCES` + `'SUPER_ADMIN'`, `'FINANCE'`; ca đích theo `audience`); integration `test/integration/requests/request-status-notifications.integration-spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ (I-4) và cách xử lý:** `request-status-rules.policy.spec.ts` (**399** dòng vật lý): mọi ca `SPEND_APPROVED`/`READY_FOR_GRANT` (quanh `:190-220`, gồm `:202-205` `toEqual({ requestId, beneficiaryCount })`)
**chuyển nguyên** sang `request-status-rules-people.policy.spec.ts` (giữ tên ca, thêm khóa mới vào kỳ vọng) và xóa khỏi file cũ — giải phóng ≥ 15 dòng cho T5. Ghi `FIX-TEST-notify.md` "chuyển, không xóa".

**Interfaces:**

- Produces `requestPeopleParams(event: StatusEvent, request: RequestFacts): { requesterEmployeeId: string; beneficiaryEmployeeId: string | null; moreBeneficiaries: number; departmentId: string }`.
- Produces `StatusFacts.grantAudience: 'IT_ADMIN' | 'SUPER_ADMIN'` (`RoleHolders` cùng; `NO_FACTS` = `'IT_ADMIN'`).
- `readyForGrant(event: StatusEvent, request: RequestFacts, facts: StatusFacts): NotificationIntent`.
- Fixture `SELF_REQUEST_PEOPLE` (export từ `test/support/request-status-facts.ts`).

- [ ] **Step 1: Test đỏ** (`request-status-rules-people.policy.spec.ts`): helper — tự xin ⟹ `SELF_REQUEST_PEOPLE`; nhóm 3 người của trưởng phòng ⟹ `{head, first, 2}`; `after.beneficiaryEmployeeId` ⟹ đúng người, `more 0`.
      `NEED_APPROVED`→`EXECUTION` và `SPEND_APPROVED` ⟹ params `toEqual` 7 khóa, `audience 'IT_ADMIN'`; `grantAudience 'SUPER_ADMIN'` ⟹ `audience 'SUPER_ADMIN'`. Recipients spec: audience `SUPER_ADMIN` khi không IT làm được, `IT_ADMIN` khi có; F2 pin (`itAdminsActingFor([request.departmentId], …)`).
      Target spec: `REQUEST_READY_FOR_GRANT` `audience 'SUPER_ADMIN'` + vai `SUPER_ADMIN` ⟹ `{ operationId: 'departmentItSubstituteList', pathParams: {} }`; không `audience` ⟹ như hôm nay. Câu: SPEC §4.1 AC-1…AC-4 (vi+en).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement helper, `grantAudience`, `readyForGrant`, hai lời gọi, khóa (+5), câu, `TARGET_BY_CODE`, `VARIANT_DOMAINS`, `MAY_BE_ABSENT`, comment F6 (`:42`) và F2 (`:31`); chuyển ca khỏi spec 399 dòng.
- [ ] **Step 4:** `CI=true pnpm jest src/modules/requests/status src/modules/notifications/inbox` — PASS; `wc -l request-status-rules.policy.spec.ts` ≤ 385.
- [ ] **Step 5: Integration** (+≤ 70 dòng): `it('tells the IT Admin who to grant to, by name and code, and the Super Admin to appoint a substitute when the department has none')` — đọc `notificationList` (`Accept-Language: vi`): IT `message` chứa "(NV" và ", phòng "; phòng không IT ⟹ Super Admin `params.audience 'SUPER_ADMIN'`, `target.operationId 'departmentItSubstituteList'`.
- [ ] **Step 6:** Bộ kiểm nhanh; commit `feat(notifications): say who a ready grant is for, and send the Super Admin to appoint a substitute (notify-clarity T4)`.

### Task T5: `STEP_ASSIGNED` ×8 + `STEP_CLOSED_BY_WITHDRAWAL` — SPEC §4.2, §4.3 (D-2 Owner)

**Files:** Modify `status-rules-progress.policy.ts:42-46,68-73,87-92,105-112,146-150,163-167`, `status-rules-budget-check.policy.ts:9-19,37-45,50,100`, `status-rules-withdrawal.policy.ts:33-39`, `inbox.policy.ts:44-45`, `notification-texts-mf1-it.types.ts`;
Test `request-status-rules-people.policy.spec.ts`, `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts` (`STEP_ASSIGNED.stepKind`, `STEP_CLOSED_BY_WITHDRAWAL.stepKind`), `notification-text.absent.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ (I-4) — sửa tại chỗ, thêm `...SELF_REQUEST_PEOPLE` (hoặc người tương ứng) vào `toEqual`, giữ `toEqual`:**

| File                                                                         | Dòng                                                          | Ghi chú                                                                                                            |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `requests/status/rules/request-status-rules.policy.spec.ts`                  | `:29`, `:83`                                                  | spread **trên cùng dòng** (≤ 120 ký tự, prettier không bung); import `SELF_REQUEST_PEOPLE` +1 dòng (đủ chỗ sau T4) |
| `requests/status/rules/request-status-rules-budget-check.policy.spec.ts`     | `:64`, `:205`, `:256`                                         | `:205`, `:256` dùng `...spend` — thêm `...SELF_REQUEST_PEOPLE`                                                     |
| `requests/status/rules/request-status-rules-resubmission.policy.spec.ts`     | `:29`, `:59`, `:89`                                           |                                                                                                                    |
| `requests/status/rules/request-status-rules-related.policy.spec.ts`          | `:41` (`STEP_CLOSED_BY_WITHDRAWAL`), `:183` (`STEP_ASSIGNED`) | `:173`, `:353` **không** đổi (mã ngoài phạm vi sau C-1)                                                            |
| `test/integration/requests/request-status-notifications.integration-spec.ts` | `:78`, `:365`, `:460`, `:477`                                 | params `toEqual` thêm khóa                                                                                         |
| `test/integration/requests/spend-batch-notifications.integration-spec.ts`    | `:146`                                                        | `STEP_ASSIGNED` `toEqual` thêm khóa                                                                                |
| `test/e2e/mobile-approver-journey.e2e-spec.ts:83`, các file khác grep được   | —                                                             | chỉ đọc `stepKind`/`cause` ⟹ không đổi (xác minh bằng `grep -rn "STEP_ASSIGNED" test/`)                            |

**Interfaces:** Consumes `requestPeopleParams`, `SELF_REQUEST_PEOPLE` (T4). `spendSent(event: StatusEvent, request: RequestFacts): NotificationIntent[]`.

- [ ] **Step 1: Test đỏ:** `it.each` 8 dòng ⟹ params `toEqual` `{ requestId, stepKind, cause, ...requestPeopleParams }`; `WITHDRAWN` ⟹ `STEP_CLOSED_BY_WITHDRAWAL` `{ requestId, stepKind, requesterEmployeeId }`.
      Câu: nhánh `NEED`/`SPEND_APPROVAL` ⟹ "của Trần Thị Bình" (**không** "(NV"); nhánh `IT_ASSESSMENT` ⟹ "(NV0002)"; params cũ ⟹ chuỗi hôm nay mọi nhánh, vi+en.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** 8 chỗ + `spendSent`; khóa (`STEP_ASSIGNED` +4; `STEP_CLOSED_BY_WITHDRAWAL` = `['requestId','stepKind','requesterEmployeeId']`); câu `by: 'stepKind'`; domains; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa bảng trên; `wc -l request-status-rules.policy.spec.ts` ≤ 400; `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say whose request a step is for (notify-clarity T5)`.

### Task T6: Rút/hủy tác vụ cấp + F3 + I-1 — SPEC §3.5, §4.4, §4.5

**Files:** Modify `status-rules-withdrawal.policy.ts:45-66,88-102`, `status-rules-group.policy.ts:117-131`, `licensing/provisioning/grant-cancellation/provisioning-cancellation.service.ts:113-127`,
`inbox.policy.ts:46,48`, `notification-target.policy.ts:43` (`WITHDRAWAL_AWAITING_IT_CLOSE` thành `AudienceRoutes`), `notification-texts-mf1-it.types.ts`;
Test `request-status-rules-withdrawal-people.policy.spec.ts` (mới), `grant-cancellation/provisioning-cancellation.service.spec.ts` (mới), `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`, `notification-text.absent.spec.ts`, `notification-target.recipients.policy.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** `request-status-rules-related.policy.spec.ts:98` (`WITHDRAWAL_AWAITING_IT_CLOSE` `toEqual`); `request-status-notifications.integration-spec.ts:498-499`, `:515-517`; mọi spec assert `after` của `PROVISIONING_TASK.CANCELLED` bằng `toEqual` (grep `PROVISIONING_TASK.CANCELLED` trong `src/**/*.spec.ts`, `test/`).

**Interfaces:** Consumes `requestPeopleParams`, `facts.superAdminEmployeeId` (need `'SUPER_ADMIN'`, D-12).

- [ ] **Step 1: Test đỏ:** ba rule × (IT dùng được ⟹ `[it]`, `IT_ADMIN`; `itAdminEmployeeId null` ⟹ `[superAdmin]`, `SUPER_ADMIN`; cả hai null ⟹ không ai); `needs` chứa `'SUPER_ADMIN'`; dòng nhóm ⟹ người của dòng.
      Cancellation service: audit `after` có `beneficiaryEmployeeId = task.assignment.employeeId`. Rule `PROVISIONING_TASK.CANCELLED` với `after.beneficiaryEmployeeId` của người thứ 2 trong nhóm 3 ⟹ params nêu đúng người đó, `moreBeneficiaries 0`.
      Target: `WITHDRAWAL_AWAITING_IT_CLOSE` `SUPER_ADMIN` ⟹ `departmentItSubstituteList`; IT ⟹ `provisioningTaskGet`; `GRANT_TASK_CANCELLED` Super Admin ⟹ `null`. Câu vi+en hai nhánh (câu `SUPER_ADMIN` của `GRANT_TASK_CANCELLED` **không** có "rút") + cũ.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa (+5 mỗi mã); câu; `TARGET_BY_CODE`; `VARIANT_DOMAINS` (đủ `viaOtherwise`); `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS. Integration: sửa `:498-499`, `:515-517`; ca mới `it('tells the Super Admin a withdrawn failed grant needs a substitute IT Admin when the department has none')` (target `departmentItSubstituteList`);
      ca mới `it('names the person of each cancelled grant task when a group request is withdrawn')`. `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; CI tay (T4–T6); commit `feat(notifications): tell the Super Admin of a grant task to close when no IT Admin can, and name the person of each task (notify-clarity T6)`.

### Task T7: `REQUEST_BENEFICIARY_GONE_IT_CHECK` + `IT_ADMIN_SELF_EXECUTED` — SPEC §4.6, §4.7

**Files:** Modify `requests/cancellation/beneficiary-gone-it-notice.service.ts:23-43`, `beneficiary-gone-cancellation.service.ts:58` (kiểu), `licensing/provisioning/provisioning-task-frame.service.ts:137-139,206-221`,
`tasks/provisioning-grant-task.service.ts:64-66`, `revocation-recorder.service.ts:82,99-108`, `inbox.policy.ts:84,216`, `notification-texts-mf1-it.types.ts`;
Test `beneficiary-gone-it-notice.service.spec.ts` (94), `provisioning-task-frame.service.spec.ts` (309, +≤ 60), `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** `beneficiary-gone-it-notice.service.spec.ts` (params), `provisioning-task-frame.service.spec.ts` (params `tellSuperAdmin`); integration `beneficiary-gone-cancellation.integration-spec.ts:215`,
`provisioning-department-and-role.integration-spec.ts:53`, `provisioning-in-charge.integration-spec.ts` (params `toEqual`), `personnel/departure-block-moment.integration-spec.ts`, `requests/beneficiary-gone-renewal.integration-spec.ts` (grep `REQUEST_BENEFICIARY_GONE_IT_CHECK`).

**Interfaces:** `BeneficiaryGoneItNotice.tell(tx, request: { id; organizationId; departmentId; requesterEmployeeId }, employeeId, scope)`; `ProvisioningTaskFrame.tellSuperAdmin(tx, organizationId, task: Pick<ProvisioningTaskRecord,'id'|'kind'|'assignment'>, itAdminEmployeeId: string)`.

- [ ] **Step 1: Test đỏ:** tell gửi `departmentId`, `requesterEmployeeId` (tự xin ⟹ null); `tellSuperAdmin` gửi `taskKind`, `planId` cho grant (`GRANT`) và thu hồi (`REVOKE`); câu 3 nhánh `taskKind` + otherwise vi+en; `BENEFICIARY_GONE` 3 nhánh vi+en (", phòng …,").
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement (`repo.insert`/`insertRevocation` trả `ProvisioningTaskRecord`, `provisioning-task.repo.ts:109-125,353-365`); khóa; câu; `VARIANT_DOMAINS['IT_ADMIN_SELF_EXECUTED.taskKind']`; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa kỳ vọng nêu trên; `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say which access an IT Admin handled for themselves and whose request a gone check is (notify-clarity T7)`.

### Task T8: Nghỉ việc / chuyển phòng — SPEC §4.8

**Files:** Modify `personnel/event-notice/personnel-notifier.service.ts:200-211,356-363`, `inbox.policy.ts:206,208`, `notification-texts-org.types.ts:9-20,33-87,156-175`;
Test `personnel-notifier-clarity.service.spec.ts` (mới), `notification-text.clarity-ops.spec.ts` (mới), `notification-text.absent.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** `personnel-notifier.service.spec.ts` / `personnel-notifier-departure.service.spec.ts` nếu assert params của 2 mã bằng `toEqual` (grep `REVOCATION_OVERDUE|ACCOUNT_LOCK_OVERDUE`);
integration `personnel/departure-block-moment.integration-spec.ts:391`, `personnel/departure-revocation-deadline.integration-spec.ts`, `dashboards/revocation-sla.integration-spec.ts`.

- [ ] **Step 1: Test đỏ:** `revocationOverdue`/`accountLockOverdue` gửi `departmentId` (giá trị và `null`); câu 5 mã mọi nhánh vi+en có/không `departmentId`; R-OLD bảng B.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** `departmentId: input.departmentId` (+2 dòng); khóa; câu (", phòng …,"); `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa kỳ vọng; `personnel-notifier.service.ts` < 500 dòng code.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): name the department and code of a person who leaves or moves (notify-clarity T8)`.

### Task T9: `LEAVER_K1_ACCESS_RUNS_ON` + `UNPLACED_WORK_*` — SPEC §4.9

**Files:** Modify `licensing/licensing-alerts.service.ts:54-61`, `licensing-alerts.policy.ts:91-110`, `provisioning/revocation-completion/revocation-leaver-alert.service.ts:28-61`, `provisioning/revocation-open/provisioning-revocation-open.service.ts:68-94`,
`inbox.policy.ts:147,285`, `notification-texts-org.types.ts:21-32`, `notification-texts-ops.types.ts:192-213`;
Test `licensing-alerts.policy.spec.ts`, `revocation-leaver-alert.service.spec.ts`, `provisioning-revocation-open.service.spec.ts`, `notification-text.clarity-ops.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** `src/modules/licensing/licensing-alerts.service.spec.ts:99` (`itAdminOfPerson` đổi tên + kiểu trả ⟹ sửa ca sang `placementOf`, assert `{ departmentId, itAdminEmployeeId }`);
`licensing-alerts.policy.spec.ts` (params `leaverAccessAlert`); `provisioning-revocation-open.service.spec.ts` (params `UNPLACED_WORK_WAITING`); integration `organization/unplaced-work-designation.integration-spec.ts` (kiểm `toEqual`).

**Interfaces:** `LicensingAlertsService.placementOf(employeeId: string, onDates: readonly BusinessDate[], tx?: DbTx): Promise<{ departmentId: string; itAdminEmployeeId: string | null } | null>`; `leaverAccessAlert(input & { departmentId: string | null })`; `notifyIfNeverPlaced(tx, organizationId, task: ProvisioningTaskRecord, employeeId)`.

- [ ] **Step 1: Test đỏ:** leaver alert có `departmentId` của phòng đã chọn IT; `UNPLACED_WORK_WAITING` từ factory có `planId`; câu vi+en có/không `planId`, `departmentId`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa; câu; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa kỳ vọng; `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say the department of a leaver who keeps access and the plan of unplaced work (notify-clarity T9)`.

### Task T10: Mã mới `REVOCATION_TASK_OPENED` — SPEC §3.5, §5

**Files:** Modify `notifications/public/notifications.types.ts` (cạnh `:170-172`), `inbox.policy.ts`, `notification-target.policy.ts` (`TARGET_BY_CODE.REVOCATION_TASK_OPENED`), `notification-texts-mf1-it.types.ts`, `notification-labels.types.ts`,
`provisioning/revocation-open/provisioning-revocation-open.service.ts:25-73`, `provisioning/revocation.service.ts:58,83`;
Test `provisioning-revocation-open.service.spec.ts` (216), `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`, `notification-target.recipients.policy.spec.ts`; integration mới `test/integration/licensing/revocation-task-opened-notice.integration-spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** spec factory gọi `create(…)` không có `notBefore` ⟹ thêm `notBefore: null`; mock `itAdminsActingFor` trả đủ `ActingItAdminsResult`. `inbox.policy.spec.ts:332-337` tự phủ mã mới.

**Interfaces:** `RevocationTaskFactory.create(tx, actor, input: { organizationId; assignment: { id; employeeId }; source: RevocationSource; notBefore: BusinessDate | null; now: Date })`;
`REVOCATION_TASK_OPENED_SOURCES: ReadonlySet<RevocationSource>`; hàm riêng (M-3) `private tellNewRevocationTask(tx, actor, task: ProvisioningTaskRecord, facts: { deptId: string; acting: ActingItAdminsResult; source: RevocationSource; notBefore: BusinessDate | null }): Promise<void>`.

- [ ] **Step 1: Test đỏ** (factory spec): `RETURN` + `actors [it1]` ⟹ một `notifyInApp` đúng `code`, `subject`, params 7 khóa, `eventKey`; `actors [it1, sub1]` ⟹ hai; `actors []` ⟹ Super Admin `SUPER_ADMIN`;
      **`actors [it1]` và actor = it1 ⟹ không ai (Super Admin không đọc, không nhận)**; `actors [it1, sub1]` và actor = it1 ⟹ chỉ sub1; nguồn `DEPARTURE` ⟹ không; chưa xếp phòng ⟹ chỉ `UNPLACED_WORK_WAITING`.
      Câu vi+en 2 nhánh, có/không `notBefore`, 3 nhãn `source`. Target: IT `provisioningTaskGet`; Super Admin `departmentItSubstituteList`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement theo thứ tự SPEC §5 (1→4); `create` ≤ 60 dòng (gọi `tellNewRevocationTask`); truyền `timing.notBefore`; đăng ký mã, khóa, câu, nhãn, `TARGET_BY_CODE`, `VARIANT_DOMAINS` (`viaOtherwise: ['IT_ADMIN']`), `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS (`CI=true pnpm jest revocation-open src/modules/notifications/inbox`).
- [ ] **Step 5: Integration** (≤ 250 dòng): trả quyền ⟹ IT phụ trách 1 thông báo, `target provisioningTaskGet`, message vi chứa "(NV" và "nhân viên trả quyền"; ghost seat ⟹ `GHOST_SEAT` + `notBefore`;
      phòng không IT ⟹ Super Admin, `target departmentItSubstituteList`; thêm lý do vào tác vụ sống ⟹ không thêm; IT duy nhất tự mở lại ⟹ không thông báo.
- [ ] **Step 6:** Bộ kiểm nhanh; CI tay; commit `feat(notifications): tell the IT Admin in charge when a return or a seat reclaim opens a revocation task (notify-clarity T10)`.

### Task T11: F4 `USAGE_SOURCE_STALE` — SPEC §3.4, §8 F4, D-9

**Files:** Modify `optimization/usage-rules/usage-stale-notice.service.ts:1-44` (inject `CatalogApi`; `optimization` đã import `catalog/public` — `usage-rules-context.service.ts:3`), `inbox.policy.ts:200`, `notification-texts-licensing.types.ts:130-141`;
Test `usage-stale-notice.service.spec.ts` (mới), `notification-text.clarity-ops.spec.ts`, `notification-text.domains.spec.ts`; integration mới `test/integration/optimization/usage-stale-recipients.integration-spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ (M-8):** `test/integration/optimization/ghost-seat-g3-g4.integration-spec.ts:368-371,378` đếm "mọi IT Admin dùng được". Sửa **tại chỗ, không thêm dòng** (file 800):
thay `findAllUsableItAdminEmployeeIds()` + `toHaveLength(itAdmins.length)` bằng `toHaveLength(1)` cho cả hai chỗ (người nhận theo F4: IT phụ trách ứng dụng của fixture nếu dùng được, không thì Super Admin).
Trước khi sửa, kiểm fixture `world()` của file: ghi vào `PROGRESS-notify.md` ứng dụng có IT phụ trách dùng được hay không; nếu không có cả IT phụ trách lẫn Super Admin ⟹ kỳ vọng 0 và ghi lý do. Comment "M5-36: every usable IT Admin" sửa theo `QĐ-118g`. `FIX-TEST-notify.md`.

**Interfaces:** `tell(run, applicationId, stale)` giữ chữ ký; nội bộ `recipientOf(applicationId): Promise<{ employeeId: string; audience: 'IT_ADMIN' | 'SUPER_ADMIN' } | null>` (đọc một lần trước vòng nguồn).

- [ ] **Step 1: Test đỏ:** IT phụ trách ứng dụng dùng được ⟹ đúng một người nhận `IT_ADMIN`; không dùng được/null ⟹ Super Admin `SUPER_ADMIN`; không ai ⟹ không ghi; câu `SUPER_ADMIN` vi+en; cũ = chuỗi hôm nay.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa `audience`; câu; `VARIANT_DOMAINS`.
- [ ] **Step 4:** PASS; integration mới (IT phụ trách nhận, IT khác không; IT phụ trách bị khóa ⟹ Super Admin, `target null`); sửa ghost-seat như trên.
- [ ] **Step 5:** Bộ kiểm nhanh; CI tay; commit `fix(optimization): tell the IT Admin in charge of the application that its usage is stale (notify-clarity T11)`.

### Task T12: `LICENSE_EXPIRY_REMINDER`, `RENEWAL_WINDOW_OPENED` — SPEC §6.3, §6.4 (C-1 = A)

**Files:** Modify `licensing/licensing-alerts.policy.ts:32-52`, `licensing/expiry/expiry-reminder.service.ts:202-214`, `inbox.policy.ts:134`, `notification-texts-licensing.types.ts:142-199`;
Test `licensing-alerts.policy.spec.ts`, `expiry-reminder.service.spec.ts` (147), `notification-text.clarity-renewal.spec.ts` (mới).
**Không** sửa `status-rules-related.policy.ts` (`REQUEST_RENEWAL_*` ngoài phạm vi).

**Kỳ vọng có sẵn sẽ đỏ:** `licensing-alerts.policy.spec.ts` / `expiry-reminder.service.spec.ts` (params `toEqual` của `expiryReminderAlert`); integration `licensing/license-expiry-inbox.integration-spec.ts`, `notifications/in-app-notifications.integration-spec.ts:483` (nếu `toEqual`), `licensing/renewal-window-extension.integration-spec.ts` (nếu so `message` của HEAD).

- [ ] **Step 1: Test đỏ:** `expiryReminderAlert` có `departmentId`; câu `HEAD` (hai mã) kết thúc "Nếu nhân viên vẫn cần dùng, hãy nhắc nhân viên gửi Request tiếp tục sử dụng." / "If they still need it, remind them to send a request to continue using it."; `IT_ADMIN` có "(NV" + ", phòng …,"; `EMPLOYEE` không đổi; không câu nào chứa "thay nhân viên"/"on their behalf".
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa `departmentId`; câu; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa kỳ vọng; `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say the department of an ending access and ask the head to remind the employee (notify-clarity T12)`.

### Task T13: Thuê bao — `ALERT` (tách người đọc, lồng), `RED_ALERT` (tách), `KEPT` — SPEC §3.4, §3.7, §6.5–§6.8, §9

**Files:** Modify `licensing/subscription-renewal/alerts/renewal-alerts.service.ts:52-101`, `inbox.policy.ts:162-178`, `notification-texts-subscription.types.ts:13-64`;
Test `renewal-alerts.service.spec.ts` (143), `notification-text.clarity-renewal.spec.ts`, `notification-text.domains.spec.ts`, `notification-text.absent.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** `renewal-alerts.service.spec.ts` (params + số lần `tell` của `RED_ALERT`); integration `licensing/subscription-renewal-sweep-routing.integration-spec.ts:58,141-161`,
`licensing/subscription-renewal-sweep.integration-spec.ts:68,264-267,310` (`toEqual` thêm khóa; `toMatchObject` giữ), `licensing/subscription-renewal-record.integration-spec.ts` (nếu so params `ALERT`).

**Interfaces:** nội bộ `audienceOf(people: RenewalPeople, period: RenewalPeriodFacts): 'IT_ADMIN' | 'SUPER_ADMIN'` (`people.itAdmin !== period.responsibleItAdminEmployeeId` ⟹ `SUPER_ADMIN`);
`private tellRedAlert(tx, subject: AlertSubject): Promise<string[]>` (M-3; `sendDue` ≤ 60 dòng); `paramsOf(kind, subject, audience)`.

- [ ] **Step 1: Test đỏ:** `ADJUSTMENT_POINT` params `+ audience, purchasedQuantity, workspaceId, responsibleItAdminEmployeeId`; **người phụ trách null ⟹ `audience 'SUPER_ADMIN'`**; người phụ trách không dùng được ⟹ `SUPER_ADMIN` có tên;
      `RED_ALERT` ⟹ hai lần `tell` (`[itAdmin]` `IT_ADMIN|SUPER_ADMIN`; `[finance]` `FINANCE`), cùng `eventKey`, audit mỗi người; `KEPT` + `workspaceId`.
      Câu vi+en: `ALERT` hai nhánh trong (`IT_ADMIN` qua otherwise, `SUPER_ADMIN`) cho cả `MONTHLY`/`ANNUAL`; **R-OLD hai dạng**: params `feat/p5` (có `commitment`, không `audience`) ⟹ chuỗi hôm nay; params mốc cũ (`milestoneDays`, `audience: 'SUPER_ADMIN'`, không `commitment`) ⟹ câu mốc hôm nay. `RED_ALERT` ba nhánh + cũ. Không khóa khớp `FIGURE_WORDS`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa (`ALERT` +4, `RED_ALERT` +4, `KEPT` +1); câu (`ALERT`: `cases.MONTHLY` và `cases.ANNUAL` cùng trỏ một hằng biến thể `by: 'audience'`); `VARIANT_DOMAINS` (gồm `SUBSCRIPTION_RENEWAL_ALERT.audience` mức trong); `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa kỳ vọng (routing: Finance và IT có `audience` khác nhau); `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; CI tay; commit `feat(notifications): tell the IT Admin, the Super Admin and Finance different renewal alerts with the seats bought (notify-clarity T13)`.

### Task T14: Thuê bao — `OUTCOME_RECORDED`, `AUTO_RENEWAL_INCIDENT`, `EXPIRY_MARKED` — SPEC §6.9–§6.11 (M-7)

**Files:** Modify `record/renewal-record-trail.service.ts:74-116` (`RecordedBy` **không đổi**), `lines/subscription-renewal-auto.service.ts:129-136,320-327`, `inbox.policy.ts:184-195`, `notification-texts-subscription.types.ts:65-88,152-176`;
Test `renewal-record-trail.service.spec.ts` (73), `subscription-renewal-auto.service.spec.ts` (316, +≤ 60), `notification-text.clarity-renewal.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** hai spec trên (params `toEqual`); integration `subscription-renewal-record.integration-spec.ts:238,433,457` (`toMatchObject` — giữ), `subscription-renewal-sweep.integration-spec.ts:155`,
`subscription-renewal-cancelled.integration-spec.ts`, `test/flows/mf5-rightsizing*.flow-spec.ts` (kiểm `toEqual` params `OUTCOME_RECORDED`).

- [ ] **Step 1: Test đỏ:** outcome `+ previousQuantity, renewalOn` (`CANCEL` ⟹ `renewalOn null`); incident (1) `+ purchasedQuantity, responsibleItAdminEmployeeId`, (2) `+ chosenQuantity`; expiry `+ responsibleItAdminEmployeeId`; câu vi+en; `chosenQuantity 0` ⟹ nhóm ẩn; cũ = chuỗi hôm nay (expiry có `endDate` ⟹ bảng B).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa; câu; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa kỳ vọng; `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say the seats and the new period of a subscription outcome and incident (notify-clarity T14)`.

### Task T15: Lô §7.3 còn lại + F7 — SPEC §7, §8 F7

**Files:** Modify `notification-texts-org.types.ts:200-259`, `notification-texts-mf1-sla.types.ts:70-81`, `notifications.types.ts:76,178-180,208` (comment), `notification-labels.types.ts:240-243` (comment); Test `notification-text.clarity-ops.spec.ts`.

**Kỳ vọng có sẵn sẽ đỏ:** spec/integration so `message` của `PERSONNEL_EVENT_RECORDED`, `EMPLOYEE_PROFILE_UPDATED`, `STEP_SLA_NO_SUPERIOR` có `departmentId`/`holderEmployeeId` (grep `title`/`message` của ba mã trong `src/**/*.spec.ts`, `test/`).

- [ ] **Step 1: Test đỏ:** `EMPLOYEE_PROFILE_UPDATED` otherwise có phòng; `PERSONNEL_EVENT_RECORDED` 10 nhánh + otherwise vi+en (3 nhánh điều chuyển "sang phòng …"; người đọc là chính nhân viên ⟹ "Bạn, phòng Thiết kế: …"); `STEP_SLA_NO_SUPERIOR` có/không người giữ.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Câu; comment F7 (không đổi chữ nhãn).
- [ ] **Step 4:** PASS; `CI=true pnpm jest src/modules/notifications` — PASS.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): print the department and holder already sent with personnel and late-step notices (notify-clarity T15)`.

### Task T16: CI đầy đủ + review độc lập — SPEC §10

- [ ] **Step 1:** `gh workflow run ci.yml --ref feat/notify-clarity`; mọi job `.github/workflows/ci.yml` (`quality`, `http-contract`, `integration` (shard), `integration-inband`, `e2e-smoke`) xanh. Đỏ ⟹ `superpowers:systematic-debugging`, sửa (commit `fix(notifications): … (notify-clarity T16)`), chạy lại.
- [ ] **Step 2:** Review độc lập (Opus, `agent-skills:code-reviewer`) trên `git diff origin/dev...feat/notify-clarity` + SPEC + checklist §3; finding Critical phải có đường kích hoạt.
- [ ] **Step 3:** Sửa finding được nhận (`superpowers:receiving-code-review`), CI lại; `PROGRESS-notify.md` (run id), `FIX-TEST-notify.md`; Owner mở PR → `dev`.

### Task T17: Catalogue FE (Docs repo) — SPEC §14

**Files:** `D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md`, `changes/CHANGELOG.md`, `changes/<ngày>-notify-clarity.md` (mới).

- [ ] **Step 1:** Sau khi PR vào `dev`: ghi revision BE + sha256 `openapi.json` (không đổi).
- [ ] **Step 2:** Sửa 36 mục SPEC §14 (1 mới + 27 đổi + 8 F5) + đầu trang (147 mã, "Họ tên (mã NV)"): người nhận, `params` (khóa mới + nguồn), câu vi/en đúng chuỗi BE, `target` (đích `SUPER_ADMIN`).
- [ ] **Step 3 (M-5):** Script kiểm chéo đọc **mọi** file theo glob `src/modules/notifications/inbox/notification-text/notification-texts-*.types.ts` (sau T1 là 8 file), so số mã = 147 và mỗi mục catalogue đủ biến của câu (cả biến thể lồng).
- [ ] **Step 4:** Commit Docs theo quy ước Docs (memory "Docs commit to main", khi Owner cho) `docs(api): notifications clarity catalogue (notify-clarity T17)`.

---

## 3. Checklist review cuối (T16 Step 2 + tự soát trước PR)

- [ ] 28 mã SPEC §2.1 có test câu vi **và** en; mã mới đủ ở `IN_APP_NOTIFICATION_CODES`, `PARAM_KEYS_BY_CODE`, bảng câu, nhãn `source`, `TARGET_BY_CODE`.
- [ ] R-OLD: bảng A "params hôm nay ⟹ chuỗi hôm nay" (gồm hai dạng cũ `SUBSCRIPTION_RENEWAL_ALERT`); bảng B chuỗi mới; diff `notification-texts-*.types.ts` chỉ chạm 28 mã + mục chuyển T1.
- [ ] `:person` đúng bảng SPEC §3.1; trưởng phòng/Người duyệt chi/nhân viên không thấy mã NV (`STEP_ASSIGNED` nhánh ngoài `IT_ASSESSMENT` dùng `:name`).
- [ ] Không câu nào bảo trưởng phòng tự gửi Request tiếp tục cho một nhân viên; `REQUEST_RENEWAL_*` không đổi (C-1).
- [ ] Người nhận: chỉ đổi ở F3 (2 mã), F4, mã mới; mã mới quyết Super Admin theo `actors` trước khi bỏ người thao tác; tách người đọc ở `REQUEST_READY_FOR_GRANT`, `SUBSCRIPTION_RENEWAL_ALERT`, `RED_ALERT` cùng tập người như trước.
- [ ] Đích mở `SUPER_ADMIN` đúng SPEC §3.5 (`departmentItSubstituteList` ở 3 mã; `null` ở mã còn lại).
- [ ] `GRANT_TASK_CANCELLED` của Request nhóm nêu đúng người của tác vụ; câu `SUPER_ADMIN` không nói lý do rút.
- [ ] Khóa mới đến từ dữ liệu emitter có sẵn hoặc lần đọc rẻ SPEC nêu (Super Admin ở F3 mỗi sự kiện — D-12; Super Admin ở mã mới khi rỗng; IT phụ trách ứng dụng ở F4); không truy vấn khác.
- [ ] Không khóa khớp `FIGURE_WORDS`/`FORBIDDEN_PARAM_KEY`; không số tiền; không `recordedByEmployeeId`.
- [ ] `eventKey` có sẵn không đổi; mã mới `REVOCATION_TASK_OPENED:<taskId>`.
- [ ] Không migration; `openapi.json` không đổi.
- [ ] Trần dòng/hàm/file/thư mục; spec vật lý ≤ 400 (`request-status-rules.policy.spec.ts` sau T4–T5), `ghost-seat-g3-g4` ≤ 800; không file mới trong `licensing/provisioning/`.
- [ ] Không xóa test (chỉ chuyển, ghi `FIX-TEST-notify.md`); không `.skip`; không suppression; không `logger.error(error)`.
- [ ] CI GitHub đầy đủ xanh (run id ở `PROGRESS-notify.md`); báo cáo nêu "pnpm check / full suite local CHƯA chạy".
- [ ] Catalogue FE (T17): 36 mục + CHANGELOG.

## 4. Tự soát của PLAN (writing-plans Self-Review)

- **Phủ SPEC:** §3.1→T2/T3; §3.2→T4; §3.3→mọi task + checklist; §3.4→T4/T6/T10/T11/T13; §3.5→T4/T6/T10; §3.6→T1; §3.7→T2b; §4.1→T4; §4.2–4.3→T5; §4.4–4.5→T6; §4.6–4.7→T7; §4.8→T8; §4.9→T9;
  §5→T10; §6.3–6.4→T12; §6.6–6.8→T13; §6.9–6.11→T14; §7→T8/T14/T15; §8 F2/F6→T4, F3→T6, F4→T11, F5→T17, F7→T15; §10→T16; §14→T17.
- **Tên nhất quán:** `requestPeopleParams`, `grantAudience`, `SELF_REQUEST_PEOPLE`, `placementOf`, `REVOCATION_TASK_OPENED_SOURCES`, `tellNewRevocationTask`, `tellRedAlert`, `audienceOf`, `MF1_IT_TEXTS`, `TextVariant`, formatter `person`, kind `EMPLOYEE_DETAIL`.
- **Review Focus** 1–5 có ca ở T2, T2b, T3, T4, T6, T8, T10, T11, T13, T14.

## 5. Thay đổi sau review (PLAN)

| Mục  | Xử lý trong PLAN                                                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C-1  | T12 chỉ còn `LICENSE_EXPIRY_REMINDER` + `RENEWAL_WINDOW_OPENED` (câu "hãy nhắc nhân viên…"); bỏ spec `request-status-rules-renewal-people`, không sửa `status-rules-related`.                          |
| I-1  | T6: sửa audit `PROVISIONING_TASK.CANCELLED`, spec mới `provisioning-cancellation.service.spec.ts`, ca Request nhóm; câu `SUPER_ADMIN` không có "rút".                                                  |
| I-2  | T4, T6, T10: `TARGET_BY_CODE` theo `audience` (`departmentItSubstituteList`); assert target Super Admin khớp SPEC §3.5 (không còn assert `null` ở `REQUEST_READY_FOR_GRANT`).                          |
| I-3  | T10 Step 1/5: ca "IT duy nhất tự mở lại ⟹ không ai", "phụ trách tự mở, làm thay nhận"; Step 3 theo thứ tự SPEC §5.                                                                                     |
| I-4  | Mỗi task có mục "Kỳ vọng có sẵn sẽ đỏ" (file:dòng); T3 `name-sources`; T4 chuyển ca READY_FOR_GRANT khỏi file 399 dòng; T5 sửa tại chỗ bằng spread một dòng; T9 `licensing-alerts.service.spec.ts:99`. |
| I-5  | T5: `STEP_ASSIGNED`/`STEP_CLOSED_BY_WITHDRAWAL` `:name`, chỉ `IT_ASSESSMENT` `:person` (Owner D-2).                                                                                                    |
| I-6  | T2b mới (biến thể lồng); T13 tách người đọc `ALERT` (gồm người phụ trách null) + R-OLD hai dạng cũ.                                                                                                    |
| M-1  | Mọi task đăng ký `VARIANT_DOMAINS` theo bảng SPEC §9 (đủ `viaOtherwise`).                                                                                                                              |
| M-2  | T6 dùng `needs 'SUPER_ADMIN'` (một truy vấn mỗi sự kiện, SPEC D-12).                                                                                                                                   |
| M-3  | T10 `tellNewRevocationTask`, T13 `tellRedAlert`; Global Constraints thêm 60 dòng/hàm.                                                                                                                  |
| M-4  | T0 Step 3 `pnpm exec prettier --write …`.                                                                                                                                                              |
| M-5  | T17 Step 3 đọc bằng glob.                                                                                                                                                                              |
| M-6  | Mẫu câu ", phòng …," trong mọi test câu (SPEC §4).                                                                                                                                                     |
| M-7  | T14 không đổi `RecordedBy`, không `recordedByEmployeeId`.                                                                                                                                              |
| M-8  | T11: kỳ vọng mới của `ghost-seat-g3-g4` (`toHaveLength(1)` tại chỗ, kiểm fixture trước).                                                                                                               |
| M-10 | SPEC §2.2 sửa dòng.                                                                                                                                                                                    |
