# tool-vendor (bản gọn) — Implementation Plan — bản 2 (sau review)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to
> implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Skill đã đọc/dùng khi viết:** `superpowers:writing-plans`, `agent-skills:spec-driven-development`, `superpowers:verification-before-completion`,
> `superpowers:receiving-code-review` (áp `REVIEW-opus.md`). Người code mỗi task: `superpowers:test-driven-development` + `agent-skills:incremental-implementation`;
> migration: `/create-migration`; kiểm nhanh: skill `be-quick-check`; cuối gói: `agent-skills:code-review-and-quality` + reviewer độc lập
> (memory `feedback_verify_before_approval`).

**Goal:** BE nhận đúng wire Tool hiện tại, thêm kiểu dòng `ACTIVE_IN_WINDOW`, ô QĐ-116k có gợi ý từ roster `MEMBER_LIST`, và seed v5 nạp hồ sơ
ChatGPT Business thật + file mẫu vendor theo research, SEED-TABLE §3.10 theo Q1 = A.

**Architecture:** Mọi thay đổi trong module `usage` (T6) + đọc qua `catalog/public`, `licensing/public`. Luật G3/G4 **không đổi code**: ngày cửa sổ
lưu ở `window.to` là ngày cuối thận trọng; chỉ màn usage theo ngày lọc nó ra và hiện cửa sổ. `rowMeaning` suy ra từ template (JSON), bị khóa khi nguồn đã
có import. Hai migration: thêm giá trị enum, rồi cột/bảng.

**Tech Stack:** NestJS 11, Prisma 7, PostgreSQL, zod (`createZodDto`), jest (unit cạnh file; integration `test/config/jest.integration.cjs` trên CI), seed CLI `src/cli/seed`.

**Spec:** `docs/reviews/packages/tool-vendor-2026-12-02/SPEC.md` (bản 2; đọc cùng §15 _Thay đổi sau review_).

## Global Constraints

- Không sửa `Code/Tool-SEP`. Không đổi schema `POST /ai-usage-batches`, `POST /ai-tool-status-snapshots`, `POST /device-enrollments`, `GET /device-session`.
- Nhánh `feat/tool-vendor` từ `dev` **sau** khi đợt 8 squash; không dùng lại nhánh đã squash.
- Migration: `20261220000000_tool_vendor_enum_values`, `20261220000100_tool_vendor_active_window_account_count` — phải lớn hơn migration cuối của `dev`
  (`ls prisma/migrations | tail -3`; **không** dùng `scripts/verify/merged-migrations.txt`); nhỏ hơn thì đổi ngày, giữ hậu tố. Không `GRANT`.
- Commit: `feat(usage): <việc> (tool-vendor Tn)`; seed `feat(seed): … (tool-vendor Tn)`; tài liệu `docs(usage): … (tool-vendor Tn)`.
- Mỗi luật mới: spec khẳng định `error.code`; không đổi nghiệp vụ ngoài SPEC; refactor giữ nguyên kiểm tra cũ.
- **Kiểm local:** `pnpm typecheck`, `pnpm exec eslint <file đổi>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates`, `pnpm jest <spec đơn vị>`.
  **Integration/http chỉ trên CI GitHub** (`gh workflow run ci.yml --ref feat/tool-vendor`); integration local chỉ khi Owner cho phép.
- Không chép email/tên thật từ `D:/FPT/FALL2026/.playwright-mcp/*.csv` vào repo, test, seed hay log.
- Không chạm `notifications/**`, `optimization/usage-rules/usage-stale-notice.service.ts`, `ghost-seat-g3-g4.integration-spec.ts` (gói notify-clarity).
- Hằng số: `activityThreshold` mặc định `0`; `activeWindows` ≤ 20; `count` 0..1 000 000; `note` ≤ 500; mọi nguồn seed `timeZone = 'Asia/Ho_Chi_Minh'`.

## Review Focus

1. **Cửa sổ chồng nhau / nhập lại**: chứa trọn ⟹ cũ bị thay; chồng một phần ⟹ giữ cả hai — test ở T6.
2. **Người `Tokens>0` đã rời, không còn quyền**: không mở `NO_ASSIGNMENT` nếu một quyền từng chồng cửa sổ; mở nếu chưa từng có — test ở T6.
3. **Màn theo ngày không nhận ngày giả**, còn luật thì vẫn thấy `window.to` — test ở T6 (evidence) và T7 (màn).
4. **Ghi ô QĐ-116k lúc 00:00–06:59 giờ VN / hai lần đồng thời / ngày cũ hơn**: không 500, một hồ sơ mở, `OBSERVED_BEFORE_CURRENT` — test ở T8.
5. **Gói có dòng K2 + K1 (ChatGPT Team + Plus)**: gợi ý `scope LINE`; K2 ở hai workspace ⟹ `APPLICATION` và `MEMBER_IMPORT` bị 422 — test ở T9.

---

## Bản đồ file

