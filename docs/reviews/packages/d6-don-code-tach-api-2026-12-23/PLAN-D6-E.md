# PLAN Đợt 6 lát E — dọn code chết và giá trị đã nghỉ

- **Bản:** 0.7 (26/12/2026), theo [SPEC-D6-E.md](SPEC-D6-E.md) 0.7 và [bản kiểm kê](research/KIEM-KE-CODE-CHET-2026-12-24.md). **Chưa giao.** Đối chiếu ở `origin/dev` `f40d30661`.
- Hai nhánh, hai lần phát hành: `chore/d6-e1-dead-code` rồi `chore/d6-e2-retired-values`.

## 0. Bắt đầu khi

| Nhánh | Điều kiện |
| --- | --- |
| E1 | Làm trên `int/d6` sau khi lát A → D đã vào đó và `int/d6` đã gộp `int/d6-dev` có F, G, H (trừ H2), I, J. E1 xóa hàm `public/` mà các lát đó có thể dùng lại; xóa trước là đụng nhau. E1 lên máy chủ cùng lượt với FE. Trước khi phát hành, điều phối đếm lại VPS: bốn giá trị sắp xóa và ba mã thông báo đều 0 |
| E2 | **Code** ngay sau E1, ở nhánh riêng tách từ `int/d6`, không gộp vào đâu. **Phát hành** khi E1 và lát C đã chạy trên VPS; điều phối đếm lại và báo 0; có bản sao lưu DB. Số đếm `K3` trong `ghost_seat_recommendations` (mục 5): điều phối đã đếm trên VPS 26/12 08:29, chỉ đọc: **0 trên 27** ⟹ bỏ `K3` cả ở bộ đọc JSON. Đếm lại trước khi phát hành |

E2 chưa lên VPS khi còn dưới hai ngày tới demo ⟹ điều phối hỏi Owner trước khi phát hành.

## 1. E1-1 — gate trước, xóa sau

**Tệp mới:** `test/gates/dead-code.gate-spec.ts`, `test/gates/dead-code.exemptions.ts`. Khuôn: `test/gates/contract-objects-unused.gate-spec.ts` (đọc tệp bằng `readFileSync`, không cần dựng app).

```ts
// dead-code.exemptions.ts
export interface DeadCodeExemption { file: string; name: string; reason: string }
export const DEAD_CODE_EXEMPTIONS: readonly DeadCodeExemption[];

// trong gate-spec
interface DeclaredName { file: string; name: string; kind: 'export' | 'method' }
/** Khai báo `export` cấp tệp và phương thức public của lớp, đọc bằng TypeScript compiler API (`typescript` đã có trong repo). */
function declaredNamesOf(file: string, source: string): DeclaredName[];
/** Tên không xuất hiện (theo ranh giới từ) ở tệp `src` nào khác, và trong chính tệp chỉ xuất hiện đúng ở chỗ khai báo. */
function deadNamesOf(sources: ReadonlyMap<string, string>): DeclaredName[];
```

- `*.controller.ts` và `main.ts` chỉ được miễn ở phần **khai báo**; từ trong chúng vẫn tính là nơi dùng.
- Bỏ qua: `src/generated/**`, `*.spec.ts`, `*.controller.ts`, `main.ts`, hàm vòng đời Nest (`onModuleInit`, `onModuleDestroy`, `onApplicationBootstrap`, `onApplicationShutdown`, `configure`), thành viên của lớp có `implements` hoặc `extends`, `constructor`, thành viên `private` và `protected`.
- Đọc tệp một lần, dựng một bảng đếm từ cho toàn `src` rồi tra. **Không** chạy một lượt tìm cho mỗi tên. Ngân sách 10 giây.
- Ba ca test: mã thật không có tên chết ngoài danh sách; mỗi dòng miễn trừ phải còn chết (VD-E1b); hàm `deadNamesOf` trên hai nguồn dựng tay (VD-E1).
- [ ] Commit đầu: danh sách miễn trừ chứa **đủ hiện trạng**, gate xanh. Mỗi commit xóa sau đó bớt dòng tương ứng.

