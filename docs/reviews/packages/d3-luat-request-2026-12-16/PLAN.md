# PLAN Đợt 3 (Đ3) — bản 1.8 (mục "Sửa 0.4", "Sửa 0.5", "Sửa 1.1", "Sửa 1.2", "Sửa 1.3", "Sửa 1.4", "Sửa 1.5", "Sửa 1.6", "Sửa 1.7", "Sửa 1.8" cuối tệp thắng phần trên; R8 / C1 tách sang Đợt 3b) — 16/12/2026

> **Người code:** dùng `superpowers:executing-plans` + `superpowers:test-driven-development` cho từng task; dùng `superpowers:verification-before-completion` ở cuối làn. Task nào có migration thì đọc thêm `.claude/skills/create-migration/SKILL.md` và chạy agent `prisma-migration-reviewer` trước khi commit.

**Mục tiêu:** cài đúng SPEC gồm R1 → R12 trừ R8 (R8 tách sang Đợt 3b, "Sửa 1.6"), chia ba làn A-cat, A-req, B.

**Kiến trúc:** module giữ ranh giới theo ADR-0019: chỉ gọi module khác qua `public/` hoặc extension point. Đề xuất phần mềm nằm ở `licensing/department-tools`. Quyền theo vai là capability mới `licensing/role-right/`. Tệp giải trình chép khuôn tệp `ADJUSTMENT_REQUEST` của 1c.

**Spec:** `SPEC.md` (bản 1.0) cùng thư mục. Danh mục R12: `R12-INVENTORY.md`. Khi SPEC và PLAN khác nhau thì SPEC thắng.

## Ràng buộc chung

- Mỗi `VD-n` có ít nhất một test, tên test bắt đầu bằng mã VD, đặt đúng tệp ghi trong bảng "VD → test". Không sửa kỳ vọng VD.
- Test cũ chỉ được đổi kỳ vọng khi SPEC đổi đúng hành vi đó. Lý do ghi trong thân commit, dạng `SPEC R<n>: <cũ> ⟹ <mới>`.
- Test lỗi phải kiểm mã lỗi trên dây, không chỉ kiểm HTTP status.
- Migration dùng **đúng tên** ở SPEC §4. Không có `down`. Không sửa `scripts/verify/merged-migrations.txt`.
- Đổi route hoặc DTO thì **cùng commit** chạy `pnpm openapi:export`, `pnpm arch:routes`, `pnpm arch:graph`, rồi cập nhật manifest `test/support/{openapi-example-manifest,openapi-example-route-codes-*,api-coverage-manifest*}.ts` và số route ghim ở `test/http/platform/openapi-presentation.http-spec.ts`.
- Trên máy chỉ chạy `be-quick-check`. Integration, http, e2e chạy trên CI: `gh workflow run ci.yml --ref <nhánh>`. Cuối làn chạy nightly: `gh workflow run nightly.yml --ref <nhánh>` với SHA đủ 40 ký tự.
- MUT CI: tạo nhánh `mut/d3-<MUT>` từ SHA xanh cuối, chỉ một thay đổi, ghi link rồi xóa nhánh.
- Điều SPEC chưa nói: giữ hành vi hiện có, ghi `GAP-n` vào `PROGRESS-D3-<làn>.md` theo dạng `| GAP-n | task | tệp | việc thấy | đề xuất |`, rồi làm tiếp. Nếu GAP chặn task thì dừng và báo điều phối.
- Push chỉ nhánh của làn và nhánh `mut/d3-*`. Không mở PR, không merge, không `git stash`. Commit không ghi attribution AI.

## Trọng tâm review

Các lỗi dễ lọt; mỗi dòng đã có VD:

1. Hai IT cùng chấp nhận một đề xuất: VD-15.
2. Ghi quyền theo vai tranh ghế cuối với mở cấp theo Request: VD-38 (SPEC §12.10.4).
3. Đổi vai đúng lúc đang ghi quyền theo vai: thêm ca `VD-38c` vào `role-right.integration-spec.ts`. Lệnh ghi và lệnh đổi vai được tuần tự hóa nhờ cùng khóa tài khoản qua `lockSpendingApproverAmong`. Kỳ vọng: hoặc lệnh ghi thất bại `NOT_SPENDING_APPROVER`, hoặc quyền được ghi rồi bị thu hồi `ROLE_ENDED`. Không bao giờ có quyền mà không có thu hồi.
4. Thay tệp giải trình khi Finance đang ký quý: thêm ca `VD-51b` vào `review-explanation-needs-form.integration-spec.ts`. Kỳ vọng: hoặc giải trình xong trước khi ký, hoặc giải trình bị 409 vì kỳ đã ký. Không bao giờ có tệp gắn vào kỳ đã ký.
5. Tier khác hoa/thường, có khoảng trắng: VD-22.

---

## Làn A-cat (Bảo; nhánh `feat/d3-a-cat`; bắt đầu khi 1c đã merge hết)

### Task A1 — R1: bỏ GH-2

**Sửa:**

- `src/modules/requests/request-limits/request-limits.policy.ts`:
  - Bỏ `weeklyLimit`, `sentThisWeek`, `resetsOn`, `WeekWindow`, `weekWindowOf` và `'OPEN_LIMIT_REACHED'` khỏi `LimitRefusal`.
  - `judgeNewRequestLimits(facts)` chỉ còn luật GH-1.
- `request-limits.service.ts`: bỏ `LimitSettings` và `settings()`; `factsOf` không đọc số Request đã gửi trong tuần.
- `request-limits.repo.ts`: bỏ câu đếm theo tuần.
- `requests/group-request/group-request.policy.ts:145-148`, `group-request-submission/group-submission-facts.service.ts:191-193`, `request-ticket-submission/request-ticket-precheck.service.ts:121-128`: bỏ nhánh GH-2.
- `request-submission/request-preview.dto.ts` và service preview:
  - `limits` = `{ refusal: enum('HAS_OPEN_REQUEST','HOLDS_OTHER_PLAN','OTHER_PLAN_REQUEST_OPEN') | null, openRequestId }`.
- `request-ticket/request-ticket.dto.ts`: bỏ `resetsOn`.
- Ví dụ lỗi `OPEN_LIMIT_REACHED`:
  - `access-request.errors.ts` / `.http-errors.ts`: bỏ lỗi `AccessRequestOpenLimitReachedError` và mã HTTP của nó.
  - `draft/request-drafts.controller.ts:74,189`, `renewal-request/renewal-requests.controller.ts:54-60`, `test/support/openapi-example-route-codes-requests.ts:129,192,218,250`.
- `operating-parameters/parameter-definitions.policy.ts`: xóa định nghĩa `REQUEST_OPEN_NEW_LIMIT`.

**Test:**

| Tệp                                                                                                                                                              | Việc                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `request-limits.policy.spec.ts`                                                                                                                                  | VD-1 U, VD-2 U                                                                           |
| `request-limits.service.spec.ts:126,167`                                                                                                                         | Sửa mock theo dạng verdict mới                                                           |
| `parameter-definitions.policy.spec.ts`                                                                                                                           | Thêm khóa vào vòng "removed" (dòng 23-31)                                                |
| `test/integration/requests/request-limits.integration-spec.ts`                                                                                                   | Xóa các ca chỉ kiểm GH-2; thêm VD-1 I, VD-2 I                                            |
| `request-ticket-submit.integration-spec.ts:342-392,473-546`                                                                                                      | Ca "mục thứ hai bị loại vì GH-2" ⟹ VD-4 (cả mục được nhận); ca GH-1 trong cùng phiếu giữ |
| `request-single-characterization.integration-spec.ts:92-110`, `request-ticket-withdrawal.integration-spec.ts:198-210`, `test/support/request-harness.ts:116-122` | Bỏ `setParameter('REQUEST_OPEN_NEW_LIMIT', …)`; ca nào chỉ kiểm GH-2 thì xóa             |
| `operating-parameters-http.integration-spec.ts`                                                                                                                  | VD-3; số khóa ghim (dòng 659) trừ 1                                                      |

**Các bước:**

- [ ] Viết test đỏ, gỡ code, chạy `pnpm typecheck` và jest các tệp trên cho tới xanh.
- [ ] Sinh lại tệp sinh. Commit `feat(requests): drop the weekly limit of new requests (R1, D14-7)`.

### Task A2 — R4: bỏ `dataLossOnRemoval`

**Migration M1** `20261231005800_catalog_drop_data_loss`:

- `ALTER TABLE "plans" DROP CONSTRAINT "plans_data_loss_needs_note"`.
- `DROP COLUMN "data_loss_on_removal"`.
- Sửa `prisma/models/catalog.prisma`.

**Sửa** mọi kết quả của `git grep -n dataLossOnRemoval -- src test` (61 dòng / 31 tệp `src` tại `95b87a1f5`), gồm:

