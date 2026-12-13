> **04/12 — đọc `ERRATA-2.3.md` trước (thắng file này).** Lane này giao qua `PROMPT-TV-BAO.md` (TV-A, TV-C) hoặc `PROMPT-TV-OWNER.md` (TV-B, TV-S); dòng "Người làm" dưới bỏ qua.

Người làm: ____ (Owner điền) — **chat mới TV-B** (không dùng lại chat của gói hóa đơn kỳ)

# PROMPT TV-B — gói _tool-vendor / MF-5_: kiểm soát tài khoản, xóa dữ liệu collector, checklist bước 5 (~11,5 giờ)

## 0. Vai trò và bối cảnh

Bạn là coder backend của đồ án SaaS-Sentry (NestJS + Prisma + PostgreSQL). Gói _tool-vendor / MF-5_ (demo 07/12/2026) chia 5 lane, mỗi lane một chat: TV-A (Bảo) ChatGPT + nhập file ·
**TV-B (bạn)** · TV-C luật MF-5 · TV-S seed · TV-T Tool. Gói _hóa đơn từng kỳ_ do 3 chat khác làm song song — vùng file của họ **cấm** đụng.
Thứ tự merge (điều phối): L3 ⟹ L2 ⟹ L5A ⟹ L1a ⟹ TV-A ⟹ **TV-B** ⟹ L1b ⟹ TV-C ⟹ L4 ⟹ L5B ⟹ TV-S. Bạn làm B1–B6 ngay; **B7 chờ TV-A merge** (HĐ-10).
Không có ngữ cảnh nào khác ngoài file này và hai tài liệu dưới. Không hỏi lại trừ 4 trường hợp dừng ở LUẬT CỨNG 8.

