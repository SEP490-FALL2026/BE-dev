# PLAN — Gói "notifications clarity" (bản 1.0, 02/12/2026)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Skill-first (CLAUDE.md workspace):** mỗi lượt bắt đầu bằng Skill Preflight — `superpowers:executing-plans` (hoặc `subagent-driven-development`), `agent-skills:incremental-implementation`,
> `superpowers:test-driven-development`, repo skill `.claude/skills/be-quick-check/SKILL.md`, kết thúc bằng `superpowers:verification-before-completion`. Đầu báo cáo liệt kê skill đã đọc.
> Theo dõi ở `PROGRESS-notify.md`; mỗi kỳ vọng test có sẵn đổi theo SPEC ghi một dòng ở `FIX-TEST-notify.md` (file, ca, trước → sau, mục SPEC).

- **Goal:** 30 mã thông báo (29 có sẵn + `REVOCATION_TASK_OPENED`) nói rõ "của ai (Họ tên + mã NV), phòng nào, ai làm gì", người nhận đúng `QĐ-118` ở F3/F4/mã mới, thông báo cũ in như hôm nay — không migration, không đổi OpenAPI.
- **Architecture:** một `NameKind` mới `EMPLOYEE_DETAIL` chọn bằng formatter `:person`; emitter chỉ thêm id/số/mã đã có sẵn (hoặc một lần đọc rẻ được nêu tên); câu nằm trong bảng `*.types.ts`, khóa mới luôn trong `[ ]`; người đọc khác nhau tách bằng `audience`. Thứ tự: khối dùng chung (T1–T3) → ưu tiên 1 (T4–T10) → F4 (T11) → ưu tiên 2 (T12–T14) → lô §7.3 + F7 (T15) → CI/review (T16) → catalogue FE (T17).
- **Tech Stack:** NestJS 11, Prisma 7, PostgreSQL, Zod 4 strict → OpenAPI 3.0, Jest (unit cạnh file; integration/http chỉ trên CI GitHub), pnpm.
- **Spec:** [SPEC.md](SPEC.md) bản 1.0 — mỗi task đọc mục SPEC ghi ở task + §3 (khối dùng chung) + §11.5 (ranh giới).

## Global Constraints (mọi task ngầm gồm mục này — chép từ SPEC)

- Nhánh `feat/notify-clarity` từ `origin/dev` **sau khi đợt 8 đã squash**; chỉ push nhánh này; không merge `dev`/`main`; commit bằng identity người làm, không attribution AI.
- Commit: `feat(notifications): <việc> (notify-clarity Tn)` (task chỉ đổi test/doc: `test(notifications): …` / `docs(notifications): …`, cùng hậu tố).
- **Không migration** (`params Json`); **không đổi `openapi.json`** (`code: z.string()`, `inbox.dto.ts:32`): `pnpm openapi:export` + `git diff --stat openapi.json` phải rỗng.
- Khóa mới: trong `[ … ]` hoặc là `by` có `otherwise` = câu hôm nay; thêm vào `PARAM_KEYS_BY_CODE` **cùng commit** với emitter; thêm vào `MAY_BE_ABSENT` (`notification-text.absent.spec.ts`) khi có thể vắng/null.
- Không khóa nào khớp `FIGURE_WORDS` (`amount|budget|remaining|override|evidence|lastError|opinion`) hay `FORBIDDEN_PARAM_KEY`; không số tiền (Owner mục 2).
- `:person` chỉ cho khóa loại `EMPLOYEE`, theo bảng SPEC §3.1; mọi khóa người khác `:name`.
- Người nhận theo SPEC §3.4; không gửi cho người vừa thao tác; không đổi `eventKey`.
- Không `logger.error(error)` với Error object (dùng `describeForOperator(error)` nếu buộc phải log); gói không thêm log.
- Trần: 500 dòng code/file (`max-lines`, bỏ trống/comment), unit spec ≤ 400 dòng (`module-layout`), integration ≤ 800 (`test-size`), ≤ 25 file/thư mục; **không thêm file vào `src/modules/licensing/provisioning/`** (đã 25).
  Spec đã đầy: `request-status-rules.policy.spec.ts` (399), `notification-target.policy.spec.ts` (400), `inbox-notification-text.policy.spec.ts` (400) — không thêm ca vào đó.
- Không `.skip`, không nới matcher (`toEqual`→`toMatchObject`), không `eslint-suppressions.json` mới, không dependency mới, không cạnh module mới.
- Comment `src` tiếng Anh, nói lý do; không mã wave (`notify-clarity`, `T4`…).

## Review Focus (đầu vào SPEC ngụ ý mà ca chính chưa phủ — mỗi dòng có test ở task sở hữu)

1. **Thông báo đã lưu thiếu khóa mới** in đúng chuỗi hôm nay, không lỗ "()", không khoảng trắng trước dấu câu, không "của ." — test R-OLD từng mã bảng A (T4–T14) và chuỗi mới bảng B.
2. **Request tự xin / Request nhóm / sự kiện theo dòng**: tự xin ⟹ không "cho …"; nhóm 3 người ⟹ "và 2 người khác"; sự kiện dòng ⟹ đúng người của dòng, `moreBeneficiaries = 0` (T4, T6).
3. **Không ai dùng được → Super Admin, Super Admin cũng không có → không ghi**, và Super Admin không bao giờ nhận câu "chờ bạn cấp/đóng" (T4, T6, T10, T11).
4. **Tên không tra được** (nhân viên bị xóa, `employeeCode` rỗng): `:person` ⟹ "một nhân viên" / chỉ họ tên, không "()" (T2, T3).
5. **Số 0 và null**: `moreBeneficiaries 0`, `purchasedQuantity null/0`, `chosenQuantity 0`, `departmentId null` ⟹ nhóm ẩn, câu liền mạch (T4, T8, T13, T14).

---

## 0. File và trách nhiệm