- `catalog/plan/*` (bỏ `PlanDataLossNoteRequiredError`, mã `PLAN.DATA_LOSS_NOTE_REQUIRED`, luật `plan.policy.ts:90`);
- `catalog/public/catalog.types.ts`, `catalog/requestable-software/*`;
- `licensing/expiry/*`, `licensing/provisioning/revocation-view.service.ts`, `licensing/public/licensing.types.ts:553`;
- `personnel/departure-deadline/*`, `personnel/impact-preview/impact-preview.dto.ts`, `personnel/offboarding/{dto,mapper}`;
- seed `src/cli/seed/**`;
- harness `test/support/return-harness.ts:107`, `seat-revocation-harness.ts:54`.

**Test:**

| Tệp                                                                                                                                                                    | Việc                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `catalog/plan/plan.policy.spec.ts`                                                                                                                                     | Bỏ ca luật cũ                                        |
| `test/integration/catalog/plan-http.integration-spec.ts:305-312,436-437`                                                                                               | VD-27: POST/PATCH có trường ⟹ 422 `VALIDATION_ERROR` |
| `plan-constraints.integration-spec.ts:45`                                                                                                                              | Bỏ ca CHECK cũ                                       |
| `assignment-expiry-queue.integration-spec.ts:307`, `provisioning-revocation-read-contracts.integration-spec.ts:96-117`, `offboarding-unplaced.integration-spec.ts:434` | Đổi thành kiểm trường **vắng** (VD-27)               |

**Các bước:**

- [ ] Migration, Prisma, code, test. Chạy `pnpm prisma:validate`, `pnpm prisma:generate`, typecheck cho tới xanh.
- [ ] Commit `refactor(catalog): drop dataLossOnRemoval (R4)`.

### Task A3 — R5 + R7

**R5:**

- `catalog/subscription-line/correction/subscription-line-seats.controller.ts:42-48`: `summary` theo SPEC; `description` dùng "reconcile the seat count with the vendor".
- `audit/action-catalog/audit-action-catalog-catalog.types.ts:149`: nhãn tiếng Việt mới.
- `notifications/inbox/notification-text/notification-texts-subscription.types.ts:236`: tiêu đề tiếng Việt mới.
- Test VD-32: unit kiểm nhãn audit và chữ thông báo đúng chuỗi SPEC, ở `audit-action-catalog.gate-spec.ts` (dòng có sẵn) và spec chữ thông báo cạnh tệp; http kiểm `summary` trong `openapi.json`.
- Commit `docs(catalog): name the vendor seat reconciliation (R5)`.

**R7:**

- `requests/purchase-invoice/purchase-invoice-plan.service.ts`:
  - Đổi `ensureNoK2SeatPurchase` thành `refuseK2ByRequest(requestId: string, provisioningType: string | undefined, tx?: DbTx): Promise<void>`. K2 ⟹ luôn ném `PurchaseInvoiceRefusedError('SEAT_PURCHASE_REQUIRED', undefined, { seatPurchaseIds })`.
  - Giữ đúng vị trí gọi hiện có (sau kiểm phạm vi, trạng thái, nhà cung cấp).
  - Bỏ nhánh `POOL_TOP_UP` theo Request trong `poolOf` cho đường **tạo**. Đường xác nhận (`:314-364`) giữ.
- Mô tả 422 ở `purchase-invoices.controller.ts:103-126`.
- **Test:**
  - `purchase-invoice-plan.service.spec.ts`: VD-30 U (MUT-5).
  - `test/integration/requests/purchase-invoice-pool-variance.integration-spec.ts:289`: ca `POOL_TOP_UP` theo `requestId` ⟹ VD-30 I (422). Giữ ca K1/K4 (VD-31) và ca K2 theo `seatPurchaseId`.
- Commit `fix(requests): refuse K2 invoices filed against a request (R7, BL-#96)`.

### Task A4 — R6: `planSwitch` trên 4 danh sách

**Tạo:**

- `src/modules/requests/plan-switch/plan-switch-briefs.service.ts`:
  - `PlanSwitchBriefsService.briefsOf(switches: readonly { requestId: string; fromAssignmentId: string }[]): Promise<Map<string, PlanSwitchBrief>>`.
  - Gọi đúng 1 lần `LicensingApi.findAssignmentsByIds` và 1 lần `CatalogApi.findPlanSeatTargets` cho cả lô.
  - `PlanSwitchBrief = { fromAssignmentId: string; fromPlan: { id: string; name: string } }`.
  - Đăng ký provider ở `requests.module.ts`.

**Sửa** dto, mapper, service của:

- `need-decision-queue/`;
- `grant-queue/`;
- `spend-approval-view/spend-approval-view.service.ts` + DTO của `GET /spend-approvals`;
- `my-requests/` (`my-requests.{dto,mapper,service,repo}.ts`).

Mỗi repo đọc thêm `switch_from_assignment_id` của trang. Cột này có sẵn trên Request đổi gói; nếu tên khác thì lấy tên ở `plan-switch` repo hiện có.

**Test:**

- `test/integration/requests/plan-switch-lists.integration-spec.ts`:
  - VD-28: 4 route, có ca Request thường `null`.
  - VD-29: `QueryCounter` từ `test/support/query-count.ts`, app tạo qua `createHttpTestApp({ appDatabaseUrl })` như `query-count-harness.integration-spec.ts`. Số `dataStatements` của trang có 1 dòng đổi gói bằng số của trang có 10 dòng.

**Các bước:**

- [ ] Viết test, code, sinh lại tệp sinh.
- [ ] Commit `feat(requests): show the plan switch on the request lists (R6, BL-#52)`.

### Task A5 — R3: tier

**Migration M2** `20261231005900_catalog_plan_tier`:

- Thêm cột theo SPEC.
- Điền dữ liệu: `UPDATE plans SET tier = left(btrim(name),100), normalized_tier = <searchKey SQL> WHERE provisioning_type = 'K2'`.
  - `<searchKey SQL>` là biểu thức SQL tương đương `src/core/search-key.ts`. Người code đọc hàm này và viết đúng biểu thức. Nếu hàm dùng thứ SQL không làm được (vd. bỏ dấu tiếng Việt) thì điền `normalized_tier` bằng một script Node trong migration theo mẫu repo; không có mẫu thì `GAP`, dừng.
- Thêm CHECK.

**Sửa:**

- `catalog/plan/plan.{dto,policy,service,repo,mapper,types}.ts`:
  - `tier` bắt buộc khi K2, cấm khi kiểu khác, giới hạn 1–100.
  - `normalizedTier = searchKey(tier)`.
  - Sửa tier ⟹ `PlanService` khóa theo thứ tự kỳ (mọi kỳ có dòng đang chạy của gói, id tăng) → dòng → plan, rồi kiểm bất biến sau sửa ⟹ 409 `PLAN.TIER_IN_USE`.
- `catalog/subscription/lines/subscription-lines.service.ts` (tạo kỳ), `catalog/subscription-line/subscription-line.service.ts` (thêm dòng):
  - Sau khi khóa plan, đọc lại `normalized_tier` của mọi dòng đang chạy của kỳ, so với gói mới ⟹ 409 `SUBSCRIPTION.TIER_MISMATCH`.
  - "Đang chạy" = cùng điều kiện mà `SUBSCRIPTION.DUPLICATE_PLAN` đang dùng ở chính tệp đó.
- `catalog/subscription/period/subscription-period.service.ts` `recordNext`: **không** kiểm tier khi chép dòng sang kỳ mới (SPEC R3.4).
- Mã lỗi mới: `subscription.errors.ts`/`.http-errors.ts` và `plan.errors.ts`/`.http-errors.ts`, kèm ví dụ OpenAPI.
- Seed `src/cli/seed/fixture/shared-demo-v5/catalog*.ts`: tier cho mọi gói K2.
- Fixture SQL tạo plan K2 phải thêm `tier` và `normalized_tier`: `test/support/expansion-world.ts:57`, `request-ticket-harness.ts:180`, `w3-lines-world.ts:90`, và mọi kết quả của `git grep -n "INSERT INTO \"\?plans" -- test`.

**Test:**

| Tệp                                                              | Việc                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `catalog/plan/plan.policy.spec.ts`                               | VD-22 U (MUT-4b), VD-26                                                               |
| `test/integration/catalog/subscription-tier.integration-spec.ts` | VD-21 → VD-25 (MUT-4a) + ca hai kết nối: sửa tier và thêm dòng cùng lúc ⟹ một bên 409 |
| `test/http/catalog/plan*.http-spec.ts`                           | VD-26 H                                                                               |

**Các bước:**

- [ ] Migration, code, seed, fixture, test, sinh lại tệp sinh.
- [ ] Commit `feat(catalog): one tier per subscription (R3, BUG-15)`.
- [ ] Cuối làn: CI và nightly trên SHA cuối. MUT-4b, MUT-5 chạy trên máy; MUT-4a, MUT-5 chạy trên CI. Ghi `PROGRESS-D3-A-CAT.md`.