## 2. E1-2 — nhóm 1, một commit mỗi module

Thứ tự: `budgets` → `catalog` → `licensing` → `requests` → còn lại. Danh sách tên ở bản kiểm kê mục 1. Mỗi commit:

1. `git grep -nw <tên>` trên `src test scripts docs/generated` ở `dev` mới. Có nơi dùng mới ⟹ không xóa, ghi PROGRESS.
2. Xóa; xóa tiếp hàm `private`, `repo` thành chết theo; chạy gate; lặp tới khi gate không ra tên mới.
3. Tên mới ngoài danh sách _chết theo_ dưới đây, thuộc `public/` hoặc mang luật nghiệp vụ mà không hàm đang chạy nào khác giữ ⟹ GAP, không xóa.
4. `pnpm typecheck`, unit của module.

**Tên chết theo đã biết, xóa luôn, không cần GAP** (vẫn `git grep` từng tên trước khi xóa): `seedCalendar`, `termLimitOf`, `effectiveEndOf`, `MonthlyInvoiceVariance`, `addFromCatalogLink`, `DepartmentSoftwareFromCatalogLink`, `DepartmentSoftwareEntryResult`, `createUnitForInstallation`, `CostCenterRepo.createCostCenter`, `getItAdminInChargeOfDepartment`, `getOrganizationShared`, `QuotePricingInput`, `QuotePricing`, `ticketItemReasonSchema` cùng `TICKET_ITEM_REASONS`. Ca test riêng của chúng xử lý như mục 3. `termLimitOf` còn được hàm khác trong `term-limit.ts` gọi thì giữ. Hàm trùng tên trong `test/support` là hàm khác, không đụng.

`StoredConfirmation`: xóa cả interface. Khi xóa `verifyConfirmationCode`, bỏ luôn import `timingSafeEqual`.

## 3. E1-3 — nhóm 2, chỉ test dùng

Trước khi xóa, ghi vào PROGRESS bảng: tên ⟹ luật ca test đang kiểm ⟹ luồng thật dùng hàm nào ⟹ _bỏ ca_ hoặc _chuyển ca sang hàm đó_. Không được mất luật.

**Ba tên phải đọc kỹ (`D24-33`) — điều phối đã đọc 24/12, không tên nào thiếu nối dây:**

| Tên | Kết luận | Việc |
| --- | --- | --- |
| `verifyConfirmationCode` | So mã nay do kho mã làm (`confirmation-code-store`, bộ test hợp đồng có ca sai mã, hết hạn, khóa) | Xóa cùng ca test |
| `announceDueChanges` | Chỉ là vỏ của `OrganizationChangeService.announceDue`; job `organization-change.job.ts` gọi thẳng hàm đó | Xóa vỏ; `test/support/transfer-harness.ts` và `department-head-http.integration-spec.ts` gọi `OrganizationChangeService.announceDue` |
| `closeStale` | Ghi `PROPOSED` ⟹ `STALE`; `STALE` nghỉ ở E2; không luồng nào gọi | Xóa cùng ca ở `subscription-renewal-adjustment-data.integration-spec.ts` |

`WorkspaceApi.workspaceOfSubscription`: **giữ**, lát I dùng. `adminsOf`, `defaultWorkspaceOfVendor`: xóa nếu vẫn không ai dùng. `CatalogApi.listEvidence`: **giữ**, lát H dùng.

**Tên mà harness test đang gọi:**

| Tên xóa | Test gọi thay bằng |
| --- | --- |
| `OrganizationApi.emitChange` | `OrganizationChangeService.emit` |
| `OrganizationApi.createUnitCostCenter` | Test ghi thẳng `tx.costCenter.create({ data: { …, kind: 'UNIT', createdAt: now, linkedAt: now } })` (`http-test-app.ts`, `organization.integration-spec.ts`), đủ cột như `CostCenterRepo.createCostCenter` đang ghi. Xóa theo `createUnitForInstallation` và `CostCenterRepo.createCostCenter` |
| `getDepartmentUse`, `getCostCenterUse` | `DepartmentUseService.readDepartment`, `readCostCenter` |
| `lockDepartmentForEntry` | `DepartmentRecordService.lockForEntry` |
| `LicensingApi.recordProvisioningFailure` | `ProvisioningFailureService.recordFailure`. **Giữ** service này: là cửa vào của hàng đợi cấp lỗi (`US-07-04`) |
| `renewalEndOf` | `termEndOf(renewalStartOf(…), months)`. Xóa theo `effectiveEndOf`; `provisioning-grant-http.integration-spec.ts` và `term-limit.spec.ts` cũng đổi sang `termEndOf`, giữ mọi ngày kỳ vọng |