| File                                                                                                                                                                                                                                                                                        | Trách nhiệm                                | Task    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------- |
| `test/integration/usage/tool-wire-compat.integration-spec.ts` (mới)                                                                                                                                                                                                                         | khóa wire Tool                             | T1      |
| `src/modules/usage/ai-usage/ai-usage-batch.service.ts:39`, `ai-usage.controller.ts`                                                                                                                                                                                                         | sửa chữ "weekly"                           | T1      |
| `docs/reviews/packages/tool-vendor-2026-12-02/RUNBOOK-tool-local.md` (mới)                                                                                                                                                                                                                           | runbook + bằng chứng                       | T2      |
| `prisma/models/usage.prisma`, `prisma/migrations/2026122000…/`, `src/infrastructure/database/database-role-judgement.ts` (+ spec)                                                                                                                                                           | enum, cột, bảng, ma trận vai               | T3      |
| `usage/vendor-source/{vendor-source.types,vendor-source-template.json,vendor-source.policy,vendor-source.service,vendor-source.dto}.ts`                                                                                                                                                     | `activityAmount`, `rowMeaning`, luật, khóa | T4      |
| `usage/vendor-import/parse/{csv-report,json-report,vendor-import-parse,coverage-window}.policy.ts`, `parse/vendor-import-parse.types.ts`, `vendor-import.types.ts`, `vendor-import-row-cells.json.ts`                                                                                       | đọc ngưỡng                                 | T5      |
| `usage/vendor-import/vendor-import.repo.ts:320-345`, `confirmation/vendor-import-write.service.ts:137-158`, `confirmation/vendor-import-people.service.ts:135-190`                                                                                                                          | lưu cửa sổ, supersede, finding             | T6      |
| `usage/usage-overview/{usage-employee.repo,usage-overview.repo,usage-employee-view.service,usage-employee.dto}.ts`                                                                                                                                                                          | màn theo ngày, cửa sổ                      | T7      |
| `usage/vendor-account-count/*` (mới), `licensing/public/licensing-usage.api.ts`, `usage/usage.module.ts`, `audit/action-catalog/audit-action-catalog-core.types.ts`                                                                                                                         | QĐ-116k                                    | T8, T9  |
| `usage/vendor-account-review/{vendor-account-review.types,vendor-account-discrepancy.policy,vendor-account-intake.service,vendor-account-decision.service,vendor-account-review.errors}.ts`, `vendor-account-review-queue/{vendor-account-review.dto,vendor-account-review.http-errors}.ts` | nguồn `ACCOUNT_COUNT`                      | T8, T10 |
| `openapi.json`, `docs/generated/*`; `Docs/Figma UI-UX/API-Integration/**`                                                                                                                                                                                                                   | export + mô tả FE                          | T11     |
| `src/cli/seed/steps/vendor-samples.ts` (mới), `steps/usage.steps.ts`, `fixture/shared-demo-v5/{usage,seats}.ts`, `fixture/demo-fixture.types.ts`, `docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md`                                                                                       | seed + SEED-TABLE                          | T12–T15 |
| `Docs/Decisions/project-decisions.md`                                                                                                                                                                                                                                                       | QĐ-TV1..7                                  | T16     |

## Thứ tự và phụ thuộc

```text
T1 ─ T2
T3 ─┬─ T4 ─ T5 ─ T6 ─ T7
    └─ T8 ─ T9 ─ T10
T7, T10 ─ T11 ─ T16
T5, T6, T9 + seed v5 trên dev ─ T12 ─ T13 ─ T14 ─ T15
tất cả ─ T17
```

Ước lượng: T1 1.25 · T2 1.5 · T3 1.5 · T4 1.5 · T5 1.5 · T6 1.5 · T7 1.25 · T8 1.5 · T9 1.25 · T10 1 · T11 1.5 · T12 1.5 · T13 1.5 · T14 1.5 ·
T15 1.5 · T16 0.75 · T17 1 ⟹ **17 task, ~23 giờ** (giảm ~1 giờ so với bản 1: bỏ T7b và rút T7 cũ theo I-1/I-10; cộng phần SEED-TABLE và gắn danh tính GitHub).

---

### Bước 0 (không tính task): nhánh và mốc

- [ ] `git fetch && git switch -c feat/tool-vendor origin/dev`; xác nhận `dev` có squash đợt 8 (`git log --oneline -5`).
- [ ] `ls prisma/migrations | tail -3` — ghi migration cuối vào `docs/reviews/packages/tool-vendor-2026-12-02/NOTES.md`.
- [ ] `pnpm install --frozen-lockfile && pnpm typecheck` — xanh trước khi sửa.

---

### Task 1: Khóa wire Tool bằng integration spec (+ sửa chữ "weekly")

**Files:** Create `test/integration/usage/tool-wire-compat.integration-spec.ts`; Modify `src/modules/usage/ai-usage/ai-usage-batch.service.ts:39` (comment),
`src/modules/usage/ai-usage/ai-usage.controller.ts` (`@ApiSuccessResponse` description).

**Interfaces:** Consumes harness/fixture máy + credential như `test/integration/usage/usage-intake.integration-spec.ts`. Produces: không.

> Spec **khóa hành vi đang đúng** (xanh ngay; không red-green). Ca nào đỏ trên CI ⟹ lệch thật: dừng, ghi `NOTES.md`, sửa phía BE trong task này.

- [ ] **Step 1: Viết spec** (mỗi `it` một hằng body kiểu Tool, hình dạng `be_batch.py`/`be_status.py`):
  - `accepts the Tool's 7-day batch with a "+00:00" generatedAt and a PARTIAL today` ⟹ 200, `results.length === 7`, mọi `outcome ∈ {ACCEPTED, UNCHANGED}`.
  - `answers UNCHANGED for past days when the same batch is sent again` (hôm nay không assert — W-c).
  - `accepts the Tool's status snapshots (Z instant with microseconds, resetsAt null, three Claude windows)` ⟹ 200 `ACCEPTED`.
  - `rotation accepts an empty body` ⟹ 201 `{token, expiresAt}`.
  - `enrollment with a 43-char base64url Idempotency-Key` ⟹ 201; mã sai ⟹ 404 `error.code === 'DEVICE_ENROLLMENT.CODE_INVALID'`.
  - session sau dừng thu thập ⟹ 200 `state 'COLLECTION_STOPPED'` và `POST /ai-usage-batches` ⟹ 403 `DEVICE.COLLECTION_STOPPED`; chưa xác nhận ⟹ 403 `DEVICE.NOT_ACKNOWLEDGED`;
    credential thu hồi ⟹ 401 `DEVICE.CREDENTIAL_REVOKED`; notice không `includesToolStatus` ⟹ 403 `DEVICE.TOOL_STATUS_NOT_ACKNOWLEDGED`.
  - `responses at 1_000_000 is accepted, 1_000_001 refuses the batch` ⟹ 200 / 422 `VALIDATION_ERROR` (L3). Không có ca `NOT_IN_ALLOWLIST` (W-a).
- [ ] **Step 2:** sửa comment/description: _"A batch of at most 14 days (the collector sends the last 7 at each run, daily or when its user confirms)"_.
- [ ] **Step 3:** `pnpm typecheck && pnpm exec eslint <3 file> && pnpm openapi:export && git --no-pager diff --stat openapi.json` (chỉ đổi description).
- [ ] **Step 4:** `git commit -m "test(usage): pin the collector's current wire (tool-vendor T1)"`; xác nhận spec xanh ở lượt CI của T17 (hoặc `gh workflow run ci.yml --ref feat/tool-vendor` sớm).

### Task 2: Runbook Tool ↔ BE local (chạy thật)

**Files:** Create `docs/reviews/packages/tool-vendor-2026-12-02/RUNBOOK-tool-local.md`.