## Làn A-req (Neon; nhánh `feat/d3-a-req`; bắt đầu khi 1c đã merge hết)

### Task R2 — đề xuất `NEW_APPLICATION`

**Migration M3** `20261231010000_licensing_proposal_new_application`, trên bảng `department_software_proposals`:

- `kind TEXT NOT NULL DEFAULT 'CATALOG' CHECK (kind IN ('CATALOG','NEW_APPLICATION'))`.
- `ALTER COLUMN application_id DROP NOT NULL`.
- Cột intake (NULL được):
  - `software_name VARCHAR(200)`, `normalized_software_name VARCHAR(200)`;
  - `homepage_url VARCHAR(500)`, `vendor_name VARCHAR(200)`;
  - `purpose TEXT`, `expected_users INT`;
  - `data_class TEXT CHECK IN ('NONE','INTERNAL','PERSONAL','SENSITIVE')`;
  - `needs_sso BOOLEAN`, `integration_note TEXT`, `alternatives_considered TEXT`;
  - `internal_software BOOLEAN`, `expected_plan_note TEXT`, `reference_url VARCHAR(500)`.
- Cột phiếu xét (NULL được):
  - `review_admin_console BOOLEAN`, `review_sso BOOLEAN`, `review_member_export BOOLEAN`;
  - `review_control_level TEXT`: chữ, giá trị như enum Prisma `ControlLevel`; CHECK liệt kê đúng các giá trị enum hiện có;
  - `review_security_evidence TEXT CHECK IN ('SOC2','ISO27001','OTHER','NONE')`;
  - `review_data_location VARCHAR(200)`, `review_security_opinion TEXT`.
- CHECK:
  - `kind = 'CATALOG'` ⟹ `application_id IS NOT NULL` và mọi cột intake/review NULL.
  - `kind = 'NEW_APPLICATION'` ⟹ các cột intake bắt buộc NOT NULL.
  - `state = 'ACCEPTED'` ⟹ `application_id IS NOT NULL`.
  - `kind = 'NEW_APPLICATION' AND state = 'ACCEPTED'` ⟹ các cột review bắt buộc NOT NULL.
- Index:
  - Xóa index mở cũ (tên lấy ở migration `20261113002600:68-70`).
  - Tạo `department_software_proposals_open_catalog` UNIQUE `(department_id, application_id, plan_id) WHERE state='PENDING' AND kind='CATALOG'`. Giữ nguyên biểu thức xử lý `plan_id` NULL như index cũ.
  - Tạo `department_software_proposals_open_new` UNIQUE `(department_id, normalized_software_name) WHERE state='PENDING' AND kind='NEW_APPLICATION'`.

**Sửa** `licensing/department-tools/department-software.{dto,types,policy,repo,mapper}.ts`, `department-software-proposal.service.ts`, `department-software-proposals.controller.ts`, `department-software.errors.ts`/`.http-errors.ts`:

- Body tạo: `z.union([catalogBody /* không kind hoặc kind:'CATALOG' */, newApplicationBody])`, theo trường và ràng buộc ở SPEC R2.1. `normalizedSoftwareName = searchKey(softwareName)`.
- Kiểm trùng: gọi `CatalogApi.findCatalogEntryOfSoftware`, dùng nguyên chữ ký public hiện có ở `catalog.api.ts:105-119`.
  - Thấy ứng dụng ⟹ ném `DepartmentSoftwareAlreadyInCatalogError(applicationId)`, map 409 `DEPARTMENT_SOFTWARE.ALREADY_IN_CATALOG`.
  - Vi phạm index mở ⟹ map sang `DepartmentSoftwareProposalOpenError` có sẵn.
- Chấp nhận `NEW_APPLICATION`: thứ tự kiểm và các mã theo SPEC R2.5. Ghi một `updateMany({ where: { id, state: 'PENDING' }, data: { state, applicationId, planId, review…, decided… } })`; `count = 0` ⟹ `DepartmentSoftwareProposalDecidedError`. Sau đó `ensureEntry` có sẵn.
- `KIND_MISMATCH`: đọc `provisioningType` của gói qua `CatalogApi` (hàm đọc gói có sẵn được dùng ở `assertInCatalog`).
- Thông báo: dùng mã có sẵn của đề xuất; tham số tên lấy `applicationName ?? softwareName`.
- DTO đọc: `kind`, `intake | null`, `review | null`; `applicationId` / `applicationName` nullable.
- Seed `src/cli/seed/steps/software-list.steps.ts`: thêm 2 đề xuất `NEW_APPLICATION` (một `PENDING`, một `ACCEPTED`).

**Test:**

| Tệp                                                                                  | Việc                                    |
| ------------------------------------------------------------------------------------ | --------------------------------------- |
| `licensing/department-tools/department-software.policy.spec.ts`                      | VD-6 U, VD-9 U (MUT-1), VD-12 U (MUT-3) |
| `test/integration/licensing/department-software-new-application.integration-spec.ts` | VD-5 → VD-15 (MUT-2 CI ở VD-11)         |
| `test/http/licensing/department-software-proposals.http-spec.ts` (tạo nếu chưa có)   | VD-16 H                                 |

**Các bước:**

- [ ] Migration, code, seed, test, sinh lại tệp sinh.
- [ ] Commit `feat(licensing): heads propose new applications for IT review (R2)`.

### Task R12 — gỡ luồng case B

**Xóa:**

- Thư mục `src/modules/requests/assessment/`, `assessment-queue/`, `proposal-review/`.
- Provider và controller của các thư mục đó ở `requests.module.ts`, `requests-http.module.ts`.

**Sửa:** mọi tệp ở mục "src ngoài 3 thư mục" của `R12-INVENTORY.md`:

- Bỏ nhánh `NEW_SOFTWARE`, `AWAITING_IT_ASSESSMENT`, `IT_REJECTED`, `IT_ASSESSMENT`, `proposalPolicy`, khối `proposal`.
- **Giữ** mọi chỗ là `NEW_APPLICATION` của R2.
- Ghi chú riêng cho:
  - `access-request.policy.ts` (`ACCESS_REQUEST_BRANCHES`, `proposalPolicy`);
  - `status/rules/status-rules-progress.policy.ts:75-128`;
  - `need-decision.policy.ts`;
  - `cancellation/beneficiary-gone-scope.policy.ts:22-35`;
  - `request-timing.dto.ts:42,82`;
  - `budgets/year-start-commitments.repo.ts:210,249`;
  - mã audit, chữ thông báo, `app/messages/*` của luồng.
- Seed:
  - `src/cli/seed/steps/request.steps.ts:107-140` và `shared-demo-v5/requests.ts:122-145`: xóa Request case B.
  - `test/support/seed-demo-v5-states.ts:16-17` và số đếm `seed-rerun.integration-spec.ts:61,258-259,306`: cập nhật đúng số mới. Ghi bảng trước/sau vào PROGRESS; điều phối duyệt.

**Test** (danh sách `test/` và spec trong `src` ở INVENTORY):

- Tệp chỉ kiểm luồng cũ ⟹ xóa, lý do trong thân commit.
- Tệp kiểm cả luồng cũ lẫn case A (vd. `step-sla.integration-spec.ts:164-184`, `my-requests-read.integration-spec.ts:81-82`, `request-status-notifications.integration-spec.ts:167,419-474`) ⟹ chỉ bỏ phần case B, giữ phần case A.
- `access-request-internal-registration.integration-spec.ts` ⟹ xóa. Thay bằng VD-12 ở task R2.

**Migration M4** `20261231010100_requests_drop_new_software`:

- Theo SPEC R12.3. Chép kỹ thuật tháo/tạo lại enum từ `prisma/migrations/20261231001500_requests_drop_retired_enum_values/migration.sql:28-93`, precheck từ `20261231001300_personnel_drop_transfer_reviews`.
- Phải liệt kê từ DDL mới nhất (`git grep` trong `prisma/migrations`) mọi CHECK, index, trigger tham chiếu các enum hoặc giá trị bị bỏ, gồm `access_requests_plan_check` và ba cột dùng `AccessRequestStepKind` (`access_request_steps`, `controlled_wait_alerts`, `step_sla_reminders`, tên thật lấy ở Prisma). Bảng liệt kê ghi đầu tệp migration dưới dạng chú thích.
- Test: `test/integration/requests/new-software-drop-migration.integration-spec.ts`, theo mẫu `retired-enum-values-migration.integration-spec.ts`:
  - VD-19: DB có 1 Request `NEW_SOFTWARE` ⟹ migration lỗi, schema giữ (MUT-16).
  - VD-20: DB trống ⟹ thành công.
  - `test/http`: VD-17 (10 route 404), VD-18 (schema).

