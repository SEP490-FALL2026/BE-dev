# Soát EGM lát E, ba vai chính (Opus, 25/12/2026)

- **Bản đã đọc:** SPEC-D6-E 0.4. PLAN-D6-E đang là **0.3** trong cây làm việc (brief ghi 0.2; khác ở dòng đầu). KIEM-KE-CODE-CHET.
- **Mã:** `src/`, `prisma/`, `test/`, `scripts/` trùng `f40d30661`, cả phần chưa commit.
- **Cách kiểm:** đếm từ toàn `src test scripts prisma docs/generated` cho từng tên. Phát lại mọi migration theo thứ tự bằng script để lấy bản cuối của hàm, CHECK, chỉ mục, trigger. Không chạy DB, test hay build.

**Kết luận: CHƯA SẴN SÀNG.** 4 Critical, 10 Required, 3 Nit.

- E1 gần đúng: 48 + 59 tên ở nhóm 1 và 2 đều còn chết ở `f40d30661`, trừ một tên lát H sẽ dùng.
- Nhóm 5 (lớp lỗi) sai 4 trên 7.
- E2 làm đúng chữ sẽ làm hỏng ghi gia hạn, và migration không chạy qua được.

---

## Vai 1: Thiết kế

### D-1 (Critical). `PROPOSED` và `DECIDED` không nghỉ: mọi lần ghi gia hạn đều đi qua hai trạng thái này
**Vị trí:** SPEC E2 bảng dòng 4; PLAN mục 3 (`closeStale`), mục 5, mục 6 _Cột đổi kiểu_; kiểm kê mục 6.

**Kịch bản:** IT ghi gia hạn sau E2.
- `insert` không nêu `state`, nên lấy mặc định mới `OUTCOME_RECORDED` với `outcome` và `decided_choice` trống. Cả `subscription_renewals_outcome_whole` lẫn `subscription_renewals_decision_whole` đều chặn.
- Dù qua được, `recordDecision` ghi `DECIDED` cũng lỗi vì enum không còn giá trị đó.
- Kết quả: hỏng cả ghi tay, hủy và lượt tự gia hạn.

Đếm VPS ra 0 vì hai trạng thái chỉ sống trong một giao dịch: chèn, quyết định, rồi ghi kết quả.

**Bằng chứng:**
- `subscription-renewal/subscription-renewal.repo.ts:125-133` (INSERT không có `state`), `:195` (`state: 'DECIDED'`)
- `record/renewal-record.service.ts:326,341`, rồi `outcomes.recordIn` ở `:123`
- `lines/subscription-renewal-auto.service.ts:239,253`
- `shared-pool/shared-pool-capacity.repo.ts:28`
- CHECK ở `20261101000200…:83-91` và `20261108300100…:6-20`

**Chữ thay, SPEC E2 dòng 4 của bảng:**
> | `RenewalState.STALE` | Như trên. **Giữ `PROPOSED`, `DECIDED` và giá trị mặc định `PROPOSED`:** `RenewalRecordService` và `SubscriptionRenewalAutoService` chèn `PROPOSED`, đổi sang `DECIDED` rồi `OUTCOME_RECORDED` trong cùng một giao dịch. Đếm trên VPS ra 0 vì hai trạng thái không bao giờ còn lại sau khi commit, không phải vì đã nghỉ |

**Chữ thay, PLAN:**
- Mục 3, dòng `closeStale`: _Ghi `PROPOSED` ⟹ `STALE`; `STALE` nghỉ ở E2; không luồng nào gọi._
- Mục 5, dòng cuối bảng: _`STALE` của `RenewalState` | DTO `subscription-renewal`; `subscription-renewal.types.ts:6`. **Không** đụng `PROPOSED`, `DECIDED`, `STALE` của `ai_invocations`, `DECIDED` của `VendorAccountDiscrepancyState`._
- Mục 6: _`subscription_renewals.state` (giữ mặc định `PROPOSED`)._

Điều phối báo Owner: đây là phần thu hẹp so với `D24-6`.

