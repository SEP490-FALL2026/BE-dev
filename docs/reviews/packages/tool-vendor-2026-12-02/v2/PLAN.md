# PLAN 2.0 — gói "Tool + vendor → BE (MF-5)"

> **Skill đã đọc/dùng khi viết:** `agent-skills:planning-and-task-breakdown` (đồ thị phụ thuộc, lát dọc, cỡ S/M, checkpoint sau 2–3 task, task rủi ro sớm),
> `agent-skills:spec-driven-development` (mỗi task trỏ về mục SPEC, AC đo được), `superpowers:verification-before-completion` (mỗi task có lệnh kiểm; "xong" = có output).
> **Người code mỗi task** đọc thêm: `superpowers:test-driven-development` + `agent-skills:incremental-implementation`; migration: `/create-migration`; BE kiểm nhanh: skill `be-quick-check`;
> cuối lane: `agent-skills:code-review-and-quality` + một reviewer Opus độc lập (memory `feedback_opus_review_budget`: một Opus/lượt review, không fan-out).

**Spec:** `SPEC.md` cùng thư mục (SPEC 2.0). **Câu hỏi Owner:** `OPEN-QUESTIONS.md` — PLAN theo phương án khuyến nghị; task chịu ảnh hưởng ghi `[Q-n]`.

## Ràng buộc chung (mọi lane)