- [ ] **Step 1:** viết các bước SPEC §3.3 (biến `API=http://127.0.0.1:$PORT/api/v1`, `STATE=$HOME/.sentry-demo`), lệnh tạo mã:
      `curl -X POST "$API/device-registrations/$REG/enrollment-codes" -H "Authorization: Bearer $IT" -H 'Content-Type: application/json' -d '{"collectorKind":"AI_COLLECTOR"}'`.
- [ ] **Step 2:** chạy trên BE local (`dev` + seed v5) với Tool `7a436aa`: `be-enroll` ⟹ `{"enrolled": true,...}`; `be-session` ⟹ `"state": "ACTIVE"`;
      `be-upload --dry-run`; `be-upload` ⟹ `"ACCEPTED" ≥ 1`; lặp ⟹ ngày đã qua `UNCHANGED` (hôm nay có thể `ACCEPTED`); dừng thu thập ⟹ exit 4. Dán output (token/mã che `***`).
- [ ] **Step 3:** ghi các điểm vận hành L4–L6, W-b (exit 2 sau usage `ACCEPTED` ⟹ xem bản chụp trạng thái).
- [ ] **Step 4:** `git commit -m "docs(usage): local runbook for the unchanged collector (tool-vendor T2)"`.

### Task 3: Migration, model, ma trận vai DB

**Files:** Modify `prisma/models/usage.prisma` (`UsageActivityBasis` + `ACTIVE_IN_WINDOW`; `UsageActivityDay.windowFrom DateTime? @map("window_from") @db.Date`;
`VendorAccountDiscrepancySource` + `ACCOUNT_COUNT`; enum `VendorAccountCountBasis`; model `SubscriptionLineVendorAccountCount` đúng SPEC §5.1),
`src/infrastructure/database/database-role-judgement.ts:14-50` (`subscription_line_vendor_account_counts: ['INSERT', 'SELECT']`) + `database-role-judgement.spec.ts`;
Create hai thư mục migration (qua `/create-migration`); Test `test/integration/usage/tool-vendor-schema.integration-spec.ts`.

**Interfaces:** Produces bảng `subscription_line_vendor_account_counts`, cột `usage_activity_days.window_from`.

- [ ] **Step 1: spec đỏ** — unit `database-role-judgement.spec.ts`: bảng mới chỉ `INSERT, SELECT`; integration: `it('refuses an ACTIVE_IN_WINDOW day without window_from (23514 usage_activity_days_window_check)')`,
      `it('refuses window_from after activity_date')`, `it('refuses window_from on an ACTIVE_DATE day')`, `it('refuses MEMBER_IMPORT without import_id (23514 …_import_check)')`,
      `it('refuses UPDATE, DELETE and TRUNCATE on subscription_line_vendor_account_counts')`.
- [ ] **Step 2:** `pnpm jest src/infrastructure/database/database-role-judgement.spec.ts` ⟹ FAIL.
- [ ] **Step 3:** sửa model; `pnpm prisma:validate`; migration 1 chỉ `ALTER TYPE … ADD VALUE` (hai giá trị — tiền lệ `20261215000000_w5a_ai_feature_enum_values`); migration 2: cột + CHECK
      `(basis = 'ACTIVE_IN_WINDOW') = (window_from IS NOT NULL) AND (window_from IS NULL OR window_from <= activity_date)`; bảng + CHECK `count BETWEEN 0 AND 1000000`,
      `char_length(note) <= 500`, cặp `basis`/`import_id`; **không** CHECK `observed_on`; index; trigger `BEFORE UPDATE OR DELETE` + `BEFORE TRUNCATE … FOR EACH STATEMENT`.
- [ ] **Step 4:** `pnpm prisma:generate && pnpm typecheck && pnpm jest src/infrastructure/database/database-role-judgement.spec.ts` ⟹ PASS; integration chạy ở CI.
- [ ] **Step 5:** `git commit -m "feat(usage): schema for active-in-window days and vendor account counts (tool-vendor T3)"`.

### Task 4: Template `activityAmount`, `rowMeaning`, luật nguồn, khóa đổi nghĩa

**Files:** Modify `usage/vendor-source/vendor-source.types.ts` (`columns.activityAmount?`, `activityThreshold?`, `type RowMeaning`), `vendor-source-template.json.ts:19-29`,
`vendor-source.policy.ts` (`judgeTemplate`, `judgeAggregateShape:38-43`, `rowMeaningOf`, `limitationOf`), `vendor-source.service.ts:93-104` (truyền `direction`; khóa),
`vendor-source.dto.ts` (`rowMeaning`); Test `vendor-source.policy.spec.ts`, `test/integration/usage/vendor-source-http.integration-spec.ts` (thêm ca).

**Interfaces:** Produces `rowMeaningOf(shape: UsageReportShape, template: SourceTemplate, capabilities: SourceCapabilities): RowMeaning`,
`RowMeaning = 'EVENT_LOG' | 'LAST_ACTIVITY' | 'ACTIVE_DATES' | 'ACTIVE_IN_WINDOW' | 'MEMBER_LIST'`; `judgeTemplate(shape, template, capabilities, direction)`.

- [ ] **Step 1: spec đỏ (unit)** — `rowMeaningOf` đủ 5 giá trị (SPEC §4.1); `judgeTemplate` ⟹ `ACTIVE_IN_WINDOW_SHAPE` (EVENT + activityAmount; activityAmount + lastActivityDate),
      `ACTIVE_IN_WINDOW_POSITIVE_ONLY` (P&N), `CAPABILITY_MISMATCH` (activityAmount + memberList; activityThreshold không activityAmount); hồ sơ Leaderboard SPEC §6.1 ⟹ `null`
      (không `AGGREGATE_NEEDS_DATE_COLUMN`); `limitationOf` của hồ sơ Leaderboard = câu SPEC §4.2 (không phải câu "không khai báo khả năng nào").
- [ ] **Step 2 (integration, CI):** `POST /usage-sources` P&N + activityAmount ⟹ 422 `USAGE_SOURCE.TEMPLATE_INVALID` `details.reason === 'ACTIVE_IN_WINDOW_POSITIVE_ONLY'`;
      view `rowMeaning 'ACTIVE_IN_WINDOW'`, `canConcludeAbsence false`, `detectableGroups []`; sau một import `COMPLETED`, PATCH template sang `lastActivityDate` ⟹ 409
      `USAGE_SOURCE.IN_USE` `details.fields` = `['template']`; PATCH đổi tên cột identifier (giữ `rowMeaning`) ⟹ 200.