### D-2 (Critical). Bản đang chạy còn nêu giá trị cũ trong câu truy vấn, nên vỡ ngay khi migration chạy
**Vị trí:** SPEC E2 _Điều kiện_; PLAN mục 0, 4, 5.

**Kịch bản:** `deploy-release.sh:319` chạy `migrate deploy` khi container cũ vẫn phục vụ. Bản E1 vẫn gửi `'PERPETUAL'`, `'QUARTERLY'`, `'STALE'` vào PostgreSQL, nên trả `22P02 invalid input value for enum`. Đọc giá gói, đếm thuê bao của workspace và ghi gia hạn đều lỗi 500 trong lúc phát hành. Quay về bản E1 cũng lỗi y vậy. Trái `D13-28`.

PLAN mục 5 bảo _để trình biên dịch chỉ ra_, nhưng SQL thô thì trình biên dịch không thấy.

**Bằng chứng:**
- `catalog/subscription/subscription-priced.repo.ts:26,45,147,166`
- `catalog/subscription/subscription.repo.ts:538`
- `catalog/workspace/workspace.repo.ts:277` (SQL thô)
- `subscription-renewal.repo.ts:132` (SQL thô, `ON CONFLICT … WHERE state <> 'STALE'`) và `:161`

**Chữ thay, thêm PLAN mục 4a (thuộc E1):**
> **E1-5: thôi nêu giá trị sắp xóa trong truy vấn.** E1 phải lên VPS trước E2 với các chỗ sau đã sửa:
> - `subscription-priced.repo.ts:26,45,147,166`: `{ OR: [{ billingCycle: { not: null } }, { kind: 'PERPETUAL' }] }` ⟹ `{ billingCycle: { not: null } }`.
> - `workspace.repo.ts:277`: bỏ `s.kind = 'PERPETUAL' OR`.
> - `subscription.repo.ts:538`: `in: ['MONTHLY', 'ANNUAL']`.
> - `subscription-renewal.repo.ts:132`: `ON CONFLICT DO NOTHING` (không nêu cột, đúng với cả chỉ mục cũ lẫn mới); `:161`: bỏ điều kiện `state`.
>
> Kiểm: `git grep -nE "'(K3|PERPETUAL|QUARTERLY|STALE)'" -- 'src/**/*.repo.ts' 'src/**/*.service.ts'` chỉ còn khai báo kiểu, so sánh trong TypeScript và `ai-assist`. Điều phối đếm lại VPS bằng 0 trước khi phát hành **E1**.

**Chữ thay, SPEC E1 điểm 4, thêm:** _E1 gỡ giá trị sắp xóa khỏi mọi câu truy vấn (PLAN mục 4a); 0 dòng trên VPS nên kết quả đọc không đổi._

### D-3 (Required). Bỏ `PERPETUAL` khỏi TypeScript dễ làm giá `K4` thành giá theo tháng
**Vị trí:** PLAN mục 5, dòng `PERPETUAL`.

**Kịch bản:** `'PERPETUAL'` không chỉ là giá trị DB. Mã tự gán nó cho gói `K4` để ra `ONE_TIME`. Coder xóa khỏi kiểu gốc, trình biên dịch báo đỏ, coder thay bằng `row.kind` cho xanh. Khi đó giá mua một lần bị tính là `RECURRING`, tức sai tiền.

**Bằng chứng:** `subscription-priced.repo.ts:114,237,301,324,329`; `price/subscription-price.policy.ts:94`; `device-activation.service.ts:157` và `device-activation.policy.ts:56` (lô khóa mang nhãn `PERPETUAL`).

**Chữ thay, thêm dưới bảng PLAN mục 5:**
> `PERPETUAL` còn là nhãn tính ra cho `K4`, phải giữ nghĩa:
> - `PricedOfPlanResult.subscriptionKind: 'TERM' | 'PERPETUAL'` ⟹ `priceKind: 'RECURRING' | 'ONE_TIME'`, bằng `provisioningType === 'K4' ? 'ONE_TIME' : 'RECURRING'` ở ba chỗ `:114`, `:237`, `:324`; `:301` chỉ còn vế `K4`; `subscription-price.policy.ts:94` dùng thẳng `priced.priceKind`.
> - `device-activation`: `purchaseKind: 'PERPETUAL' | null` ⟹ `hasLot: boolean`.
> - Test giữ: thuê bao của gói `K4` có giá ⟹ `kind = 'ONE_TIME'`, `cyclesOfPlans` trả `ONE_TIME`.