| File (gốc BE) | Trách nhiệm | Task |
| ------------- | ----------- | ---- |
| `src/modules/notifications/public/notifications.extension-points.ts` | `NameKind` + `EMPLOYEE_DETAIL` | T2 |
| `src/modules/notifications/inbox/notification-text/notification-text.types.ts` | `NAME_FALLBACK`, `NAME_KIND_BY_KEY` (+`requesterEmployeeId`, `responsibleItAdminEmployeeId`) | T2 |
| `…/notification-text/inbox-notification-text.policy.ts` | formatter `person`; spread `MF1_IT_TEXTS` | T1, T2 |
| `…/notification-text/notification-texts-mf1-it.types.ts` (mới) | câu 7 mã cấp/thu hồi cho IT + mã mới | T1, T4–T7, T10 |
| `…/notification-text/notification-texts-{mf1,mf1-sla,org,ops,licensing,subscription}.types.ts` | câu các mã còn lại | T5, T8, T9, T11–T15 |
| `…/notification-text/notification-labels.types.ts` | nhãn `source` mã mới; comment F7 | T10, T15 |
| `src/modules/notifications/inbox/inbox.policy.ts` | `PARAM_KEYS_BY_CODE` | T4–T14 |
| `src/modules/notifications/public/notifications.types.ts` | mã mới; comment read-only F7 | T10, T15 |
| `src/modules/organization/employee-directory/{employee-notification-names.listener.ts, employee-directory.repo.ts}` | nhãn "Họ tên (mã NV)" | T3 |
| `src/modules/requests/status/{request-status.types.ts, request-status-recipients.service.ts}` | `grantAudience`, comment F2/F6 | T4 |
| `src/modules/requests/status/rules/status-rule.policy.ts` | `requestPeopleParams`, `readyForGrant` | T4 |
| `…/rules/status-rules-{progress,budget-check,outcome,withdrawal,group,related}.policy.ts` | emitter MF-1 | T4–T6, T12 |
| `src/modules/requests/cancellation/beneficiary-gone-it-notice.service.ts` | `REQUEST_BENEFICIARY_GONE_IT_CHECK` | T7 |
| `src/modules/licensing/provisioning/{provisioning-task-frame.service.ts, revocation-recorder.service.ts, revocation.service.ts, tasks/provisioning-grant-task.service.ts}` | `IT_ADMIN_SELF_EXECUTED`; truyền `notBefore` | T7, T10 |
| `…/provisioning/revocation-open/provisioning-revocation-open.service.ts` | `UNPLACED_WORK_WAITING.planId`; mã mới | T9, T10 |
| `…/provisioning/revocation-completion/revocation-leaver-alert.service.ts`, `licensing/{licensing-alerts.service.ts, licensing-alerts.policy.ts}` | `LEAVER_K1…departmentId`; expiry alert `departmentId` | T9, T12 |
| `src/modules/licensing/expiry/expiry-reminder.service.ts` | truyền `departmentId` | T12 |
| `src/modules/licensing/subscription-renewal/{alerts/renewal-alerts.service.ts, lines/subscription-renewal-auto.service.ts, record/renewal-record-trail.service.ts, record/renewal-record.service.ts}` | thuê bao | T13, T14 |
| `src/modules/personnel/event-notice/personnel-notifier.service.ts` | `departmentId` 2 mã | T8 |
| `src/modules/optimization/usage-rules/usage-stale-notice.service.ts` | F4 | T11 |

**Spec mới (tên cố định, để task sau thêm ca vào đúng chỗ):**
`notification-text/notification-text.clarity-mf1.spec.ts` (T4–T7, T12a), `notification-text.clarity-ops.spec.ts` (T8–T11, T15), `notification-text.clarity-renewal.spec.ts` (T12b–T14);
`requests/status/rules/request-status-rules-people.policy.spec.ts` (T4, T5), `request-status-rules-withdrawal-people.policy.spec.ts` (T6), `request-status-rules-renewal-people.policy.spec.ts` (T12);
`personnel/event-notice/personnel-notifier-clarity.service.spec.ts` (T8); `licensing/provisioning/revocation-completion/revocation-leaver-alert.service.spec.ts` (T9, nếu chưa có);
`optimization/usage-rules/usage-stale-notice.service.spec.ts` (T11); integration `test/integration/licensing/revocation-task-opened-notice.integration-spec.ts` (T10),
`test/integration/optimization/usage-stale-recipients.integration-spec.ts` (T11).

**Mẫu test câu (dùng ở mọi spec `clarity-*`)** — bảng `it.each` `[code, params, locale, title, message]`, tên tra sẵn:

```ts
const NAMES = new Map([
  ['EMPLOYEE_DETAIL:' + AN, 'Nguyễn Văn An (NV0001)'], ['EMPLOYEE_DETAIL:' + BINH, 'Trần Thị Bình (NV0002)'],
  ['EMPLOYEE:' + AN, 'Nguyễn Văn An'], ['REQUEST:' + REQ, 'Figma – Professional'], ['DEPARTMENT:' + DES, 'Thiết kế'], /* … */
]);
expect(renderNotificationText(code, params, locale, NAMES)).toEqual({ title, message });
```

## 1. Thời gian và thứ tự

| Task | Việc | Giờ | Phụ thuộc |
| ---- | ---- | --- | --------- |
| T0 | Chuẩn bị nhánh, đối chiếu snapshot | 0,25 | đợt 8 vào `dev` |
| T1 | Tách file câu MF-1 (chỉ chuyển) | 0,5 | T0 |
| T2 | `EMPLOYEE_DETAIL` + `:person` | 1,0 | T1 |
| T3 | Nguồn tên "Họ tên (mã NV)" | 0,75 | T2 |
| T4 | `requestPeopleParams` + `REQUEST_READY_FOR_GRANT` (+F2, F6) | 1,5 | T3 |
| T5 | `STEP_ASSIGNED` ×8 + `STEP_CLOSED_BY_WITHDRAWAL` | 1,25 | T4 |
| T6 | Rút/hủy tác vụ cấp + F3 | 1,25 | T4 |
| T7 | `REQUEST_BENEFICIARY_GONE_IT_CHECK` + `IT_ADMIN_SELF_EXECUTED` | 1,25 | T2 |
| T8 | Nghỉ việc/chuyển phòng (5 mã) | 1,0 | T2 |
| T9 | `LEAVER_K1_ACCESS_RUNS_ON` + `UNPLACED_WORK_*` | 1,0 | T2 |
| T10 | Mã mới `REVOCATION_TASK_OPENED` | 1,5 | T9 |
| T11 | F4 `USAGE_SOURCE_STALE` | 1,0 | T2 |
| T12 | Gia hạn quyền: `REQUEST_RENEWAL_*`, `LICENSE_EXPIRY_REMINDER`, `RENEWAL_WINDOW_OPENED` | 1,25 | T4 |
| T13 | Thuê bao: `ALERT`, `RED_ALERT` (tách), `KEPT` | 1,5 | T2 |
| T14 | Thuê bao: `OUTCOME_RECORDED`, `AUTO_RENEWAL_INCIDENT`, `EXPIRY_MARKED` | 1,25 | T13 |
| T15 | Lô §7.3 còn lại + F7 | 0,75 | T2 |
| T16 | CI đầy đủ + review độc lập + sửa | 2,0 (gồm chờ CI) | T1–T15 |
| T17 | Catalogue FE (Docs) | 1,5 | merge `dev` |
| **Tổng** | | **≈ 19,5 giờ** (code ≈ 16) | |

T7, T8, T9, T11, T13, T15 không phụ thuộc nhau (chỉ T2) — nếu hai người làm song song thì chia theo **file sở hữu** (`inbox.policy.ts` và `notification-labels.types.ts` là chỗ xung đột chủ ý: chỉ thêm dòng, người vào sau rebase).

## 2. Bộ kiểm nhanh (mỗi task, trước commit) — `.claude/skills/be-quick-check`

1. `pnpm typecheck`
2. `pnpm exec eslint <file đã đổi…>`
3. `pnpm arch:check`
4. `pnpm rules:check`
5. `pnpm test:gates`
6. `CI=true pnpm jest <spec của task…>`
7. `pnpm openapi:export && git --no-pager diff --stat openapi.json` (rỗng).