**Các bước:**

- [ ] Xóa, sửa, migration, seed, test, sinh lại tệp sinh. Số route ghim giảm 10.
- [ ] Commit `refactor(requests): remove the retired new-software request flow (R12)`.
- [ ] Cuối làn: CI và nightly. MUT-1, MUT-3 chạy trên máy; MUT-2, MUT-16 chạy trên CI. Ghi `PROGRESS-D3-A-REQ.md`.

## Làn B (Bảo, sau khi A-cat merge; nhánh `feat/d3-b`)

### Task B1 — R9

**Tạo** `src/modules/budgets/department-cycles/department-cycles.{controller,service,dto,repo,errors,http-errors}.ts` (SPEC §12.14.4 mục 2):

- `GET /v1/departments/:id/budget-cycles`, `operationId: 'departmentBudgetCycleList'`.
- Quyền: `RequireRolesOrGrants(['FINANCE','SPENDING_APPROVER','MANAGER'], ['MANAGER'])`, như `budget-cycles.controller.ts:261`.
- Service:
  - `MANAGER` ⟹ kiểm đang làm trưởng phòng của `id` qua `OrganizationReadApi.getHeadedDepartment`. Ngược lại ném lỗi phạm vi có sẵn, map 403 `BUDGET.NOT_YOUR_COST_CENTER`.
  - Phòng không có ⟹ 404 `DEPARTMENT.NOT_FOUND`.
  - Đọc kỳ bằng `CycleRepo.page` (lọc `state <> 'DRAFT'`, năm giảm dần).
  - Với mỗi năm, lấy Cost Center của phòng năm đó bằng hàm Cost Center-năm có sẵn (`BudgetFactsService` / `cost-center` repo; tên thật ghi vào PROGRESS).
  - Đọc theo lô trạng thái đề xuất BM-10 và phiên bản mới nhất được xem (dùng luật xem phiên bản hiện có).
- DTO riêng, không chứa trường tiền.

**Test:** `test/integration/budgets/department-budget-cycles.integration-spec.ts` (VD-44, VD-45 MUT-11, VD-46, kèm ca Finance và Người duyệt chi đọc được).

**Commit:** `feat(budgets): heads read the budget cycles of their department (R9)`.

### Task B2 — R11

**Sửa:**

- `budgets/adjustment/budget-adjustment.dto.ts` `requestAllowed`: cho phép `FROM_SHARED_POOL` mang `adjustmentRequestId`. Sửa mô tả trường và mô tả hai route.
- Test có sẵn đang cấm việc này ở `budget-pool-transfer.integration-spec.ts:149` ⟹ đổi kỳ vọng theo SPEC R11.

**Test:**

| Tệp                                                                      | Việc                                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `budget-adjustment.policy.spec.ts`                                       | VD-55 U                                                                    |
| `budget-adjustment.dto.spec.ts` (tạo nếu chưa có)                        | MUT-15 U                                                                   |
| `test/integration/budgets/pool-transfer-answers-ask.integration-spec.ts` | VD-53 (xin mã email rồi tạo, cùng payload), VD-54 (MUT-14), VD-55 I, VD-57 |
| http                                                                     | VD-56 cho cả hai cửa                                                       |

**Commit:** `feat(budgets): answer a head's ASK from the shared pool (R11)`.

### Task B3 — R10

**Migration M5** `20261231010200_budgets_review_target_value`: một câu `ADD VALUE`.

**Migration M6** `20261231010300_budgets_review_explanation_files`:

- Cột `budget_attachments.review_line_id UUID REFERENCES budget_review_lines(id) ON DELETE RESTRICT ON UPDATE CASCADE` + index `budget_attachments_review_line_id_idx`.
- Cột `budget_review_lines.explanation_needs_form_lines JSONB`.
- Bốn CHECK `budget_attachments_target_owner_check`, `…_proposal_status_check`, `…_uploaded_target_check`, `…_removed_target_check`, cùng `CREATE OR REPLACE FUNCTION budget_attachment_guard()`: **chép nguyên văn bản của migration 1c `20261231005600_budgets_form_documents` đã merge**, rồi thêm `REVIEW_EXPLANATION`:
  - chủ = `review_line_id`;
  - `num_nonnulls` thêm cột mới;
  - trạng thái như `ADJUSTMENT_REQUEST` (được `UPLOADED`) và thêm được chuyển `ATTACHED ⟹ REMOVED`;
  - `review_line_id` ghi một lần.
- Prisma: enum, cột, quan hệ ngược ở `BudgetReviewLine`.

**Tạo / sửa** (chép khuôn `ADJUSTMENT_REQUEST` của 1c; tên tệp 1c lấy trên `dev` sau merge):

- Khai tệp: `attachment/budget-attachment-uploads.controller.ts` thêm `POST /v1/budget-review-explanations/attachments` (`budgetReviewExplanationAttachmentDeclare`, `MANAGER`); `assertTargetRole` thêm nhánh.
- `attachment/budget-attachment.{types,dto}.ts`: mở enum đủ giá trị.
- `budgets/review/review-explanation-form.service.ts` (tạo): `ReviewExplanationFormService.check(actor, formAttachmentId: string, amountMinor: bigint): Promise<FormLines>`, theo `AskFormService.check` của 1c. Đọc `ProposalFormService.uploadedFormOf(employeeId, id, 'REVIEW_EXPLANATION', tx)` rồi `ProposalFormService.read` **ngoài** giao dịch.
- `budgets/review/review-explanation-attachment.binder.ts` (tạo): `bind(tx, { lineId, uploaderEmployeeId, formAttachmentId | null, evidenceIds })`, theo `AdjustmentRequestAttachmentBinder` của 1c. Khóa tệp cũ và mới (`lockManyAsc`): cũ ⟹ `REMOVED`, mới ⟹ `ATTACHED`.
- `budget-review-explanation.{dto,service,mapper}.ts`:
  - Body theo SPEC R10.2.
  - Service: gọi `check` trước giao dịch khi có tệp. Trong giao dịch: khóa kỳ `FOR SHARE` (như hiện có) → `BudgetReviewRepo.lockLine(tx, periodId, costCenterId)` (`SELECT … FOR UPDATE`, tạo trong `budget-review.repo.ts`) → binder → ghi giải trình + `explanation_needs_form_lines`.
  - Mã `BUDGET_REVIEW.NEEDS_FORM_INVALID` (mới, 422, `details: { problems, truncated }`).
- `BudgetReviewRepo` codec `REVIEW_EXPLANATION_FORM_LINES_CODEC`, như `ADJUSTMENT_REQUEST_FORM_LINES_CODEC`.
- Đọc: mapper dòng giải trình thêm `needsForm`, `evidence`; đọc tệp theo lô.
- `assertCanRead` thêm nhánh `REVIEW_EXPLANATION` (Finance, Người duyệt chi, trưởng phòng của Cost Center của dòng).
- Test cũ gửi `amount > 0` không tệp (`budget-review-explanation.integration-spec.ts:70,240-253`) ⟹ thêm tệp BM-10 vào fixture theo SPEC R10.3. Ca kiểm luật cũ giữ cho `amount = 0`.

**Test:**

| Tệp                                                                          | Việc                                                      |
| ---------------------------------------------------------------------------- | --------------------------------------------------------- |
| `review-explanation-form.service.spec.ts`                                    | VD-48 U, VD-49 U (MUT-12)                                 |
| `test/integration/budgets/review-explanation-needs-form.integration-spec.ts` | VD-47 → VD-52 (MUT-13 CI ở VD-52) + `VD-51b`              |
| migration integration                                                        | Gắn tệp đích chéo bị CHECK chặn; các đích 1c vẫn gắn được |

**Các bước:**

- [ ] Hai migration, code, test, sinh lại tệp sinh.
- [ ] Commit `feat(budgets): back the year-end needs of a review explanation with BM-10 (R10)`.
- [ ] Cuối làn: CI và nightly. MUT-12, MUT-15 chạy trên máy; MUT-11, MUT-13, MUT-14 chạy trên CI. Ghi `PROGRESS-D3-B.md`.

## Làn C (Neon, sau khi A-req merge; nhánh `feat/d3-c`)

### Task C1 — R8

**Migration M7** `20261231010400_licensing_role_right_values`: bốn câu `ADD VALUE` theo SPEC §4.

**Migration M8** `20261231010500_licensing_role_right_flag`:

- Cột `role_right` và CHECK theo SPEC.
- Nếu `document_attachments` có CHECK theo `evidence_owner_kind` / `purpose` (tìm bằng `git grep -n "evidence_owner_kind" -- prisma/migrations`) ⟹ tạo lại CHECK từ bản mới nhất, thêm giá trị mới.
- Prisma: `catalog.prisma`, `licensing.prisma`.

**Tạo** `src/modules/licensing/role-right/`:

| Tệp                                                 | Nội dung                                                                                                                                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `role-right.controller.ts`                          | `POST /v1/role-rights` (`roleRightGrant`, `IT_ADMIN`); `GET /v1/role-rights` (`roleRightList`, `SUPER_ADMIN`, `IT_ADMIN`, phân trang chuẩn); `GET /v1/role-rights/:assignmentId/evidence` (`roleRightEvidenceList`) |
| `role-right.dto.ts`                                 | Body theo SPEC R8.1                                                                                                                                                                                                 |
| `role-right.policy.ts`                              | Thứ tự kiểm theo SPEC R8.2 (hàm thuần trên dữ kiện đã khóa)                                                                                                                                                         |
| `role-right.service.ts`                             | Xem bên dưới                                                                                                                                                                                                        |
| `role-right.repo.ts`                                | Đọc danh sách                                                                                                                                                                                                       |
| `role-right.errors.ts`, `role-right.http-errors.ts` | `ROLE_RIGHT.NOT_SPENDING_APPROVER` 422, `ROLE_RIGHT.NO_FREE_SEAT` 409, `ROLE_RIGHT.ALREADY_HELD` 409, `ROLE_RIGHT.EVIDENCE_INVALID` 422                                                                             |
| `role-right-ended.listener.ts`                      | Xem bên dưới                                                                                                                                                                                                        |

`role-right.service.ts`, `grant(actor, body)`, chạy trong **một** `runner.run`:

1. `IdentityAccessApi.lockSpendingApproverAmong(tx, [beneficiaryEmployeeId])`.
2. Kiểm IT phụ trách nguồn bằng hàm phụ trách có sẵn của thuê bao/lô.
3. K2: `CatalogApi.lockSeatTarget(tx, { kind: 'SUBSCRIPTION_LINE', … })` (dùng đúng kiểu `SeatTargetRef` hiện có), kiểm còn _Trống_. K4: khóa lô bằng API khóa lô của `catalog/public`, chọn khóa _Trống_ id nhỏ nhất.
4. Kiểm `ALREADY_HELD` bằng hàm đọc Assignment đang giữ có sẵn.
5. `AssignmentRepo.insert(tx, { source: 'ROLE_RIGHT', roleRight: true, costCenterId: null, … })`. Các trường khác như đường cấp theo Request: `validFrom = hôm nay`, `grantedOn = hôm nay`, `accountIdentifier` chuẩn hóa như `createFromRequest`.
6. Chiếm ghế: K2 dùng hàm chiếm ghế của đường cấp hiện có. K4: `LicenseKeyAssignmentService.assign(tx, …)`.
7. `CatalogApi.attachEvidence(tx, actor, { owner: { kind: 'LICENSE_ASSIGNMENT', id }, purpose: 'ROLE_RIGHT_EVIDENCE', documentIds })`. `DocumentAttachRefusedError` ⟹ `ROLE_RIGHT.EVIDENCE_INVALID`.
8. Audit `ROLE_RIGHT.GRANTED`; thông báo `ROLE_RIGHT_GRANTED` cho Super Admin.

Các bước 5–6 phải dùng đúng hàm chiếm ghế/gắn khóa mà đường hoàn tất cấp (`provisioning-tasks.controller.ts:204` → service) đang dùng. Ghi tên thật vào PROGRESS.

`role-right-ended.listener.ts`:

- `static binds = [ApprovalRoleChangeListeners]`.
- `role === 'SPENDING_APPROVER' && fromEmployeeId` ⟹ đọc Assignment đang hiệu lực `role_right = true` của người đó, sắp theo `compareSeatLockOrder`, gọi `LicensingApi.openRevocation(tx, SYSTEM, { source: 'ROLE_ENDED', decision: { decidedRole: <giá trị hệ thống mà nguồn TIME_LIMITED_EXPIRY đang dùng> }, … })`.

**Sửa khác:**

- `licensing/public/licensing.types.ts`: `REVOCATION_SOURCES` thêm `ROLE_ENDED`.
- `provisioning/revocation-open.policy.ts`: `hasStandardDeadline` thêm `ROLE_ENDED`.
- `assignment/assignment-carry.repo.ts:34`: chép `role_right`.
- `licensing/seat-history/assignment-seat-month.repo.ts:79-101`: trả thêm `roleRight`.
- `budgets/seat-month/seat-month-plan.policy.ts:137`: `segment.roleRight` ⟹ `costCenterId = null`.
- `catalog`: `EvidenceOwnerKind` / `DocumentPurpose` mở thêm giá trị ở types/DTO; đăng ký `EvidenceOwnerReader` cho `LICENSE_ASSIGNMENT` (extension point `catalog.extension-points.ts:10`) trong `licensing`, để link tải kiểm quyền: Super Admin, IT phụ trách.
- `audit` catalog hành động, chữ thông báo (vi/en), `notification-target.policy.ts`, `notifications.types.ts`: mã mới.
- `licensing.module.ts`: provider và controller mới.

**Test:**

| Tệp                                                                  | Việc                                                                  |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `role-right.policy.spec.ts`                                          | Thứ tự kiểm                                                           |
| `test/integration/licensing/role-right.integration-spec.ts`          | VD-33 → VD-40, VD-42, VD-43, `VD-39b` (MUT-6, MUT-7, MUT-8, MUT-9 CI) |
| `test/integration/budgets/role-right-seat-month.integration-spec.ts` | VD-41 (MUT-10 CI)                                                     |

**Các bước:**

- [ ] Migrations, code, test, sinh lại tệp sinh.
- [ ] Commit `feat(licensing): role rights of the spending approver (R8, QĐ-121b)`.
- [ ] CI và nightly; MUT trên CI. Ghi `PROGRESS-D3-C.md`.

## VD → test

| VD                                                  | Tệp                                                                                                                                                                 | Task |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 1–4                                                 | `request-limits.policy.spec.ts`, `request-limits.integration-spec.ts`, `operating-parameters-http.integration-spec.ts`, `request-ticket-submit.integration-spec.ts` | A1   |
| 5–15                                                | `department-software.policy.spec.ts`, `department-software-new-application.integration-spec.ts`                                                                     | R2   |
| 16                                                  | `department-software-proposals.http-spec.ts`                                                                                                                        | R2   |
| 17–20                                               | http OpenAPI/route, `new-software-drop-migration.integration-spec.ts`, `seed-rerun`                                                                                 | R12  |
| 21–26                                               | `plan.policy.spec.ts`, `subscription-tier.integration-spec.ts`, http plan                                                                                           | A5   |
| 27                                                  | `plan-http.integration-spec.ts` + read-contract specs                                                                                                               | A2   |
| 28–29                                               | `plan-switch-lists.integration-spec.ts`                                                                                                                             | A4   |
| 30–31                                               | `purchase-invoice-plan.service.spec.ts`, `purchase-invoice-pool-variance.integration-spec.ts`                                                                       | A3   |
| 32                                                  | gate audit + spec chữ thông báo + http                                                                                                                              | A3   |
| 33–43, 34b–34e, 38b, 38c, 39b–39d, 39f–39h, 42b–42e | `role-right.integration-spec.ts` (mọi ca có hậu tố), `role-right-seat-month.integration-spec.ts`                                                                    | C1   |
| 44–46, 44b, 44c, 45b, 45c                           | `department-budget-cycles.integration-spec.ts` (mọi ca có hậu tố)                                                                                                   | B1   |
| 47–52, 51b                                          | `review-explanation-form.service.spec.ts`, `review-explanation-needs-form.integration-spec.ts`                                                                      | B3   |
| 53–57                                               | `budget-adjustment.policy.spec.ts`, `pool-transfer-answers-ask.integration-spec.ts`, http                                                                           | B2   |

## Tệp chung và thứ tự tích hợp

| Tệp                                                                                                                                          | Ai sửa                                                   | Quy ước                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `openapi.json`, `docs/generated/*`, `test/support/*manifest*`, `openapi-presentation.http-spec.ts`                                           | Mọi làn                                                  | Bên merge sau rebase rồi **sinh lại**, không chép tay. Số route tính lại: A-cat 0, A-req +0 −10, B +2 (C1 tách sang Đợt 3b) |
| `src/modules/licensing/public/licensing.types.ts`                                                                                            | A-cat (bỏ `dataLossOnRemoval`), C (`REVOCATION_SOURCES`) | C sau A-cat                                                                                                                 |
| `src/modules/notifications/public/notifications.types.ts`, `notification-texts-*`, `notification-target.policy.ts`, `audit/action-catalog/*` | A-cat (R5), A-req (gỡ mã cũ), C (mã mới)                 | Giữ cả hai phía; gỡ mã của luồng cũ chỉ ở A-req                                                                             |
| `src/cli/seed/**`                                                                                                                            | A-cat (tier, bỏ trường), A-req (gỡ case B, thêm đề xuất) | Bên sau rebase                                                                                                              |
| `requests/requests.module.ts`                                                                                                                | A-cat (R6 provider), A-req (gỡ provider)                 | Bên sau rebase                                                                                                              |
| `prisma/models/*.prisma`                                                                                                                     | Mọi làn có migration                                     | Giữ cả hai phía                                                                                                             |