- BE + SEED: nhánh `feat/tool-vendor` từ `origin/dev` (`242759a6b`, đợt 8 đã squash). Tool: `Tool-SEP` nhánh `feat/be-send-v2` từ `main` `7a436aa`. Push nhánh lane được; **không** push `dev`/`main`.
- Commit: `feat(usage): … (tool-vendor Bn)` · `feat(seed): … (tool-vendor Sn)` · `docs(usage): …` · Tool: `feat(be): … (tool-vendor Tn)`.
- Mỗi luật mới có spec **assert `error.code`**; không đổi nghiệp vụ ngoài SPEC; refactor giữ kiểm tra cũ; spec đặt cạnh file (memory `feedback_code_prompt_guard_rules`).
- Kiểm local BE: `pnpm typecheck` · `pnpm exec eslint <file đổi>` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm jest <spec đơn vị>`.
  **Integration/http chỉ trên CI GitHub** (`gh workflow run ci.yml --ref feat/tool-vendor`); integration local chỉ khi Owner cho phép.
- Không chép email/tên thật từ `D:/FPT/FALL2026/.playwright-mcp/*.csv` vào repo/test/log. Không chạm `notifications/**`, `usage-stale-notice.service.ts` (notify-clarity), `budgets/**`.
- Migration `20261220000000/…100/…200` phải lớn hơn migration cuối của `dev` lúc rebase (`ls prisma/migrations | tail -3`); nhỏ hơn ⟹ đổi ngày, giữ hậu tố. Không `GRANT`.
- Lane chạy tự động: tự chọn phương án an toàn theo SPEC, ghi `OVERNIGHT-DECISIONS-tool-vendor.md`; chỉ dừng khi xóa test/code chưa duyệt, đổi nghiệp vụ ngoài SPEC, push `dev`/`main`, phá dữ liệu.

## Đồ thị phụ thuộc

```text
LANE BE (Neon/Sonnet)                                LANE TOOL (Sonnet, Phú review)        LANE SEED (Sonnet, DB Docker tạm)
B0 ─ B1                                              T1 ─ T2                               S1 (facade, chỉ cần dev)
B0 ─ B2a ─┬─ B3 ─ B4 ─ B5 ─ B6 ─ B7 ─ B8 ─ B17       T3                                     │
          └─ B9 ─ B10 ─ B11                          T4 ─ T5                                Y4 (gói seed khác) vào dev
B0 ─ B2b ─ B12 ─ B13 ─ B14 ─ B15 ─ B16                    │                                 │
                     └──────── CK-1 contract ─────────────┴─ T6 ─ T7                        S2 ─ S3
B8, B11, B16, B17 ─ B18 ─ CK-3 (CI full) ─ B19             CK-1 + T1..T7 ─ T8 (chạy thật)    S3 + B12..B14 ─ S4
                                                                                            S3 + B3..B10 ─ S5
                                                                                            S4, S5, CK-3 ─ S6
ĐIỀU PHỐI: D1 (QĐ/BRD) sau B18; review Opus cuối mỗi lane
```

- **CK-1 (contract cho Tool)** = B2b + B12 + B13 + B14 đã commit, `openapi.json` xuất, mã lỗi §7 SPEC có trong `catalog/errors.md` bản nháp ⟹ Tool T6 bắt đầu. Tool T1–T5 làm song song từ SPEC (thuần, fake BE).
- **CK-2 (vendor xong)** = B3–B11 xanh unit + một lượt CI ⟹ S5.
- **CK-3** = mọi job `ci.yml` xanh trên `feat/tool-vendor` ⟹ S6, B19, T8.

## Bước 0 (không tính task)

- [ ] `git fetch && git switch -c feat/tool-vendor origin/dev`; `git log --oneline -1` = `242759a6b` hoặc mới hơn; `ls prisma/migrations | tail -3` ghi vào `docs/reviews/packages/tool-vendor-2026-12-02/NOTES.md`.
- [ ] `pnpm install --frozen-lockfile && pnpm typecheck` xanh trước khi sửa. Nếu `dev` còn đỏ theo ngày (HANDOFF 02/12 dòng 13) ⟹ ghi tên spec đỏ vào `NOTES.md`, không sửa trong gói này.
- [ ] Tool: `cd Code/Tool-SEP && git switch -c feat/be-send-v2 main && python -m unittest discover -s tests -v` xanh trước khi sửa.

---

## LANE BE (20 task, ~29 giờ)

### B1 — Khóa wire Tool bằng spec + sửa chữ "weekly" (S, 1.25 h) — SPEC §3.1

- **Files:** tạo `test/integration/usage/tool-wire-compat.integration-spec.ts`; sửa `src/modules/usage/ai-usage/ai-usage-batch.service.ts:39`, `ai-usage.controller.ts` (description).
- **AC:** ca bản 2 Task 1 (7 ngày `+00:00`, `UNCHANGED` ngày đã qua, status `Z` micro giây + `resetsAt null`, rotation `{}`, enrollment key 43 ký tự / mã sai `DEVICE_ENROLLMENT.CODE_INVALID`,
  `COLLECTION_STOPPED`/`NOT_ACKNOWLEDGED`/`CREDENTIAL_REVOKED`/`TOOL_STATUS_NOT_ACKNOWLEDGED`, `responses` 1 000 000 nhận / 1 000 001 ⟹ 422) **+** lô **14** ngày ⟹ `results.length 14`;
  agy `FIVE_HOUR/DAILY/WEEKLY` ⟹ `ACCEPTED`. Không ca `NOT_IN_ALLOWLIST` (W-a).
- **Verify:** `pnpm typecheck && pnpm exec eslint <3 file>`; `pnpm openapi:export` chỉ đổi description; spec xanh ở CI (khóa hành vi, không red-green).
- **Deps:** B0.

### B2a — Migration M1 + M2, model, ma trận vai (M, 1.5 h) — SPEC §9

- **Files:** `prisma/models/usage.prisma`, `prisma/migrations/20261220000000_tool_vendor_enum_values/`, `…000100_tool_vendor_window_roster_count/`,
  `src/infrastructure/database/database-role-judgement.ts` (+ `.spec.ts`: `subscription_line_vendor_account_counts: ['INSERT','SELECT']`), `test/integration/usage/tool-vendor-schema.integration-spec.ts`.
- **AC:** M1 chỉ `ALTER TYPE … ADD VALUE` (5 giá trị); CHECK `usage_activity_days_window_check` từ chối (23514) ngày `ACTIVE_IN_WINDOW` thiếu `window_from`, `window_from > activity_date`, `window_from` trên ngày `ACTIVE_DATE`;
  `roster_import_id` FK RESTRICT; bảng ô QĐ-116k: CHECK `count`, `note`, cặp `basis/import_id`; UPDATE/DELETE/TRUNCATE bị trigger chặn; **không** CHECK `observed_on`.
- **Verify:** `pnpm prisma:validate && pnpm prisma:generate && pnpm typecheck && pnpm jest src/infrastructure/database/database-role-judgement.spec.ts` (đỏ trước, xanh sau); integration ở CI.
- **Deps:** B0.

### B2b — Migration M3 (tài khoản, workspace, notice) (S, 1.5 h) — SPEC §9

- **Files:** `prisma/models/{usage,devices,catalog}.prisma`, `prisma/migrations/20261220000200_tool_vendor_account_usage/`, spec schema (cùng file B2a, `describe('account usage')`).
- **AC:** `collector_account_days` đúng cột/unique/index §9; CHECK OTHER ⟹ mọi cột định danh null + `account_key='OTHER'` (23514 khi vi phạm); CHECK COMPANY ⟹ `EMAIL` + `tenant_ref` + `workspace_id`;
  `workspaces.vendor_tenant_ref` unique một phần (23505 khi trùng cùng vendor, khác vendor được); `monitoring_notice_versions.includes_account_identity` default false, thêm cột **không** kích trigger append-only (bản cũ đọc ra `false`).
- **Verify:** như B2a.
- **Deps:** B0 (song song B2a; nếu cùng người thì sau B2a).

### Checkpoint CK-0 (sau B1, B2a, B2b): `pnpm typecheck` xanh, migration drift sạch (`pnpm prisma migrate diff` theo skill `create-migration`), push + CI một lượt sớm.

### B3 — Template `activityAmount`, `rowMeaning`, luật nguồn, khóa (M, 1.5 h) — SPEC §4.1–§4.2

- **Files:** `usage/vendor-source/{vendor-source.types,vendor-source-template.json,vendor-source.policy,vendor-source.service,vendor-source.dto}.ts` (+ `vendor-source.policy.spec.ts`), integration `vendor-source-http.integration-spec.ts`.
- **Interfaces:** `rowMeaningOf(shape, template, capabilities): RowMeaning`; `judgeTemplate(shape, template, capabilities)`; `canConcludeAbsence(direction, capabilities, rowMeaning)`.
- **AC:** `rowMeaningOf` đủ 5 giá trị; `ACTIVE_IN_WINDOW_SHAPE`, `CAPABILITY_MISMATCH` như §4.2; nguồn Leaderboard P&N **được** tạo (201) — bỏ luật `POSITIVE_ONLY` bản 2; `limitationOf` đúng 2 câu P-O/P&N;
  `detectableGroups` P-O `[]`, P&N 4 nhóm; PATCH đổi `rowMeaning` sau import `COMPLETED` ⟹ 409 `USAGE_SOURCE.IN_USE` `fields ['template']`; đổi `evidenceDirection` của nguồn cửa sổ đã có import ⟹ `fields ['evidenceDirection']`; đổi tên cột identifier ⟹ 200.
- **Verify:** `pnpm jest src/modules/usage/vendor-source` đỏ → xanh; typecheck, lint.
- **Deps:** B2a.

### B4 — Đọc file `ACTIVE_IN_WINDOW` (M, 1.5 h) — SPEC §4.3

- **Files:** `usage/vendor-import/parse/{csv-report,json-report,vendor-import-parse,coverage-window}.policy.ts`, `parse/vendor-import-parse.types.ts`, `vendor-import.types.ts`, `vendor-import-row-cells.json.ts` (+ `parse/vendor-import-parse.policy.spec.ts`).
- **AC:** đúng các ca bản 2 Task 5 (header thật Leaderboard; `Tokens>0` ⟹ 1 ngày `{date: to, VALUE, ACTIVE_IN_WINDOW, windowFrom: from}`; `0`/rỗng ⟹ `[]` không `AUTH_ONLY`; `'1,840,000'` ⟹ `AMOUNT_INVALID`;
  ngưỡng 100 với `Tokens=100` ⟹ `[]`; thiếu cột ⟹ `FILE_MISSING_COLUMNS {missing:['Tokens']}`; không cửa sổ ⟹ `WINDOW_REQUIRED`; JSON ⟹ `REPORT_INVALID {reason:'CSV_ONLY_SOURCE'}`;
  Members BOM + CRLF vẫn `AUTH_ONLY` ở `window.to`). Spec parse cũ xanh không sửa kỳ vọng.
- **Verify:** `pnpm jest src/modules/usage/vendor-import/parse`.
- **Deps:** B3.

### B5 — Lưu cửa sổ, supersede chứa trọn, `NO_ASSIGNMENT` (M, 1.5 h) — SPEC §4.4

- **Files:** `vendor-import/vendor-import.repo.ts` (ghi `window_from`; `supersede` thêm `AND basis <> 'ACTIVE_IN_WINDOW'`; mới `supersedeWindows`), `confirmation/vendor-import-write.service.ts`, `confirmation/vendor-import-people.service.ts`;
  integration `vendor-import-confirm.integration-spec.ts` (`describe('active in window')`).
- **AC:** bản 2 Task 6 (nhập lại cùng cửa sổ ⟹ cũ bị thay; chồng một phần ⟹ giữ; chứa trọn ⟹ thay; finding `first=windowFrom`, `last=to` cho người không quyền; quyền chồng cửa sổ ⟹ không finding).
- **Verify:** typecheck, lint, `pnpm jest src/modules/usage/vendor-import`; integration CI.
- **Deps:** B4.

### B6 — Ghép roster R1–R4 (M, 1.5 h) — SPEC §4.4

- **Files:** `vendor-import/vendor-import.dto.ts` (`rosterImportId` multipart), `vendor-import.controller.ts` (OpenAPI form), `preview/vendor-import-preview.service.ts`, `confirmation/vendor-import-confirmation.{policy,service}.ts`,
  `vendor-import.errors.ts`, `vendor-import.http-errors.ts`, `vendor-import.repo.ts` (đọc import roster); spec `vendor-import-confirmation.policy.spec.ts` (mới, `judgeRoster`), integration cùng file B5.
- **Interfaces:** `judgeRoster(input: {sourceNeedsRoster; roster: {status; sourceRowMeaning; sourceRetired; applicationId; coverageTo} | null; applicationId; coverageTo}): RosterVerdict | null`.
- **AC:** R1 `USAGE_IMPORT.ROSTER_REQUIRED`; R2 `ROSTER_NOT_ALLOWED`; R3 `ROSTER_INVALID` `reason NOT_A_ROSTER`/`OTHER_APPLICATION`/`NOT_COMPLETED`; R4 `DATE_MISMATCH`; kiểm cả lúc tạo xem trước lẫn lúc xác nhận
  (roster bị huỷ giữa chừng ⟹ confirm 422); view import có `rosterImportId`.
- **Verify:** `pnpm jest src/modules/usage/vendor-import`; CI.
- **Deps:** B5.

### B7 — Bằng chứng P&N cửa sổ + Members không phải đăng nhập (M, 2 h) — SPEC §4.2, §4.5

- **Files:** `usage/usage-evidence/{usage-evidence.policy,usage-evidence.service,usage-evidence.repo}.ts` (+ spec policy), `usage/public/usage-evidence.types.ts` (nếu cần `rowMeaning` trên nguồn);
  integration `test/integration/usage/usage-evidence.integration-spec.ts` + một spec luật mới `test/integration/optimization/ghost-seat-active-window.integration-spec.ts` (**không** sửa `ghost-seat-g3-g4.integration-spec.ts` — notify-clarity).
- **AC:** AC-B4, AC-B5 của SPEC; `evidenceFor` vẫn chứa `window.to` (I-1).
- **Verify:** `pnpm jest src/modules/usage/usage-evidence`; CI.
- **Deps:** B6.

### B8 — Màn theo ngày bỏ ngày cửa sổ (M, 1.25 h) — SPEC §4.6

- **Files:** `usage/usage-overview/{usage-employee.repo,usage-overview.repo,usage-employee-view.service,usage-employee.dto}.ts` (+ `usage-employee-view.service.spec.ts` cho `lastWindowOf`), integration `usage-employee-software`, `usage-overview`.
- **AC:** AC-B7; `lastWindowOf` chọn `to` lớn nhất, trùng `to` chọn `from` lớn nhất, null khi có ngày thật ≥ `to` (M-8); `activeWindows ≤ 20` khử trùng.
- **Verify:** `pnpm jest src/modules/usage/usage-overview`; CI.
- **Deps:** B7.

### Checkpoint CK-2 (sau B3–B8 + B9–B11): unit xanh, một lượt CI; lane SEED được bắt đầu S5.

### B9 — Ghi ô QĐ-116k + hồ sơ `ACCOUNT_COUNT` (M, 1.5 h) — SPEC §5

- **Files/AC/Verify:** đúng bản 2 Task 8 (file `usage/vendor-account-count/*` mới, `licensing/public/licensing-usage.api.ts` `assignedOnLine`, `usage.module.ts`,
  `audit/action-catalog/audit-action-catalog-core.types.ts`, `vendor-account-review/*`), AC-B8 phần ghi.
- **Deps:** B2a.

### B10 — Đọc ô QĐ-116k + gợi ý (S, 1.25 h) — SPEC §5

- **Files/AC:** bản 2 Task 9 + **mới:** nhiều import Members ⟹ chọn `coverageTo` lớn nhất, trùng ⟹ `confirmedAt` mới nhất (unit `suggestionOf`).
- **Deps:** B9.

### B11 — `ACCOUNT_COUNT` trong hàng `SBF-08` (S, 1 h) — SPEC §5

- **Files/AC:** bản 2 Task 10 (403 `VENDOR_ACCOUNT_REVIEW.NOT_RESPONSIBLE`; `OUT_OF_PROCESS` ⟹ `identityKey` khóa dự phòng; không thông báo mới; không ca `DECISION_NOT_ALLOWED`).
- **Deps:** B10.

### B12 — Thông báo có cờ `includesAccountIdentity` (S, 1 h) — SPEC §6.2

- **Files:** `devices/notice/{notice.dto,notice.policy,notice.service,notice.repo,notice.mapper}.ts` (+ `notice.policy.spec.ts`), audit payload thêm cờ; integration notice hiện có (thêm ca).
- **AC:** AC-B9; bản đầu tiên có cờ không cần xác nhận lại (không ai để hỏi); audit `MONITORING_NOTICE.PUBLISHED` có `includesAccountIdentity`.
- **Verify:** `pnpm jest src/modules/devices/notice`; CI.
- **Deps:** B2b.

### B13 — `vendorTenantRef` + session `notice`/`accountTenants` (M, 1.5 h) — SPEC §6.3

- **Files:** `catalog/workspace/{workspace.dto,workspace.service,workspace.repo,workspace.errors,workspace.http-errors}.ts`, `catalog/public/*` (đọc tenant theo vendor),
  `devices/credential/session/{credential-session.dto,credential-session.service}.ts`, `devices/public/devices.extension-points.ts` (hook nếu tầng cấm — kiểm `scripts/arch/tiers.cjs` trước), `usage/allowlist/allowlist-session.listener.ts` (nếu hook do `usage` cài).
- **AC:** AC-B10; `PATCH /workspaces/{id}` trùng ⟹ 409 `WORKSPACE.TENANT_REF_TAKEN`; session cũ của Tool `7a436aa` (giả lập bằng body cũ) vẫn qua `be_uploader` (test BE chỉ assert field cũ còn nguyên).
- **Verify:** `pnpm arch:check` (quan trọng), `pnpm jest src/modules/catalog/workspace src/modules/devices/credential`; CI.
- **Deps:** B12.

### B14 — `POST /ai-account-usage-batches` (M, 2 h) — SPEC §6.4

- **Files:** mới `usage/ai-account-usage/{ai-account-usage.controller,ai-account-usage.dto,ai-account-usage-batch.service,ai-account-usage-day.policy,ai-account-usage.repo}.ts` (+ spec policy),
  `usage/intake-gate/{intake-gate.policy,intake-gate.errors,intake-gate.http-errors}.ts` (`AI_ACCOUNT_USAGE_BATCH`, `ACCOUNT_NOT_ACKNOWLEDGED`), `usage/usage.module.ts`, `devices/public/devices.types.ts` (ngữ cảnh: `accountIdentityAcknowledged`);
  integration `test/integration/usage/account-usage-intake.integration-spec.ts`.
- **Interfaces:** `evaluateAccountDays(input): AccountDayVerdict[]` (thuần: `FUTURE_GENERATED_AT` → `OUTSIDE_WINDOW` → `NOT_IN_ALLOWLIST` → `TENANT_UNKNOWN`).
- **AC:** AC-B11; throttle chung (decorator `DeviceAuthenticated`); có `ACCEPTED` ⟹ `last_accepted_at` cập nhật.
- **Verify:** `pnpm jest src/modules/usage/ai-account-usage src/modules/usage/intake-gate`; CI.
- **Deps:** B13.

### Checkpoint CK-1 (contract cho Tool, sau B12–B14): `pnpm openapi:export`, commit `openapi.json`, gửi Tool lane đường dẫn `openapi.json` + §6.3–§6.4 + §7 SPEC; Tool bắt đầu T6.

### B15 — Bằng chứng từ tài khoản + loại ngày máy (M, 2 h) — SPEC §6.5

- **Files:** `usage/usage-evidence/{usage-evidence.repo,usage-evidence.service}.ts`, `usage/usage-evidence/collector-account-match.policy.ts` (mới, + spec), `licensing/public/*` (đọc `normalizedAccountIdentifier` quyền của ứng dụng nếu chưa có);
  integration `usage-evidence.integration-spec.ts` (`describe('account days')`).
- **Interfaces:** `matchAccount(identifier, {assignments, workEmails, mappings}): {employeeId, method} | null` — chỉ chính xác.
- **AC:** AC-B12; `collectorCoverage` tính cả hai bảng; OTHER không cứu ai; bằng chứng cũ (trước ngày đầu tài khoản) giữ nguyên.
- **Verify:** `pnpm jest src/modules/usage/usage-evidence`; CI.
- **Deps:** B14.

### B16 — Màn `account-usage` cho IT và người giữ (S, 1 h) — SPEC §6.6

- **Files:** `usage/ai-account-usage/{ai-account-usage.controller,ai-account-usage-query.service,ai-account-usage.dto}.ts`, integration cùng file B14 (`describe('reads')`).
- **AC:** AC-B13; phân trang + `from/to` như `usageListQuerySchema` (`ai-usage.dto.ts:57-67`).
- **Deps:** B15.

### B17 — [Q-7] Ghế K1 không nhận kết luận vắng từ nguồn cửa sổ (S, 0.75 h) — SPEC §4.6

- **Files:** `optimization/usage-rules/usage-rules-seat.service.ts` (lọc nguồn theo ghế trước `verdictOfSources`), spec cạnh file; integration trong file luật mới của B7.
- **AC:** ghế K1 cũ (cấp 130 ngày) của người không trong roster ⟹ `INSUFFICIENT_EVIDENCE` (không G3); ghế K2 cùng điều kiện ⟹ G3. Owner chọn B ⟹ bỏ task, ghi giới hạn vào QĐ-TV2.
- **Deps:** B7.

### B18 — OpenAPI + mô tả API cho FE (M, 1.5 h) — SPEC §10

- **Files:** `openapi.json`, `docs/generated/*` (qua lệnh); Docs FE: `reference/usage-ghost-seats.md`, `reference/catalog-plans-subscriptions.md`, `reference/devices-and-ai-usage.md`, `flows/ai-collector-device.md`,
  `flows/reconciliation.md`, `enums.md`, `catalog/errors.md`, `examples/mf5-usage-demo/12-…chatgpt-members.json`, `13-…chatgpt-leaderboard.json`, `changes/2026-12-xx-tool-vendor.md`, `changes/CHANGELOG.md`, `coverage-manifest.json`.
- **AC:** `git diff --stat openapi.json` chỉ đúng bảng §10.1; 4 route thiết bị cũ không đổi body (so `openapi.json` của `dev`); tài liệu FE có revision BE + sha256; câu FE đúng §10.2.
- **Verify:** `pnpm openapi:export && git --no-pager diff --stat openapi.json`; `node tools/build-api-docs.mjs` của Docs (nếu có) không lỗi.
- **Deps:** B8, B11, B16, B17. Docs repo: **coordinator commit** lên `main` (memory `feedback_docs_commit_main`).

### B19 — Kiểm cuối lane BE + review (S, 1.5 h)

- [ ] `pnpm typecheck` · `pnpm exec eslint $(git diff --name-only origin/dev -- '*.ts')` · `pnpm arch:check` · `pnpm rules:check` · `pnpm test:gates` · `pnpm jest <mọi spec đơn vị đổi/mới>` — output dán `NOTES.md`.
- [ ] `git diff --stat origin/dev -- prisma/` = 3 migration + 3 model; push; `gh workflow run ci.yml --ref feat/tool-vendor`; **mọi job xanh** (CK-3).
- [ ] Một reviewer Opus độc lập (checklist cuối PLAN) ⟹ sửa theo `superpowers:receiving-code-review`.
- **Deps:** B18.

---

## LANE TOOL (8 task, ~11 giờ) — `Tool-SEP` `feat/be-send-v2`, Phú review

Lệnh kiểm mỗi task: `python -m unittest tests.<file> -v`; cuối lane `python -m unittest discover -s tests -v`. Không sửa module bắt usage ngoài T4 (Q-5).

### T1 — `standing_consent.py` (thuần) (S, 1 h) — SPEC §8.1

- **Files:** tạo `ai_collector/standing_consent.py`, `tests/test_standing_consent.py`.
- **Interfaces:** `load(state_dir) -> Consent | None`, `save(state_dir, consent)`, `fingerprint(email, tenant) -> str`, `needs_prompt(consent, base_url, notice_version, fingerprints) -> (bool, reason)`; `reason ∈ {NONE, NO_CONSENT, NOTICE_CHANGED, NEW_ACCOUNT, OTHER_SERVER, OLD_SERVER}`.
- **AC:** AC-T1; file ghi atomic, quyền chỉ người dùng (như `be_credential._write_atomic`); không lưu email thô.
- **Deps:** không.

### T2 — Nối T-1 vào desktop + lịch hằng ngày + câu minh bạch (M, 2.5 h) — SPEC §8.1, §8.4

- **Files:** `ai_collector/desktop_requests.py` (`RunGate`: bỏ qua hộp khi `needs_prompt` false), `ai_collector/desktop_worker.py` (`upload_main`: đọc session trước, ghi đồng ý sau OK), `ai_collector/desktop_panel.py` (câu §8.4, menu _Thu hồi đồng ý tự gửi_),
  `scripts/scheduled_upload.ps1` (gọi chế độ tự gửi), `ai_collector/desktop_setup.py` (ô "Tự gửi hằng ngày 17:00" ⟹ `install_schedule.ps1`); tests `test_desktop_requests.py`, `test_desktop_panel.py`.
- **AC:** lượt theo lịch với đồng ý còn hiệu lực ⟹ không mở hộp, gửi; `NOTICE_CHANGED`/`NEW_ACCOUNT` ⟹ mở hộp với đúng câu §8.4; _Tạm dừng_ ⟹ không lượt nào chạy; _Thu hồi_ ⟹ lượt sau hỏi; session không `notice` ⟹ hỏi mỗi lượt như cũ.
- **Deps:** T1.

### T3 — T-2 gửi bù tối đa 14 ngày (S, 1 h) — SPEC §8.2

- **Files:** `ai_collector/be_batch.py` (`MAX_DAYS = 14`, `window_of(..., last_success=None)`), `ai_collector/be_credential.py` (`lastSuccessAt`), `ai_collector/be_uploader.py:270-301`; tests `test_be_batch.py`, `test_be_uploader.py`.
- **AC:** AC-T2; lượt lỗi (exit 6) không đổi `lastSuccessAt`; 413 vẫn chia đôi.
- **Deps:** không.

### T4 — [Q-5] Snapshot Codex lưu `workspace_ref`, `user_ref` (S, 0.75 h) — SPEC §8.3

- **Files:** `ai_collector/codex_account_snapshots.py` (`snapshot_from_session` trả thêm 2 trường **đã đọc**; `_valid_snapshot` nhận), `tests/test_codex_account_snapshots.py`.
- **AC:** không thêm lời gọi CLI (đếm `session.request` vẫn 3); snapshot cũ thiếu trường vẫn đọc được (coi `workspace_ref None` ⟹ OTHER); dữ liệu vẫn chỉ cục bộ.
- **Deps:** không. Owner chọn B ở Q-5 ⟹ bỏ T4, T5 chỉ gửi Claude + Codex luôn OTHER.

### T5 — `be_account_batch.py` (thuần) (M, 2 h) — SPEC §8.3

- **Files:** tạo `ai_collector/be_account_batch.py`, `tests/test_be_account_batch.py`.
- **Interfaces:** `build_accounts(codex_snapshots, claude_summary, keys, tenants, window, zone) -> list[dict]`.
- **AC:** AC-T3; Claude theo ngày địa phương `zone`; ≤ 10 mục, ≤ 14 ngày; `identifier.value` đã `strip().lower()`; không trường nào ngoài lược đồ §6.4.
- **Deps:** T4.

### T6 — Gửi lô tài khoản trong `be-upload` (S, 1.25 h) — SPEC §8.3

- **Files:** `ai_collector/be_uploader.py` (gọi sau lô thiết bị, bỏ qua 403/404, tóm tắt `accountUsage`), `tests/be_fake.py` (route mới), `tests/test_be_uploader.py`.
- **AC:** AC-T4; `--dry-run` che email `***@domain`; body khớp `openapi.json` của CK-1 (test so key với schema copy trong `tests/fixtures/`).
- **Deps:** **CK-1**, T3, T5.

### T7 — Tài liệu Tool (S, 0.75 h) — SPEC §8.5

- **Files:** `USER_GUIDE_VI.md`, `WINDOWS-APP-VI.md`, `README.md:75`, `QUICKSTART-TEST.md:45`, `USER_GUIDE_VI.md:328`.
- **AC:** không còn câu "agy chỉ local"/"backend vẫn chưa nhận dữ liệu theo tài khoản"; có mục tự gửi, gửi bù 14 ngày, theo tài khoản, cách thu hồi đồng ý.
- **Deps:** T2, T6.

### T8 — Chạy thật Tool ↔ BE + PR cho Phú (M, 2 h) — SPEC §12.4

- **Files:** tạo `docs/reviews/packages/tool-vendor-2026-12-02/RUNBOOK-tool-local.md` (repo BE) với output đã che token/email.
- **AC:** AC-T5: `be-enroll` ⟹ `enrolled`; một lần đồng ý ⟹ lượt sau không hỏi; `be-upload` ⟹ `ACCEPTED ≥ 1`, `accountUsage` `ACCEPTED ≥ 1` (máy có Codex đăng nhập workspace có `vendorTenantRef` giả); giả `lastSuccessAt` lùi 10 ngày ⟹ lô 11 ngày;
  phát hành thông báo mới ⟹ exit 5 rồi hỏi lại sau khi xác nhận web; dừng thu thập ⟹ exit 4. PR `feat/be-send-v2` mở, **Phú duyệt**.
- **Deps:** CK-3 (BE), T1–T7.

---

## LANE SEED (6 task, ~13.5 giờ) — BE `feat/tool-vendor`, vòng thật DB Docker tạm

Mọi task seed: spec fixture/step trước (`pnpm jest src/cli/seed/<file>.spec.ts`), rồi code. **Vòng thật** ở S6 (và chạy thử `plan` sau S4, S5 nếu có DB tạm).

### S1 — Facade thao tác vận hành seed (M, 2 h) — SPEC §11.1

- **Files:** tạo `src/modules/usage/public/local-demo-allowlist.api.ts`, `src/modules/usage/usage-local-seed-facade.module.ts`, `src/modules/devices/public/local-demo-collector.api.ts`,
  `src/modules/devices/devices-local-seed-facade.module.ts`; sửa `usage/allowlist/allowlist.repo.ts` (`insert` nhận `publishedAt?`), `devices/registry/registry.repo.ts` (method dời `acknowledged_from`),
  `devices/credential/credential.repo.ts` (method đặt `last_accepted_at`), `installation/public/demo-accounts.api.ts`, `src/cli/seed/demo-run.types.ts`, `src/cli/seed/seed-run.ts`, catalog audit (3 action),
  `docs/rules/operational-commands.md`, `src/modules/{installation,devices,usage}/README.md`; spec đơn vị mỗi facade.
- **AC:** `publishFirstAsOf` khi đã có phiên bản cùng danh sách ⟹ không ghi; khác ⟹ lỗi (seed báo `conflict`); `backdateCollectionStart` chỉ dời sớm hơn, không đụng máy `COLLECTION_STOPPED`/`AWAITING`;
  `setLastAccepted` từ chối `at > now`; mỗi thao tác một audit `OPERATOR`; gate `module-graph` + `operational-commands` xanh (facade không vào `AppModule`).
- **Verify:** `pnpm jest <3 spec> && pnpm test:gates && pnpm arch:check`.
- **Deps:** B0 (độc lập BE khác). Có thể làm song song lane BE.

### S2 — Fixture v5: catalog agy, ghế ChatGPT, 6 máy, cờ thông báo (M, 2 h) — SPEC §11.2–§11.3 `[Q-2, Q-3, Q-4]`

- **Files:** `fixture/shared-demo-v5/{catalog,seats,devices,usage}.ts`, `fixture/demo-device-fixture.types.ts`, `fixture/demo-fixture.types.ts`, spec `shared-demo-v5-{catalog,seats,devices,notices}.spec.ts`.
- **AC:** app `antigravity` + gói K1 không thuê bao; P12 mua 4 giữ 3 (ITA1, ENGH, ENG3); 6 máy §11.3 với `handedOverDaysAgo 60`, profile từng công cụ, STALE ở SV-LT-008; `includesAccountIdentity: true`;
  hằng `CHATGPT_TENANT_REF` giả (UUID `…-4000-8000-0000000000c1`), không định dạng ID thật; spec đếm: 6 máy collecting, 3 ghế ChatGPT Team.
- **Deps:** **gói seed Y4 đã vào `dev`** (rebase trước — §17 SPEC), S1.

### S3 — Bước: allowlist as-of, giao máy lùi ngày, tenant workspace (S, 1.5 h) — SPEC §11.2

- **Files:** `steps/devices.steps.ts` (`COLLECTOR_TOOLS` + agy; allowlist qua `ctx.accounts.publishAllowlistAsOf`; `initialRecordBody` + `handedOverOn`), `steps/catalog-extra.steps.ts` hoặc `catalog.steps.ts` (`PATCH /workspaces/{id}` `vendorTenantRef`), spec step.
- **AC:** plan trên DB trống ⟹ `planned`; apply ⟹ allowlist v1 `publishedAt = D0−31 07:00 +07`, entries `CODEX→chatgpt`, `ANTIGRAVITY_CLI→antigravity`; chạy lại ⟹ `present`; registration 6 máy `validFrom = D0−60`.
- **Deps:** S2, B13 (route workspace).

### S4 — Lịch sử collector 30 ngày (M, 2.5 h) — SPEC §11.4

- **Files:** `steps/collector.steps.ts` (viết lại: 5 lượt, `ai-account-usage-batches`, status theo lượt, STALE, backdate), `steps/collector.steps.spec.ts`, `src/cli/seed/demo-api-device.spec.ts` (nếu thêm hàm gọi).
- **Interfaces:** `runsOf(machine, today): Run[]` (thuần: cửa sổ + `generatedAt` + coverage từng ngày), `dayValue(machine, tool, date): {coverage, responses, totalTokens}` (thuần theo profile + `seed-calendar`), `accountBodyOf(run, machine, tenantRef)`.
- **AC:** unit: `runsOf` đúng 5 lượt (STALE 2), không lô > 7 ngày, ngày cuối mỗi lượt trước `generatedAt` là `COVERED`, D0 `PARTIAL`; OTHER không chứa `@`; ≤ 20 request/máy;
  `present` theo số ngày (không ngày tuyệt đối); thiếu ⟹ enroll lại + gửi lại.
- **Deps:** S3, B12, B14 (CK-1).

### S5 — ChatGPT 4 cửa sổ + roster + ô QĐ-116k (M, 2.5 h) — SPEC §11.5 `[Q-1]`

- **Files:** `steps/vendor-files.ts` (profile `CHATGPT_LEADERBOARD`, Members `role` theo người), `steps/usage.steps.ts` (nhiều import/nguồn, khóa idempotency `…-USAGE-IMPORT-<KEY>-<n>`, `rosterImportId`, `definitionStrictness` theo spec, bước `usage.vendor-account-count`),
  `fixture/shared-demo-v5/usage.ts`, spec `vendor-files.spec.ts`, `shared-demo-v5-usage.spec.ts`.
- **AC:** header đúng từng chữ research §3.11; 4 Members + 4 Leaderboard, mỗi Leaderboard ghép đúng Members cùng `coverageTo`; bảng Tokens đúng §11.5; không định danh lạ; `present` khi đủ 8 import (đếm qua audit `USAGE_IMPORT.CONFIRMED` như `alreadyImported`, `usage.steps.ts:58-75`);
  bước ô QĐ-116k: plan `planned` ⟹ apply `PUT basis MEMBER_IMPORT` khi `scope LINE` (khác ⟹ `conflict`) ⟹ chạy lại `present`.
- **Deps:** S2, CK-2 (B3–B11).

### S6 — Vòng seed thật + đo + tài liệu (M, 3 h) — SPEC §11.6, AC-S1…S5

- **Files:** `fixture/shared-demo-v5/README.md` §4, §8, §9, §11; `docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` §3.10, §3.11, §4 (ghi D-46 đóng); `docs/reviews/packages/tool-vendor-2026-12-02/SEED-RUN.md` (bằng chứng).
- **Bước:** DB Docker tạm `-p tv-seed`, cổng riêng; `seed:local --confirm-reset` ⟹ `--continue` (exit 2) ⟹ đổi đồng hồ D0+1 (biến giờ của harness seed nếu có, không thì chạy lại hôm sau) ⟹ `--continue` exit 2;
  đo bằng API (đăng nhập IT/Super Admin): bảng §11.6, `GET /devices/{id}/usage|account-usage|tool-status`, `/ghost-seat-recommendations`, `/vendor-account-discrepancies`, audit `DEMO_DATASET.*`.
- **AC:** AC-S1…AC-S5; lệch kỳ vọng ⟹ sửa fixture (không sửa luật BE), ghi lý do `OVERNIGHT-DECISIONS-tool-vendor.md`.
- **Deps:** S4, S5, CK-3.

---

## ĐIỀU PHỐI (1 task)

### D1 — Ghi QĐ + đồng bộ BRD (S, 1 h) — SPEC §15

- **Files:** `D:/FPT/FALL2026/Docs/Decisions/project-decisions.md` (sau khi Owner đánh số QĐ-TV1…TV10), ghi _cần đồng bộ_ BRD `FR-4.1/4.2/4.10/4.11/4.14a/4.16/4.19/6.3/10.4`, `BR-45.10`, dòng 155/170/188/395; skill `docs-sync-check`.
- **Deps:** B18; coordinator commit Docs `main`.

---

## Checklist review cuối (mỗi lane, một Opus)

- [ ] Tool `7a436aa` vẫn chạy với BE mới (spec khóa wire xanh; session chỉ thêm field).
- [ ] Nguồn `ACTIVE_IN_WINDOW` P-O không bao giờ kết luận vắng; P&N chỉ khi mọi import có roster cùng `coverageTo`; khóa đổi nghĩa/chiều.
- [ ] Members `AUTH_ONLY` không sinh câu "logged in after"; Figma `Signed in` vẫn sinh.
- [ ] Không định danh nào của tài khoản ngoài tenant trong `collector_account_days`/`intake_rejections`/log Tool (CHECK + DTO + test tìm `@`).
- [ ] Ngày theo máy của công cụ có kênh tài khoản không cứu người giữ; OTHER không cứu ai.
- [ ] Trưởng phòng không thấy token/email (`QĐ-101i`); `account-usage` theo phạm vi IT.
- [ ] Ô QĐ-116k: các mục bản 2 (chỉ IT phụ trách, chỉ ghi thêm, không 500 00:00–06:59 VN, `MEMBER_IMPORT` chỉ `scope LINE`).
- [ ] Migration không `GRANT`, CHECK/trigger như SPEC, tên sau migration cuối `dev`, drift sạch.
- [ ] Tool: không lời gọi CLI mới; đồng ý đứng gắn phiên bản thông báo + tài khoản; thu hồi được; câu minh bạch đúng §8.4.
- [ ] Seed: không SQL nghiệp vụ; 3 thao tác facade có audit; idempotent `--continue` cùng ngày và D0+1; số đo khớp §11.6; không email/tên thật.
- [ ] Không chạm file sở hữu notify-clarity/ngân sách; CHANGELOG FE chỉ thêm dòng.

## Tóm tắt khối lượng

| Lane      | Task                      | Giờ ước                             | Bắt đầu được khi                                           |
| --------- | ------------------------- | ----------------------------------- | ---------------------------------------------------------- |
| BE        | 20 (B1, B2a, B2b, B3–B19) | ~29                                 | ngay (từ `dev`)                                            |
| Tool      | 8 (T1–T8)                 | ~11                                 | T1, T3, T4, T5 ngay; T6 sau CK-1; T8 sau CK-3              |
| SEED      | 6 (S1–S6)                 | ~13.5                               | S1 ngay; S2 sau gói Y4 vào `dev`; S4 sau CK-1; S5 sau CK-2 |
| Điều phối | 1 (D1)                    | ~1                                  | sau B18                                                    |
| **Tổng**  | **35**                    | **~54.5** (chưa gồm CI chờ, review) |                                                            |

Đường găng: B0 → B2b → B12 → B13 → B14 (CK-1) → B15 → B16 → B18 → B19 (CK-3) → S6. Rủi ro sớm đặt đầu: B13 (tầng `devices`↔`catalog`, `arch:check`), S1 (gate đồ thị seed).