- [ ] **Step 3:** `pnpm jest src/modules/usage/vendor-source` ⟹ FAIL → hiện thực (`activityThreshold: z.number().min(0).max(1e15).optional()`) → PASS; typecheck, lint.
- [ ] **Step 4:** `git commit -m "feat(usage): active-in-window template and row meaning of a source (tool-vendor T4)"`.

### Task 5: Đọc file `ACTIVE_IN_WINDOW` (đúng thứ tự parse)

**Files:** Modify `usage/vendor-import/parse/csv-report.policy.ts` (`wantedColumns` + `activityAmount`; `RawReportRow.activityAmount`), `parse/vendor-import-parse.types.ts`,
`parse/vendor-import-parse.policy.ts` (`shapeRow` kiểm số + cờ; `judgeAgainstWindow` sinh ngày cửa sổ, bỏ `AUTH_ONLY` cho nguồn này; `parseReport` chọn `listed`),
`parse/coverage-window.policy.ts:77-85` (`judgeDayInWindow` nhận basis mới), `parse/json-report.policy.ts` (từ chối), `vendor-import.types.ts`
(`ActivityBasis` + `'ACTIVE_IN_WINDOW'`; `ReportDay.windowFrom?`; `ReportRow.activeInWindow?: boolean`), `vendor-import-row-cells.json.ts`; Test `parse/vendor-import-parse.policy.spec.ts`.

**Interfaces:** Produces `ReportDay { date; eventClass; basis: 'ACTIVE_DATE'|'LAST_ACTIVITY'|'ACTIVE_IN_WINDOW'; windowFrom?: BusinessDate }`.

- [ ] **Step 1: spec đỏ** (`parseReport`, nguồn Leaderboard, header thật SPEC §6.1, `declared {from:'2026-11-24', to:'2026-11-30'}`):
  - `Tokens=1840000` ⟹ `days` = `[{date:'2026-11-30', eventClass:'VALUE', basis:'ACTIVE_IN_WINDOW', windowFrom:'2026-11-24'}]`;
  - `Tokens=0` và ô rỗng ⟹ `days = []`, `errors = []` (**không** `AUTH_ONLY`);
  - `Tokens='1,840,000'` ⟹ `errors[0].code === 'AMOUNT_INVALID'`;
  - `activityThreshold: 100`, `Tokens=100` ⟹ `days = []`;
  - thiếu cột `Tokens` ⟹ `UsageImportFileError` `FILE_MISSING_COLUMNS` `{missing:['Tokens']}`;
  - không khai cửa sổ ⟹ `WINDOW_REQUIRED`; JSON cho nguồn này ⟹ `REPORT_INVALID` `{reason:'CSV_ONLY_SOURCE'}`;
  - Members có BOM + CRLF vẫn đọc cột `email`; nguồn `MEMBER_LIST` giữ `AUTH_ONLY` ở `window.to` (không đổi).
- [ ] **Step 2:** `pnpm jest src/modules/usage/vendor-import/parse` ⟹ FAIL. **Step 3:** hiện thực (regex `^\d+(\.\d+)?$`; `Number(x) > threshold`). **Step 4:** PASS; spec parse cũ xanh không sửa kỳ vọng.
- [ ] **Step 5:** `git commit -m "feat(usage): read active-in-window rows by a numeric column (tool-vendor T5)"`.

### Task 6: Lưu cửa sổ, supersede chứa trọn, finding không quyền

**Files:** Modify `usage/vendor-import/vendor-import.repo.ts:100-110,320-345` (ghi `window_from`; `supersede` thêm `AND basis <> 'ACTIVE_IN_WINDOW'`; mới
`supersedeWindows(tx, {loserImportId, winnerImportId})`), `confirmation/vendor-import-write.service.ts:137-158` (gọi `supersedeWindows` khi `N.from <= O.from && N.to >= O.to`),
`confirmation/vendor-import-people.service.ts:135-190` (ngày cửa sổ: phủ = quyền chồng `[windowFrom, date]`; finding `first = windowFrom, last = date`);
Test `test/integration/usage/vendor-import-confirm.integration-spec.ts` (`describe('active in window')`), `test/integration/usage/usage-evidence.integration-spec.ts` (thêm ca).

- [ ] **Step 1: spec đỏ (integration, CI)** — xác nhận Leaderboard: 1 dòng `basis='ACTIVE_IN_WINDOW'`, `window_from='2026-11-24'`, `activity_date='2026-11-30'`;
      nhập lại cùng cửa sổ ⟹ dòng cũ `superseded_by_import_id` = import mới; import `2026-11-27..2026-12-03` (chồng một phần) ⟹ dòng cũ giữ `NULL`;
      import `2026-11-20..2026-12-03` (chứa trọn) ⟹ dòng cũ bị thay; người khớp chưa từng có quyền ⟹ finding `first '2026-11-24'`, `last '2026-11-30'`; quyền thu hồi
      `2026-11-26` ⟹ không finding; `evidenceFor(chatgpt, asOf)` ⟹ `activeDates` **chứa** `'2026-11-30'` (luật thận trọng, I-1).
- [ ] **Step 2:** hiện thực; `pnpm typecheck`, lint; unit liên quan `pnpm jest src/modules/usage/vendor-import`.
- [ ] **Step 3:** `git commit -m "feat(usage): keep the window of active-in-window days (tool-vendor T6)"`; spec integration xanh ở CI (cùng spec cũ `vendor-import-confirm`, `usage-import-history`).

### Task 7: Màn usage theo người/ngày không nhận ngày cửa sổ

**Files:** Modify `usage/usage-overview/usage-employee.repo.ts:58-75` (`AND d.basis <> 'ACTIVE_IN_WINDOW'`; mới `vendorActiveWindows(applicationId, employeeId, range)`),
`usage-overview.repo.ts:99-136` (`v_active` loại basis; `v_cov` loại import của nguồn có `template->'columns'->>'activityAmount'`), `usage-employee-view.service.ts`,
`usage-employee.dto.ts` (`softwareLineSchema.lastActiveWindow`, `vendorSourceSchema.rowMeaning`, `activeWindows.max(20)`); Test `usage-employee-view.service.spec.ts`
(mới, chọn cửa sổ), `test/integration/usage/usage-employee-software.integration-spec.ts`, `usage-overview.integration-spec.ts`.