---

## Vai 2: Chi tiết mã

### C-1 (Critical). Bốn trong bảy lớp lỗi _không nơi nào ném_ vẫn đang trả lỗi thật
**Vị trí:** kiểm kê mục 5; PLAN mục 4 gạch 2 (_xóa cùng ánh xạ HTTP_).

**Kịch bản:** tầng ánh xạ HTTP tự dựng các lớp này để trả lời lỗi khác. Xóa cùng ánh xạ thì mã 409/422 đang chạy thành 500.

| Lớp | Đang phục vụ | Bằng chứng |
| --- | --- | --- |
| `BudgetVersionNumberTakenError` | Vi phạm khóa duy nhất số phiên bản ⟹ 409 `BUDGET.VERSION_NUMBER_TAKEN` | `budget.http-errors.ts:312-313`; `budget-lifecycle-guards.integration-spec.ts:274-293` |
| `SubscriptionPrimaryConflictError` | Vi phạm `subscriptions_one_primary_per_plan` ⟹ 409 `PRIMARY_CONFLICT` | `subscription.http-errors.ts:243-246` |
| `SubscriptionWorkspaceNotFoundError` | `WorkspaceNotFoundError` ⟹ 422 `SUBSCRIPTION.WORKSPACE_NOT_FOUND` | `subscription.http-errors.ts:83-84`; `subscription-workspace.http-spec.ts:172,227-236` |
| `GhostSeatSeatNotRevocableError` | `RevocationRefusedError`, `AssignmentNotFoundError`, `AssignmentNotOpenError`, `SeatTargetNotFoundError` ⟹ 409 `GHOST_SEAT.SEAT_NOT_REVOCABLE` | `board.http-errors.ts:49-58`; `ghost-seat-board.http-spec.ts:285`; `ghost-seat-g2-reclaim.integration-spec.ts:165` |

Ba lớp chết thật: `BudgetReasonRequiredError`, `LicenseLotKeysExceedLicensesError`, `ProvisioningAnotherItAdminNeededError`.

**Chữ thay, kiểm kê mục 5 và PLAN mục 4 gạch 2:**
> **Xóa ba lớp:** `BudgetReasonRequiredError`, `LicenseLotKeysExceedLicensesError`, `ProvisioningAnotherItAdminNeededError`, cùng nhánh ánh xạ và ví dụ của riêng chúng, ca ở `budget.http-errors.spec.ts:179-184` và nhánh ở `provisioning-revocation-open.integration-spec.ts:21`. Mã `LICENSE_LOT.KEYS_EXCEED_LICENSES` **giữ**: `licensing/license-key/license-key.http-errors.ts:50` đang trả.
> **Giữ bốn lớp:** `BudgetVersionNumberTakenError`, `SubscriptionPrimaryConflictError`, `SubscriptionWorkspaceNotFoundError`, `GhostSeatSeatNotRevocableError`. Không nơi nào `throw`, nhưng tầng ánh xạ dựng chúng để trả lỗi cho vi phạm khóa duy nhất và lỗi của module khác.

### C-2 (Critical). Danh sách đối tượng DB thiếu; migration làm theo PLAN sẽ lỗi
**Vị trí:** SPEC E2 _Bốn hàm DB… CHECK phải xem_; PLAN mục 6 bước 2 và bảng đối tượng.