Đỏ bước nào sửa rồi chạy lại đúng bước đó. **Không** `pnpm check`/full suite local — full chỉ trên CI GitHub (T16).
Task có integration: chạy trên CI tay `gh workflow run ci.yml --ref feat/notify-clarity` ở cuối nhóm (T6, T10, T11, T13) hoặc gộp ở T16.

---

### Task T0: Chuẩn bị

**Files:** `docs/reviews/notify-clarity-<ngày>/{SPEC.md, PLAN.md, PROGRESS-notify.md, FIX-TEST-notify.md}` (mới)

- [ ] **Step 1:** `git fetch origin && git switch -c feat/notify-clarity origin/dev`; `pnpm install --frozen-lockfile --prefer-offline`; `pnpm prisma:generate`.
- [ ] **Step 2:** Đối chiếu snapshot: `git --no-pager diff 2dea6f6af..HEAD --stat -- src/modules/notifications src/modules/requests/status src/modules/requests/cancellation src/modules/licensing/provisioning src/modules/licensing/subscription-renewal src/modules/licensing/expiry src/modules/licensing/licensing-alerts.* src/modules/personnel/event-notice src/modules/optimization/usage-rules src/modules/organization/employee-directory`.
  File nào đổi: mở lại, ghi số dòng mới vào `PROGRESS-notify.md`; lệch hành vi so với SPEC ⟹ dừng, ghi `OVERNIGHT-DECISIONS-notify.md`.
- [ ] **Step 3:** Chép SPEC + PLAN vào `docs/reviews/notify-clarity-<ngày>/`, chạy `pnpm rules:format` (prettier căn bảng) rồi `pnpm rules:check` — xanh.
- [ ] **Step 4:** Commit `docs(notifications): spec and plan of notifications clarity (notify-clarity T0)`.

### Task T1: Tách file câu MF-1 (refactor giữ hành vi) — SPEC §3.5

**Files:** Create `src/modules/notifications/inbox/notification-text/notification-texts-mf1-it.types.ts`; Modify `notification-texts-mf1.types.ts` (bỏ 7 mục), `inbox-notification-text.policy.ts:11-17,292-300`.

**Interfaces:** Produces `export const MF1_IT_TEXTS: Partial<Record<InAppNotificationCode, NotificationTexts>>` (cùng kiểu với `MF1_TEXTS`) chứa đúng 7 mã SPEC §3.5.

- [ ] **Step 1: Test bảo vệ trước khi chuyển** — trong `notification-text.clarity-mf1.spec.ts` (mới) thêm `it('keeps the words of the 7 moved codes', …)`: với `baseParams` (mỗi khóa một giá trị, như `notification-text.absent.spec.ts:90-95`) và `names = new Map()`, `renderNotificationText` của 7 mã × `vi`/`en` bằng **chuỗi chụp từ code hôm nay** (viết literal, không snapshot file).
- [ ] **Step 2:** `CI=true pnpm jest notification-text.clarity-mf1` — PASS (đang ở file cũ).
- [ ] **Step 3:** Chuyển nguyên văn 7 mục sang file mới, thêm `...MF1_IT_TEXTS` vào `NOTIFICATION_TEXTS`.
- [ ] **Step 4:** `CI=true pnpm jest notification-text` (cả thư mục) — PASS, gồm `notification-text.table.spec.ts` "has no code in two of the data files". Đếm dòng code `notification-texts-mf1.types.ts` < 420.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `refactor(notifications): move the grant and revocation sentences for IT to their own file (notify-clarity T1)`.

### Task T2: `NameKind` `EMPLOYEE_DETAIL` + formatter `:person` — SPEC §3.1, D-1

**Files:** Modify `notifications.extension-points.ts:8-17`, `notification-text.types.ts:22-62`, `inbox-notification-text.policy.ts:26,189-194,205-224,266-282`; Test `notification-text.names.spec.ts`, `notification-text.domains.spec.ts:94-108`.

**Interfaces:** Produces `NameKind` gồm `'EMPLOYEE_DETAIL'`; `TEMPLATE_FORMATS` gồm `'person'`; `nameRefsOf(code, params, locale)` trả `{kind:'EMPLOYEE_DETAIL', id}` cho `{key:person}`.

- [ ] **Step 1: Test đỏ** (`notification-text.names.spec.ts`):
  - `it('prints {key:person} from the EMPLOYEE_DETAIL name of an EMPLOYEE key')`: template `'{employeeId:person}'`, names `EMPLOYEE_DETAIL:<id> → 'Nguyễn Văn An (NV0001)'` ⟹ `'Nguyễn Văn An (NV0001)'`.
  - `it('falls back to "một nhân viên" / "an employee" when the detail is unknown')`.
  - `it('prints nothing for {key:person} on a key that is not an employee')` (`{planId:person}` ⟹ `''`).
  - `it('lists EMPLOYEE_DETAIL refs for :person and EMPLOYEE refs for :name')` qua `nameRefsOfTemplate`.
  - `notification-text.domains.spec.ts`: ca mới `it('uses :person only on keys whose kind is EMPLOYEE')`; ca "uses `:name` for every variable that is an id" chấp nhận `name` **hoặc** `person` (đổi điều kiện `format !== 'name'` thành `!['name','person'].includes(format)` — luật đổi có nguồn SPEC §3.1; ghi `FIX-TEST-notify.md`).
- [ ] **Step 2:** `CI=true pnpm jest notification-text.names notification-text.domains` — FAIL ("unknown formatter :person" / kind thiếu).
- [ ] **Step 3:** Thêm `'EMPLOYEE_DETAIL'` vào `NameKind`; `NAME_FALLBACK.EMPLOYEE_DETAIL = { vi: 'một nhân viên', en: 'an employee' }`; `NAME_KIND_BY_KEY` + `requesterEmployeeId: 'EMPLOYEE'`, `responsibleItAdminEmployeeId: 'EMPLOYEE'`;
  formatter `person` trong `formatValue`/`formatName` và `nameRefsOfTemplate` (một hàm `kindOf(key, format): NameKind | undefined` dùng chung cho cả hai, tránh lệch).