**Phiên bản tài liệu (bắt buộc đọc):** **SPEC 2.2** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/SPEC-2.2.md`, **PLAN 2.2** `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/tool-vendor-2026-12-02/v2/PLAN-2.2.md`
(đọc file trên đĩa bằng đường dẫn tuyệt đối; **KHÔNG** checkout nhánh điều phối, **KHÔNG** sửa gì trong `coord-1204`). Bản mới hơn (2.3…) ⟹ làm theo, ghi bản đã dùng.
Đọc: SPEC §1–§2, §4 (cả mục), §8, §9, §14 (B, E, F); PLAN "Global Constraints", "Điểm hợp đồng", "File sở hữu", "TV-B".

## 1. Skill Preflight (bắt buộc — ghi tên + mục đích ở đầu báo cáo)

Chat có Skill tool ⟹ gọi theo tên; không có ⟹ đọc `SKILL.md` theo đường dẫn.

| Skill                                        | Đường dẫn `SKILL.md`                                                                                                           | Tóm tắt                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `superpowers:executing-plans`                | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/executing-plans/SKILL.md`                | tự làm hết task, không dừng hỏi; mơ hồ ⟹ quyết, ghi `Ruling: … — vì … — nếu sai thì …`                 |
| `superpowers:test-driven-development`        | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/test-driven-development/SKILL.md`        | test trước, thấy đỏ, code tối thiểu, thấy xanh                                                         |
| `agent-skills:incremental-implementation`    | `C:/Users/Asus/.claude/plugins/cache/addy-agent-skills/agent-skills/7829ffd90d97/skills/incremental-implementation/SKILL.md`   | mỗi task một commit                                                                                    |
| `be-quick-check` (repo)                      | `<worktree>/.claude/skills/be-quick-check/SKILL.md`                                                                            | typecheck ⟹ lint ⟹ arch:check ⟹ rules:check ⟹ test:gates ⟹ openapi:export không drift ⟹ jest từng file |
| `superpowers:verification-before-completion` | `C:/Users/Asus/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2/skills/verification-before-completion/SKILL.md` | không tuyên bố xong/xanh khi chưa chạy lệnh trong lượt đó                                              |

Lane này **không** có migration.

## 2. Worktree

```bash
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management fetch origin
git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management worktree add -b feat/tv-control-retention D:/FPT/FALL2026/Code/tv-b origin/dev
cd D:/FPT/FALL2026/Code/tv-b
pnpm install --frozen-lockfile
```

- Cần DB local cho jest repo: chép `.env` của repo BE chính (LUẬT CỨNG 9). `PROGRESS-tv-b.md`, `OVERNIGHT-DECISIONS-tv-b.md` ở `docs/reviews/packages/tool-vendor-2026-12-02/v2/` trong worktree, commit cùng nhánh.
- **Rebase gặp xung đột:** (1) `openapi.json` ⟹ `git checkout origin/dev -- openapi.json`, `git rebase --continue`; sau rebase `pnpm openapi:export` và commit; `docs/generated/*` ⟹ `pnpm arch:routes`, `pnpm arch:graph`.
  (2) File _thêm dòng cuối_ (`usage.module.ts`, `usage/README.md`, `test/support/openapi-example-*.ts`, `notifications.types.ts`, `inbox.policy.ts`, `notification-target.policy.ts`, `notification-texts-*.ts`, `notification-labels.types.ts`, `audit-action-catalog-*.ts`, `test/gates/*.gate-spec.ts`) ⟹ **giữ cả hai** khối dòng.
  (3) Xung đột khác ⟹ `git rebase --abort`, ghi `WAITING TV-B for conflict <file>`, báo điều phối.

## 3. LUẬT CỨNG (chép nguyên)

1. Không đổi hành vi nghiệp vụ ngoài SPEC 2.2 ⟹ ghi `D-n` "cần Owner" vào `PROGRESS-tv-b.md`, **giữ hành vi cũ**.
2. Refactor/tách file: liệt kê **mọi check cũ** (quyền, khóa, mã lỗi, audit, thứ tự khóa) trong commit message và giữ hết.
3. Spec cạnh file cho mọi file `.ts` sửa/tạo; test lỗi **assert mã lỗi**.
4. Không nới test/gate/manifest/ngưỡng; không `skip`/`only`. Thêm mục cho route/mã/thông báo/audit **mới** là **bắt buộc**; cấm bỏ kiểm, thêm ngoại lệ, suppress, hạ ngưỡng.
5. Test cũ đỏ vì hành vi đổi **trong phạm vi lane** ⟹ sửa trong lane, ghi D-n kèm tên test (vd onboarding `NOT_AVAILABLE/NOT_BUILT_YET` — REVIEW §4).
6. Local **chỉ** `be-quick-check`. **KHÔNG** `pnpm check`, integration, e2e trên máy. Full CI: `gh workflow run ci.yml --ref feat/tv-control-retention` **sau commit cuối**.
7. Push **nhánh riêng**; **KHÔNG** PR, **KHÔNG** push `dev`/`main`, không merge.
8. Chạy không người ⟹ phương án **an toàn nhất hợp SPEC**, ghi `OVERNIGHT-DECISIONS-tv-b.md`. **Chỉ dừng** khi: xóa test/code chưa duyệt; đổi nghiệp vụ ngoài SPEC; push `dev`/`main`; thao tác dữ liệu phá hủy.
9. Không `git stash` qua worktree; tắt tiến trình theo **PID**; không in nội dung `.env`. Được chép `.env` — **không** mở/in, **không** commit (`git check-ignore .env` phải trả `.env`).
10. Commit tiếng Anh, không tên AI/attribution. Không sửa tay `openapi.json`, `dist/`, `src/generated/`, `docs/generated/*`, `pnpm-lock.yaml`; không thêm dependency; không sửa `merged-migrations.txt`.
11. Không tạo migration (lane không có). Nếu thấy cần ⟹ dừng phần đó, ghi D-n. Mọi thao tác DB chỉ trên Docker local loopback; **cấm** `prisma migrate reset`, `prisma db push`.

**Vùng cấm:** (a) gói hóa đơn kỳ — `requests/purchase-invoice/**`, `requests/invoice-task/**`, `requests/*.module.ts`, `catalog/subscription/**`, `catalog/subscription-line/**`, `catalog/license-lot/**`, `licensing/subscription-renewal/**`, `licensing/shared-pool/**`, `budgets/**`, `policies/**`, `dashboards/it-admin/**`, `src/core/term-limit.ts`, `src/infrastructure/pdf/**`, `installation/**`, migration `20261227*`;
(b) lane khác — `usage/{vendor-source,vendor-import,usage-evidence,usage-overview,identity}/**`, `usage/public/usage-evidence.types.ts`, `prisma/**` (TV-A); `optimization/**`, `licensing/provisioning/**`, `operating-parameters/**`, `licensing/licensing.module.ts` (TV-C); `src/cli/seed/**`, `devices/**` (TV-S).
**File chung bạn thêm-cuối:** HĐ-3 (`notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts`, `inbox/notification-target.policy.ts`, `notification-text/notification-texts-ops.types.ts`, `notification-texts-licensing.types.ts`, `notification-labels.types.ts` nếu gate đòi), HĐ-4 (`audit/action-catalog/audit-action-catalog-core.types.ts`), HĐ-8 (`test/support/openapi-example-route-codes-usage.ts` — một dòng), HĐ-11 (`usage/README.md`). `usage.module.ts` là của bạn (TV-A có thể thêm tối đa hai dòng provider).

## 4. Kiểm cuối lane

- [ ] 7 bước `be-quick-check` (kết quả + danh sách jest).
- [ ] Push; `gh workflow run ci.yml --ref feat/tv-control-retention`; run id; `gh run view <id> --json jobs`. Đỏ trong phạm vi ⟹ sửa.
- [ ] Mọi AC có test xanh. Sau B1–B6: `WAITING TV-B for TV-A merged since <giờ>`. Sau B7: `LANE TV-B DONE sha=<sha> ci=<run id>`.

## 5. Báo cáo — `D:/FPT/FALL2026/NOTE MD/logs-tool-vendor-tv-b.txt`

1. Skill + mục đích; bản SPEC/PLAN. 2. Nhánh, `git log --oneline origin/dev..HEAD`, task xong/còn/chờ. 3. D-n, OVERNIGHT-DECISIONS. 4. Quick check từng bước + jest. 5. CI run id + từng job; "pnpm check và full test chỉ chạy trên CI". 6. Chưa xác minh. 7. `WAITING …` khi chờ.

---

**Lịch:** B1 ⟹ B6 ngay ⟹ push + CI ⟹ chờ. Khi điều phối báo TV-A đã vào `dev` (hoặc log `D:/FPT/FALL2026/NOTE MD/logs-tool-vendor-tv-a.txt` có `LANE TV-A DONE` **và** điều phối xác nhận merge): `git fetch origin && git rebase origin/dev` ⟹ B7 ⟹ quick check + CI ⟹ `git push --force-with-lease`.

## Lane TV-B — task

| Task | Nội dung (SPEC 2.2)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Giờ  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| B1   | §4.2: `usage/vendor-account-review/vendor-account-decision.service.ts` (sau `lockOpen`, trước `openCase`) và `out-of-process-case-closure.service.ts`: người của hồ sơ = `actor.employeeId` ⟹ `VendorAccountReviewRefusedError('OWN_DISCREPANCY')` ⟹ HTTP 403 `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY` (`vendor-account-review.errors.ts`, `vendor-account-review-queue/vendor-account-review.http-errors.ts`; mô tả OpenAPI ở 2 controller)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 1,5  |
| B2   | §4.3: `VendorAccountReviewNotifier.aboutItAdmin(tx: DbTx, rows: { discrepancyId: string; employeeId: string; applicationId: string \| null; source: VendorAccountSource }[]): Promise<number>` — người là IT Admin dùng được (`IdentityAccessApi.findUsableItAdminEmployeeIds`) ⟹ `notifyInApp` Super Admin dùng được, code `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN`, params `discrepancyId, employeeId, applicationId, source`, eventKey `VENDOR_ACCOUNT_DISCREPANCY_ABOUT_IT_ADMIN:<discrepancyId>` (mẫu `licensing/provisioning/provisioning-task-frame.service.ts:206-223`); gọi ở `vendor-account-intake.service.ts` cho hàng `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY` vừa mở/mở lại; HĐ-3 (đích: danh sách hồ sơ; chữ `notification-texts-ops.types.ts`)                                                                                                                                                                                        | 1,5  |
| B3   | §4.4: `vendor-account-review-queue/{vendor-account-discrepancies,out-of-process-cases}.controller.ts` — thêm `SUPER_ADMIN` **chỉ** ở route `GET`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 0,5  |
| B4   | §4.5: `licensing/machine-account/machine-account.service.ts` (cùng giao dịch audit, `:45-75`): bật cờ ⟹ `MACHINE_ACCOUNT_FLAG_SET` cho Super Admin, params `assignmentId, employeeId, planId, byEmployeeId`, eventKey `MACHINE_ACCOUNT_FLAG_SET:<assignmentId>:<ISO giờ>`; tắt ⟹ không; HĐ-3 (chữ `notification-texts-licensing.types.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 1    |
| B5   | §9: `usage/collector-retention/{collector-retention.policy,collector-retention.repo,collector-retention.service,collector-retention.job}.ts`; hằng `COLLECTOR_RETENTION_MONTHS = 6` (chú thích "khớp `LOOK_BACK_MONTHS` của devices"); `collectorCutoff(today: BusinessDate): BusinessDate` (ngày không tồn tại ⟹ cuối tháng); `CollectorRetentionService.purge(now?: Date): Promise<{ aiUsageDays: number; toolStatusSnapshots: number; intakeRejections: number }>` xóa `ai_usage_days.usage_date`, `tool_status_snapshots.observed_at` (cửa sổ cascade), `intake_rejections.received_at` < mốc, lô ≤ 5 000 dòng; audit hệ thống `COLLECTOR_DATA.PURGED` `{aiUsageDays, toolStatusSnapshots, intakeRejections, before}` **chỉ khi > 0** (HĐ-4); job mỗi giờ, lượt đầu sau 5 phút, **không** khóa ngày (mẫu `usage/vendor-account-review/vendor-account-evidence-retention.job.ts`); provider + job ở `usage.module.ts`; một dòng `usage/README.md` | 3,5  |
| B6   | §8: `usage/public/usage-setup.api.ts` `UsageSetupApi.hasUsage(tx?: DbTx): Promise<boolean>` (≥ 1 import `COMPLETED` hoặc ≥ 1 `ai_usage_days`), export ở `usage.module.ts`; `onboarding/{onboarding.service,onboarding.module,onboarding.controller}.ts`: bước 5 `DONE` / `INCOMPLETE` `reasons ['NO_USAGE_YET']`, bỏ `NOT_AVAILABLE`/`NOT_BUILT_YET` khỏi giá trị trả về; `scripts/arch/tiers.cjs` `SAME_TIER.onboarding = ['usage']`; `docs/rules/module-structure.md` dòng bảng T6 `onboarding → usage` (lý do: chỉ đọc số đếm qua `usage/public`); `docs/decisions/0019-module-tiers-and-public-api.md` một dòng ngoại lệ; `pnpm arch:graph` sinh `docs/generated/module-graph.md`; `pnpm openapi:export`                                                                                                                                                                                                                                         | 2,75 |
| B7   | (sau TV-A merge, HĐ-10) `vendor-account-discrepancy.policy.ts` `valuesOfNoAssignment(input: { firstActivityDate: BusinessDate; lastActivityDate: BusinessDate; memberOn: BusinessDate \| null; activitySeen: boolean })` ⟹ `activitySeen = false` ⟹ `vendorValue = 'Member on <YYYY-MM-DD>'`; `vendor-account-review.repo.ts` `openFindingsOf` đọc `member_on`, `activity_seen`; intake truyền và `evidenceOn = memberOn` khi `activitySeen = false`; HĐ-8 (một dòng `OWN_DISCREPANCY` vào `openapi-example-route-codes-usage.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                   | 0,75 |

| Task | AC đo được (test)                                                                                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1   | IT quyết hồ sơ về mình ⟹ assert `VENDOR_ACCOUNT_REVIEW.OWN_DISCREPANCY`, hồ sơ `OPEN`, 0 audit `DECIDED`; đóng hồ sơ ngoài quy trình về mình ⟹ cùng mã; IT khác ⟹ OK                                                                        |
| B2   | hồ sơ về IT Admin ⟹ 1 thông báo Super Admin; mở lại (hàng mới) ⟹ thêm 1; người thường ⟹ 0; không Super Admin dùng được ⟹ 0; `notification-text.*.spec.ts` xanh                                                                              |
| B3   | Super Admin `GET` list/get hai hàng ⟹ 200; `POST …/decision` ⟹ 403 (vai)                                                                                                                                                                    |
| B4   | bật ⟹ 1 `MACHINE_ACCOUNT_FLAG_SET`; tắt ⟹ 0                                                                                                                                                                                                 |
| B5   | `collectorCutoff('2026-08-31')` = `'2026-02-28'`; dòng cũ hơn mốc bị xóa, đúng mốc giữ; cửa sổ trạng thái xóa theo cascade; audit một dòng có số đếm; chạy lại ⟹ 0 xóa, 0 audit (integration `collector-retention.integration-spec.ts`, CI) |
| B6   | bước 5 `DONE` khi 1 import `COMPLETED`; `DONE` khi chỉ 1 `ai_usage_days`; `INCOMPLETE` `NO_USAGE_YET` khi không có; `pnpm arch:check` xanh; test cũ onboarding đổi kỳ vọng ghi D-n                                                          |
| B7   | finding `activitySeen=false, memberOn='2026-12-03'` ⟹ `vendorValue 'Member on 2026-12-03'`, `evidenceOn '2026-12-03'`; `activitySeen=true` ⟹ `Active on/from …` như cũ                                                                      |

**File sở hữu:** PLAN 2.2 dòng TV-B. **HĐ dùng:** HĐ-10 (TV-A cấp `FindingRecord.memberOn/activitySeen` + 2 cột) — chép đúng, thấy khác ⟹ D-n, báo điều phối.