1. **Thiếu hàm thứ năm `subscription_renewals_guard`**, bản mới nhất ở `20261231002000_drop_dead_columns:118`, nêu `STALE` ở dòng 136 và 139. Lệnh đếm VPS chỉ tìm `K3|PERPETUAL|QUARTERLY` trong thân hàm nên không thấy. Bỏ `STALE` mà quên hàm này thì mọi `UPDATE subscription_renewals` lỗi `22P02`.
2. **Thiếu chỉ mục có điều kiện** `subscription_renewals_one_live_per_period … WHERE state <> 'STALE'` (`20261117110100:36`).
3. **Sai tệp:** `subscriptions_fit_plan` mới nhất ở `20261203000100_w3_subscription_lines_seat_ledger:438`, không phải `20261203000200`. Chỉ `plans_keep_children_valid` ở `20261203000200:422`.
4. **PLAN bước 2 chỉ bỏ CHECK và trigger _nhắc giá trị cũ_.** `ALTER COLUMN TYPE` còn bị chặn bởi mọi CHECK so cột với hằng enum, kể cả giá trị còn dùng, và mọi trigger `UPDATE OF` cột đó. Khuôn `20261231001500` đã phải gỡ đủ như vậy.

**Chữ thay, thay bảng đối tượng ở PLAN mục 6 (SPEC E2 dẫn sang bảng này):**

| Đối tượng | Bản mới nhất | Việc |
| --- | --- | --- |
| Hàm `plan_workspace_profiles_for_workspace_kinds`, `plans_keep_workspace_kind` | `20261113002500` | Tạo lại, `IN ('K2','K4')`; câu lỗi _A workspace profile belongs to a K2 or K4 plan_ |
| Hàm `subscriptions_fit_plan` | `20261203000100` | Tạo lại, bỏ khối `subscriptions_perpetual_needs_licensed` và biến `application_kind` |
| Hàm `plans_keep_children_valid` | `20261203000200` | Tạo lại, bỏ khối `plans_change_keeps_perpetual`; khối `key_binding` chỉ còn vế `license_lots`; chú thích bỏ chữ `K3` |
| Hàm `subscription_renewals_guard` | `20261231002000` | Tạo lại, bỏ `STALE` ở hai chỗ |
| CHECK `subscriptions_perpetual_no_term`, `subscriptions_perpetual_no_commitment` | `20261020150000`, `20261108510000` | Xóa hẳn |
| CHECK `subscriptions_active_complete` | `20261020150000` | `status <> 'ACTIVE' OR (start_date, unit_price_minor, price_rate, billing_cycle đều IS NOT NULL)` |
| CHECK `plans_pricing_model_by_kind` | `20261113003500` | Như cũ, `IN ('K3','K5')` ⟹ `= 'K5'` |
| CHECK `subscription_renewals_decision_whole` | `20261108300100` | Vế đầu thành `("state" = 'PROPOSED') = ("decided_choice" IS NULL)`, các vế khác nguyên văn |
| Chỉ mục `subscription_renewals_one_live_per_period` | `20261117110100` | Tạo lại, duy nhất, **không** điều kiện |
| Gỡ rồi tạo lại **nguyên văn**, vì phụ thuộc kiểu cột: CHECK `plans_control_level_required`, `plans_admin_console_k4_only`, `plans_reference_price_valid`, `plans_key_binding_k4`, `plans_reference_commitment_kind`, `plans_tier_k2`, `subscriptions_active_term_monthly_price`, `subscription_renewals_outcome_whole` | DB đã chạy hết `dev` | Nguyên văn `pg_get_constraintdef` |
| Gỡ rồi tạo lại **nguyên văn**, vì `UPDATE OF` cột đổi kiểu: trigger `plans_kind_matches_application`, `plans_keep_workspace_kind`, `plans_keep_terms_kind`, `plans_keep_children_valid`, `subscriptions_fit_plan` | như trên | Nguyên văn `pg_get_triggerdef` |

> Trước khi viết: liệt kê lại bằng `pg_constraint`, `pg_index`, `pg_trigger` trên các cột đổi kiểu. Đối tượng ngoài bảng ⟹ GAP. Đầu migration có `SET LOCAL lock_timeout = '5s'` như khuôn.
> `access_requests.billing_cycle`: `access_requests_pricing_check` chỉ hỏi `IS NULL`, không phải gỡ.

### C-3 (Required). `CatalogApi.listEvidence` sẽ được lát H dùng
**Vị trí:** kiểm kê nhóm 1, dòng `catalog/public/catalog.api.ts`; PLAN mục 2.