**Interfaces:** Produces `lastWindowOf(windows: {from, to}[], lastRealDate: BusinessDate | null): {from, to} | null` — `to` lớn nhất, trùng `to` chọn `from` lớn nhất,
null khi `lastRealDate >= to`; khử trùng `(from, to)`.

- [ ] **Step 1: spec đỏ** — unit `lastWindowOf`: hai cửa sổ cùng `to` (`11-24..11-30`, `11-01..11-30`) ⟹ `11-24..11-30`; ngày thật `11-30` ⟹ null.
      Integration (CI): `GET /employees/{id}/usage-software/{chatgpt}` ⟹ `vendorSources[0].activeDates` không chứa `'2026-11-30'`, `activeWindows = [{from:'2026-11-24',to:'2026-11-30'}]`,
      `rowMeaning 'ACTIVE_IN_WINDOW'`; danh sách ⟹ `lastActiveWindow` đúng; `GET /usage-overview` ⟹ `activeDays`, `coveredDays` của nguồn Leaderboard = 0.
- [ ] **Step 2:** `pnpm jest src/modules/usage/usage-overview` ⟹ FAIL → hiện thực → PASS.
- [ ] **Step 3:** `git commit -m "feat(usage): day views leave active-in-window evidence out and show the window (tool-vendor T7)"`.

### Task 8: Ghi ô QĐ-116k + hồ sơ `ACCOUNT_COUNT`

**Files:** Create `usage/vendor-account-count/{vendor-account-count.controller,.service,.policy,.repo,.dto,.errors,.http-errors}.ts` + `vendor-account-count.policy.spec.ts`;
Modify `licensing/public/licensing-usage.api.ts` (`assignedOnLine`), `usage/usage.module.ts`, `audit/action-catalog/audit-action-catalog-core.types.ts` (`VENDOR_ACCOUNT_COUNT.RECORDED`),
`usage/vendor-account-review/{vendor-account-review.types,vendor-account-discrepancy.policy,vendor-account-intake.service,vendor-account-review.repo}.ts`;
Test `test/integration/usage/vendor-account-count.integration-spec.ts`.

**Interfaces:**

- Consumes `SeatLedgerApi.findWithPurchaseContext(lineId, tx)` (`catalog/public/seat-ledger.api.ts:184`: `line.closedReason`, `plan.id`, `period.{id,status,workspaceId,responsibleItAdminEmployeeId}`),
  `CatalogApi.getPlanVendorId(planId)`, ứng dụng của gói qua `CatalogApi.getPlanSummaries`, `OrganizationReadApi.businessToday`.
- Produces `LicensingUsageApi.assignedOnLine(subscriptionId: string, planId: string, on: BusinessDate, tx?: DbTx): Promise<number>` — số quyền phủ ngày `on`,
  **gồm quyền đang thu hồi** (cùng nguồn đếm với `seatsAndPlansOfSubscriptions`, `assignment-seat-occupancy.listener.ts:108`);
  `VendorAccountCountService.record(actor: AuthenticatedPrincipal, lineId: string, input: RecordCountInput): Promise<VendorAccountCountView>`;
  `VendorAccountIntakeService.fromAccountCount(tx, {organizationId, lineId, applicationId, vendorId, assigned, count, observedOn}, now): Promise<string | null>`;
  `valuesOfAccountCount({assigned, count, observedOn}): DiscrepancyValues` = `{internalValue: '<assigned> seats assigned on <observedOn>', vendorValue: '<count> accounts active at the vendor on <observedOn>'}`.

- [ ] **Step 1: spec đỏ** — unit policy: thứ tự kiểm SPEC §5.2.1 #1–#7; `observedOn` = hôm nay giờ VN khi đồng hồ là `2026-12-01T23:30:00Z` ⟹ hợp lệ (I-3).
      Integration (CI): IT phụ trách `PUT {count:4, observedOn: today−1, basis:'MANUAL'}` với 3 quyền ⟹ 201 `assignedAtRecord 3`, 1 hồ sơ `ACCOUNT_COUNT` `sourceRef=lineId`;
      PUT lại `count:5` ⟹ vẫn 1 hồ sơ mở, `vendorValue` chứa `5`; `count:3` ⟹ hồ sơ mở cập nhật giá trị, vẫn `OPEN`; hai PUT song song ⟹ 1 hồ sơ mở;
      `observedOn` cũ hơn bản ghi hiện tại ⟹ 422 `VENDOR_ACCOUNT_COUNT.OBSERVED_BEFORE_CURRENT`; hồ sơ đã `DECIDED` cùng `observedOn` ⟹ không mở lại (`openDiscrepancyId null`);
      quyền đang thu hồi được đếm; IT khác ⟹ 403 `VENDOR_ACCOUNT_COUNT.NOT_RESPONSIBLE`; thuê bao chưa có IT phụ trách ⟹ 403 `NOT_RESPONSIBLE`;
      dòng đóng / kỳ `EXPIRED` ⟹ 409 `VENDOR_ACCOUNT_COUNT.LINE_CLOSED`; ngày mai ⟹ 422 `OBSERVED_IN_FUTURE`; `MEMBER_IMPORT` thiếu `importId` ⟹ 422 `IMPORT_REQUIRED`;
      `importId` của nguồn Leaderboard ⟹ 422 `IMPORT_NOT_ROSTER`; `seat_changes` không thêm dòng; Audit `VENDOR_ACCOUNT_COUNT.RECORDED` có.
- [ ] **Step 2:** `pnpm jest src/modules/usage/vendor-account-count` ⟹ FAIL → hiện thực (một transaction: khóa dòng thuê bao `FOR SHARE`; upsert qua `vendor_account_discrepancies_open_key`)
      → PASS; `pnpm test:gates` (catalog audit); `pnpm arch:check` (usage → `licensing/public`, `catalog/public` chỉ).
- [ ] **Step 3:** `git commit -m "feat(usage): record the vendor's active account count of a subscription line (tool-vendor T8)"`.

### Task 9: Đọc ô QĐ-116k + gợi ý từ roster (phạm vi dòng K2)