`getCostCentersByCodes`: xóa cùng `findBriefsByCodes` ở service, repo và ca ở `seat-baseline-contracts.integration-spec.ts`. Tên chỉ còn là khóa của đối tượng giả trong spec thì không phải sửa.

## 4. E1-4 — mã thông báo, lớp lỗi, tài liệu

- Ba mã thông báo (`REQUEST_TERM_MONTHS_CLEARED`, `SUBSCRIPTION_RENEWAL_LATE`, `VENDOR_ADMINS_BELOW_MINIMUM`): xóa ở `notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts`, ba tệp `notification-text/`, README. `inbox.policy.spec.ts`: ca _excludes the 17 retired…_ thành 20 mã đã bỏ, xóa hai dòng `toBe(true)`; ca dùng chúng làm dữ liệu (cả ở `inbox-mf23.policy.spec.ts`) chuyển sang một mã còn dùng. **Giữ** `WORKSPACE_ADMIN_NOT_WORKING`.
- **Ba** lớp lỗi của mục 5 bản kiểm kê: xóa cùng ánh xạ HTTP, ví dụ OpenAPI, câu tiếng Việt, ca ở `budget.http-errors.spec.ts` và nhánh ở `provisioning-revocation-open.integration-spec.ts`. Bốn lớp còn lại **giữ**.
- `pnpm openapi:export && pnpm arch:graph && pnpm arch:routes`. `openapi.json` chỉ được khác ở mã lỗi và mô tả của phần đã xóa: dán `git diff --stat openapi.json` và danh sách mã mất vào PROGRESS.
- README các module nhắc tên đã xóa.

## 4a. E1-5 — thôi nêu giá trị sắp xóa

`deploy-release.sh` chạy `migrate deploy` khi container cũ vẫn phục vụ. Câu truy vấn còn nêu giá trị đã bỏ khỏi enum thì trả `22P02`. Vì vậy E1 phải lên VPS trước E2 với các chỗ sau đã sửa; SQL thô thì trình biên dịch không thấy:

- `catalog/subscription/subscription-priced.repo.ts` (bốn chỗ): `{ OR: [{ billingCycle: { not: null } }, { kind: 'PERPETUAL' }] }` ⟹ `{ billingCycle: { not: null } }`.
- `catalog/workspace/workspace.repo.ts`: bỏ `s.kind = 'PERPETUAL' OR`.
- `catalog/subscription/subscription.repo.ts`: `in: ['MONTHLY', 'ANNUAL']`.
- `licensing/subscription-renewal/subscription-renewal.repo.ts`: `insert` dùng `ON CONFLICT DO NOTHING`, không nêu cột (đúng với cả chỉ mục cũ lẫn mới); câu đọc kỳ đang mở bỏ điều kiện `state <> 'STALE'`.

Kiểm: `git grep -nE "'(K3|PERPETUAL|QUARTERLY|STALE)'" -- 'src/**/*.repo.ts' 'src/**/*.service.ts'` chỉ còn khai báo kiểu, so sánh trong TypeScript và `ai-assist`.

**Test phải chuyển, làm trong E1:**