Merge dự kiến: A-cat → A-req → B → C. Lệch thứ tự thì điều phối đổi tên migration trước khi merge.

---

## Sửa 0.4 (thắng phần trên; đi cùng SPEC 0.4 §11)

### Chung

- Nightly chạy trên SHA cuối: `gh workflow run nightly.yml --ref <nhánh> -f ref=<SHA 40 ký tự>`. Input là `ref` của `nightly.yml:9-15`.
- `test/support/openapi-example-route-codes-*.ts` và `openapi-example-messages-*.ts` cũng là tệp chung, như các manifest.
- Đường SPEC trong repo: `docs/reviews/packages/d3-luat-request-2026-12-16/SPEC.md`. Bản làm việc ở `.dev` không còn dùng.

### A1 — thêm tệp

**Caller của `LimitSettings` / `settings()` phải sửa:**

- `group-request-submission/group-request.service.ts:81-82,124-125`
- `request-intake/access-request.service.ts:129-137,213`
- `request-ticket-submission/request-ticket-submission.service.ts:49`
- `assessment/proposal.service.ts:60-61`: case B còn sống tới R12, nên phải sửa để build được.

**Literal `OPEN_LIMIT_REACHED` / `openLimitReached` phải gỡ:**

- `group-request.dto.ts:50`
- `request-submission/access-requests.controller.ts:94`
- `proposal-review/proposals.controller.ts:114-119`
- `renewal-request.http-errors.ts:78`
- `src/app/messages/requests-need.messages.ts:134`

**Thứ tự refusal của preview:** giữ như `request-preview.service.ts:26-37`, chỉ bỏ GH-2.

**Test phải sửa:**

- `group-request.policy.spec.ts:161-167`
- `access-request.service.spec.ts:73,283-290`
- `request-preview-plan-switch.service.spec.ts:91`
- `request-ticket-plan-switch.service.spec.ts:93,119`
- `request-ticket-precheck.service.spec.ts:213-215,244-320`
- `request-ticket-submission.service.spec.ts:55`
- `request-ticket.policy.spec.ts:67-132`
- `parameter-definitions.policy.spec.ts:101-103,153,238`
- `operating-parameters-http.integration-spec.ts:157,629`. Dòng 659 là vòng kiểm 404, VD-3 thêm khóa vào vòng đó.

### A2 — thêm tệp

- Quét cả `data_loss_on_removal` và `DATA_LOSS_NOTE_REQUIRED`, không chỉ camelCase.
- Sửa thêm:
  - `plans.controller.ts:43-55`
  - manifest catalog `:138,181`
  - `test/integration/licensing/department-software-facade.integration-spec.ts:159-162`
  - `handover-removed.integration-spec.ts:20`
  - `test/support/flows/flow-annual-subscription.ts:124-125`
  - `test/http/catalog/requestable-software.http-spec.ts:90,218`
  - `requestable-software.integration-spec.ts:241`
  - `plan-http.integration-spec.ts:166`
  - `assignment-expiry-queue.integration-spec.ts:83`
- Test migration dựng schema lịch sử (trước M1) giữ nguyên cột.

### A3 — R7, R5

- R7 làm theo SPEC 0.4 §11.9.
- R5: kỳ vọng chữ đặt ở `notification-text.table.spec.ts:32`; kỳ vọng `summary` đặt ở `test/http/platform/openapi-presentation.http-spec.ts` (thêm một ca).

### A4 — R6

Theo SPEC §11.8. Sửa:

- `need-decision-queue.{controller,service,mapper}.ts`
- `spend-approval-view/spend-approval-queue.service.ts` + mapper/DTO danh sách
- `grant-queue.repo.ts:126,143` + mapper/DTO
- `my-requests.{repo,service,mapper,dto}.ts`

Chỗ giao với R12: A4 thêm `planSwitch`; R12 bỏ `proposal` ở `need-decision-queue.mapper.ts`, `spend-approval.mapper.ts`. Bên merge sau rebase, giữ cả hai phía.

### A5 — R3

Theo SPEC §11.1.

- Bỏ cột `normalized_tier` khỏi M2 và Prisma.
- Fixture tạo gói K2 phải có `tier`:
  - qua HTTP và helper: `plan-declaration.http-spec.ts:22`, `application-catalog.http-spec.ts:14`, `flow-annual-subscription.ts:124`, `request-harness.ts:278`;
  - seed serializer: `src/cli/seed/steps/catalog.steps.ts:120-140`;
  - mọi `INSERT INTO plans` trong `test/`.
- Kỳ nhiều dòng trong fixture: mọi dòng cùng tier.
- Test thêm:
  - `subscription-tier.integration-spec.ts`: VD-25b (hai kết nối), PATCH đổi kiểu, `DECLARE`.
  - `plan-http.integration-spec.ts:685-693`: giữ lỗi cũ của việc đổi kiểu.

### R2

Theo SPEC §11.2. Sửa:

- Prisma `DepartmentSoftwareProposal`: `applicationId String?`, quan hệ `Application?`.
- Controller acceptance đọc `@Body()` theo DTO `newApplicationAcceptance` khi đề xuất là `NEW_APPLICATION`. Validate body trong service sau khi đọc `kind`, lỗi map 422.
- `department-software-notice.service.ts`, `notifications/inbox/inbox.policy.ts:299-300`, `notification-texts-licensing.types.ts:282-305`.
- Seed `software-list.steps.ts:63-104`: thứ tự tạo đề xuất ⟹ tạo ứng dụng/gói ⟹ chấp nhận.

Test thêm: `test/integration/licensing/department-software-proposals-http.integration-spec.ts:134,295,372,392`. Ca chấp nhận `CATALOG` cũ (không body) giữ xanh. Ca thông báo kiểm tham số tên.

### R12

Theo SPEC §11.3.

**Xóa thêm** thư mục `requests/assessment-decision/`, `requests/catalog-link/`.

**Test ngoài inventory (gọi helper/route cũ):** bỏ phần case B, giữ phần case A.

- HTTP:
  - `test/http/catalog/plan-declaration.http-spec.ts:196-198`
  - `test/http/requests/dot-1-removed-fields.http-spec.ts:47,55,99,176`
  - `request-amount-term.http-spec.ts:38`
  - `request-drafts.http-spec.ts:131`
  - `request-limits.http-spec.ts:42`
  - `request-project-label.http-spec.ts:15`
- Integration `test/integration/requests/`:
  - `access-request-assessor-in-charge:34-54`
  - `beneficiary-gone-cancellation:139,366`
  - `commitment-request-facts:55-71`
  - `employee-not-started:62`
  - `finance-setup-gate:120`
  - `request-device-bound-plan:138-144`
  - `request-limits:113`
  - `spend-approval:234-235`
  - `spend-budget-check:261-264`
  - `spending-approver-party:75`
  - `step-reassignment-paid:73`
  - `super-admin-cannot-request:33`
- Integration `personnel`: `departure-block-moment:87,189,342`.
- Unit và support:
  - `catalog-link-department-list.service.spec.ts` (xóa cùng thư mục)
  - `repricing.service.spec.ts:5,37`
  - `quote-pricing.policy.spec.ts:2`
  - `access-request-query.service.spec.ts:11,122`
  - `test/support/decision-checklist.ts:112`
  - `openapi-example-messages-w4-c-view.ts:7`

Test dùng helper ở ca case A: đổi helper sang tạo Request case A tương đương; ca chỉ kiểm case B thì xóa. Lý do ghi trong thân commit.

**Test migration lịch sử** có trong inventory: ghi schema đích của từng test vào PROGRESS trước khi sửa. Test dựng schema trước M4 giữ khả năng kiểm lịch sử.

**M4 và runbook** theo SPEC §11.3.4–§11.3.5. VD-19 có một ca cho mỗi cột precheck.

### B1, B2, B3

- B1 theo SPEC §11.5:
  - DTO theo cặp năm–Cost Center;
  - `CycleRepo.page(…, { excludeDraft })`;
  - `VersionRepo.latestOf` theo lô.
- B2 theo SPEC §11.6.
- B3 theo SPEC §11.7:
  - M6 thêm cột `explanation_needs_form_attachment_id` và sửa guard `budget_review_lines_explanation_guard` (bản mới nhất ở `20261113102200_rv3_budget_review_explanations`).
  - Test cũ dùng body dương qua helper (`budget-review-explanation.integration-spec.ts:70,234-276,289-335`): thêm tệp BM-10.
  - Thêm VD-51c, VD-51d.

### C1

Theo SPEC §11.4.

