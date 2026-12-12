# PLAN 2.1 — Tool + vendor → BE (MF-5), trước demo: 5 lane, song song gói hóa đơn kỳ

> **Skill Preflight của người viết:** `superpowers:writing-plans`, `agent-skills:spec-driven-development`, `agent-skills:planning-and-task-breakdown`,
> `superpowers:verification-before-completion` (đã đọc đủ `SKILL.md`).
> **Skill Preflight của coder mỗi lane (dán vào prompt):** `superpowers:executing-plans` (quy trình), `agent-skills:incremental-implementation` + `superpowers:test-driven-development`
> (chuyên đề), skill repo `.claude/skills/be-quick-check` (mọi lane BE) và `.claude/skills/create-migration` (TV-A, TV-C), kết thúc bằng `superpowers:verification-before-completion`.
> Lane TOOL: `superpowers:test-driven-development` + `superpowers:verification-before-completion`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** làm đủ SPEC 2.1 (`docs/reviews/packages/tool-vendor-2026-12-02/v2/SPEC-2.1.md`) trước demo 07/12, không chồng file với gói hóa đơn kỳ.

**Architecture:** ChatGPT (`usage/vendor-*`, `usage-evidence`, `usage-overview`) một lane; kiểm soát tài khoản + xóa dữ liệu + checklist (`usage/vendor-account-review*`, `licensing/machine-account`, `usage/collector-retention`, `onboarding`) một lane;
luật MF-5 (`optimization/**` + `licensing/provisioning/revocation-due`) một lane; seed một lane; Tool một lane ở repo `Tool-SEP`. Lane trao nhau qua hợp đồng HĐ-n (tên/kiểu cố định trong PLAN).

**Tech Stack:** NestJS, Prisma, Zod DTO + OpenAPI, Jest; Tool: Python 3 `unittest`.

**Spec:** `docs/reviews/packages/tool-vendor-2026-12-02/v2/SPEC-2.1.md` (SPEC 2.1) — đọc kèm; PLAN chỉ nói ai làm file nào, interface, test.

## Global Constraints

- Migration: TV-A `20261228000000_tv_usage_window_enum` (chỉ `ALTER TYPE … ADD VALUE 'ACTIVE_IN_WINDOW'`), `20261228000100_tv_usage_window_roster`; TV-C `20261228000200_tv_ghost_seat_leave_pause`. Không lane nào khác tạo migration. Không `GRANT`; không sửa `merged-migrations.txt`.
- Mã lỗi mới: `USAGE_IMPORT.ROSTER_REQUIRED` / `ROSTER_NOT_ALLOWED` / `ROSTER_INVALID` (422, `details.reason`), `USAGE_IMPORT.REPORT_INVALID` `reason CSV_ONLY_SOURCE`, `USAGE_SOURCE.TEMPLATE_INVALID` `reason ACTIVE_IN_WINDOW_SHAPE`,
  `USAGE_SOURCE.NOT_RESPONSIBLE` / `USAGE_IMPORT.NOT_RESPONSIBLE` (403, `details.responsibleEmployeeId`), `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY` (403). Dùng lại: `USAGE_SOURCE.IN_USE` (409, `details.fields`), `GHOST_SEAT.PAUSED` (409).
- Thông báo mới (chuỗi, không migration): `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN`, `MACHINE_ACCOUNT_FLAG_SET` (TV-B), `GHOST_SEAT_REVOCATION_OVERDUE` (TV-C). Audit mới: `COLLECTOR_DATA.PURGED` (TV-B), `DEMO_DATASET.ALLOWLIST_PUBLISHED_AS_OF|COLLECTION_BACKDATED|LAST_ACCEPTED_SET` (TV-S).
- Tham số mới: `GHOST_SEAT_REVOCATION_DUE_WORKING_DAYS` (int 1..30, mặc định 5, ngày làm việc) — TV-C (OQ-3 mặc định A).
- Lưu collector 6 tháng (= `LOOK_BACK_MONTHS` của `credential-session.policy.ts`); lô xóa ≤ 5 000 dòng/lệnh.
- `SAME_TIER.onboarding = ['usage']` là cạnh tầng **duy nhất** được thêm.
- Vùng cấm (gói hóa đơn kỳ): `requests/purchase-invoice/**`, `requests/invoice-task/**`, `catalog/subscription/**`, `catalog/subscription-line/**`, `licensing/subscription-renewal/**`, `licensing/shared-pool/**`, `budgets/**`, `policies/**`,
  `src/core/term-limit.ts`, `dashboards/it-admin/**`, `src/infrastructure/pdf/**`, `prisma/models/{catalog-line-prices,requests-invoice-tasks}.prisma`, `src/cli/seed/fixture/shared-demo-v5/invoice-period.ts`, `src/cli/seed/steps/demo-invoice-period.steps.ts`, `src/modules/catalog/{catalog-local-seed-facade.module.ts,public/local-demo-subscription.api.ts}`, `src/modules/installation/seed/seed-cli.module.ts`, `src/modules/installation/public/demo-accounts.api.ts`.
- Giới hạn file: `max-lines` 500 dòng code; file sắp chạm trần được tách sang file mới đã liệt kê, không suppression.

## Review Focus

1. **Leaderboard nhập lại cùng khoảng / khoảng chứa trọn / chồng một phần** — supersede đúng, không nhân đôi ngày (test TV-A A4).
2. **Roster bị hủy giữa xem trước và xác nhận** — xác nhận trả 422 `ROSTER_INVALID` `NOT_COMPLETED` (test TV-A A5).
3. **Người vừa nghỉ dài vừa đang điều chuyển** — khuyến nghị chỉ tạm dừng một lần, đúng một cờ nguyên nhân (CHECK 23514 nếu hai) và mở lại khi **cả hai** đã hết (test TV-C C2).
4. **Ngày `notBefore` rơi vào cuối tuần/ngày nghỉ, tháng cuối năm** cho `revocationDueOn` (test TV-C C5).
5. **Seed chạy lại ở D0+1 / cuối tuần** — collector `present` theo số ngày, ChatGPT 8 import không nhân đôi, bẫy vẫn 0 khuyến nghị (test TV-S S6).

---

## Bảng lane