**Files:** Modify `usage/vendor-account-count/*` (GET, `suggestionOf`, kiểm #8 `SUGGESTION_NOT_FOR_LINE`), `usage/vendor-import/vendor-import.repo.ts` (đếm định danh của import roster mới nhất),
đọc dòng K2 còn sống của ứng dụng theo workspace qua `catalog/public` (thêm method nếu thiếu, ví dụ `CatalogApi.liveSeatLinesOfApplication(applicationId, today, tx)`
trả `{lineId, workspaceId, provisioningType}[]`); Test policy spec + integration file T8.

**Interfaces:** Produces `suggestionOf(input: {latestRosterImport: RosterImportFacts | null; line: {id; workspaceId}; liveLines: {lineId; workspaceId; provisioningType}[]}): Suggestion | null`
với `scope = 'LINE'` khi đúng một dòng K2 còn sống trong cùng workspace và không có dòng K2 còn sống ở workspace khác (SPEC §5.2.3).

- [ ] **Step 1: spec đỏ** — unit: K2 + K1 cùng ứng dụng ⟹ `LINE`; hai K2 cùng workspace ⟹ `APPLICATION`; K2 ở hai workspace ⟹ `APPLICATION`; không roster ⟹ null.
      Integration (CI): sau xác nhận Members 5 dòng hợp lệ + 1 `INVALID` ⟹ `suggestion {count:5, observedOn:<coverageTo>, importId, scope:'LINE'}`; Members mới hơn ⟹ theo import mới;
      `PUT basis MEMBER_IMPORT` khi `scope APPLICATION` ⟹ 422 `VENDOR_ACCOUNT_COUNT.SUGGESTION_NOT_FOR_LINE`; Finance `GET` ⟹ 200; Employee ⟹ 403 `FORBIDDEN`; `history` mới nhất trước, ≤ 20.
- [ ] **Step 2:** `pnpm jest src/modules/usage/vendor-account-count` ⟹ FAIL → hiện thực → PASS.
- [ ] **Step 3:** `git commit -m "feat(usage): suggest the vendor account count from the latest member list (tool-vendor T9)"`.

### Task 10: `ACCOUNT_COUNT` trong hàng đợi `SBF-08`

**Files:** Modify `vendor-account-review-queue/vendor-account-review.dto.ts:9` (enum source), `vendor-account-review/vendor-account-decision.service.ts:100-125`
(hồ sơ `ACCOUNT_COUNT`: người quyết = IT phụ trách thuê bao của dòng `sourceRef`, đọc qua `catalog/public`), `vendor-account-review.errors.ts` (`NOT_RESPONSIBLE`),
`vendor-account-review-queue/vendor-account-review.http-errors.ts`; Test `test/integration/usage/vendor-account-review.integration-spec.ts` (`describe('ACCOUNT_COUNT')`).

- [ ] **Step 1: spec đỏ (integration, CI)** — `GET /vendor-account-discrepancies?source=ACCOUNT_COUNT` ⟹ hồ sơ T8; IT không phụ trách quyết ⟹ 403 `VENDOR_ACCOUNT_REVIEW.NOT_RESPONSIBLE`;
      `OUT_OF_PROCESS` ⟹ `OutOfProcessCase.identityKey` = `<vendorId>:discrepancy:<id>` (khóa dự phòng), Finance thấy ở `GET /out-of-process-cases`; `FALSE_ALARM` ⟹ `DECIDED`;
      không thông báo mới (bảng `notifications` không tăng). Không ca `DECISION_NOT_ALLOWED` (DTO đã giới hạn).
- [ ] **Step 2:** hiện thực; `pnpm typecheck`, lint, `pnpm jest src/modules/usage/vendor-account-review`.
- [ ] **Step 3:** `git commit -m "feat(usage): line-level account count cases in the vendor account review (tool-vendor T10)"`.

### Task 11: OpenAPI + mô tả API cho FE

**Files:** `openapi.json`, `docs/generated/*` (qua lệnh); `Docs/Figma UI-UX/API-Integration/reference/usage-ghost-seats.md` (`rowMeaning`, `activityAmount`, `activityThreshold`,
`activeWindows`, `lastActiveWindow`, khóa `IN_USE`, `ACCOUNT_COUNT`), `reference/catalog-plans-subscriptions.md` (hai route QĐ-116k), `reference/devices-and-ai-usage.md` +
`flows/ai-collector-device.md` (L1: lô ≤ 7 ngày theo lượt; bỏ "lô tuần"), `enums.md`, `catalog/errors.md`, `flows/reconciliation.md` (ô QĐ-116k → hồ sơ),
`examples/mf5-usage-demo/` (thêm `12-usage-source-chatgpt-members.json`, `13-usage-source-chatgpt-leaderboard.json` = body SPEC §6.1; sửa `07-usage-source-m365.json` sang cột
Exchange theo QĐ-TV7), `changes/2026-12-xx-tool-vendor.md` (mới), `changes/CHANGELOG.md`, `coverage-manifest.json`.

- [ ] **Step 1:** `pnpm openapi:export && git --no-pager diff --stat openapi.json` — chỉ đổi: 2 operation mới, field `rowMeaning`/`activityAmount`/`activityThreshold`/`activeWindows`/`lastActiveWindow`,
      enum `ACCOUNT_COUNT`, mã lỗi mới, description T1.
- [ ] **Step 2:** cập nhật tài liệu FE (revision BE + sha256 `openapi.json`); câu FE: _"`lastActiveWindow` khác null ⟹ hiện 'có dùng trong dd/mm–dd/mm', không hiện ngày"_;
      _"ô QĐ-116k: nút 'Dùng số gợi ý' chỉ khi `suggestion.scope === 'LINE'`, gửi `basis MEMBER_IMPORT` + `importId`"_.
- [ ] **Step 3:** `git commit -m "docs(usage): OpenAPI for active-in-window and vendor account count (tool-vendor T11)"` (repo BE); Docs repo: **coordinator commit** lên `main`.

### Task 12: Bộ sinh file mẫu vendor (seed v5)

**Phụ thuộc:** seed v5 đã trên `dev`; research §3 (xong 02/12).

**Files:** Create `src/cli/seed/steps/vendor-samples.ts` + `vendor-samples.spec.ts`.

**Interfaces:** Produces `VENDOR_SAMPLE_HEADERS: Record<VendorSampleKey, readonly string[]>`,
`vendorSampleOf(key: VendorSampleKey, ctx: {today: BusinessDate; rows: VendorSampleRow[]}): {fileName: string; contentType: string; text: string}`,
`VendorSampleKey = 'chatgpt-members' | 'chatgpt-leaderboard' | 'm365-active-user-detail' | 'google-accounts' | 'slack-member-ndjson' | 'zoom-report-users' | 'figma-activity-log' | 'adobe-admin-users' | 'jira-export-users' | 'jira-export-users-never' | 'github-org-members'` (không Canva).

- [ ] **Step 1: spec đỏ** — header mỗi key **đúng chuỗi** research §3 / SPEC §6.2 (`chatgpt-leaderboard` = `Rank,User ID,Name,Email,Credits,Estimated costs,Estimated cost currency,Tokens,Lines of code`;
      `chatgpt-members` = `name,email,role,seat_type` có BOM + CRLF; M365 24 cột Graph; Jira `…,Last seen in Jira - saoviet-demo,Role - Jira - saoviet-demo,…`; Figma `Event,Team member,Email,Date (UTC),Product,Team`;
      GitHub `login,name,role,two_factor_enabled`); mọi email kết thúc `@saoviet.example`; `jira-export-users-never` có ô `Never`; tên Leaderboard
      `leaderboard-users_workspace-saoviet_<from>-to-<to>.csv`.
- [ ] **Step 2:** `pnpm jest src/cli/seed/steps/vendor-samples.spec.ts` ⟹ FAIL → hiện thực → PASS.
- [ ] **Step 3:** `git commit -m "feat(seed): vendor sample files by the research headers (tool-vendor T12)"`.

### Task 13: Seed ChatGPT Business + ghế Team ENGH + ô QĐ-116k

**Files:** Modify `src/cli/seed/fixture/shared-demo-v5/seats.ts:34` (`seat('chatgpt', ['NV-ITA1', 'NV-ENGH'])`), `fixture/shared-demo-v5/usage.ts` (2 nguồn ChatGPT theo SPEC §6.3),
`fixture/demo-fixture.types.ts` (`DemoUsageSource.profile`, dòng theo profile), `steps/usage.steps.ts` (`sources` gửi body theo profile, `timeZone 'Asia/Ho_Chi_Minh'`;
`oneImport` dùng `vendorSampleOf`; bước mới `usage.vendor-account-count`), `fixture/shared-demo-v5-usage.spec.ts`, `fixture/shared-demo-v5-seats.spec.ts`;
`docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` §2 dòng P12 (_Giữ_ 1 → 2, _Trống_ 2 → 1).

- [ ] **Step 1: spec đỏ** — fixture: Members = ITA1 (`account-owner`), ENGH, ITA2 (3 = số quyền Team + 1); Leaderboard: ITA1 `Tokens>0`, ITA2 `Tokens 0`, ENGH vắng; mọi danh tính khớp nhân viên v5;
      step `usage.vendor-account-count`: plan ⟹ `planned`, apply ⟹ `PUT basis MEMBER_IMPORT` (yêu cầu `suggestion.scope === 'LINE'`, nếu không ⟹ `conflict`), chạy lại ⟹ `present`
      (`current.importId === suggestion.importId`).
- [ ] **Step 2:** `pnpm jest src/cli/seed` ⟹ FAIL → hiện thực → PASS; seed local 2 lần (`pnpm seed:local`), lần hai mọi bước mới `present`.
- [ ] **Step 3:** `git commit -m "feat(seed): ChatGPT Business members and leaderboard, vendor account count (tool-vendor T13)"`.

### Task 14: Seed M365 (Exchange) + Jira (header CT) + Figma (activity log P&N)

**Files:** Modify `fixture/shared-demo-v5/usage.ts` (thay nguồn Jira/Figma mẫu chung; thêm M365; bỏ nguồn Canva), `steps/usage.steps.ts`, `fixture/shared-demo-v5-usage.spec.ts`.

- [ ] **Step 1: spec đỏ** — M365: 8 dòng người giữ nền; DESH `Exchange Last Activity Date = today−80`, ENGH trống, CEO/FINH/FIN1/ITA1/ITA2/ITA3 ≤ `today−3`; cửa sổ `today−120..today−1`;
      hồ sơ `LAST_ACTIVITY` P&N `LOOSE`, `activityDefinition` SPEC §6.2. Jira: header §3.10, ITA1 `today−1`, ENGH `today−3`, FIN1 `today−66`, ENG5 trống. Figma: EVENT,
      `eventClasses {'Edited file':'VALUE','Viewed file':'PASSIVE','Signed in':'AUTH_ONLY'}`, `maxHistoryDays 180`, FINH `today−96`, ENG4 `today−4`, ITA2 `today−2`, FIN1 `today−3`,
      định danh lạ `today−100`. Không nguồn Canva. Mọi nguồn `timeZone 'Asia/Ho_Chi_Minh'`.
- [ ] **Step 2:** `pnpm jest src/cli/seed` ⟹ FAIL → hiện thực → PASS; seed local: sau `rules.first-run` khuyến nghị G3 = {ENG5·Jira, ENGH·M365}, G4 = {FINH·Figma ACTION, DESH·M365 REVIEW,
      FIN1·Jira REVIEW}; `ghost.decisions` FINH·Figma `RECLAIM`, FIN1·Jira `EXEMPT` vẫn `present`/`done`.
- [ ] **Step 3:** `git commit -m "feat(seed): Microsoft 365, Jira and Figma sources by the research profiles (tool-vendor T14)"`.

### Task 15: Seed GitHub roster cũ + Adobe roster + SEED-TABLE §3.10

**Files:** Modify `fixture/shared-demo-v5/usage.ts` (GitHub `MEMBER_LIST` `login` USERNAME, `coverageFrom = coverageTo = today−10`; Adobe `MEMBER_LIST` `Email`, `today−1`),
`steps/usage.steps.ts` (bước mới `usage.identity-resolve`: gắn 4 login qua `POST /usage-unmatched-identities/{id}/resolve`), `fixture/shared-demo-v5-usage.spec.ts`,
`docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` §3.10 (thay bằng bảng SPEC §6.3), ghi chú lệch trong `docs/reviews/packages/tool-vendor-2026-12-02/NOTES.md`.

- [ ] **Step 1: spec đỏ** — fixture GitHub 4 login (ENGH, ENG4, ITA1, ENG5) và Adobe (DESH, ITA2); step resolve: plan ⟹ `planned`, apply ⟹ 4 mapping `MANUAL`, chạy lại ⟹ `present`.
- [ ] **Step 2:** `pnpm jest src/cli/seed` ⟹ FAIL → hiện thực → PASS; seed local: 4 ghế GitHub ở trạng thái `INSUFFICIENT_EVIDENCE` lý do `STALE_SOURCE`; hồ sơ `UNMATCHED_IDENTITY`
      của GitHub sau khi gắn: ghi trạng thái thật (mở hay đóng) vào SEED-TABLE; không G1/G2 mới từ Adobe.
- [ ] **Step 3:** cập nhật SEED-TABLE §3.10 + §2 (nguồn), ghi chú `[MÔ PHỎNG]`/`[THẬT]`.
- [ ] **Step 4:** `git commit -m "feat(seed): GitHub and Adobe member lists, stale source case, SEED-TABLE 3.10 (tool-vendor T15)"`.

### Task 16: Ghi QĐ

**Files:** `D:/FPT/FALL2026/Docs/Decisions/project-decisions.md` (sau khi Owner đánh số QĐ-TV1..7, SPEC §7).

- [ ] **Step 1:** thêm 7 mục đúng khuôn `- **`QĐ-…`** · Tiêu đề — nội dung. *(nguồn, ngày, Owner — chưa GVHD)*`; sửa phần _sửa bởi_ của `QĐ-21`, `QĐ-114v`, `QĐ-116k`,
      `QĐ-101a`, `QĐ-119a`, `QĐ-119e`; bảng mục lục đầu sổ.
- [ ] **Step 2:** `docs-sync-check`: ghi _cần đồng bộ_ BRD `FR-4.2`, `FR-4.10`, `FR-4.11`, `FR-6.3` **và** BRD dòng 155, 188, 395 (câu _"Import tệp danh sách tài khoản … ngoài phạm vi go-live"_);
      nếu Owner giữ cột Exchange: ghi điểm cần làm rõ với `FR-1.8`/`ADR-10`. Coordinator commit Docs.

### Task 17: Kiểm cuối + review

- [ ] `pnpm typecheck` · `pnpm exec eslint $(git diff --name-only origin/dev -- '*.ts')` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` ·
      `pnpm jest <mọi spec đơn vị đổi/mới>` — output dán vào `NOTES.md`.
- [ ] `pnpm openapi:export` không còn diff; `git diff --stat origin/dev -- prisma/` = đúng 2 migration + `usage.prisma`.
- [ ] Push `feat/tool-vendor`; `gh workflow run ci.yml --ref feat/tool-vendor`; mọi job `ci.yml` xanh (memory `feedback_full_ci_before_done`), gồm integration của T1, T3, T4, T6–T10.
- [ ] Reviewer độc lập (Opus, `agent-skills:code-reviewer`) với checklist dưới; sửa theo `superpowers:receiving-code-review`.

**Checklist review cuối**

- [ ] Không file nào dưới `Code/Tool-SEP` đổi; spec wire Tool xanh; DTO bốn route thiết bị không đổi (so `openapi.json` cũ).
- [ ] Nguồn `ACTIVE_IN_WINDOW` không thể P&N; không đổi `rowMeaning` khi đã có import; `canConcludeAbsence` false; không G3/G4 ChatGPT.
- [ ] Luật (assess, phủ định, KPI) thấy `window.to`; màn theo ngày (`activeDates`/`activeDays`/`coveredDays`) không thấy; `lastActiveWindow`/`activeWindows` ở usage-software.
- [ ] Trưởng phòng không thấy `Tokens`/khối lượng (`QĐ-101i`).
- [ ] Ô QĐ-116k: chỉ IT phụ trách ghi; chỉ ghi thêm (UPDATE/DELETE/TRUNCATE bị chặn, ma trận vai `INSERT, SELECT`); không đổi sổ số seat; không 500 lúc 00:00–06:59 giờ VN;
      `MEMBER_IMPORT` chỉ khi `scope LINE`.
- [ ] Hồ sơ `ACCOUNT_COUNT`: một hồ sơ mở mỗi dòng; người quyết = IT phụ trách; không thông báo mới.
- [ ] Migration không `GRANT`, có CHECK/trigger như SPEC, tên sau migration cuối của `dev`; drift sạch.
- [ ] Seed: không email/tên thật; header khớp research; mọi nguồn `Asia/Ho_Chi_Minh`; chạy lại idempotent; G3/G4 khớp SEED-TABLE §3.10 mới.
- [ ] Không đụng file sở hữu của notify-clarity; CHANGELOG FE chỉ thêm dòng.
- [ ] Mỗi luật mới có spec assert `error.code`; test cũ đổi kỳ vọng có dòng `FIX-TEST-tool-vendor.md`.

## Self-review (đã làm)

- Phủ SPEC: §3 → T1, T2; §4.1–4.3 → T4, T5; §4.4 → T3, T6; §4.5 → T6 (luật), T7 (màn); §4.6 → T13 + T16; §5 → T3, T8–T10; §6 → T12–T15; §7 → T16; §9–13 → T17.
- Tên nhất quán: `activityAmount`, `activityThreshold`, `rowMeaningOf`, `activeWindows`, `lastActiveWindow`, `lastWindowOf`, `assignedOnLine`, `suggestionOf`,
  `valuesOfAccountCount`, `ACCOUNT_COUNT`, `VENDOR_ACCOUNT_COUNT.*`.
- Review Focus 1–5 có test ở T6, T6, T6/T7, T8, T9.

## Thay đổi sau review

Bảng đầy đủ ở SPEC §15. Ảnh hưởng tới PLAN: bỏ T7 cũ (bằng chứng/đánh giá) và T7b (board/seat-state/bản chụp) — I-1, I-10; T5 viết lại theo thứ tự parse — I-2;
T3 thêm ma trận vai + TRUNCATE, bỏ CHECK `observed_on`, chỉ `window_from` — I-3, I-6, M-6; T4 thêm khóa `IN_USE` — I-4; T6 supersede chứa trọn — I-5;
T8/T9 phạm vi K2-workspace, `SUGGESTION_NOT_FOR_LINE`, `OBSERVED_BEFORE_CURRENT`, đếm theo `observedOn`, catalog audit — I-7, M-1, M-2, M-4, M-14;
T10 bỏ `DECISION_NOT_ALLOWED`, assert khóa dự phòng — M-3; lệnh kiểm: unit `pnpm jest`, integration trên CI — I-9; Bước 0 bỏ `merged-migrations.txt` — M-5;
seed T13–T15 theo Q1 = A (Owner) và sở hữu SEED-TABLE — I-8; T16 thêm BRD dòng 155/188/395 — M-11.