- Dữ liệu `K4` dựng bằng thuê bao `PERPETUAL` ⟹ dựng bằng `license_lots` (`contract-harness.ts`, `seat-baseline-harness.ts`, `renewal-harness.ts`, `subscription-http-harness.ts`, `builders/catalog.builder.ts`, `builders/legacy-subscription.builder.ts`, `w3-lines-world.ts` và khoảng 12 tệp integration); rồi xóa `test/support/legacy-perpetual-lot-bridge.ts` và chỗ gọi ở `disposable-database.ts`. Để lại cầu này thì sau E2 **mọi** suite integration hỏng ngay ở bước dựng DB.
- Test migration cũ dừng ở một migration trước E2 giữ nguyên; `w3-lines-world.ts` chỉ giữ nhánh `PERPETUAL` cho DB dừng trước E2.

## 5. E2-1 — bỏ giá trị khỏi TypeScript

| Giá trị | Nơi phải sửa ngoài kiểu liệt kê nội bộ |
| --- | --- |
| `K3` | DTO: `access-request`, `contract`, `plan`, `requestable-software`, `expiry`, `my-software`, `provisioning`, `subscription-renewal`, `offboarding`, `request-ticket`. JSON đã lưu: `optimization/ghost-seat/ghost-seat-evidence.json.ts` |
| `PERPETUAL` | DTO: `contract`, `subscription` |
| `QUARTERLY` | DTO: `subscription`, `subscription-renewal`, `access-request`; mọi nhánh tính theo chu kỳ, tìm bằng lệnh ở cuối mục này |
| `STALE` của `RenewalState` | DTO `subscription-renewal`; `subscription-renewal.types.ts`. **Không** đụng `PROPOSED`, `DECIDED`, `STALE` của `ai_invocations` hay `BudgetVersion`, `DECIDED` của `VendorAccountDiscrepancyState` |

`PERPETUAL` còn là nhãn tính ra cho `K4`, phải giữ nghĩa, nếu không giá mua một lần thành giá theo tháng:

- `PricedOfPlanResult.subscriptionKind: 'TERM' | 'PERPETUAL'` ⟹ `priceKind: 'RECURRING' | 'ONE_TIME'`, bằng `provisioningType === 'K4' ? 'ONE_TIME' : 'RECURRING'` ở ba chỗ dựng trong `subscription-priced.repo.ts`; `subscription-price.policy.ts` dùng thẳng `priced.priceKind`.
- `device-activation`: `purchaseKind: 'PERPETUAL' | null` ⟹ `hasLot: boolean`.
- Bỏ `PERPETUAL_SUBSCRIPTIONS` ở `plan.errors.ts`, `plan.service.ts`, `plans.controller.ts`; bỏ lý do `PERPETUAL` ở `renewal-record.policy.ts`, `subscription-renewal.errors.ts`, `subscription-renewal.http-errors.ts`.

`K3`: xóa nhánh ở `plan.policy.ts`, `provisioning.policy.ts`, `revocation.policy.ts`, `return-request.policy.ts`. Lớp lỗi hoặc mã chỉ còn sinh từ các nhánh đó ⟹ xóa cùng ánh xạ, ví dụ, dòng ở FE-HANDOFF; còn nơi khác sinh ⟹ giữ. Gửi `K3` vẫn trả 422 `VALIDATION_ERROR` như hiện nay. Cụ thể:

- `baseline-target.policy.ts` chỉ còn so `K4`; `referencePriceOnKindChange` chỉ còn so `K5`.
- `assertGrantableType` chỉ có nhánh `K3` ⟹ xóa cả hàm và chỗ gọi ở `provisioning-grant-planner.service.ts`.
- `RevocationProblem` bỏ `TYPE_NOT_SUPPORTED`; kéo theo nhánh bắt ở `return-seat-gate.service.ts`, lý do `PLAN_NOT_SUPPORTED` của **trả quyền** (`return-request.policy.ts`), ví dụ ở `expiry.http-errors.ts`. Ca ở `plan-switch-revocation.service.spec.ts` đổi sang `SOURCE_REQUIRED`. `SEAT_BASELINE.PLAN_NOT_SUPPORTED` là mã khác, **giữ**.
- **Giữ** trường phản hồi `revocable`, hàm `isRevocableType` và mã `REVOCATION_NOT_SUPPORTED` của hồ sơ nghỉ việc: không đổi hình API trước demo. Chỉ sửa mô tả thành _always true for the kinds in use_ và đổi ví dụ không dùng `K3`.