**Bằng chứng:** `PLAN-D6-HIJKL.md:75` dùng `CatalogApi.listEvidence`, dòng 143 nhắc lại. `PLAN-D6-I.md:54` dùng `WorkspaceApi.workspaceOfSubscription`. Rà các tài liệu cùng thư mục, không tên nào khác trong kiểm kê bị nhắc.

**Chữ thay:**
- Kiểm kê: `getPlanResponsibleItAdminId` (README nhắc). ~~`listEvidence`~~ **giữ, lát H4 dùng**.
- PLAN mục 3, câu cuối: _`WorkspaceApi.workspaceOfSubscription`: **giữ**, lát I dùng. `adminsOf`, `defaultWorkspaceOfVendor`: xóa nếu vẫn không ai dùng._

### C-4 (Required). `StoredConfirmation` _chỉ bỏ `export`_ là sai
Từ này xuất hiện đúng một lần trong `src` (`confirmation-code.policy.ts:44`), tệp của nó cũng không dùng. Bỏ `export` thì còn một interface thừa, vẫn là code chết và dễ bị lint báo biến không dùng.

**Chữ thay (kiểm kê nhóm 1 và PLAN mục 2 câu cuối):** _`StoredConfirmation`: xóa cả interface._ Khi xóa `verifyConfirmationCode`, bỏ luôn import `timingSafeEqual`.

### C-5 (Required). PLAN mục 5 thiếu nơi sửa
- `K3`: thiếu `requests/access-request/access-request.dto.ts:207`.
- Sau khi bỏ `K3`, `PlanProvisioningTypeNotSupportedError` (`plan.policy.ts:78`) và nhánh `K3` ở `provisioning.policy.ts:57,110`, `revocation.policy.ts:48`, `return-request.policy.ts:57` không tới được. PLAN không nói xử lý ra sao.
- `plan.errors.ts:190` và `plan.service.ts:441` còn lý do `PERPETUAL_SUBSCRIPTIONS`, do trigger bị bỏ ở C-2 sinh ra.

**Chữ thay, thêm vào PLAN mục 5:**
> - `K3`: thêm DTO `access-request`. Xóa nhánh `K3` ở `plan.policy.ts:78`, `provisioning.policy.ts:57,110`, `revocation.policy.ts:48`, `return-request.policy.ts:57`. Lớp lỗi hoặc mã chỉ còn sinh từ các nhánh đó (`PLAN.PROVISIONING_TYPE_NOT_SUPPORTED`…) ⟹ xóa cùng ánh xạ, ví dụ, dòng ở FE-HANDOFF; còn nơi khác sinh ⟹ giữ. Gửi `K3` vẫn trả 422 `VALIDATION_ERROR` như hiện nay.
> - `PERPETUAL`: bỏ `PERPETUAL_SUBSCRIPTIONS` ở `plan.errors.ts:190`, `plan.service.ts:441`, `plans.controller.ts:74`; bỏ lý do `PERPETUAL` ở `renewal-record.policy.ts:19,27`, `subscription-renewal.errors.ts`, `subscription-renewal.http-errors.ts`.

### C-6 (Required). Ba mã thông báo còn nằm ngoài `notifications/inbox/`
**Vị trí:** PLAN mục 4 gạch 1.

**Bằng chứng:** `notifications/public/notifications.types.ts:73,187,215` là danh mục mã. `inbox.policy.spec.ts:360-385` đang khẳng định hai mã **còn**; `inbox.policy.spec.ts:226,274` và `inbox-mf23.policy.spec.ts:58` dùng chúng làm dữ liệu. README `notifications` dòng 26 nhắc `_RENEWAL_LATE`.

**Chữ thay:** _…xóa ở `notifications/public/notifications.types.ts`, `inbox/inbox.policy.ts`, ba tệp `notification-text/`, README. `inbox.policy.spec.ts`: ca _excludes the 17 retired…_ thành 20 mã đã bỏ, xóa hai dòng `toBe(true)`; ca ở dòng 274 chuyển sang một mã còn dùng._

---

## Vai 3: Sẵn sàng triển khai

