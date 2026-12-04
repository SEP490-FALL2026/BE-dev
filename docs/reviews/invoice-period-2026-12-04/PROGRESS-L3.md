# L3 progress — invoice period money

SPEC 1.3 / PLAN 1.3 (including 1.3a migration procedure), read from coordinator absolute paths; base origin/dev a179d5670. Branch feat/invoice-period-money.

## Skill preflight

Read full files: superpowers:executing-plans (execution/decisions), superpowers:test-driven-development (RED/GREEN), agent-skills:incremental-implementation (task slices), be-quick-check (local checks), create-migration (local-only migration), superpowers:verification-before-completion (evidence), ponytail full (small complete changes), using-git-worktrees and git-workflow-and-versioning (isolation/commits), dispatching-parallel-agents (disjoint subtask ownership). No summary-only fallback.

## Pre-code findings — T3.3

Summary route: budgets.controller.ts summary -> BudgetViewService.summary(year) -> BudgetTableViewService.summary -> BudgetViewRepo.rows(year). FINANCE/SPENDING_APPROVER, year-only input, no actor/department filter. Company-wide cost centers include budgetless expense/commitment rows.

spent: BudgetViewNumbersService.totals -> CommitmentRepo.totals(includeUnattached=true) -> InvoiceRepo.spentOf. Includes invoices actual_cost_minor without allocation rows (invoice cost center, otherwise commitment cost center; service-month year otherwise commitment year), COST_CENTER invoice allocations in year, license_lot_charges in year, seat_month_charges with non-null cost center in year. Excludes pending/held/running. Shared-pool invoices are represented for departments by seat months. companySpent yearTotals includes unallocated invoices, all allocation buckets and qualifying lot charges; seatMonthsWithoutCostCenter uses null cost center charges. No department-filter branch is currently needed.

## Tasks

- T3.1 in progress: root owns history, facade, shared-pool price loading and migration.
- T3.2 delegated: billing policy/service + adjacent specs only.
- T3.3 delegated: budget table/DTO + adjacent specs only; pre-code findings recorded above before implementation.
- T3.4 delegated: reminder policy/service + adjacent specs only.

## Decisions / verification

- D-1: User explicitly requests parallel subagents. T3.2/T3.3/T3.4 are file-disjoint; root alone owns DB, Git publication and full checks. L4 remains gated on L3 CI.
- Frozen install first failed under network sandbox; authorized elevated retry passed. No dependency/lockfile changes.
- .env copied without opening/printing; git check-ignore .env returned .env.
- No local pnpm check/integration/e2e/full suite: full test only on GitHub CI.

## Verification and review checkpoint (2026-12-04 17:45 Asia/Bangkok)

- T3.1 history/service/facade: RED 5 failures (missing history methods/audit) plus facade RED 2 failures; GREEN 4 suites / 33 tests before timezone correction. Creation business-month regression RED 3 failures, then GREEN 3 suites / 33 tests after using organization calendar with the caller transaction.
- T3.1 shared-pool consumer: RED 4 failures (November 240000 instead of 200000; zero not honored; ended-year cost changed); GREEN 4 suites / 17 tests. December 240000, November 200000, zero 0 and past-year cost preserved for prescribed normal baseline.
- Migration: initial --create-only P3006 from inherited migration 20261029100800 querying absent _prisma_migrations in Prisma shadow DB. Created empty standard metadata table only in template1 of the newly owned invoice-l3-postgres container so new shadow DB inherits it. Retried --create-only, renamed 20261204103627_subscription_line_prices to 20261227000100_subscription_line_prices BEFORE apply, added the two SQL CHECKs, ran db:migrate:dev successfully (in sync), prisma:validate and prisma:generate successfully. Explicit DATABASE_URL override always targets 127.0.0.1:55433/invoice_l3. No historical migration changed. Prisma-generated migration_lock.toml comment drift restored.
- T3.2: RED 21 failures / 41 passes; GREEN 63 tests in 2 suites. Reviewer corrected W9 evidence to actual seed net/tax: Zoom expected 2400000 / variance +240000; GitHub expected 800000 / net 790500 / variance -9500; Google expected 3600000 / variance +360000. Correction RED 3 failures, GREEN service spec 23 tests. D0 December 7/15/28 unit evidence, not actual seed/deployment.
- T3.3: RED 13 new failures, GREEN 2 suites / 16 tests (including 3 old DTO checks).
- T3.4: RED 9 failures / 26 passes, GREEN 2 suites / 35 tests.
- typecheck passed before latest timezone signature correction; rerun required. Broad lint running. arch/rules/gates/OpenAPI/final per-file rerun/CI pending. No completion or CI-green claim.
- Fresh independent review: no Critical findings; no source defect found in T3.2/T3.3/T3.4. Important history conflicts below; UTC creation-month bug fixed, W9 fixture evidence fixed. Minor deferred: monthly price query reads all eligible history rows before choosing the newest; bounded by requested line ids and month, index exists, consider DISTINCT ON if real history volume requires it.