**Tệp thêm:**

- `licensing/provisioning/tasks/provisioning-grant-writer.service.ts`: gọi `ProvisioningFreeSeatService.takeFreeSeat` (tệp mới cấp capability, SPEC §12.13.2).
- `assignment/assignment.repo.ts`: `NewAssignment` thêm `grantedOn`, `roleRight`.
- `assignment/assignment-carry.repo.ts`: chép cờ; bỏ qua hàng của người đã thôi vai.
- `role-right/role-right-evidence-read.listener.ts`.
- `role-right/role-right.controller.ts`: route link.
- `seat-history/assignment-seat-month.repo.ts`, facade types, `budgets/seat-month/seat-month-seat-facts.service.ts`, `seat-month-plan.policy.ts`.
- `assignment.dto.ts:14,27`, `department-tools.controller.ts:48`.
- M8: guard bất biến `license_assignments` và hai CHECK của `20261222000100_it_evidence_owner`.

**Test thêm:** VD-37b, VD-42b, ca đổi vai giữa lúc gia hạn. Kiểm danh sách/chi tiết Assignment hiện có không lỗi khi gặp nguồn `ROLE_RIGHT`.

**MUT thêm:**

- MUT-17: carry chép quyền của người đã thôi vai ⟹ VD-42b đỏ.
- MUT-18: bỏ kiểm quyền đọc bằng chứng ⟹ VD-37b đỏ.
- MUT-19 (B3): bỏ kiểm lại trạng thái kỳ dưới khóa ⟹ `VD-51b` đỏ.

## Sửa 0.5 (đi cùng SPEC 0.5 §12)

- **A5:** `PlanService.update` bọc giao dịch trong vòng thử lại 3 lần, bắt `TierSetChanged`. Thay các khóa plan cũ theo §12.1. Test VD-25c.
- **R12:** chưa có code. Runbook do điều phối soạn theo §12.2 trước ngày deploy.
- **C1:**
  - K4 theo §12.3.
  - Carry và listener theo §12.4: `AssignmentCarryRepo.takeBack` dùng hàm có sẵn; không đọc vai trong carry.
  - Test: VD-34b, VD-34c, VD-38 (bản mới), VD-38b, VD-42b; MUT-17 mới.
- **B1:**
  - Tạo `VersionRepo.latestVisibleOf(pairs: readonly { costCenterId: string; year: number }[], states: readonly BudgetVersionState[] | null, tx?)`.
  - Câu SQL dựng tập cặp ở `department-cycles` repo mới (`department-cycles.repo.ts`).
  - Test: VD-44b, phân trang (2 Cost Center trong một năm với `pageSize = 1`), phòng chưa có Cost Center.
- **B3:**
  - Tạo `ProposalFormService.attachedFormOf(tx, attachmentId, target, ownerId)`, đặt cạnh `uploadedFormOf`.
  - Test VD-51e.

### Sửa sau review hẹp §12 (SPEC §12.8)

- **C1:**
  - K4 gọi `SharedPoolService.assertK4LotGrantable` (bỏ phép tự trừ).
  - `OpenRevocationInput.takeBackCarry` + nhánh trong `RevocationService.open`.
  - Listener chỉ gọi `openRevocation`.
  - Test: VD-34b (hai ca mới), VD-42b qua `takeBackCarry`. MUT-17: bỏ nhánh `takeBackCarry` ⟹ VD-42b đỏ.
- **B1:** SQL dựng tập cặp lọc theo vai trước khi đếm. Test VD-44c.

## Sửa 1.1 (đi cùng SPEC 1.1 §12.9 — thắng mọi mục trên, kể cả "Sửa 0.4" C1 dòng "bỏ qua hàng của người đã thôi vai" và MUT-17 cũ)

- **C1 (Neon):**
  - K4 theo SPEC §12.9.1: không gọi `assertK4LotGrantable`; lô `REQUEST` ⟹ 409 `NO_FREE_SEAT` (`LOT_RESERVED_FOR_REQUEST`).
  - Tệp thêm: `licensing/license-key/license-key.repo.ts` (`lockFreeOfLot`) + spec; `licensing/assignment/assignment-carry.repo.ts` (`liveSuccessorOf`, carry chép cờ **vô điều kiện**, không đọc vai); `licensing/public/licensing.types.ts` (`takeBackCarry`, `RoleEndRevocationOutcome`); `licensing/provisioning/revocation.service.ts` (`openForRoleEnd`); `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts` (thứ tự khóa §12.9.2) + spec; `licensing/provisioning/revocation-open.policy.ts` (chặn `takeBackCarry` ngoài `ROLE_ENDED`) + spec; listener thôi vai trong `licensing/role-right/`.
  - Spec hiện có phải cập nhật, không đổi kỳ vọng cũ: `revocation.policy.spec.ts` (danh sách nguồn ghim), `provisioning-revocation-open.service.spec.ts` (dựng `RevocationService`).
  - Test: VD-34b, VD-34c, VD-34d, VD-34e, VD-38 (bản §12.9.4), VD-38b, VD-42b, VD-42c, VD-42d ở `role-right.integration-spec.ts`.
  - MUT-17 (CI): bỏ nhánh `takeBack` ở ca K2 ⟹ VD-42b đỏ. MUT-17b (CI): ca K1 vẫn gọi `takeBack` ⟹ VD-42c đỏ.
- **B1 (Bảo):**
  - Mã lỗi, tập cặp, cặp mặc định theo SPEC §12.9.3; Cost Center của phòng lấy qua `OrganizationReadApi` rồi truyền vào `department-cycles.repo.ts`.
  - Tệp thêm: `budgets/budgets.module.ts` (đăng ký controller + provider của B1 trong chính task B1).
  - Test: VD-44b, VD-44c (so toàn bộ phản hồi hai trạng thái), VD-45b, VD-45c ở `department-budget-cycles.integration-spec.ts`.

## Sửa 1.2 (đi cùng SPEC 1.2 §12.10 — thắng mọi mục trên)

- **C1 (Neon):**
  - **Bỏ** khỏi "Sửa 1.1": `liveSuccessorOf`, `takeBackCarry`, `openForRoleEnd`, `RoleEndRevocationOutcome`, mọi sửa ở `revocation.service.ts`, `provisioning-revocation-opening-query.service.ts`, `revocation-open.policy.ts` cho việc thôi vai; bỏ `role-right-ended.listener.ts` (mục C1 ở trên và bảng tệp).
  - **Tệp thêm:** `licensing/role-right/role-right-end.job.ts` (`RoleRightEndSweeper`), `licensing/role-right/role-right-end.service.ts` (+ spec), `licensing/assignment/assignment.repo.ts` (`openRoleRights`), đăng ký provider sweeper + service trong module `licensing` (đúng chỗ các sweeper khác chạy ở worker), cập nhật `licensing/README.md`.
  - `assignment-carry.repo.ts`: chỉ chép cờ `role_right` vô điều kiện; không đọc vai.
  - `LicenseKeyAssignmentService.assign` cho K4 R8 với `licenseLotId`, `subscriptionId = null` (§12.10.4 mục 3).
  - Test (`role-right.integration-spec.ts`): VD-34b–34e, VD-38 (bản §12.10.4), VD-38b, VD-39, VD-39b, VD-39c, VD-39d (2 connection, barrier), VD-42, VD-42b, VD-42c.
  - MUT-17 (CI): bỏ bước kiểm vai ⟹ VD-39c đỏ. MUT-17b (CI): ứng viên bỏ hàng chưa bắt đầu ⟹ VD-42b đỏ.
- **B1 (Bảo):** cặp mặc định xét sau khi thêm (§12.10.4 mục 2); dữ kiện Cost Center qua ba hàm `OrganizationReadApi` ghi ở SPEC. Test thêm VD-45d, VD-46b ở `department-budget-cycles.integration-spec.ts`.

## Sửa 1.3 (đi cùng SPEC 1.3 §12.11 — thắng mọi mục trên)

- **C1 (Neon):**
  - `RoleRightEndSweeper` đăng ký ở `licensing/licensing.module.ts` cạnh `ExpiryRevocationSweeper` (API). **Không** sửa `worker.module.ts` (thay câu "chỗ các sweeper khác chạy ở worker" của "Sửa 1.2").
  - **Giữ** (không bỏ như "Sửa 1.2" có thể hiểu): `ROLE_ENDED` vào `REVOCATION_SOURCES` và `hasStandardDeadline` ở `licensing/provisioning/revocation-open.policy.ts` (+ spec), `revocation.policy.spec.ts` (danh sách nguồn ghim).
  - Tệp thêm: `licensing/public/licensing.types.ts` (`lateTaskRetry`), `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts` (+ spec: nhánh `lateTaskRetry` dùng `hasLiveRevocation`, ném `RevocationRetryError`), `licensing/provisioning/revocation-opening-query/revocation-retry.error.ts`, `licensing/assignment/assignment.repo.ts` (`openRoleRights`, thứ tự `(subscription_id NULLS LAST, id)`).
  - Test (`role-right.integration-spec.ts`): thêm VD-38c, VD-39e (barrier), VD-39f, VD-39g, VD-42d, VD-42e; VD-39d viết lại theo §12.11.8; VD-40 gọi `sweep`.
  - MUT-8: bỏ điều kiện `role_right = true` ở `openRoleRights` ⟹ VD-40 đỏ.