### I-1 (Critical, cùng gốc C-2). Hạ tầng test làm toàn bộ integration đỏ sau E2
**Vị trí:** PLAN mục 6 _Test_, mục 8.

**Kịch bản:** `test/support/disposable-database.ts:298` cài `legacy-perpetual-lot-bridge.ts` sau mỗi lần migrate đủ. Cầu này tạo trigger `WHEN (NEW.kind = 'PERPETUAL' …)`. Enum không còn giá trị đó thì `CREATE TRIGGER` lỗi và mọi suite integration hỏng ngay ở bước dựng. PLAN không nhắc.

**Nơi khác dựng thuê bao `PERPETUAL`:** `contract-harness.ts:91`, `seat-baseline-harness.ts:235,255`, `renewal-harness.ts:137`, `subscription-http-harness.ts:175`, `builders/catalog.builder.ts:130`, `builders/legacy-subscription.builder.ts`, `w3-lines-world.ts:127`, cùng khoảng 12 tệp `*.integration-spec.ts`.

**Chữ thay, thêm PLAN mục 5a:**
> **Test phải chuyển, làm ở E1 (trước mục 4a):**
> - Dữ liệu `K4` dựng bằng thuê bao `PERPETUAL` ⟹ dựng bằng `license_lots`; rồi xóa `test/support/legacy-perpetual-lot-bridge.ts` và chỗ gọi ở `disposable-database.ts:298`.
> - Ca chỉ kiểm luật của `PERPETUAL` (`subscription-constraints.integration-spec.ts:228-282`, `catalog-licensing-write-integrity…:432-455`, `subscription-renewal-rules…:216`) ⟹ xóa ở E2, ghi luật tương ứng của lô khóa vào PROGRESS.
> - Test migration cũ dừng ở một migration trước E2 (`shared-pool-subscription-fields-migration`, `subscription-monthly-price-migration`, `drop-dead-columns-migration`) giữ nguyên; `w3-lines-world.ts` chỉ giữ nhánh `PERPETUAL` cho DB dừng trước E2.
>
> **Test đỏ ở E2, đổi kỳ vọng:** `openapi-input-enums.http-spec.ts:102` (ca H đòi còn `K3` ở phản hồi ⟹ đòi không còn); `plan-http.integration-spec.ts:770`, `contract-link-integrity…:93`, `plan-constraints…`, `expiry-system-revocation…`, `provisioning-revocation-open…`, `offboarding-departure…` (ca dựng gói `K3` ⟹ bỏ ca).

### I-2 (Required). `subscriptions.billing_cycle <> 'OTHER'` làm đỏ hai test cũ và chưa nói rõ phần TypeScript
**Bằng chứng:**
- `requestable-software.integration-spec.ts:94` và `subscription-payment-schedules.integration-spec.ts:67` chạy `UPDATE subscriptions SET billing_cycle = 'OTHER'`.
- Mã dùng `billingCycle ?? 'OTHER'` để biểu thị _không có chu kỳ_ (`subscription-priced.repo.ts:80,127,205,247`, `subscription-facts.service.ts:137,153`). `subscription-price.policy.ts:135` trả `OTHER` cho giá tham chiếu `K4`.

**Chữ thay, thêm vào _Ràng buộc mới_ ở PLAN mục 6:**
> `OTHER` **giữ** ở mọi kiểu TypeScript và DTO: mã dùng nó cho _không có chu kỳ_ và giá mua một lần. Hai test ghi thẳng `OTHER` vào `subscriptions` ⟹ `requestable-software.integration-spec.ts` bỏ ca `otherCycle` (luật `CYCLE_UNKNOWN` đã có ở `requestable-software.policy.spec.ts:41`); `subscription-payment-schedules.integration-spec.ts` bỏ dòng `odd`.

### I-3 (Required). SPEC và PLAN định nghĩa _tên chết_ khác nhau
- **SPEC E3:** _không tệp nào khác trong `src` nhắc tên_. Theo nghĩa này có khoảng 1.824 export chỉ dùng trong chính tệp bị báo chết.
- **PLAN mục 1:** thêm điều kiện _trong chính tệp chỉ xuất hiện ở chỗ khai báo_. Tôi đếm gần đúng bằng regex ra 117 tên, đều đã có trong kiểm kê.
- PLAN còn ghi _bỏ qua `*.controller.ts`, `main.ts`_ mà không nói chỉ bỏ ở phần khai báo. Bỏ luôn khỏi phần đếm thì mọi hàm chỉ controller gọi thành chết.