**Chung cho bốn giá trị:**

- Sửa kiểu gốc trước, rồi sửa theo lỗi biên dịch. Trình biên dịch **không** báo kiểu liệt kê viết tay ở phía nhận, `Record<string, …>`, `Set<string>`, `z.enum` của phản hồi, SQL và chú thích. Vì vậy sửa tới khi hai lệnh sau rỗng: `git grep -nwE "K3|PERPETUAL|QUARTERLY" -- src ':!src/generated' ':!*.spec.ts'` và `git grep -nE "'STALE'" -- src/modules/licensing`. Chỗ duy nhất được còn: `K3` trong `ghost-seat-evidence.json.ts` khi số đếm khác 0. Cấm `as` để qua lỗi kiểu.
- README nhắc bốn giá trị ⟹ sửa cùng commit.
- Cảnh báo `BILLING_CYCLE_LEGACY` **giữ** trong API, nhánh sinh ra nó chỉ còn so `OTHER`.
- `ghost_seat_recommendations.evidence` là JSON ghi một lần. Còn bản ghi `K3` thì bộ đọc sẽ lỗi khi mở. Đã đếm 26/12: 0 trên 27. Điều phối đếm lại trước khi phát hành: `SELECT count(*) FROM ghost_seat_recommendations WHERE evidence->>'provisioningType' = 'K3'`. Khác 0 ⟹ giữ `K3` ở riêng bộ đọc này.
- Mỗi giá trị biến khỏi `openapi.json` ⟹ một dòng ở [FE-HANDOFF](FE-HANDOFF.md).

## 6. E2-2 — migration

Khuôn: `prisma/migrations/20261231001500_requests_drop_retired_enum_values` (đã phát hành, không đụng). Tên mới: `<mốc UTC>_d6_drop_retired_enum_values`; **không** dùng lại hậu tố của khuôn, vì `migrationEndingWith` đòi đúng một thư mục mang hậu tố đó. Test E2 tìm migration theo hậu tố mới, để đổi mốc vẫn chạy. Thứ tự trong một migration:

1. Khối `DO $$` đếm từng cột, còn hàng ⟹ `RAISE EXCEPTION` nêu bảng, giá trị, số hàng (VD-E2).
2. Gỡ **mọi** CHECK, trigger, chỉ mục có trong bảng dưới, kể cả nhóm chỉ phụ thuộc kiểu cột.
3. Mỗi enum: đổi tên kiểu cũ thành `…_old`, tạo kiểu mới mang tên gốc, đổi cột bằng `USING (cột::text::"Kiểu")`, xóa `…_old`. Riêng `subscription_renewals.state`: `DROP DEFAULT` trước, `SET DEFAULT 'PROPOSED'` sau khi đổi kiểu.
4. Tạo lại hàm, trigger, CHECK từ bản **mới nhất**.
5. Thêm ràng buộc mới.