- **B1 (Bảo):** `ProposalRepo.latestOfPairs` (`budgets/budget/proposal.repo.ts`) chọn đề xuất `submittedAt DESC, id ASC`; test VD-45e, VD-46b (hai cặp có đề xuất) ở `department-budget-cycles.integration-spec.ts`.

## Sửa 1.4 (đi cùng SPEC 1.4 §12.12 — thắng mọi mục trên)

- **C1 (Neon):**
  - **Bỏ** khỏi "Sửa 1.3": `lateTaskRetry`, `revocation-retry.error.ts`, vòng thử lại.
  - `licensing/provisioning/revocation-opening-query/provisioning-revocation-opening-query.service.ts` (+ spec): khóa advisory `revocation-open:<assignmentId>` đầu `lock`. `docs/rules/database-business.md`: hàng `3b0`.
  - `licensing/role-right/role-right-end.service.ts`: tiêm `RevocationService` (mẫu `expiry/expiry-revocation.service.ts`), không gọi `LicensingApi`.
  - Test: VD-38c (hai thứ tự), VD-39e (barrier sau advisory), VD-39h, VD-42d, VD-42e theo §12.12.2. MUT-17c (CI): bỏ khóa advisory ⟹ VD-39e đỏ.
  - Hồi quy: chạy lại integration các luồng mở thu hồi hiện có (nghỉ việc, điều chuyển, hoàn trả, ghost seat, hết hạn) — không đổi kỳ vọng.
- **B1 (Bảo):** quyền xem tóm tắt Cost Center cũ của trưởng phòng trên R9 (§12.12.3); `latestOfPairs` mọi trạng thái; test VD-45e (có kỳ khác `DRAFT`), VD-46b (gọi bằng trưởng phòng), VD-46c.

## Sửa 1.5 (đi cùng SPEC 1.5 §12.13 — thắng mọi mục trên)

- **C1 (Neon):**
  - **Bỏ** khỏi "Sửa 1.4": khóa advisory, sửa `provisioning-revocation-opening-query.service.ts`, hàng `3b0` ở `database-business.md`, VD-39e, MUT-17c. Cổng mở thu hồi không đổi.
  - Tệp thêm: `licensing/provisioning/provisioning-free-seat.service.ts` (+ spec), đăng ký ở `licensing.module.ts`; `provisioning/tasks/provisioning-grant-writer.service.ts` gọi hàm mới (hành vi giữ, test cấp hiện có không đổi kỳ vọng).
  - `RoleRightEndService` / `RoleRightEndSweeper` theo đúng mẫu `licensing/expiry/expiry-revocation.service.ts` / `expiry-revocation.job.ts`.
- **B1 (Bảo):** VD-46c theo fixture SPEC §12.13.3.
- **Điều phối:** ghi BL-D3-1 vào `docs/reviews/backlog/BACKLOG.md`.

## Sửa 1.6 (đi cùng SPEC 1.6 §12.14 — thắng mọi mục trên)

- **R8 / task C1 / làn C tách sang Đợt 3b** (`D16-AH`). Mọi mục C1 ở trên (Task C1, "Sửa 0.4" C1, "Sửa 0.5" C1, "Sửa 1.1"–"Sửa 1.5" C1), hàng VD 33–43 và biến thể ở bảng "VD → test", MUT-6 → MUT-10, MUT-17/17b/17c, và mọi dòng "Tệp chung" chỉ thuộc C1 **không làm** trong Đợt 3. Neon chỉ làm làn A-req.
- Mục 2–3 của "Trọng tâm review" (ghi quyền theo vai tranh ghế, đổi vai lúc ghi R8) chuyển theo Đợt 3b.
- Bảng "Tệp chung": mọi phần ghi cho **C** không áp dụng trong Đợt 3.
- **B1:** cặp mặc định cho mọi vai và VD-45d (SPEC §12.10.4 mục 2) **vẫn thuộc Đợt 3** (§12.14.4 mục 1).
- **R12 (Neon):** vẫn bỏ `IT_REJECTED` ở `requests/renewal-apply/renewal-request.repo.ts` và test theo `R12-INVENTORY.md` (§12.14.4 mục 3).
- **B1 (Bảo):** thêm `budgets/department-cycles/department-cycles.errors.ts`, `department-cycles.http-errors.ts` (404 `DEPARTMENT.NOT_FOUND`, SPEC §12.14.2); VD-45c kiểm mã trên dây.
- Thứ tự merge Đợt 3: A-cat ⟹ A-req ⟹ B.

## Sửa 1.7 (đi cùng SPEC 1.7 §12.15 — thắng mọi mục trên)

### Task A6 — R13: người ghi lần mua nộp hóa đơn lần mua (làn A-cat, sau A3 vì cùng vùng hóa đơn)

- Làm theo SPEC §12.15; tệp theo §12.15.5.
- Test: VD-58 → VD-65 (integration); unit cho `overduePurchaseInvoiceRecipients` và tập được nộp.
- MUT-18 → MUT-21 (CI, nhánh `mut/d3-<MUT>`).
- Commit `feat(requests): let the IT Admin who recorded a seat purchase submit its invoice (R13, QĐ-137)`.
- Thứ tự làn A-cat: A1 ⟹ A2 ⟹ A3 ⟹ **A6** ⟹ A4 ⟹ A5.

## Sửa 1.8 (đi cùng SPEC 1.8 §12.16 — thắng "Sửa 1.7")

- Task A6 làm theo SPEC §12.16 (thứ tự kiểm, grant nộp lại, `isUniqueViolation`, VD-58 → VD-66, MUT-30 → MUT-34, allowlist §12.16.7).
- Thứ tự làn A-cat: A1 ⟹ A2 ⟹ A3 ⟹ A6 ⟹ A4 ⟹ A5; Mốc CI 1 trên SHA đã có A6.

## Sửa 1.9 (đi cùng SPEC 1.9 §12.17 — thắng "Sửa 1.8")

- Task A6 làm theo SPEC §12.17 (thắng §12.16): `LINK_NOT_FOUND` = 404; thứ tự nộp lại lock ⟹ quyền ⟹ `NOT_RETURNED` ⟹ `ALREADY_RESUBMITTED` ⟹ grant ⟹ `keep` (đối chiếu grant); `isUniqueViolation` theo tên chỉ mục **và** tên cột; VD-62 dùng barrier `jest.spyOn` trên `PurchaseInvoiceRepo.insert`; fixture vai D/T/T2 cho VD-63 (d)(e)(f), VD-66; assertion quyền đọc ở VD-58/59; MUT-30 → MUT-34 theo §12.17.6; allowlist hợp nhất §12.17.7.
- Mốc CI 1 trên SHA đã có A6.

## Sửa 1.10 (đi cùng SPEC 1.10 §12.18 — thắng "Sửa 1.9")

- Task A6 thêm theo SPEC §12.18: `uniqueRefusalOf` theo tên constraint chính xác rồi phần tử `meta.target` (không sửa `unique-violation.ts`); `InvoiceLink` thêm `state`, `seatPurchaseId`; `requireToResubmit` trả tư cách; `submitterCapacity` đi `LinkFacts → PurchaseInvoicePlan → record`, chỉ ghi audit khi có `seatPurchaseId`; VD-62 `allSettled` + gate 5 000 ms + assert hàm gốc; VD-63 (d0); MUT-35; unit thứ tự lỗi `factsOf`; helper trong `describe` thì chép mẫu.

## Sửa 1.11 (đi cùng SPEC 1.11 §12.19 — thắng "Sửa 1.10")

- Task A6: `LinkFacts.submitterCapacity` tùy chọn (không sửa hai hàm dựng `LinkFacts` của Request / lô); `requireToResubmit` trả `undefined` cho loại khác (giữ 4 assertion cũ); VD-62 chờ cả promise phía server trước khi tháo spy; regex tên constraint + unit (iv)(v); MUT-34 thay cả hai bước; VD-67 audit hóa đơn kỳ không có hai khóa mới.

## Sửa 1.12 (đi cùng SPEC 1.12 §12.20 — thắng "Sửa 1.11")

- Task A6, VD-62: không hạn phía client cho hai request; timer 15 000 ms chỉ báo lỗi; `finally` chờ HTTP ⟹ `submit` ⟹ `insert` rồi mới tháo spy; hạn Jest riêng 90 000 ms.