**Chữ thay, SPEC E3 câu đầu:**
> Test mới liệt kê export cấp tệp và phương thức `public` của lớp mà **toàn `src` chỉ nhắc đúng một lần, là chỗ khai báo** (không tính `src/generated` và `*.spec.ts`). Export chỉ dùng trong chính tệp của nó **không** bị báo.

**Chữ thay, PLAN mục 1 gạch _Bỏ qua_, thêm:** _`*.controller.ts` và `main.ts` chỉ được miễn ở phần **khai báo**; từ trong chúng vẫn tính là nơi dùng._

### I-4 (Required). Harness dùng hàm bị xóa nhưng chỉ `announceDueChanges` có hàm thay
**Kịch bản:** `createUnitCostCenter` ở `test/support/http-test-app.ts:150` dựng mọi app test HTTP. `recordProvisioningFailure` ở `provisioning-harness.ts:249` là **cửa vào duy nhất** của hàng đợi cấp lỗi (hand-off, close-failed, retry). Coder xóa lan theo có thể xóa cả `ProvisioningFailureService`, vì gate đếm từ thấy `recordFailure` còn sống nhờ `login-throttle`.

**Chữ thay, thêm bảng vào PLAN mục 3:**

| Tên xóa | Test gọi thay bằng |
| --- | --- |
| `OrganizationApi.emitChange` | `OrganizationChangeService.emit` (`reassignment-harness.ts:61,82,98`) |
| `OrganizationApi.createUnitCostCenter` | `CostCenterRepo.createCostCenter` (`http-test-app.ts:150`, `organization.integration-spec.ts`); xóa theo `CostCenterCatalogueService.createUnitForInstallation` |
| `getDepartmentUse`, `getCostCenterUse` | `DepartmentUseService.readDepartment`, `readCostCenter` |
| `lockDepartmentForEntry` | `DepartmentRecordService.lockForEntry` |
| `LicensingApi.recordProvisioningFailure` | `ProvisioningFailureService.recordFailure`. **Giữ** service này: là cửa vào của hàng đợi lỗi (`US-07-04`), chờ connector `US-07-03` |
| `renewalEndOf` | Test tự tính bằng `effectiveEndOf({ start: renewalStartOf(…), months })` |

> `getCostCentersByCodes`: xóa cùng `findBriefsByCodes` ở service, repo và ca `seat-baseline-contracts.integration-spec.ts:290`. Tên chỉ còn là khóa của đối tượng giả trong spec (`emitChange`, `getDepartmentUse` ở `department-management/*.spec.ts`) không phải sửa.

### I-5 (Required). VD-E2b viết như hiện tại không thể xanh
**Bằng chứng:** quét mọi hàm, CHECK, chỉ mục bằng `strpos` sẽ gặp `ai_invocations_final_state_finished_at_check` (`STALE`) và `vendor_account_discrepancies_state_check` (`DECIDED`). `subscription_renewals_guard` vẫn phải nhắc `PROPOSED`, `DECIDED` (D-1).

**Chữ thay, cột Thì của VD-E2b:**
> Chạy xong; `pg_enum` không còn `K3`, `PERPETUAL`, `QUARTERLY`, `STALE` ở bốn kiểu; không hàm, CHECK, chỉ mục, trigger nào chứa `K3`, `PERPETUAL`, `QUARTERLY`, `STALE`, trừ đúng một: `ai_invocations_final_state_finished_at_check`. Ghi một gia hạn qua `SubscriptionRenewalRepo` (chèn, quyết định, kết quả) vẫn được

### I-6 (Required). Nợ #14: SPEC bảo thêm ràng buộc mà DB đã có
`subscriptions_active_complete` (`20261020150000:74-80`) đã đòi `start_date` và, với `TERM`, `billing_cycle`. VD-E2c vì vậy xanh cả trước E2, không chứng minh gì về migration.