| Đối tượng | Bản mới nhất | Việc |
| --- | --- | --- |
| Hàm `plan_workspace_profiles_for_workspace_kinds`, `plans_keep_workspace_kind` | `20261113002500` | Tạo lại, `IN ('K2','K4')`; câu lỗi _A workspace profile belongs to a K2 or K4 plan_ |
| Hàm `subscriptions_fit_plan` | `20261203000100` | Tạo lại, bỏ khối `subscriptions_perpetual_needs_licensed` và biến `application_kind` |
| Hàm `plans_keep_children_valid` | `20261203000200` | Tạo lại, bỏ khối `plans_change_keeps_perpetual`; khối `key_binding` chỉ còn vế `license_lots`; chú thích bỏ chữ `K3` |
| Hàm `subscription_renewals_guard` | `20261231002000` | Tạo lại, bỏ `STALE` ở hai chỗ |
| CHECK `subscriptions_perpetual_no_term`, `subscriptions_perpetual_no_commitment` | `20261020150000`, `20261108510000` | Xóa hẳn |
| CHECK `subscriptions_active_complete` | `20261020150000` | `status <> 'ACTIVE' OR` (`start_date`, `unit_price_minor`, `price_rate`, `billing_cycle` đều `IS NOT NULL`) |
| CHECK `plans_pricing_model_by_kind` | `20261113003500` | Như cũ, `IN ('K3','K5')` ⟹ `= 'K5'` |
| CHECK `subscription_renewals_decision_whole` | `20261108300100` | Vế đầu thành `("state" = 'PROPOSED') = ("decided_choice" IS NULL)`, các vế khác nguyên văn |
| Chỉ mục `subscription_renewals_one_live_per_period` | `20261117110100` | Tạo lại, duy nhất, **không** điều kiện |
| Gỡ rồi tạo lại **nguyên văn**, vì phụ thuộc kiểu cột: CHECK `plans_control_level_required`, `plans_admin_console_k4_only`, `plans_reference_price_valid`, `plans_key_binding_k4`, `plans_reference_commitment_kind`, `plans_tier_k2`, `subscriptions_active_term_monthly_price`, `subscription_renewals_outcome_whole` | DB đã chạy hết `dev` | Nguyên văn `pg_get_constraintdef` |
| Gỡ rồi tạo lại **nguyên văn**, vì `UPDATE OF` cột đổi kiểu: trigger `plans_kind_matches_application`, `plans_keep_workspace_kind`, `plans_keep_terms_kind`, `plans_keep_children_valid`, `subscriptions_fit_plan` | như trên | Nguyên văn `pg_get_triggerdef` |
| `CREATE OR REPLACE` **nguyên văn** mọi hàm giữ kiểu cũ trong bản biên dịch. (a) Hàm khai biến bằng một trong bốn kiểu: `plan_terms_fit_plan`, `license_assignment_check_capacity`, `subscription_lines_guard`, `license_lots_guard`, `license_assignments_k1_terms`, `workspace_emergency_seats_before_insert`. (b) Hàm so một trường của `NEW`, `OLD` hoặc `RECORD` mang kiểu đó mà trigger của nó không bị gỡ: `subscriptions_renewal_chain` | DB đã chạy hết `dev` | Nguyên văn `pg_get_functiondef`. Kết nối mở từ trước giữ bản biên dịch trỏ tới kiểu đã xóa và lỗi `cache lookup failed for type`; container cũ còn phục vụ lúc migrate nên gặp thật. Điều phối đã thử cả (a) và (b) trên Postgres cục bộ: không tạo lại thì lỗi, tạo lại thì hết (VD-E2d) |

Bảng này tìm bằng cách phát lại các tệp migration. **Trước khi viết**, liệt kê lại bằng `pg_constraint`, `pg_index`, `pg_trigger` trên các cột đổi kiểu, ở DB đã chạy hết `dev`; bản để chép là định nghĩa trong DB đó, không phải tệp. Đối tượng ngoài bảng ⟹ GAP, trừ `subscription_renewals_state_notice_base_date_idx`: chỉ mục thường, PostgreSQL tự dựng lại, không gỡ. Đầu migration có `SET LOCAL lock_timeout = '5s'` như khuôn. `access_requests_pricing_check` chỉ hỏi `IS NULL`, không phải gỡ.

**Cột đổi kiểu:** `plans.provisioning_type`; `subscriptions.kind`, `subscriptions.billing_cycle`; `access_requests.billing_cycle`; `subscription_renewals.state` (giữ mặc định `PROPOSED`).

**Cùng commit:** bỏ bốn giá trị ở `prisma/models/catalog.prisma`, `licensing.prisma`; sửa chú thích _not STALE_ ở `licensing.prisma` và chú thích cột đã xóa của `BudgetCycle` ở `budgets.prisma`; chạy lại `prisma generate`. Model `SubscriptionRenewal` thêm `@@unique([subscriptionId, noticeBaseDate], map: "subscription_renewals_one_live_per_period")`: chỉ mục không còn điều kiện nên Prisma bắt đầu so nó; thiếu dòng này thì `prisma migrate diff` đỏ. Chú thích ở `subscriptionId` đổi thành _one case per (subscription, notice_base_date)_. Không bỏ `UNIQUE`, không đặt lại điều kiện để qua cổng.