| Lane                                     | Người (đề xuất)                                             | Nhánh (từ `origin/dev`)                                  | Nội dung (SPEC 2.1)                                   | Giờ   | Phụ thuộc                                                | Migration                   |
| ---------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------- | ----- | -------------------------------------------------------- | --------------------------- |
| **TV-A** ChatGPT + nhập file             | **Bảo**                                                     | `feat/tv-chatgpt-window`                                 | §3 (A), §4.1 (I-2), §5 (N)                            | 15,25 | —                                                        | `20261228000000`, `…000100` |
| **TV-B** kiểm soát + dữ liệu + checklist | **Owner (Neon 1)**                                          | `feat/tv-control-retention`                              | §4.2–§4.6 (C-1, I-4, đóng hồ sơ), §8 (#11a), §9 (C-2) | 10,5  | —                                                        | —                           |
| **TV-C** luật MF-5                       | **Owner (Neon 2)**                                          | `feat/tv-mf5-rules`                                      | §4.7 (I-3), §3.2 Q-7, §6 (#10), §7 (#7)               | 12    | C6 (Q-7) sau TV-A merge (HĐ-1)                           | `20261228000200`            |
| **TV-S** seed                            | **Owner (Neon 3)** — cần DB Docker tạm và kể chuyện dữ liệu | `feat/tv-seed`                                           | §10 (G)                                               | 17,5  | S5 sau TV-A merge (HĐ-2); S6 sau mọi lane BE + L5B merge | —                           |
| **TV-T** Tool                            | Owner hoặc Sonnet, **Phú review**                           | `Tool-SEP` `feat/tool-privacy-light` từ `main` `7a436aa` | §11 (H)                                               | 5     | —                                                        | —                           |
| Điều phối                                | điều phối                                                   | Docs `main`                                              | §14.1 tài liệu FE, §14.2 QĐ/BRD/sơ đồ, merge-audit    | 4,5   | sau merge BE                                             | —                           |

**Tổng ≈ 64,75 giờ** (coder 60,25, điều phối 4,5).
**Đường găng ≈ 22 giờ:** TV-A (15,25 h) ⟹ rebase + CI + merge TV-A (1 h) ⟹ TV-S S5 nối thật (1 h) ⟹ S6 vòng seed thật + đo (3,5 h) ⟹ CI + merge TV-S (1 h). TV-S S1–S4 (10 h) chạy song song TV-A; TV-B, TV-C ngoài đường găng (TV-C C6 Q-7 0,75 h sau TV-A merge).

**Thứ tự merge vào `dev` (điều phối/Owner làm):**

- **Mặc định — sau gói hóa đơn kỳ:** L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ L1b ⟹ L4 ⟹ L5B ⟹ **TV-B ⟹ TV-A ⟹ TV-C ⟹ TV-S**. Tên migration `20261228*` > `20261227000200` (L1a) nên thứ tự tên khớp thứ tự merge.
- **Xen kẽ được phép (lý do: rút đường găng tool-vendor):** TV-B và TV-A được merge **ngay sau L1a** (khi đó mọi migration `20261227*` đã có trên `dev`), trước L1b/L4/L5B, nếu sẵn sàng sớm hơn. TV-C sau TV-A. **TV-S luôn sau L5B** (chung file seed, và S6 đo trên dữ liệu đủ hai gói).
- Lane sau rebase lên `dev` mới, `pnpm openapi:export`, commit `openapi.json` của mình. TV-T merge độc lập trong `Tool-SEP` sau Phú duyệt.
- **Merge-audit cuối (điều phối, 1,5 h):** trên DB Postgres rỗng `pnpm prisma migrate deploy` (đủ `20261227*` và `20261228*`) ⟹ `pnpm prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema --exit-code` (theo `create-migration`) ⟹ `gh workflow run ci.yml --ref dev` xanh ⟹ `seed:reset` dev ⟹ đo bảng SPEC §10.7.

## Điểm hợp đồng giữa lane

| Mã   | Bên cấp ⟹ bên dùng | Nội dung                                                                                                                                                                                                                                    | Cách làm song song                                                                                         |
| ---- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| HĐ-1 | TV-A ⟹ TV-C        | `usage/public/usage-evidence.types.ts`: `export type RowMeaning = 'EVENT_LOG' \| 'LAST_ACTIVITY' \| 'ACTIVE_DATES' \| 'ACTIVE_IN_WINDOW' \| 'MEMBER_LIST'`; `EvidenceSource.rowMeaning: RowMeaning \| null` (null cho `COLLECTOR`)          | TV-A push A6 sớm (C-A1); TV-C làm C6 **sau** TV-A merge (không tự rebase lên nhánh TV-A)                   |
| HĐ-2 | TV-A ⟹ TV-S        | Template `{columns.activityAmount, activityThreshold}`, form `rosterImportId`, `NOT_RESPONSIBLE`                                                                                                                                            | TV-S viết fixture + step (S5) với spec thuần; chạy thật sau TV-A merge                                     |
| HĐ-3 | TV-B, TV-C, L1a    | `notifications.types.ts`, `inbox/inbox.policy.ts`, `inbox/notification-target.policy.ts`, `notification-text/notification-texts-licensing.types.ts` (TV-C, TV-B `MACHINE_ACCOUNT_FLAG_SET`), `notification-texts-ops.types.ts` (TV-B hồ sơ) | **thêm cuối** danh sách; rebase giữ cả hai                                                                 |
| HĐ-4 | TV-B, TV-S, L5B    | `src/modules/audit/action-catalog/audit-action-catalog-core.types.ts`                                                                                                                                                                       | thêm cuối                                                                                                  |
| HĐ-5 | TV-A ⟹ TV-B        | `src/modules/usage/usage.module.ts` thuộc TV-B; TV-A chỉ được **một dòng provider thêm cuối** nếu thật cần                                                                                                                                  | thêm dòng                                                                                                  |
| HĐ-6 | TV-S, L1b, L5B     | `test/gates/module-graph.gate-spec.ts` (`UsageLocalSeedFacadeModule`, `DevicesLocalSeedFacadeModule`, `src/cli/seed/seed-graph.module.ts`)                                                                                                  | thêm cuối                                                                                                  |
| HĐ-7 | TV-S, L5B          | `src/cli/seed/{seed.command,seed-run,demo-run.types,seed-steps}.ts`, `shared-demo-v5/README.md`                                                                                                                                             | TV-S chỉ **thêm**: trường tùy chọn cuối `DemoRunInput`, bước mới cuối nhóm, mục README mới; rebase sau L5B |
| HĐ-8 | TV-A, TV-B         | `test/support/openapi-example-route-codes-usage.ts` (TV-A sở hữu), TV-B thêm dòng `OWN_DISCREPANCY` cuối; `openapi-example-manifest-*` thêm cuối                                                                                            | thêm dòng                                                                                                  |
| HĐ-9 | mọi lane           | `openapi.json`, `docs/generated/*`, `docs/architecture/module-graph.md` sinh lại sau rebase (`pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`)                                                                                  | không sửa tay                                                                                              |

**Rebase gặp xung đột** (chép PLAN hóa đơn kỳ 1.3 PR-3): (1) `openapi.json` ⟹ `git checkout origin/dev -- openapi.json`, `git rebase --continue`; sau rebase `pnpm openapi:export` rồi commit. File sinh khác (`docs/generated/*`, `module-graph.md`) làm tương tự với lệnh sinh tương ứng.
(2) File _thêm dòng cuối_ (HĐ-3…HĐ-8, `usage.module.ts`, `operating-parameters/parameter-definitions.policy.ts`, `docs/rules/operational-commands.md`) ⟹ **giữ cả hai** khối dòng, không sửa dòng của bên kia.
(3) Xung đột khác ⟹ `git rebase --abort`, ghi `WAITING <lane> for conflict <file>` vào `PROGRESS-<lane>.md` và báo điều phối. Coder không tự rebase lên nhánh lane khác hay nhánh gói hóa đơn kỳ.

## File sở hữu (không lane nào sửa file của lane khác, trừ trình tự ở HĐ)

| Lane | Sửa / tạo (mỗi `.ts` kèm spec cạnh file)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TV-A | `prisma/models/usage.prisma`, `prisma/migrations/20261228000000_tv_usage_window_enum/`, `…20261228000100_tv_usage_window_roster/`; `src/modules/usage/vendor-source/**`, `src/modules/usage/vendor-import/**` (gồm `confirmation/vendor-import-people.service.ts`, `confirmation/vendor-import-people.policy.ts` mới), `src/modules/usage/usage-evidence/**`, `src/modules/usage/usage-overview/**`, `src/modules/usage/public/usage-evidence.types.ts`; `test/integration/usage/{vendor-source-http,vendor-import-preview,vendor-import-confirm,usage-evidence,usage-employee-software,usage-overview}.integration-spec.ts` (thêm `describe`), `test/integration/usage/chatgpt-active-window.integration-spec.ts` (mới), `test/integration/optimization/ghost-seat-active-window.integration-spec.ts` (mới); `test/support/openapi-example-route-codes-usage.ts`; `src/modules/usage/README.md` (mục vendor)                                                                                                                                                                                                                                          |
| TV-B | `src/modules/usage/vendor-account-review/**`, `src/modules/usage/vendor-account-review-queue/**`, `src/modules/licensing/machine-account/**`, `src/modules/usage/collector-retention/**` (mới), `src/modules/usage/public/usage-setup.api.ts` (mới), `src/modules/usage/usage.module.ts`, `src/modules/onboarding/**`, `scripts/arch/tiers.cjs`, `docs/rules/module-structure.md` (một dòng), `docs/architecture/module-graph.md` (sinh), notification (HĐ-3: 2 mã), audit core (HĐ-4: 1 mục), `test/integration/usage/vendor-account-review*.integration-spec.ts` (thêm ca), `test/integration/usage/collector-retention.integration-spec.ts` (mới), `test/integration/onboarding/*` (thêm ca), `src/modules/{onboarding,licensing}/README.md` (một dòng mỗi file)                                                                                                                                                                                                                                                                                                                                                                                    |
| TV-C | `prisma/models/optimization.prisma`, `prisma/migrations/20261228000200_tv_ghost_seat_leave_pause/`; `src/modules/optimization/decision/{decision-leave.service,decision-follow-up.service,decision.service,decision.http-errors,decision-reclaim.service,decision-reclaim.policy}.ts`, `src/modules/optimization/ghost-seat/{ghost-seat.repo,ghost-seat.types}.ts`, `src/modules/optimization/board/board-reclaim.service.ts`, `src/modules/optimization/usage-rules/{usage-gates.policy,usage-rules-seat.service}.ts`, `src/modules/licensing/provisioning/revocation-due/**` (mới), `src/modules/licensing/licensing.module.ts` (một dòng provider + job, thêm cuối), `src/modules/operating-parameters/parameter-definitions.policy.ts` (+ spec đếm tham số nếu có), notification (HĐ-3: 1 mã), `test/integration/optimization/{ghost-seat-leave-pause,ghost-seat-revocation-due}.integration-spec.ts` (mới), `src/modules/optimization/README.md`                                                                                                                                                                                                  |
| TV-S | `src/cli/seed/seed-graph.module.ts` (mới), `src/cli/seed/{seed.command,seed-run,demo-run.types,seed-steps}.ts` (HĐ-7), `src/cli/seed/fixture/{demo-fixture.types,demo-device-fixture.types}.ts`, `src/cli/seed/fixture/shared-demo-v5/{catalog,seats,devices,usage,personnel-facts,organization}.ts` (chỉ phần MF-5), `src/cli/seed/steps/{devices,collector,usage,vendor-files,personnel}.steps.ts` + `steps/machine-account.steps.ts` (mới), `src/modules/usage/{usage-local-seed-facade.module.ts, public/local-demo-allowlist.api.ts, allowlist/local-demo/allowlist-backdate.repo.ts}` (mới), `src/modules/devices/{devices-local-seed-facade.module.ts, public/local-demo-collector.api.ts, registry/local-demo/collector-backdate.repo.ts}` (mới), audit core (HĐ-4: 3 mục), `test/gates/module-graph.gate-spec.ts` (HĐ-6), `docs/rules/operational-commands.md` (D-48, thêm cuối), `src/modules/{usage,devices}/README.md` (một dòng), `src/cli/seed/fixture/shared-demo-v5/README.md` (§8, §9, §11 phần MF-5), `docs/reviews/redesign/w8-2026-12-01/SEED-TABLE.md` (§3.10, §3.11), `docs/reviews/packages/tool-vendor-2026-12-02/v2/SEED-RUN.md` (mới) |
| TV-T | `Tool-SEP`: `ai_collector/{report_html,report,claude_accounts,__main__,usage_retention,claude_enterprise}.py`, `tests/test_report_html.py`, `tests/test_usage_retention.py`, `tests/test_main_desktop.py` (mới nếu chưa có), `USER_GUIDE_VI.md`, `README.md`, `QUICKSTART-TEST.md`, `WINDOWS-APP-VI.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## LUẬT CỨNG (mọi lane — dán vào đầu prompt coder; chép PLAN hóa đơn kỳ 1.3)

1. Chỉ làm đúng SPEC 2.1 phần của lane. Phải đổi hành vi ngoài SPEC ⟹ **không** làm, ghi `D-n` vào `docs/reviews/packages/tool-vendor-2026-12-02/v2/PROGRESS-<lane>.md`.
2. Refactor/tách file giữ **mọi** kiểm tra cũ (quyền, khóa, mã lỗi, audit, thứ tự khóa).
3. Mỗi file `.ts` sửa/tạo có spec cạnh file; test lỗi **assert mã lỗi** (và `details.reason`/`details.fields` khi SPEC nêu).
4. Không nới test, gate, manifest, `eslint-suppressions.json`, coverage; không `skip`/`only`. Thêm mục cho route/mã/facade **mới** theo task (allowlist `module-graph`, `openapi-example-*`) là **bắt buộc**; cấm bỏ kiểm, thêm ngoại lệ, suppress, hạ ngưỡng. Spec cũ đổi kỳ vọng chỉ khi SPEC đổi luật (ghi D-n kèm tên test).
5. Chỉ kiểm nhanh theo `.claude/skills/be-quick-check` (typecheck, lint, arch, rules, gates, openapi drift, jest từng file). **Không** `pnpm check`/full/integration trên máy; full CI trên GitHub **sau commit cuối**: `gh workflow run ci.yml --ref <nhánh>`. Không tuyên bố full suite xanh. (Ngoại lệ có chủ ý: TV-S S6 chạy **seed thật** trên DB Docker tạm.)
6. Push **nhánh của lane**; **không** PR, **không** push `dev`/`main`, không merge lane khác; rebase lên `origin/dev` khi điều phối báo.
7. Commit message tiếng Anh, không ghi tên AI/attribution.
8. Chạy không người: chỗ mơ hồ ⟹ phương án **an toàn nhất**, ghi `OVERNIGHT-DECISIONS-<lane>.md` (cùng thư mục `v2/`).
9. Không `git stash` qua worktree; mỗi lane một worktree. Tắt tiến trình theo **PID**. Được chép `.env` của repo BE chính vào worktree — **không** mở/in nội dung, **không** commit (kiểm `git check-ignore .env` trước khi commit).
10. Không sửa tay `openapi.json`, `dist/`, `src/generated/`, `pnpm-lock.yaml`, `docs/generated/*`, `docs/architecture/module-graph.md`; không thêm dependency.
11. Migration chỉ bằng `pnpm db:migrate:dev --name …` theo `create-migration` trên DB local loopback; **cấm** `prisma migrate reset`, `prisma db push`, hay trỏ vào DB không phải Docker local của chính coder; nghi DB không phải local ⟹ dừng.

## Checkpoint

| Mã      | Khi                                 | Kiểm                                                                                                                                   |
| ------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| C-A1    | TV-A xong A1–A6 (~9,5 h)            | push; điều phối đối chiếu HĐ-1 (`EvidenceSource.rowMeaning`) và báo TV-C                                                               |
| C-A2    | TV-A xong A10                       | be-quick-check + CI xanh ⟹ sẵn merge (sau L1a hoặc sau L5B)                                                                            |
| C-B     | TV-B xong B6                        | CI xanh; `pnpm arch:check` xanh với cạnh mới ⟹ sẵn merge                                                                               |
| C-C1    | TV-C xong C1–C5                     | CI xanh (trừ C6)                                                                                                                       |
| C-C2    | TV-A đã merge ⟹ TV-C rebase, C6 Q-7 | CI xanh ⟹ merge TV-C                                                                                                                   |
| C-S1    | TV-S xong S1–S4 (~10 h)             | spec seed xanh; vòng thử `--confirm-reset` trên DB tạm cho phần không cần TV-A                                                         |
| C-final | TV-S S6 sau mọi lane merge + L5B    | `seed:local --confirm-reset` + `--continue` exit 2 (D0 và D0+1); bảng SPEC §10.7 ghi `SEED-RUN.md`; CI xanh ⟹ merge TV-S ⟹ merge-audit |

---

## TV-A — ChatGPT + nhập file (`feat/tv-chatgpt-window`, 15,25 h, Bảo)

### Task A1: Migration + model (S, 1,5 h)

**Files:** `prisma/models/usage.prisma`; `prisma/migrations/20261228000000_tv_usage_window_enum/migration.sql`, `20261228000100_tv_usage_window_roster/migration.sql`.

- [ ] `pnpm db:migrate:dev --name tv_usage_window_enum` chỉ `ALTER TYPE "UsageActivityBasis" ADD VALUE 'ACTIVE_IN_WINDOW'`.
- [ ] `tv_usage_window_roster`: `usage_activity_days.window_from date null` + CHECK `usage_activity_days_window_check` (SPEC §3.2); `usage_imports.roster_import_id uuid null` FK `usage_imports(id) ON DELETE RESTRICT`.
- [ ] Verify: `pnpm prisma:validate && pnpm prisma:generate && pnpm typecheck`; drift sạch theo `create-migration`.
- [ ] Commit `feat(usage): window and roster columns for active-in-window sources (tool-vendor A1)`.

### Task A2: Template `activityAmount`, `rowMeaning`, luật nguồn, khóa (S, 1,5 h)

**Files:** `usage/vendor-source/{vendor-source.types,vendor-source-template.json,vendor-source.policy,vendor-source.service,vendor-source.dto}.ts` (+ `vendor-source.policy.spec.ts`).

**Interfaces — Produces:** `rowMeaningOf(shape: ReportShape, template: SourceTemplate, capabilities: Capabilities): RowMeaning`; `canConcludeAbsence(direction, capabilities, rowMeaning): boolean`.

- [ ] Test: `rowMeaningOf` đủ 5 giá trị; `judgeTemplate` ⟹ `TEMPLATE_INVALID` `reason ACTIVE_IN_WINDOW_SHAPE` (có `activityAmount` + `date`), `TEMPLATE_CAPABILITY_MISMATCH` (`activityThreshold` không `activityAmount`); Leaderboard P&N tạo được; `limitationOf` đúng hai câu SPEC 2.0 §4.2; `detectableGroups` P-O `[]`, P&N 4.
- [ ] Test service: PATCH đổi `rowMeaning` sau import `COMPLETED` ⟹ `IN_USE` `details.fields` = `['template']`; đổi `evidenceDirection` nguồn `ACTIVE_IN_WINDOW` có import ⟹ `['evidenceDirection']`; đổi tên cột identifier ⟹ OK.
- [ ] Implement; verify `pnpm jest src/modules/usage/vendor-source`; commit.

### Task A3: Đọc file `ACTIVE_IN_WINDOW` (S, 1,5 h)

**Files:** `usage/vendor-import/parse/{csv-report,json-report,vendor-import-parse,coverage-window}.policy.ts`, `parse/vendor-import-parse.types.ts`, `vendor-import.types.ts`, `vendor-import-row-cells.json.ts` (+ spec).

- [ ] Test (header thật Leaderboard SPEC §10.3): `Tokens = '120'` ⟹ ngày `{date: to, eventClass: 'VALUE', basis: 'ACTIVE_IN_WINDOW', windowFrom: from}`; `'0'`/rỗng ⟹ `[]` và không `AUTH_ONLY`; `'1,840,000'` ⟹ lỗi dòng `AMOUNT_INVALID`; ngưỡng 100 với `Tokens = 100` ⟹ `[]`; thiếu cột ⟹ `FILE_MISSING_COLUMNS` `{missing: ['Tokens']}`; không khoảng ⟹ `WINDOW_REQUIRED`; JSON ⟹ `REPORT_INVALID` `{reason: 'CSV_ONLY_SOURCE'}`; Members BOM + CRLF vẫn `AUTH_ONLY` ở `window.to`. Spec parse cũ xanh không đổi kỳ vọng.
- [ ] Implement; `pnpm jest src/modules/usage/vendor-import/parse`; commit.

### Task A4: Lưu cửa sổ, supersede, `NO_ASSIGNMENT` theo khoảng (S, 1,5 h)

**Files:** `vendor-import/vendor-import.repo.ts`, `confirmation/vendor-import-write.service.ts`, `confirmation/vendor-import-people.service.ts`; integration `vendor-import-confirm.integration-spec.ts` (`describe('active in window')`).

- [ ] Test: nhập lại cùng khoảng ⟹ cũ bị thay; chứa trọn ⟹ thay; chồng một phần ⟹ giữ cả hai; người không ghế có dòng ⟹ hồ sơ `first = windowFrom`, `last = to`; quyền chồng khoảng ⟹ 0.
- [ ] Implement (`supersede` thêm `AND basis <> 'ACTIVE_IN_WINDOW'`; `supersedeWindows` mới); commit.

### Task A5: Ghép roster R1–R4 (S, 1,5 h)

**Files:** `vendor-import/{vendor-import.dto,vendor-import.controller,vendor-import.errors,vendor-import.http-errors,vendor-import.repo}.ts`, `preview/vendor-import-preview.service.ts`, `confirmation/vendor-import-confirmation.{policy,service}.ts` (+ `vendor-import-confirmation.policy.spec.ts`).

**Interfaces — Produces:** `judgeRoster(input: { sourceNeedsRoster: boolean; roster: { status: string; sourceRowMeaning: RowMeaning; sourceRetired: boolean; applicationId: string; coverageTo: BusinessDate } | null; rosterImportIdGiven: boolean; applicationId: string; coverageTo: BusinessDate }): { code: 'ROSTER_REQUIRED' | 'ROSTER_NOT_ALLOWED' | 'ROSTER_INVALID'; reason?: 'NOT_A_ROSTER' | 'OTHER_APPLICATION' | 'NOT_COMPLETED' | 'DATE_MISMATCH' } | null`.

- [ ] Test: R1…R4 đúng `code`/`reason` (bảng SPEC §3.2); kiểm cả preview lẫn confirm; roster bị hủy giữa chừng ⟹ confirm 422 `ROSTER_INVALID` `NOT_COMPLETED`; view import có `rosterImportId`.
- [ ] Implement; commit.

### Task A6: Bằng chứng P&N cửa sổ, Members không phải đăng nhập, `rowMeaning` trên nguồn (M, 2 h) — push sớm (C-A1)

**Files:** `usage/usage-evidence/{usage-evidence.policy,usage-evidence.service,usage-evidence.repo}.ts` (+ spec), `usage/public/usage-evidence.types.ts` (HĐ-1); integration `usage-evidence.integration-spec.ts`, `test/integration/optimization/ghost-seat-active-window.integration-spec.ts` (mới).

- [ ] Test: AC-A3, AC-A4 (SPEC §14); `evidenceFor` vẫn chứa `window.to`; `EvidenceSource.rowMeaning` = `'ACTIVE_IN_WINDOW'` cho Leaderboard, `null` cho collector; `AUTH_ONLY` của `MEMBER_LIST` không vào `lastAuthOnlyDate`.
- [ ] Implement; push; commit.

### Task A7: Màn theo ngày bỏ ngày cửa sổ (S, 1,25 h)

**Files:** `usage/usage-overview/{usage-employee.repo,usage-overview.repo,usage-employee-view.service,usage-employee.dto}.ts` (+ `usage-employee-view.service.spec.ts`).

**Interfaces:** `lastWindowOf(windows: {from: BusinessDate; to: BusinessDate}[], lastActiveDate: BusinessDate | null): {from; to} | null` — `to` lớn nhất, trùng `to` chọn `from` lớn nhất, null khi có ngày thật ≥ `to`.

- [ ] Test AC-A6 + `activeWindows ≤ 20` khử trùng; implement; commit.

### Task A8: Thành viên không ghế ⟹ `NO_ASSIGNMENT` (I-2) (S, 2 h)

**Files:** `confirmation/vendor-import-people.service.ts` (vùng `:135-196`), `confirmation/vendor-import-people.policy.ts` (mới, + spec); integration `vendor-import-confirm.integration-spec.ts` (`describe('member without seat')`).

**Interfaces:** `memberFindingOf(input: { capMemberList: boolean; windowTo: BusinessDate; matchedBy: EvidenceMatchMethod; coveredOnWindowTo: boolean }): { vendorValue: string } | null` — trả `Member on dd/MM/yyyy` khi roster, khớp không phải bí danh, không quyền phủ `windowTo`.

- [ ] Test AC-B1 (giá trị `'Member on 03/12/2026'`); bí danh ⟹ null; nhập lại ⟹ vẫn một hồ sơ.
- [ ] Implement; commit.

### Task A9: Chỉ IT phụ trách ứng dụng (S, 1,5 h)

**Files:** `vendor-source/{vendor-source.service,vendor-source.errors,vendor-source.http-errors,vendor-source.controller}.ts`, `vendor-import/{vendor-import.service,vendor-import.errors,vendor-import.http-errors,vendor-import.controller}.ts`, `confirmation/vendor-import-confirmation.service.ts` (+ spec).

**Interfaces:** `assertResponsible(applicationId: string, actor: AuthenticatedPrincipal, tx?): Promise<void>` (mỗi capability một bản trong service riêng, đọc `CatalogApi.getApplicationResponsibleItAdminId` + `IdentityAccessApi.findUsableItAdminEmployeeIds`) ném `UsageSourceRefusedError('NOT_RESPONSIBLE', { responsibleEmployeeId })` / `UsageImportRefusedError` tương ứng.

- [ ] Test AC-N1 (403 hai mã, `details.responsibleEmployeeId`; ứng dụng không IT dùng được ⟹ `null`). Route đọc không đổi.
- [ ] Implement; cập nhật spec integration hiện có dùng IT không phụ trách (ghi D-n kèm tên test nếu phải đổi người gọi); commit.

### Task A10: OpenAPI + ví dụ + CI (S, 1 h)

- [ ] `pnpm openapi:export`; `test/support/openapi-example-route-codes-usage.ts` thêm mã mới; `git diff --stat openapi.json` chỉ các operation SPEC §14.1 phần A/N.
- [ ] be-quick-check; push; `gh workflow run ci.yml --ref feat/tv-chatgpt-window`. (C-A2)

---

## TV-B — Kiểm soát + dữ liệu + checklist (`feat/tv-control-retention`, 10,5 h, Owner/Neon 1)

### Task B1: Không tự quyết hồ sơ về mình (S, 1,5 h)

**Files:** `usage/vendor-account-review/{vendor-account-decision.service,out-of-process-case-closure.service,vendor-account-review.errors}.ts`, `vendor-account-review-queue/vendor-account-review.http-errors.ts` (+ spec).

- [ ] Test AC-B2: `decide` với `actor.employeeId === discrepancy.employeeId` ⟹ `VendorAccountReviewRefusedError('OWN_DISCREPANCY')` ⟹ HTTP 403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`, không ghi, không audit; closure cùng luật; IT khác ⟹ OK.
- [ ] Implement (kiểm sau `lockOpen`, trước `openCase`); commit.

### Task B2: Báo Super Admin khi hồ sơ về IT Admin (S, 1,5 h)

**Files:** `vendor-account-review/{vendor-account-intake.service,vendor-account-review-notifier.service}.ts` (+ spec); HĐ-3 (mã `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN`, params `discrepancyId, employeeId, applicationId, source`, đích danh sách hồ sơ, chữ trong `notification-texts-ops.types.ts`).

**Interfaces:** `VendorAccountReviewNotifier.aboutItAdmin(tx, rows: { discrepancyId: string; employeeId: string; applicationId: string | null; source: VendorAccountSource }[]): Promise<number>`.

- [ ] Test AC-B3 (mở, mở lại, người thường ⟹ 0; không Super Admin dùng được ⟹ 0).
- [ ] Implement; commit.

### Task B3: Super Admin xem hàng (S, 0,5 h)

**Files:** `vendor-account-review-queue/{vendor-account-discrepancies.controller,out-of-process-cases.controller}.ts` (+ http spec nếu có).

- [ ] Test AC-B4 (`GET` 200 với `SUPER_ADMIN`; `POST …/decision` 403). Implement `@RequireRoles(..., 'SUPER_ADMIN')` chỉ ở route `GET`; commit.

### Task B4: Cờ tài khoản máy báo Super Admin (S, 1 h)

**Files:** `licensing/machine-account/machine-account.service.ts` (+ spec); HĐ-3 (mã `MACHINE_ACCOUNT_FLAG_SET`, params `assignmentId, employeeId, planId, byEmployeeId`, chữ `notification-texts-licensing.types.ts`).

- [ ] Test AC-B5; implement trong cùng giao dịch với audit hiện có; commit.

### Task B5: C-2 xóa dữ liệu collector quá 6 tháng (M, 3,5 h)

**Files:** `usage/collector-retention/{collector-retention.policy,collector-retention.repo,collector-retention.service,collector-retention.job}.ts` (+ spec), `usage/usage.module.ts`, HĐ-4 (`COLLECTOR_DATA.PURGED`), `test/integration/usage/collector-retention.integration-spec.ts`, `usage/README.md` (một dòng).

**Interfaces:** `collectorCutoff(today: BusinessDate): BusinessDate` (today − `LOOK_BACK_MONTHS` tháng, ngày không tồn tại ⟹ ngày cuối tháng); `CollectorRetentionService.purge(now): Promise<{ aiUsageDays: number; toolStatusSnapshots: number; intakeRejections: number }>`.

- [ ] Test AC-F1 (31/08 ⟹ 28/02; đúng mốc giữ; cascade cửa sổ; audit một dòng; lần 2 cùng ngày 0).
- [ ] Implement (mẫu `vendor-account-evidence-retention.job.ts:6-20`); commit.

### Task B6: #11a checklist bước 5 + cạnh tầng (S, 2,5 h)

**Files:** `usage/public/usage-setup.api.ts` (mới), `usage/usage.module.ts` (export), `onboarding/{onboarding.service,onboarding.module,onboarding.controller}.ts` (+ spec), `scripts/arch/tiers.cjs`, `docs/rules/module-structure.md`, `docs/architecture/module-graph.md` (sinh), `onboarding/README.md`.

**Interfaces:** `UsageSetupApi.hasUsage(tx?: DbTx): Promise<boolean>`.

- [ ] Test AC-E1 (3 nhánh); `pnpm arch:check` xanh; OpenAPI bước 5 `DONE|INCOMPLETE`, `NO_USAGE_YET`.
- [ ] `pnpm openapi:export && pnpm arch:graph`; be-quick-check; push; CI. (C-B)

---

## TV-C — Luật MF-5 (`feat/tv-mf5-rules`, 12 h, Owner/Neon 2)

### Task C1: Migration tạm dừng do nghỉ dài (S, 0,75 h)

**Files:** `prisma/models/optimization.prisma`, `prisma/migrations/20261228000200_tv_ghost_seat_leave_pause/`, `ghost-seat/{ghost-seat.repo,ghost-seat.types}.ts`.

- [ ] `pnpm db:migrate:dev --name tv_ghost_seat_leave_pause`: cột `paused_for_leave`, thay CHECK như SPEC §6.2; model + repo field `pausedForLeave`. Verify validate/generate/typecheck; commit.

### Task C2: `DecisionLeaveService` pause/resume (M, 3 h)

**Files:** `optimization/decision/decision-leave.service.ts` (mới, + spec), `decision-follow-up.service.ts` (+ spec), `decision.service.ts` (+ spec), `decision.http-errors.ts` (chữ `PAUSED`); integration `ghost-seat-leave-pause.integration-spec.ts` (mới).

**Interfaces — Produces:** `pause(day: FollowUpDay): Promise<number>`; `pauseIfOnLeave(ids: readonly string[], today: BusinessDate, now: Date): Promise<void>`; `resume(day: FollowUpDay): Promise<number>`. **Consumes:** `PersonnelApi.getLeaveIntervals`, `GhostSeatService.transition`, `DecisionRoutingService.enterQueue`, `resumeStepOf`.

- [ ] Test AC-C1…C4 + Review Focus 3 (điều chuyển + nghỉ dài: không tạm dừng hai lần; mở lại khi cả hai hết).
- [ ] Implement; `run` và `routeNow` gọi sau cặp điều chuyển; commit.

### Task C3: Lượt luật không đóng `OUT_OF_SCOPE` vì nghỉ dài (S, 0,75 h)

**Files:** `optimization/usage-rules/usage-rules-seat.service.ts:185-197` (+ spec).

- [ ] Test: nghỉ dài ⟹ khuyến nghị cũ không đóng (còn `OPEN`/`PAUSED`); bàn giao ⟹ `CLOSED/OUT_OF_SCOPE` như cũ. Implement; commit.

### Task C4: I-3 chỉ `OPEN` chặn G3 (S, 1,25 h)

**Files:** `optimization/usage-rules/usage-gates.policy.ts:119-132` (+ `usage-gates.policy.spec.ts`).

- [ ] Test AC-B6; implement; commit.

### Task C5: #7 hạn thu hồi (S, 2 h)

**Files:** `operating-parameters/parameter-definitions.policy.ts` (+ spec), `optimization/decision/{decision-reclaim.policy,decision-reclaim.service}.ts` (+ spec), `optimization/board/board-reclaim.service.ts` (+ spec).

**Interfaces:** `revocationDueOn(notBefore: BusinessDate, workingDays: number, nonWorking: ReadonlySet<BusinessDate>): BusinessDate`.

- [ ] Test AC-D1 (03/12/2026 quyết ⟹ `notBefore` 10/12 ⟹ `dueOn` 16/12; `notBefore` thứ Bảy; ngày nghỉ giữa; N = 1); reopen ⟹ từ `max(today, notBefore)`.
- [ ] Implement `timing: { notBefore, dueOn }`; commit.

### Task C6: Q-7 (S, 0,75 h) — **sau TV-A merge** (HĐ-1, C-C2)

**Files:** `optimization/usage-rules/usage-rules-seat.service.ts` (+ spec), `test/integration/optimization/ghost-seat-active-window.integration-spec.ts` (thêm ca — file của TV-A đã merge).

- [ ] Rebase lên `origin/dev`; test AC-A7; implement `verdictOfSources(sources.filter((s) => s.rowMeaning !== 'ACTIVE_IN_WINDOW'))` cho ghế `K1`; commit.

### Task C7: Nhắc quá hạn tác vụ thu hồi MF-5 (M, 3,5 h)

**Files:** `licensing/provisioning/revocation-due/{ghost-seat-revocation-overdue.repo,ghost-seat-revocation-overdue.service,ghost-seat-revocation-overdue.job,revocation-overdue-recipient.policy}.ts` (+ spec), `licensing/licensing.module.ts` (thêm cuối), HĐ-3 (mã `GHOST_SEAT_REVOCATION_OVERDUE`, params `taskId, assignmentId, employeeId, applicationId, dueOn`, đích danh sách tác vụ thu hồi, chữ `notification-texts-licensing.types.ts`); integration `ghost-seat-revocation-due.integration-spec.ts`.

**Interfaces:** `overdueRecipientsOf(input: { claimerEmployeeId: string | null; responsibleEmployeeId: string | null; usableItAdmins: ReadonlySet<string> }): string[]`; `GhostSeatRevocationOverdueService.noticeOverdue(now?: Date): Promise<number>`.

- [ ] Test AC-D2 (3 nhánh người nhận, cuối tuần 0, chạy lại cùng ngày 0, nguồn `TRANSFER` 0).
- [ ] Implement; `pnpm openapi:export` (mô tả 409); be-quick-check; push; CI (C-C1).

---

## TV-S — Seed (`feat/tv-seed`, 17,5 h, Owner/Neon 3)

### Task S1: Facade seed + module gốc (M, 3 h)

**Files:** các file mới ở bảng sở hữu (usage/devices facade, `seed-graph.module.ts`), `seed.command.ts`, `demo-run.types.ts` (trường `allowlistSeed?`, `collectorSeed?` cuối), audit (HĐ-4), gate (HĐ-6), `docs/rules/operational-commands.md`.

**Interfaces:** `LocalDemoAllowlistApi.publishAsOf(organizationId: string, entries: { tool: AiToolKey; applicationId: string }[], publishedAt: Date, byEmployeeId: string, reason: string): Promise<'PUBLISHED' | 'PRESENT'>` (ném khi `publishedAt` ≤ bản trước hoặc > now, hoặc danh sách khác bản mới nhất có cùng ngày); `LocalDemoCollectorApi.backdateCollectionStart(registrationId: string, from: Date): Promise<boolean>`; `.setLastAccepted(credentialId: string, at: Date): Promise<boolean>`.

- [ ] Test unit mỗi facade (không ghi khi đã đúng; từ chối tương lai; chỉ dời sớm hơn); gate `module-graph` + `operational-commands` xanh; `pnpm arch:check` (dừng nếu đỏ — SPEC §17).
- [ ] Implement; commit.

### Task S2: Bẫy TC-2 + người nhập file (M, 3 h)

**Files:** `fixture/shared-demo-v5/{seats,usage,organization}.ts` (phần MF-5), `steps/machine-account.steps.ts` (mới, ITA1 gọi `POST /license-assignments/{id}/machine-account` cho ghế Jira ITA2), `steps/personnel.steps.ts` (sự kiện nghỉ dài T2), `steps/vendor-files.ts` (dòng Jira ITA2 D0−100, M365 T2 D0−100, Figma T3 `Signed in`), `seed-steps.ts` (HĐ-7), spec fixture/step.

- [ ] Test fixture: T1–T3 đúng SPEC §10.2; `importer` mỗi nguồn = IT phụ trách ứng dụng; người T2/T3 không thuộc ENG và không đụng ca G có sẵn.
- [ ] Implement; commit.

### Task S3: Danh mục `claude`/`antigravity`, 6 máy, thông báo (S, 2 h)

**Files:** `fixture/shared-demo-v5/{catalog,devices}.ts`, `fixture/demo-device-fixture.types.ts` (`tools` nhận `'ANTIGRAVITY_CLI'`, `handedOverDaysAgo?`, `history?`), spec `shared-demo-v5-{catalog,devices,notices}.spec.ts`.

- [ ] Test: hai ứng dụng K1 không thuê bao, không ghế; bỏ `unlistedTools`; 6 máy §10.5; thông báo §10.6 nguyên văn, không `[W8]`. Implement; commit.

### Task S4: Allowlist as-of + lịch sử collector (M, 3 h)

**Files:** `steps/devices.steps.ts` (allowlist qua `publishAsOf(D0−31 07:00)`, `handedOverOn`, backdate), `steps/collector.steps.ts` (viết lại 5 lượt, STALE), spec step.

**Interfaces:** `runsOf(machine, today): Run[]`, `dayValue(machine, tool, date): { coverage; responses; totalTokens }` (thuần theo `seed-calendar`).

- [ ] Test: 5 lượt (STALE 2), lô ≤ 7 ngày, D0 `PARTIAL`, ≤ 20 request/máy, `present` theo số ngày; body đúng dạng `be_batch.py:82-85`.
- [ ] Implement; vòng thử `--confirm-reset` trên DB tạm (C-S1); commit.

### Task S5: ChatGPT 4 khoảng (M, 3 h) — viết ngay, chạy thật sau TV-A merge (HĐ-2)

**Files:** `fixture/shared-demo-v5/{catalog,seats,usage}.ts` (ghế FIN1/DES1, hai nguồn, bỏ dòng roster không ghế theo §10.4), `fixture/demo-fixture.types.ts` (`DemoUsageSource.imports?`, `rosterOf?`), `steps/vendor-files.ts` (profile `CHATGPT_LEADERBOARD`), `steps/usage.steps.ts` (nhiều import/nguồn, khóa `…-USAGE-IMPORT-<KEY>-<n>`, `rosterImportId`), spec.

- [ ] Test: header đúng từng chữ; 4 Members + 4 Leaderboard ghép đúng; bảng Tokens SPEC §10.3; không định danh lạ; `present` khi đủ 8 import.
- [ ] Sau TV-A merge: rebase, chạy thật phần ChatGPT; commit.

### Task S6: Vòng seed thật + đo + tài liệu (M, 3,5 h) — sau mọi lane BE + L5B merge

**Files:** `fixture/shared-demo-v5/README.md`, `SEED-TABLE.md` §3.10/§3.11, `v2/SEED-RUN.md`.

- [ ] DB Docker tạm (project/cổng riêng): seed `dev` trước gói (đo "trước") rồi seed nhánh (đo "sau") cùng ngày; `--continue` exit 2; đổi đồng hồ D0+1 ⟹ exit 2.
- [ ] Đo bằng API: bảng SPEC §10.7, AC-G1…G4; lệch ⟹ sửa fixture (không sửa luật), ghi `OVERNIGHT-DECISIONS-tv-seed.md`.
- [ ] be-quick-check; push; CI (C-final).

---

## TV-T — Tool (`Tool-SEP` `feat/tool-privacy-light`, 5 h, Phú review)

### Task T1: Che email trong HTML (S, 2 h)

**Files:** `ai_collector/{report_html,report,claude_accounts,__main__}.py`, `tests/test_report_html.py`.

**Interfaces:** `mask_email(value: str) -> str` (`'a***@domain'`); cờ CLI `--show-full-email` (mặc định tắt).

- [ ] Test: HTML mặc định không chứa email đầy đủ của 3 công cụ; có dòng "Chỉ trên máy này, không gửi lên hệ thống"; cờ bật ⟹ đầy đủ. Implement; commit.

### Task T2: Dọn kho công cụ bỏ chọn (S, 0,5 h)

**Files:** `ai_collector/usage_retention.py`, `tests/test_usage_retention.py`.

- [ ] Test: bỏ chọn Claude ⟹ bản ghi Claude > 30 ngày vẫn bị xóa. Implement; commit.

### Task T3: Gỡ Claude Enterprise Analytics khỏi desktop (S, 0,5 h)

**Files:** `ai_collector/{claude_enterprise,__main__,report_html}.py`, test liên quan.

- [ ] Test: chạy dạng frozen ⟹ không gọi API Admin, không khối Enterprise. Implement; commit.

### Task T4: Sửa tài liệu + review (S, 2 h)

**Files:** `USER_GUIDE_VI.md`, `README.md`, `QUICKSTART-TEST.md`, `WINDOWS-APP-VI.md`.

- [ ] Sửa theo SPEC §11; `python -m unittest discover -s tests -v` xanh; push nhánh; Phú review.

---

## Điều phối (4,5 h)

- [ ] **D1** (1,5 h, sau TV-A/TV-B/TV-C merge): tài liệu FE SPEC §14.1 — commit Docs `main`.
- [ ] **D2** (1,5 h): QĐ mới + BRD + sơ đồ + US theo SPEC §14.2 (skill `docs-sync-check`), Owner đánh số QĐ.
- [ ] **D3** (1,5 h): merge-audit (bảng "Thứ tự merge").

## Self-review (đã chạy)

- **Phủ SPEC:** §3 ⟹ A1–A7, C6; §4.1 ⟹ A8; §4.2–4.5 ⟹ B1–B4; §4.6 ⟹ B1 (mô tả) + D1; §4.7 ⟹ C4; §5 ⟹ A9; §6 ⟹ C1–C3; §7 ⟹ C5, C7; §8 ⟹ B6; §9 ⟹ B5; §10 ⟹ S1–S6; §11 ⟹ T1–T4; §14.1–14.2 ⟹ D1, D2.
- **Tên nhất quán:** `RowMeaning`, `EvidenceSource.rowMeaning`, `judgeRoster`, `memberFindingOf`, `revocationDueOn`, `overdueRecipientsOf`, `UsageSetupApi.hasUsage`, `LocalDemoAllowlistApi.publishAsOf`, `LocalDemoCollectorApi.*` dùng giống nhau ở SPEC và PLAN.
- **File chung:** chỉ các file ở HĐ-3…HĐ-9 + `licensing.module.ts` (TV-C một dòng), `parameter-definitions.policy.ts` (TV-C) — đều thêm dòng.
- **Không chồng gói hóa đơn kỳ:** đối chiếu bảng sở hữu invoice PLAN 1.3 dòng 84-92 — không file nào trùng ngoài các file HĐ (append).