**Chữ thay:**
- SPEC E2 dòng `QUARTERLY`, câu cuối: _Thuê bao đang chạy phải có chu kỳ và ngày bắt đầu: `subscriptions_active_complete` đã chặn; E2 viết lại CHECK này không còn vế `PERPETUAL`, **không** thêm ràng buộc thứ hai (đóng nợ #14)._
- VD-E2c, cột Thì: _23514 `subscriptions_active_complete`; ca hai: `billing_cycle = 'OTHER'` ⟹ 23514 `subscriptions_billing_cycle_not_other`._

### Nit
- **I-7.** VD-E2 chỉ thử `K3`. Đổi cột Cho thành _một dòng còn giữ `K3`; lặp lại với `PERPETUAL`, `QUARTERLY` (cả `subscriptions` và `access_requests`), `STALE`_, dựng DB bằng `deployMigrations(database, { through: migrationBefore(MIGRATION) })` như `retired-enum-values-migration.integration-spec.ts`.
- **I-8.** Đường khóa JSON ở PLAN mục 5 đã đúng: `provisioningType` nằm ở cấp trên cùng của nhóm `G2` (`ghost-seat-evidence.json.ts:16-24`). Bỏ câu _coder xác nhận lại_.
- **I-9.** SPEC chưa có bảng `MUT-n` dù chạm giá. Đề xuất ba dòng: (1) `K4` trả `RECURRING` ⟹ test giá ở D-3 đỏ; (2) bỏ khối đếm trong migration ⟹ VD-E2 đỏ; (3) chỉ mục kỳ gia hạn tạo lại không `UNIQUE` ⟹ `subscription-renewal-adjustment-data.integration-spec.ts:86` đỏ.

---

## Bảng từng VD

| VD | Dựng được | Làm đúng PLAN có ra cột Thì | Ghi chú |
| --- | --- | --- | --- |
| VD-E1 | Có | Có, sau khi chốt định nghĩa (I-3) | |
| VD-E1b | Có | Có | |
| VD-E2 | Có, dừng ở migration trước E2 | Có | Thêm ba giá trị (I-7) |
| VD-E2b | Có | **Không** | C-2, D-1, I-1, I-5 |
| VD-E2c | Có | Có, nhưng xanh từ trước E2 | I-6 |

MUT: SPEC chưa có (I-9).

## Đối chiếu bản kiểm kê ở `f40d30661`

- **Nhóm 1 (48 tên):** cả 48 còn chết. Giữ `listEvidence` (lát H). `StoredConfirmation` xóa hẳn.
- **Nhóm 2 (59 tên):** cả 59 chỉ test dùng. Giữ `workspaceOfSubscription` (lát I).
- **Nhóm 4 (3 mã):** không nơi nào phát, xóa được.
- **Nhóm 5 (7 lớp):** 3 chết, 4 còn sống (C-1).
- **Nhóm 6:** `K3`, `PERPETUAL`, `QUARTERLY`, `STALE` không còn đường ghi mới mà tôi thấy; `PROPOSED`, `DECIDED` đang sống (D-1).
- **Trần gate:** `test/gates` có 19 tệp, thêm 2 là 21. Trần 25 tệp mỗi thư mục chỉ áp cho module.

## Phần chưa kiểm

- Chưa chạy migration trên PostgreSQL. Danh sách ở C-2 lấy từ phát lại tệp migration bằng regex, nên PLAN vẫn phải liệt kê lại từ `pg_catalog`.
- Chưa đọc hết từng ca test của 59 tên nhóm 2 để xác nhận không mất luật; chỉ đọc các ca nêu trên.
- Con số 1.824 và 117 là đếm gần đúng bằng regex, không dùng TypeScript compiler API.
- Chưa đo gate có dưới 10 giây không.
- Không vào VPS; số đếm lấy theo SPEC.
- Chưa kiểm FE hoặc Mobile có dùng các giá trị enum bị bỏ.
- Với các lát F, G, H, I, J, K, T: chỉ tìm theo tên trong SPEC và PLAN, không đọc trọn.