**Ràng buộc mới:** chỉ `subscriptions_billing_cycle_not_other` (`billing_cycle <> 'OTHER'`). `OTHER` **giữ** ở mọi kiểu TypeScript và DTO: mã dùng nó cho _không có chu kỳ_ và giá mua một lần. Hai test ghi thẳng `OTHER` vào `subscriptions` ⟹ `requestable-software.integration-spec.ts` bỏ ca `otherCycle` (luật `CYCLE_UNKNOWN` đã có ở `requestable-software.policy.spec.ts`); `subscription-payment-schedules.integration-spec.ts` bỏ dòng `odd`.

**Test** `test/integration/catalog/retired-values-migration.integration-spec.ts`: VD-E2, E2b, E2c, E2d, E3, E3b; MUT-E2, E2b, E2c, E3. VD-E3c là unit ở `src/modules/catalog/subscription/price/subscription-priced-kind.spec.ts` (thư mục `subscription/` đã đủ 25 tệp). Không tắt trigger để dựng dòng của gói `K4`. Dựng DB bằng `deployMigrations(database, { through: migrationBefore(MIGRATION) })` như `retired-enum-values-migration.integration-spec.ts`. VD-E2b quét mọi hàm, CHECK, chỉ mục, trigger bằng `strpos` trên định nghĩa.

**Test đỏ ở E2, đổi kỳ vọng hoặc bỏ ca:** `openapi-input-enums.http-spec.ts` (ca đòi còn `K3` ⟹ đòi không còn); `plan-http.integration-spec.ts`, `contract-link-integrity…`, `plan-constraints…`, `expiry-system-revocation…`, `provisioning-revocation-open…`, `offboarding-departure…` (ca dựng gói `K3` ⟹ bỏ); ca chỉ kiểm luật của `PERPETUAL` ở `subscription-constraints…`, `catalog-licensing-write-integrity…`, `subscription-renewal-rules…` ⟹ bỏ, ghi luật tương ứng của lô khóa vào PROGRESS. Thêm:

- `test/support/spend-harness.ts` (`setPayments`): bỏ vế `WHEN billing_cycle = 'QUARTERLY'`, làm ngay ở **E1**. Rất nhiều suite dùng harness này; để lại thì sau E2 chúng lỗi `22P02`.
- `shared-pool-subscription-http…`: bỏ ca dữ liệu cũ `QUARTERLY`. `k4-key-pool-grant…`, `provisioning-grant-http…`, `plan-declaration.http-spec.ts`: bỏ ca dựng gói `K3`. `subscription-line-unique…`: đổi gói `K3` sang **`K1`**, giữ nguyên kỳ vọng `subscription_lines_plan_is_k2`.
- Ca **gửi** `K3`, `QUARTERLY`, `PERPETUAL` vào API để nhận lỗi: giữ nguyên.
- Trước khi báo xong: `git grep -nE "'(K3|PERPETUAL|QUARTERLY)'" -- test` chỉ còn ca gửi sai và test migration dừng trước E2.

## 7. Kiểm trước khi báo xong

- E1: `pnpm check`; CI đủ mọi module; nightly.
- E2: thêm `pg_dump --schema-only` trước và sau, dán phần khác vào PROGRESS; chạy migration trên DB có dữ liệu seed; `prisma migrate diff` không còn lệch.
- Sau merge E2: PR riêng thêm migration vào `scripts/verify/merged-migrations.txt`.

## 8. Chỗ dễ sai

1. Tên trùng ở hai lớp (ví dụ `find`, `countOpen`): gate đếm theo từ nên báo _còn sống_. Danh sách kiểm kê vẫn là căn cứ, gate chỉ chặn tái phát.
2. Hàm được gọi qua chuỗi: `ExtensionPoint` khai `binds`, mã thông báo, `operationId`.
3. Đổi kiểu cột khi còn chỉ mục hoặc view dùng cột đó.
4. `BillingCycle.OTHER` **giữ**: VPS có 3 Request mua một lần đang dùng.