- [ ] **Step 4:** `CI=true pnpm jest notification-text inbox-view` — PASS (gồm `notification-text.table.spec.ts:382` "names every id … with a kind known to the lookup").
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): add the EMPLOYEE_DETAIL name and the :person formatter (notify-clarity T2)`.

### Task T3: Nguồn tên "Họ tên (mã NV)" — SPEC §3.1

**Files:** Modify `organization/employee-directory/employee-notification-names.listener.ts:10-35`, `employee-directory.repo.ts:109-118`; Test `employee-notification-names.listener.spec.ts`.

**Interfaces:** Consumes `NameKind 'EMPLOYEE_DETAIL'` (T2). Produces `EmployeeDirectoryRepo.labelsOf(ids: readonly string[], tx?: DbTx): Promise<Map<string, string>>` (`select { id, fullName, employeeCode }`, giá trị `` `${fullName} (${code})` ``, code rỗng sau `trim()` ⟹ `fullName`).

- [ ] **Step 1: Test đỏ:** `it('names EMPLOYEE_DETAIL as "full name (employee code)" in one read')` (repo mock `labelsOf` được gọi một lần với id duy nhất; `namesOf` không bị gọi); `it('still names EMPLOYEE by the full name only')`; `it('registers both kinds')` (`kinds` = `['EMPLOYEE','EMPLOYEE_DETAIL']`).
- [ ] **Step 2:** `CI=true pnpm jest employee-notification-names` — FAIL.
- [ ] **Step 3:** Implement `labelsOf` + nhánh `EMPLOYEE_DETAIL` trong `names()`; sửa comment lớp (bỏ "and nothing else of the record", nói hai dạng tên và khi nào dùng).
- [ ] **Step 4:** PASS; bộ kiểm nhanh (arch: `organization` → `notifications/public` đã có).
- [ ] **Step 5:** Commit `feat(organization): name an employee with their code for IT-facing notices (notify-clarity T3)`.

### Task T4: `requestPeopleParams` + `REQUEST_READY_FOR_GRANT` (+F2, F6) — SPEC §3.2, §4.1, §8 F2/F6, §9

**Files:** Modify `requests/status/rules/status-rule.policy.ts:21-29,69-76`, `status-rules-progress.policy.ts:75`, `status-rules-outcome.policy.ts:118` (lời gọi `readyForGrant` của `SPEND_APPROVED`), `request-status.types.ts:31,36-47,87-103`, `request-status-recipients.service.ts:7-14,30-52,64-78`, `inbox.policy.ts:36`, `notification-texts-mf1-it.types.ts`;
Test `request-status-rules-people.policy.spec.ts` (mới), `request-status-recipients.service.spec.ts`, `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts` (VARIANT_DOMAINS), `notification-text.absent.spec.ts` (MAY_BE_ABSENT), `notification-target.recipients.policy.spec.ts:119` (`AUDIENCES` thêm `'SUPER_ADMIN'`, `'FINANCE'`, `'HOLDER'`, `'REQUESTER'` — mọi giá trị `audience` mới của gói, để ca "route đọc được cho mọi vai" phủ chúng); integration `test/integration/requests/request-status-notifications.integration-spec.ts`.

**Interfaces:**

- Produces `requestPeopleParams(event: StatusEvent, request: RequestFacts): { requesterEmployeeId: string; beneficiaryEmployeeId: string | null; moreBeneficiaries: number; departmentId: string }` (luật SPEC §3.2).
- Produces `StatusFacts.grantAudience: 'IT_ADMIN' | 'SUPER_ADMIN'` (cũng trong `RoleHolders`; `NO_FACTS` = `'IT_ADMIN'`).
- `readyForGrant(event: StatusEvent, request: RequestFacts, facts: StatusFacts): NotificationIntent`.

- [ ] **Step 1: Test đỏ** (`request-status-rules-people.policy.spec.ts`):
  - `requestPeopleParams`: tự xin ⟹ `{requester: AN, beneficiary: null, more: 0, departmentId: DES}`; xin hộ ⟹ `{BINH, AN, 0}`; nhóm 3 ⟹ `{BINH, first, 2}`; sự kiện có `after.beneficiaryEmployeeId` ⟹ đúng người đó, `more 0`.
  - `NEED_APPROVED`→`EXECUTION` và `SPEND_APPROVED`: intent `REQUEST_READY_FOR_GRANT` có `params` **toEqual** `{ requestId, beneficiaryCount, requesterEmployeeId, beneficiaryEmployeeId, moreBeneficiaries, departmentId, audience: 'IT_ADMIN' }`, `recipients` = `grantItAdminEmployeeIds`; với `grantAudience: 'SUPER_ADMIN'` ⟹ `audience: 'SUPER_ADMIN'`.
  - `request-status-recipients.service.spec.ts`: `it('marks the grant audience SUPER_ADMIN when no acting IT Admin can act')`, `it('keeps IT_ADMIN when the department has an acting IT Admin')`; F2 pin `it('reads the acting IT Admins of the department of the request')` (gọi `itAdminsActingFor([request.departmentId], …)`).
  - `notification-text.clarity-mf1.spec.ts`: AC-1…AC-5 SPEC §4.1 (vi+en, IT + SUPER_ADMIN + cũ = chuỗi hôm nay).
- [ ] **Step 2:** `CI=true pnpm jest request-status-rules-people request-status-recipients notification-text.clarity-mf1` — FAIL.
- [ ] **Step 3:** Implement helper (cạnh `beneficiariesOf`); `grantItAdminsOf` trả cả audience (đổi thành trả `{ ids, audience }` nội bộ); `readyForGrant` dùng helper + `facts.grantAudience`; sửa hai lời gọi; `PARAM_KEYS_BY_CODE.REQUEST_READY_FOR_GRANT` thêm 5 khóa; câu SPEC §4.1 (title + message `by: 'audience'`);
  `VARIANT_DOMAINS['REQUEST_READY_FOR_GRANT.audience']`; `MAY_BE_ABSENT.REQUEST_READY_FOR_GRANT = ['requesterEmployeeId','beneficiaryEmployeeId','moreBeneficiaries','departmentId']`; comment F6 (`request-status.types.ts:42`) và F2 (`:31`: "the department of the people it is for on the day it was sent; a person who moves closes the request or leaves it to the IT check").
- [ ] **Step 4:** PASS; `CI=true pnpm jest src/modules/requests/status src/modules/notifications/inbox` — PASS.
- [ ] **Step 5: Integration** (`request-status-notifications.integration-spec.ts`, +≤ 70 dòng): `it('tells the IT Admin who to grant to, by name and code, and the Super Admin to appoint a substitute when the department has none')` — đọc qua `notificationList` (header `Accept-Language: vi`) và assert `message` chứa `(NV` + tên phòng; ca phòng không IT ⟹ Super Admin `params.audience = 'SUPER_ADMIN'`, `target = null`. Cập nhật các `params` `toEqual` có sẵn của mã này (grep `REQUEST_READY_FOR_GRANT` trong `test/`; hôm nay không có) → `FIX-TEST-notify.md`.
- [ ] **Step 6:** Bộ kiểm nhanh; commit `feat(notifications): say who a ready grant is for, and tell the Super Admin to appoint a substitute (notify-clarity T4)`.

### Task T5: `STEP_ASSIGNED` ×8 + `STEP_CLOSED_BY_WITHDRAWAL` — SPEC §4.2, §4.3

**Files:** Modify `status-rules-progress.policy.ts:42-46,68-73,87-92,105-112,146-150,163-167`, `status-rules-budget-check.policy.ts:9-19,37-45,50,100`, `status-rules-withdrawal.policy.ts:33-39`, `inbox.policy.ts:44-45`, `notification-texts-mf1-it.types.ts`;
Test `request-status-rules-people.policy.spec.ts`, `notification-text.clarity-mf1.spec.ts`, `notification-text.absent.spec.ts`; integration có sẵn: `request-status-notifications.integration-spec.ts:78,365,460,477` (params `toEqual` ⟹ thêm khóa).

**Interfaces:** Consumes `requestPeopleParams` (T4). `spendSent(event: StatusEvent, request: RequestFacts): NotificationIntent[]`.

- [ ] **Step 1: Test đỏ:** `it.each` 8 dòng (action, `after`, kỳ vọng `stepKind`/`cause`) ⟹ params `toEqual` `{ requestId, stepKind, cause, ...requestPeopleParams }`; `WITHDRAWN` ⟹ `STEP_CLOSED_BY_WITHDRAWAL` params `{ requestId, stepKind, requesterEmployeeId }`; câu vi+en SPEC §4.2/§4.3 + cũ = chuỗi hôm nay.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Thêm `...requestPeopleParams(event, request)` ở 8 chỗ; đổi `spendSent`; khóa vào `PARAM_KEYS_BY_CODE.STEP_ASSIGNED` (+4), `STEP_CLOSED_BY_WITHDRAWAL` (`['requestId','stepKind','requesterEmployeeId']` — bỏ dùng hằng `STEP` cho mã này); câu; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS (`CI=true pnpm jest src/modules/requests/status src/modules/notifications/inbox`). Sửa 4 chỗ integration nêu trên (thêm khóa, giữ `toEqual`), ghi `FIX-TEST-notify.md`. `grep -rn "STEP_ASSIGNED" test/` — các file còn lại chỉ đọc `params.stepKind`/`cause` (không đổi).
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say whose request a step is for (notify-clarity T5)`.

### Task T6: Rút/hủy tác vụ cấp + F3 — SPEC §4.4, §4.5

**Files:** Modify `status-rules-withdrawal.policy.ts:45-66,88-102`, `status-rules-group.policy.ts:117-131`, `inbox.policy.ts:46,48`, `notification-texts-mf1-it.types.ts`;
Test `request-status-rules-withdrawal-people.policy.spec.ts` (mới), `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`, `notification-text.absent.spec.ts`; integration `request-status-notifications.integration-spec.ts:498-499,515-517` + ca mới.

**Interfaces:** Consumes `requestPeopleParams`, `facts.superAdminEmployeeId` (need `'SUPER_ADMIN'`).

- [ ] **Step 1: Test đỏ:** ba rule × (IT dùng được ⟹ `recipients [it]`, `audience 'IT_ADMIN'`; `itAdminEmployeeId null` ⟹ `recipients [superAdmin]`, `audience 'SUPER_ADMIN'`; cả hai null ⟹ recipients `[null]` ⟹ không ai); `needs` chứa `'SUPER_ADMIN'`; dòng nhóm ⟹ người của dòng. Câu vi+en hai nhánh + cũ.
- [ ] **Step 2:** FAIL (hôm nay Super Admin không nhận).
- [ ] **Step 3:** Implement; khóa (+5 mỗi mã); câu; `VARIANT_DOMAINS` hai mã; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS. Integration: sửa `toEqual` ở `:498-499`, `:515-517` (thêm khóa); ca mới `it('tells the Super Admin a withdrawn failed grant needs a substitute IT Admin when the department has none')`. Ghi `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; CI tay (`gh workflow run ci.yml --ref feat/notify-clarity`) cho T4–T6; commit `feat(notifications): tell the Super Admin of a grant task to close when no IT Admin can (notify-clarity T6)`.

### Task T7: `REQUEST_BENEFICIARY_GONE_IT_CHECK` + `IT_ADMIN_SELF_EXECUTED` — SPEC §4.6, §4.7

**Files:** Modify `requests/cancellation/beneficiary-gone-it-notice.service.ts:23-43`, `beneficiary-gone-cancellation.service.ts:58` (chỉ kiểu), `licensing/provisioning/provisioning-task-frame.service.ts:137-139,206-221`, `tasks/provisioning-grant-task.service.ts:64-66`, `revocation-recorder.service.ts:82,99-108`, `inbox.policy.ts:84,216`, `notification-texts-mf1-it.types.ts`;
Test `beneficiary-gone-it-notice.service.spec.ts`, `provisioning-task-frame.service.spec.ts` (309 dòng, +≤ 60), `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`; integration có sẵn `beneficiary-gone-cancellation.integration-spec.ts:215`, `provisioning-department-and-role.integration-spec.ts:53`, `provisioning-in-charge.integration-spec.ts` (params `toEqual` ⟹ thêm khóa).

**Interfaces:** `BeneficiaryGoneItNotice.tell(tx, request: { id; organizationId; departmentId; requesterEmployeeId }, employeeId, scope)`; `ProvisioningTaskFrame.tellSuperAdmin(tx, organizationId, task: Pick<ProvisioningTaskRecord,'id'|'kind'|'assignment'>, itAdminEmployeeId: string)`.

- [ ] **Step 1: Test đỏ:** tell gửi `{ requestId, beneficiaryEmployeeId, reasonKind, departmentId, requesterEmployeeId }` (tự xin ⟹ `requesterEmployeeId null`); `tellSuperAdmin` gửi `{ taskId, employeeId, taskKind, planId }` cho grant (`GRANT`) và thu hồi (`REVOKE`) — test ở frame spec với task giả `kind`/`assignment.planId`; câu 3 nhánh `taskKind` + otherwise (cũ) vi+en; `BENEFICIARY_GONE` 3 nhánh vi+en.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement (`repo.insert` ở grant-task và `insertRevocation` đều trả `ProvisioningTaskRecord` có `kind`, `assignment` — `provisioning-task.repo.ts:109-125,353-365`; không thêm truy vấn); khóa (+2 mỗi mã); câu; `VARIANT_DOMAINS['IT_ADMIN_SELF_EXECUTED.taskKind']`; `MAY_BE_ABSENT` (`requesterEmployeeId`, `departmentId`, `taskKind`, `planId`).
- [ ] **Step 4:** PASS; sửa integration nêu trên, ghi `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say which access an IT Admin handled for themselves and whose request a gone check is (notify-clarity T7)`.

### Task T8: Nghỉ việc / chuyển phòng — SPEC §4.8

**Files:** Modify `personnel/event-notice/personnel-notifier.service.ts:200-211,356-363`, `inbox.policy.ts:206,208`, `notification-texts-org.types.ts:9-20,33-87,156-175`;
Test `personnel-notifier-clarity.service.spec.ts` (mới), `notification-text.clarity-ops.spec.ts` (mới), `notification-text.absent.spec.ts`; integration có sẵn `departure-block-moment.integration-spec.ts:391`, `departure-revocation-deadline.integration-spec.ts`, `dashboards/revocation-sla.integration-spec.ts` (params `toEqual` ⟹ thêm `departmentId`).

- [ ] **Step 1: Test đỏ:** `revocationOverdue`/`accountLockOverdue` gửi `departmentId` (giá trị và `null`); câu 5 mã mọi nhánh vi+en với/không `departmentId`; R-OLD bảng B (tên + mã NV, phòng từ khóa đã lưu).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Thêm `departmentId: input.departmentId` vào 2 params (+2 dòng); khóa `REVOCATION_OVERDUE`, `ACCOUNT_LOCK_OVERDUE` (+`departmentId`); câu; `MAY_BE_ABSENT` (+2 mã `departmentId`).
- [ ] **Step 4:** PASS; sửa integration, ghi `FIX-TEST-notify.md`. Kiểm `personnel-notifier.service.ts` < 500 dòng code.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): name the department and code of a person who leaves or moves (notify-clarity T8)`.

### Task T9: `LEAVER_K1_ACCESS_RUNS_ON` + `UNPLACED_WORK_*` — SPEC §4.9

**Files:** Modify `licensing/licensing-alerts.service.ts:54-61`, `licensing-alerts.policy.ts:91-110`, `provisioning/revocation-completion/revocation-leaver-alert.service.ts:28-61`, `provisioning/revocation-open/provisioning-revocation-open.service.ts:68-94`, `inbox.policy.ts:147,285`, `notification-texts-org.types.ts:21-32`, `notification-texts-ops.types.ts:192-213`;
Test `licensing-alerts.policy.spec.ts`, `revocation-leaver-alert.service.spec.ts` (mới nếu chưa có), `provisioning-revocation-open.service.spec.ts`, `notification-text.clarity-ops.spec.ts`; integration `unplaced-work-designation.integration-spec.ts` (kiểm `params` `toEqual`).

**Interfaces:** `LicensingAlertsService.placementOf(employeeId: string, onDates: readonly BusinessDate[], tx?: DbTx): Promise<{ departmentId: string; itAdminEmployeeId: string | null } | null>` (thay `itAdminOfPerson`, một caller); `leaverAccessAlert(input & { departmentId: string | null })`; `notifyIfNeverPlaced(tx, organizationId, task: ProvisioningTaskRecord, employeeId)`.

- [ ] **Step 1: Test đỏ:** leaver alert params có `departmentId` của phòng đã chọn IT; `UNPLACED_WORK_WAITING` từ factory có `planId = task.assignment.planId`; câu vi+en có/không `planId`, `departmentId`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa (`LEAVER_K1_ACCESS_RUNS_ON` +`departmentId`, `UNPLACED_WORK_WAITING` +`planId`); câu (`:person`); `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; integration nếu `toEqual` params ⟹ sửa, ghi `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say the department of a leaver who keeps access and the plan of unplaced work (notify-clarity T9)`.

### Task T10: Mã mới `REVOCATION_TASK_OPENED` — SPEC §5

**Files:** Modify `notifications/public/notifications.types.ts` (mã + comment cạnh `:170-172`), `inbox.policy.ts`, `notification-texts-mf1-it.types.ts`, `notification-labels.types.ts` (`CODE_LABELS.REVOCATION_TASK_OPENED.source`), `provisioning/revocation-open/provisioning-revocation-open.service.ts:25-73`, `provisioning/revocation.service.ts:58,83`;
Test `provisioning-revocation-open.service.spec.ts` (216 dòng), `notification-text.clarity-mf1.spec.ts`, `notification-text.domains.spec.ts`, `notification-target.recipients.policy.spec.ts` (AUDIENCES đã có `SUPER_ADMIN` từ T4), `inbox.policy.spec.ts:332-337` (tự phủ mã mới);
integration mới `test/integration/licensing/revocation-task-opened-notice.integration-spec.ts`.

**Interfaces:** `RevocationTaskFactory.create(tx, actor, input: { organizationId; assignment: { id; employeeId }; source: RevocationSource; notBefore: BusinessDate | null; now: Date })`; hằng `REVOCATION_TASK_OPENED_SOURCES: ReadonlySet<RevocationSource> = new Set(['RETURN','MANAGER_NOT_NEEDED','GHOST_SEAT'])` trong cùng file.

- [ ] **Step 1: Test đỏ** (factory spec): AC-1…AC-6 SPEC §5 ở mức unit — nguồn `RETURN` + `actors [it1]` ⟹ `notifyInApp` một lần `{ code: 'REVOCATION_TASK_OPENED', recipientEmployeeId: it1, subject: { type: 'PROVISIONING_TASK', id }, params: { taskId, employeeId, planId, departmentId, source: 'RETURN', notBefore: null, audience: 'IT_ADMIN' }, eventKey: 'REVOCATION_TASK_OPENED:<id>' }`;
  `actors [it1, sub1]` ⟹ hai; `actors []` ⟹ Super Admin `audience 'SUPER_ADMIN'`; nguồn `DEPARTURE` ⟹ không; chưa xếp phòng ⟹ chỉ `UNPLACED_WORK_WAITING`; `actor.employeeId === it1` ⟹ bỏ it1. Câu vi+en 2 nhánh, có/không `notBefore`, 3 nhãn `source`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement (giữ cả `ActingItAdminsResult` thay vì chỉ `defaultAssignee`; `defaultResponsibleEmployeeId` giữ nguyên = `defaultAssignee`); truyền `timing.notBefore` từ `RevocationService.open`; đăng ký mã, khóa, câu, nhãn, `VARIANT_DOMAINS`, `MAY_BE_ABSENT` (`departmentId`, `notBefore`).
- [ ] **Step 4:** PASS (`CI=true pnpm jest revocation-open src/modules/notifications/inbox`).
- [ ] **Step 5: Integration** (file mới, ≤ 250 dòng): nhân viên trả quyền ⟹ IT phụ trách có 1 thông báo, `target.operationId = 'provisioningTaskGet'`, message (vi) chứa "(NV" và "nhân viên trả quyền"; trưởng phòng quyết ghost seat ⟹ `source 'GHOST_SEAT'`, có `notBefore`; phòng không có IT ⟹ Super Admin, `target null`; thêm lý do vào tác vụ sống ⟹ không thêm thông báo.
- [ ] **Step 6:** Bộ kiểm nhanh (gate `audit-action-catalog`, `notification-subject-type` xanh); CI tay; commit `feat(notifications): tell the IT Admin in charge when a return or a seat reclaim opens a revocation task (notify-clarity T10)`.

### Task T11: F4 `USAGE_SOURCE_STALE` — SPEC §3.4, §8 F4, D-9

**Files:** Modify `optimization/usage-rules/usage-stale-notice.service.ts:1-44` (inject `CatalogApi`; `optimization` đã import `catalog/public` — `usage-rules-context.service.ts:3`), `inbox.policy.ts:200`, `notification-texts-licensing.types.ts:130-141`;
Test `usage-stale-notice.service.spec.ts` (mới), `notification-text.clarity-ops.spec.ts`, `notification-text.domains.spec.ts`; integration mới `test/integration/optimization/usage-stale-recipients.integration-spec.ts`; `ghost-seat-g3-g4.integration-spec.ts:364` (800 dòng — **chỉ sửa dòng**, không thêm; nếu ca đó đếm người nhận theo "mọi IT", sửa kỳ vọng theo SPEC, ghi `FIX-TEST-notify.md`).

**Interfaces:** `UsageStaleNoticeService.tell(run, applicationId, stale)` không đổi chữ ký; nội bộ `recipientOf(applicationId): Promise<{ employeeId: string; audience: 'IT_ADMIN' | 'SUPER_ADMIN' } | null>`.

- [ ] **Step 1: Test đỏ:** IT phụ trách ứng dụng dùng được ⟹ đúng một người nhận `audience 'IT_ADMIN'` (IT khác không); không dùng được/null ⟹ Super Admin `audience 'SUPER_ADMIN'`; không ai ⟹ không ghi; câu `SUPER_ADMIN` vi+en, cũ = chuỗi hôm nay.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement (đọc người nhận **một lần** trước vòng nguồn); khóa `audience`; câu `by: 'audience'`; `VARIANT_DOMAINS`.
- [ ] **Step 4:** PASS; integration mới (IT phụ trách nhận, IT khác không; IT phụ trách bị khóa ⟹ Super Admin).
- [ ] **Step 5:** Bộ kiểm nhanh; CI tay; commit `fix(optimization): tell the IT Admin in charge of the application that its usage is stale (notify-clarity T11)`.

### Task T12: Gia hạn quyền — SPEC §6.1–§6.4

**Files:** Modify `requests/status/rules/status-rules-related.policy.ts:127-157`, `licensing/licensing-alerts.policy.ts:32-52`, `licensing/expiry/expiry-reminder.service.ts:202-214`, `inbox.policy.ts:73-74,134`, `notification-texts-mf1.types.ts:310-331`, `notification-texts-licensing.types.ts:142-199`;
Test `request-status-rules-renewal-people.policy.spec.ts` (mới), `licensing-alerts.policy.spec.ts`, `expiry-reminder.service.spec.ts`, `notification-text.clarity-mf1.spec.ts` (T12a: `REQUEST_RENEWAL_*`), `notification-text.clarity-renewal.spec.ts` (mới, T12b: expiry/window); integration có sẵn `audit/request-status-projection.integration-spec.ts`, `licensing/license-expiry-inbox.integration-spec.ts`, `notifications/in-app-notifications.integration-spec.ts:483`, `licensing/renewal-window-extension.integration-spec.ts` (params `toEqual` ⟹ thêm khóa).

- [ ] **Step 1: Test đỏ:** `RENEWAL_APPLIED`/`RENEWAL_NOT_APPLIED`: trưởng phòng tạo thay ⟹ hai intent (`HOLDER` → người giữ, `REQUESTER` → trưởng phòng), params `{…, employeeId, audience}`; tự xin ⟹ một intent `HOLDER`. `expiryReminderAlert` có `departmentId`. Câu vi+en: `REQUESTER`, `HEAD` (câu việc cần làm), `IT_ADMIN` (`:person` + phòng); cũ = chuỗi hôm nay (trừ bảng B HEAD).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa (`REQUEST_RENEWAL_*` +`employeeId`,`audience`; `LICENSE_EXPIRY_REMINDER` +`departmentId`); câu; `VARIANT_DOMAINS` (`REQUEST_RENEWAL_*.audience`); `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa integration nêu trên, ghi `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say whose access was renewed and what a head can do when it ends (notify-clarity T12)`.

### Task T13: Thuê bao — `ALERT`, `RED_ALERT` (tách người đọc), `KEPT` — SPEC §6.5–§6.8, §9

**Files:** Modify `licensing/subscription-renewal/alerts/renewal-alerts.service.ts:52-101`, `inbox.policy.ts:162-178`, `notification-texts-subscription.types.ts:13-64`;
Test `renewal-alerts.service.spec.ts` (143 dòng), `notification-text.clarity-renewal.spec.ts`, `notification-text.domains.spec.ts`, `notification-text.absent.spec.ts`; integration `subscription-renewal-sweep-routing.integration-spec.ts:58,141-161`, `subscription-renewal-sweep.integration-spec.ts:68,264-267,310`.

**Interfaces:** nội bộ `RenewalAlertsService.tellOnce(tx, subject, kind, recipients, audience?)`; `paramsOf(kind, subject, audience?)`.

- [ ] **Step 1: Test đỏ:** `ADJUSTMENT_POINT` params `+ purchasedQuantity, workspaceId, responsibleItAdminEmployeeId` (null khi người nhận = người phụ trách; = người phụ trách khi Super Admin dự phòng); `RED_ALERT` ⟹ **hai** lần `notifier.tell` (`[itAdmin]` `audience IT_ADMIN|SUPER_ADMIN`, `[finance]` `audience FINANCE`), cùng `eventKey`, audit mỗi người như nay; `KEPT` + `workspaceId`; câu vi+en ba nhánh `RED_ALERT`, hai nhánh `ALERT` (có/không câu dự phòng), cũ = chuỗi hôm nay; không khóa khớp `FIGURE_WORDS`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa (`SUBSCRIPTION_RENEWAL_ALERT` +3, `RED_ALERT` +4, `KEPT` +1); câu; `VARIANT_DOMAINS['SUBSCRIPTION_RENEWAL_RED_ALERT.audience']`; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa integration (`toEqual` params thêm khóa; routing: Finance và IT có `audience` khác nhau), ghi `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; CI tay; commit `feat(notifications): tell Finance and the IT Admin different red alerts with the seats bought (notify-clarity T13)`.

### Task T14: Thuê bao — `OUTCOME_RECORDED`, `AUTO_RENEWAL_INCIDENT`, `EXPIRY_MARKED` — SPEC §6.9–§6.11

**Files:** Modify `record/renewal-record-trail.service.ts:13-17,74-116`, `record/renewal-record.service.ts:121` (điền `recordedByEmployeeId`), `lines/subscription-renewal-auto.service.ts:129-136,320-327`, `inbox.policy.ts:184-195`, `notification-texts-subscription.types.ts:65-88,152-176`;
Test `renewal-record-trail.service.spec.ts` (73), `subscription-renewal-auto.service.spec.ts` (316, +≤ 60), `notification-text.clarity-renewal.spec.ts`; integration `subscription-renewal-record.integration-spec.ts:238,433,457`, `subscription-renewal-sweep.integration-spec.ts:155`, `subscription-renewal-cancelled.integration-spec.ts`, `test/flows/mf5-rightsizing*.flow-spec.ts` (kiểm `toEqual`).

**Interfaces:** `RecordedBy { substitute: boolean; responsibleItAdminEmployeeId: string | null; recordedByEmployeeId: string }`.

- [ ] **Step 1: Test đỏ:** outcome params `+ previousQuantity, renewalOn (null khi CANCEL), recordedByEmployeeId`; incident (1) `+ purchasedQuantity, responsibleItAdminEmployeeId`, (2) `+ chosenQuantity`; expiry `+ responsibleItAdminEmployeeId`; câu vi+en; `chosenQuantity 0` ⟹ nhóm ẩn; cũ = chuỗi hôm nay (expiry: có `endDate` ⟹ bảng B).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implement; khóa; câu; `MAY_BE_ABSENT`.
- [ ] **Step 4:** PASS; sửa integration/flow nếu `toEqual`, ghi `FIX-TEST-notify.md`.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): say the seats, the new period and who recorded a subscription outcome (notify-clarity T14)`.

### Task T15: Lô §7.3 còn lại + F7 — SPEC §7, §8 F7

**Files:** Modify `notification-texts-org.types.ts:200-259`, `notification-texts-mf1-sla.types.ts:70-81`, `notifications.types.ts:76,178-180,208` (comment), `notification-labels.types.ts:240-243` (comment); Test `notification-text.clarity-ops.spec.ts`.

- [ ] **Step 1: Test đỏ:** `EMPLOYEE_PROFILE_UPDATED` (otherwise có phòng; `true` không đổi), `PERSONNEL_EVENT_RECORDED` 10 nhánh + otherwise vi+en (3 nhánh điều chuyển "sang phòng …"; người đọc là chính nhân viên ⟹ "Bạn (phòng Thiết kế): …"), `STEP_SLA_NO_SUPERIOR` có/không người giữ.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Câu; comment F7 (không đổi chữ nhãn).
- [ ] **Step 4:** PASS; `CI=true pnpm jest src/modules/notifications` — PASS.
- [ ] **Step 5:** Bộ kiểm nhanh; commit `feat(notifications): print the department and holder already sent with personnel and late-step notices (notify-clarity T15)`.

### Task T16: CI đầy đủ + review độc lập — SPEC §10

- [ ] **Step 1:** `gh workflow run ci.yml --ref feat/notify-clarity`; chờ xong; mọi job của `.github/workflows/ci.yml` (`quality`, `http-contract`, `integration` (shard), `integration-inband`, `e2e-smoke`) xanh. Đỏ ⟹ `superpowers:systematic-debugging`, sửa trong task gốc (commit `fix(notifications): … (notify-clarity T16)`), chạy lại.
- [ ] **Step 2:** Review độc lập (Opus, `agent-skills:code-reviewer`, theo memory "verify before approval") trên `git diff origin/dev...feat/notify-clarity`, đưa SPEC + checklist §3 dưới đây; finding Critical phải có đường kích hoạt (memory "reachability").
- [ ] **Step 3:** Sửa finding được nhận (`superpowers:receiving-code-review`), CI lại, cập nhật `PROGRESS-notify.md` (run id) và `FIX-TEST-notify.md`; Owner mở PR → `dev`.

### Task T17: Catalogue FE (Docs repo) — SPEC §14

**Files:** `D:/FPT/FALL2026/Docs/Figma UI-UX/API-Integration/catalog/notifications.md`, `changes/CHANGELOG.md`, `changes/<ngày>-notify-clarity.md` (mới).

- [ ] **Step 1:** Sau khi PR vào `dev`: ghi revision BE + sha256 `openapi.json` (không đổi so với trước).
- [ ] **Step 2:** Sửa 38 mục SPEC §14 (1 mới + 29 đổi + 8 F5) + đầu trang (147 mã, "Họ tên (mã NV)"); mỗi mục: người nhận, `params` (khóa mới + nguồn), câu vi/en đúng chuỗi BE (chép từ `notification-texts-*.types.ts`), `target`.
- [ ] **Step 3:** Kiểm chéo: script nhỏ đọc 7 file `notification-texts-*.types.ts` (biên dịch như audit §6) so số mã = 147 và mỗi mục catalogue có đủ biến của câu.
- [ ] **Step 4:** Commit Docs (theo memory "Docs commit to main": commit phần đã xong lên `main` của Docs khi Owner cho) `docs(api): notifications clarity catalogue (notify-clarity T17)`.

---

## 3. Checklist review cuối (T16 Step 2 + tự soát trước PR)

- [ ] 30 mã SPEC §2.1 đều có test câu vi **và** en (đếm `it.each` trong ba spec `clarity-*`); 1 mã mới trong `IN_APP_NOTIFICATION_CODES`, `PARAM_KEYS_BY_CODE`, bảng câu, nhãn `source`.
- [ ] R-OLD: mỗi mã bảng A có ca "params hôm nay ⟹ chuỗi hôm nay"; mỗi dòng bảng B có ca chuỗi mới; không mã nào khác đổi chữ (diff `notification-texts-*.types.ts` chỉ chạm 30 mã + mục chuyển file T1).
- [ ] `:person` chỉ ở các khóa/nhánh bảng SPEC §3.1; không câu nào cho nhân viên thường in mã NV.
- [ ] Người nhận: chỉ đổi ở F3 (2 mã), F4, mã mới; tách người đọc ở `REQUEST_READY_FOR_GRANT` (audience), `RED_ALERT`, `REQUEST_RENEWAL_*` — cùng tập người như trước (so test cũ).
- [ ] Mọi khóa mới đến từ dữ liệu emitter đã có hoặc đúng lần đọc rẻ SPEC nêu (Super Admin ở F3 / mã mới khi rỗng; IT phụ trách ứng dụng ở F4); không truy vấn mới khác (soát diff repo/API gọi thêm).
- [ ] Không khóa nào khớp `FIGURE_WORDS`/`FORBIDDEN_PARAM_KEY`; không số tiền.
- [ ] `eventKey` không đổi ở mọi mã có sẵn; mã mới `REVOCATION_TASK_OPENED:<taskId>`.
- [ ] Không migration (`git diff --stat prisma/` rỗng); `openapi.json` không đổi; `docs/generated/*` không đổi ngoài ý muốn.
- [ ] Trần dòng/file/thư mục; không file mới trong `licensing/provisioning/`; spec 400 dòng đầy không bị thêm.
- [ ] Không `logger.error` nhận Error; không `.skip`; không suppression mới; comment không mã wave.
- [ ] `FIX-TEST-notify.md` liệt kê mọi kỳ vọng test có sẵn đã đổi, mỗi dòng trỏ mục SPEC.
- [ ] CI GitHub đầy đủ xanh (run id ghi `PROGRESS-notify.md`); báo cáo nêu rõ "pnpm check / full suite local CHƯA chạy".
- [ ] Catalogue FE (T17) sau merge: 38 mục + CHANGELOG.

## 4. Tự soát của PLAN (writing-plans Self-Review)

- **Phủ SPEC:** §3.1→T2/T3; §3.2→T4; §3.3→mọi task (R-OLD) + checklist; §3.4→T4/T6/T10/T11/T12/T13; §3.5→T1; §4.1→T4; §4.2–4.3→T5; §4.4–4.5→T6; §4.6–4.7→T7; §4.8→T8; §4.9→T9; §5→T10; §6.1–6.4→T12; §6.6–6.8→T13; §6.9–6.11→T14; §7→T8/T14/T15; §8 F2/F6→T4, F3→T6, F4→T11, F5→T17, F7→T15; §10→T16; §14→T17.
- **Tên nhất quán:** `requestPeopleParams`, `grantAudience`, `placementOf`, `REVOCATION_TASK_OPENED_SOURCES`, `RecordedBy.recordedByEmployeeId`, `MF1_IT_TEXTS`, formatter `person`, kind `EMPLOYEE_DETAIL` — dùng cùng tên ở mọi task.
- **Review Focus** 1–5 có ca ở T4, T6, T2/T3, T8, T10, T11, T13, T14.