## D-n / NEED OWNER

- D-2 NEED OWNER: mandated first old-price baseline month(ledgerOpenedOn ?? createdAt) conflicts with unconditional AC-4.1 for converted legacy lines. Existing migration 20261203000100 lines 221-222 opens ledger at conversion day (or period start if later); costs still use period start and pre-ledger purchasedQuantity fallback. First edit in the opening month overwrites the old baseline, so earlier charged months change. A future successor opened at its future start can also retain an old-price baseline after an earlier new-price row and revert price when service starts. User asked to permit earliest baseline among period start, ledger/creation, and edit month; no approval assumed. Keep mandated algorithm pending answer.
- D-3 NEED OWNER: DRAFT line price PATCH currently allowed; activation can reset the line price from period price in subscription-period-lines.service.ts (outside this lane's ownership). Writing history on draft PATCH can diverge from activation's current price. Asked whether history should be ACTIVE-only (preserve existing DRAFT behavior) or coordinator should expand synchronization scope. No change to DRAFT behavior pending answer.
- D-4: Within-SPEC reminder test expectations deliberately change: 'notifies recorder and R1 IT Admin once each...' and 'deduplicates when recorder is also responsible IT admin, and falls back...' now assert only responsible IT or Super Admin per S3.3. Existing purchase guards and event keys unchanged.

Tên test cũ chính xác của D-4 (`seat-purchase-invoice-due.service.spec.ts`):

- `notifies recorder and R1 IT Admin once each (deduplicated) when invoiceDueOn < today (2026-11-28)`.
- `deduplicates when recorder is also responsible IT admin, and falls back to Super Admin when responsible is unusable`.

Đổi kỳ vọng nhận thông báo theo SPEC S3.3; thêm ca không ai dùng được và recorder đồng thời là IT phụ trách. Giữ các khẳng định eventKey, params, transaction và điều kiện quá hạn.

WAITING L3 for Owner ruling on D-2/D-3 history baseline and DRAFT synchronization since 2026-12-04 17:45 Asia/Bangkok

## Owner resolution — D-2/D-3

Owner answered both pending questions in this conversation: "Cho phép sửa baseline để giữ AC-4.1" and "Chỉ ghi lịch sử khi ACTIVE". Waiting condition resolved. Baseline is now the earliest month of period start, ledger opening (or creation in organization calendar), and current effective month. DRAFT updates keep the existing price/audit write without monthly history; activation code remains unchanged. Three new service regressions observed RED (3 failed / 21 passed) before this fix; GREEN verification in progress.

Earlier broad lint PID 41356 and final-typecheck PID 41328 were stopped by exact PID after the source changed for Owner decisions; both must rerun against final source. Other chats' processes were untouched. Earlier typecheck passed before final changes; no final quick-check claim.

- Post-Owner service spec passed 24/24 after extracting only the new price-history branch into recordChangedPrice (same file). Preserved checks: unlocked probe, period SHARE lock before line UPDATE lock, moved-subscription retry and stale mapping, responsible IT, closed line, optimistic version, existing price/minimum update, audit actor/action/resource and before/after, returned view/occupancy reads.
- Final typecheck passed before that mechanical helper extraction. Full lint then failed with Node heap OOM at ~4GB (exit134), not a source-diagnostic conclusion; raw failure retained in .l3-lint-oom.log. Verified CI quality step already uses NODE_OPTIONS=--max-old-space-size=6144. Rerunning the same full quick-check commands with this process-only heap setting, including fresh typecheck on final source; no lint rules, files or thresholds reduced.

## Code checkpoint before branch CI

- Chạy lại đầy đủ14 unit spec đã sửa/thêm trước commit:168/168 tests qua, không chạy full suite local. Danh sách lệnh/spec và kết quả7 bước cuối/CI sẽ ghi tại log ngoài worktree như dưới.
- T3.1–T3.4 code and individual unit regressions implemented. Owner D-2/D-3 applied; fresh review findings fixed through observed RED/GREEN. The only deferred review minor is the documented history-read volume shortcut.
- Fresh typecheck at heap6144 passed. Lint completed at heap6144 with six scoped errors: summary complexity16, one unnecessary test assertion, three unsafe nested Jest matcher assignments, one unbound test method. Fixed by extracting only the new cycle-spend lookup, typing test options and keeping equivalent assertions/typed mocks. Three affected specs then passed40/40; full quick check rerunning, no suppression or gate relaxation.
- T3.3 openapi:export passed; generated diff is exactly9 added lines for spendTimingDifference (schema property, description, required entry), no other API drift.
- Commit each task separately after selected unit tests; branch CI may run while the remaining local checks finish. This is a verification overlap only: no LANE DONE or L4 start until local checks and final-SHA CI meet the prompt gate.
- CI run id/job conclusions and final local commands are appended to D:/FPT/FALL2026/NOTE MD/logs-invoice-chat-C.txt after they exist, avoiding a documentation-only commit after the verified CI SHA.

Lượt lint sau commit còn2 lỗi unsafe member access tại tuple tham số của audit mock. Đã định kiểu mock bằng ReturnType/Parameters của AuditApi.record; không đổi assertion hay nghiệp vụ. Spec service24/24 qua sau sửa. Đây là commit sửa typing riêng sau4 commit task, không gộp vào task khác hoặc viết lại nhánh đã push. CI47330917531 thuộc SHA843c2b6bc được giữ làm bằng chứng của bản trước; phải dispatch CI lại cho SHA mới. Lượt orchestration cuối dùng fixed base a179d5670 cùng danh sáchspec không rỗng, tránh full Jest local sau commit.

## D-5…D-8 — sửa bằng chứng/organization theo gate, không đổi nghiệp vụ

- D-5: CI47330917531 HTTP đỏ4 ca trong test/http/budgets/budget-summary.http-spec.ts vì fixture SUMMARY thiếu field bắt buộc mới, serializer trả500. Thêm đúng spendTimingDifference:null theo T3.3; giữ nguyên200, quyền, envelope, code và toàn bộ deep-equality assertions. Bốn tên ca: BR-MF4-05 gives FINANCE the totals in the envelope; BR-MF4-05 gives SPENDING_APPROVER the totals in the envelope; returns broken-down sharedPoolLines when cycle figures exist; includes non-zero runningUncommitted deducted from remaining summary amounts. Không chạy HTTP local; cần CI xác minh lại.
- D-6 Ruling: line-month-price.ts trong PLAN thiếu role suffix mà gate bắt buộc. Đổi helper/spec sang line-month-price.policy.ts/.policy.spec.ts; cùng hàm và hợp đồng, chỉ cập nhật import, không thêm ngoại lệ. Bốn spec liên quan17/17 qua sau đổi tên.
- D-7: Giữ trần400 dòng/spec: tách19 case billingDayOf nguyên vẹn sang purchase-invoice-pool-billing-day.policy.spec.ts (main370dòng, mới51dòng;40/40 case, đủ25 expect occurrences). Tách7 case lịch sử giá sang subscription-line-price-history.service.spec.ts;17 case service cũ vẫn ởspec cạnhservice. Chỉ dựng chung fixture không assertion/hook ở test/support/subscription-line-unit-harness.ts theo quy tắc test/support. Python self-check bảo toàn số expect/it/it.each khi tách;24 case service không đổi.
- D-8: public đã đủ25 file trước khi thêm spec bắt buộc của SeatLedgerApi. Giữ seat-ledger.api.spec.ts cạnhAPI, chuyển nguyên suite subscription-line-price.policy.spec.ts hiện có vào capability subscription-line, chỉ đổi import; không chuyển production/public API, không đổi caller. Public còn25 file. Catalog4 suite35/35 qua (24 service,10 policy giá cũ,1 facade), mọi assertion cũ giữ nguyên. Không sửa gate hoặc tăng giới hạn.
- CI47331925387 thuộc16bb662af: quality/http đỏ, e2e/inband xanh; các shard còn chạy lúc ghi checkpoint. Chưa tuyên bố kết luận workflow; trạng thái cuối ghi ở log ngoài worktree.

## D-9 — generated module graph

CI47335204828 trên37ea55dfc: HTTP xanh; quality đã qua1114 unit suites/12385 tests và19 gate suites/371 tests, sau đó đỏ vì docs/generated/module-graph.md stale. Dùng đúng generator repo pnpm arch:graph (không sửa tay, không phải chạy thêm full test local); diff duy nhất là số import budgets→catalog29→30 do helper giá mới dùng type facade. Không có edge module mới hay đổi tier. Cần commit artifact cùng checkpoint này và dispatch CI cho SHA cuối mới. Toàn bộ7quick checks local bản code cuối đã qua; Jest diff chọn16file157test, chạy riêng main policy không còn khác base21test, tổng17file178test; OpenAPI export idempotent, git diff --exit-code openapi.json=0.
