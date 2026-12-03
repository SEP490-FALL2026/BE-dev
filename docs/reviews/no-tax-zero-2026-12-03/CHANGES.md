# NO_PROFILE trả 0 thay cho null (Owner 03/12/2026)

Nhánh `fix/seed-v5-no-tax`. Quyết định: nhà cung cấp chưa có hồ sơ thuế vẫn trả `basis`/`label` = `NO_PROFILE` (FE hiện nhãn
"Chưa có hồ sơ thuế — ước tính 0"), nhưng mọi số tiền thuế là `0`, không còn `null`. Kiểm tra ngân sách KHÔNG đổi (vẫn theo giá
chưa thuế; giá âm hoặc quá lớn vẫn là `MONEY_OUT_OF_RANGE`).

## Quy tắc chung cho FE khi `NO_PROFILE`

- `basis = "NO_PROFILE"`, `label = "NO_PROFILE"`.
- `group` / `taxGroup` vẫn là `null` (không có nhóm thuế; đây không phải số tiền). `lines` (route ước tính) vẫn là `[]`.
- Mọi số tiền thuế: `"0"` (chuỗi theo đơn vị nhỏ của tiền tệ, vd VND `"0"`; ở các object tiền là `{ "amount": "0", "currency": "VND" }`).
- Tổng sau thuế = giá trước thuế: `estimatedCost` = giá trước thuế; `totalPayable` = giá trước thuế (chỉ ở `costEstimate`).
- Không còn `nullable` ở các field số tiền thuế trong OpenAPI; `group`/`taxGroup` vẫn `nullable`.
- Vẫn `null` cả object (không đổi): `taxEstimate` của thuê bao khi chưa có giá; `costEstimate`/`cost` khi yêu cầu chưa có giá hoặc
  phần mềm nội bộ không có nhà cung cấp.

## Thay đổi contract so với `origin/dev` (để làm mô tả PR và đồng bộ FE/Mobile)

Bảng "Field đổi" bên dưới so với commit `null` trước đó của nhánh. FE/Mobile đang chạy theo `dev` sẽ nhận toàn bộ delta sau:

- `basis`: `DEFAULT_NO_PROFILE` đổi thành `NO_PROFILE`. `label`: `ESTIMATE_NO_PROFILE` đổi thành `NO_PROFILE`. Mọi chỗ FE đang so sánh chuỗi
  cũ phải đổi.
- `group` (route ước tính, `taxEstimate` thuê bao) và `taxGroup` (`costEstimate`/`cost`) trở thành `nullable`: `null` khi `NO_PROFILE`
  (dev luôn trả `"T2"`).
- Giá trị số thuế khi chưa có hồ sơ: dev trả thuế theo hồ sơ mặc định T2 (GTGT 10% khấu trừ, TNDN nhà thầu 5% không khấu trừ); nhánh này
  trả `"0"`, `estimatedCost`/`totalPayable` bằng giá trước thuế. Kiểu dữ liệu của các số tiền không đổi (vẫn non-null).
- Route ước tính khi `NO_PROFILE`: `lines` là `[]` (dev trả hai dòng mặc định).
- `GET /api/v1/vendors/{id}/tax-profile` (`vendorTaxProfileGet`): bỏ field `defaultProfile`; `status: "MISSING"` đi với `profile: null`.
- `assessment` của `accessRequestAssessmentGet/Save` dùng chung `costEstimateSchema` (cùng hình dạng với preview và spend approval).
- Hồ sơ đã khai nhưng không có dòng thuế (`PROFILE`, thuế 0) và `NO_PROFILE` (thuế 0) có cùng các số tiền: FE phân biệt bằng `basis`/`label`.

## Field đổi (non-null khi NO_PROFILE)

| Schema                                    | Field                                                        | Trước  | Sau (NO_PROFILE)                                  |
| ----------------------------------------- | ------------------------------------------------------------ | ------ | ------------------------------------------------- |
| `TaxEstimate` của route ước tính (string) | `taxAmount`, `deductibleTaxAmount`, `nonDeductibleTaxAmount` | `null` | `"0"`                                             |
| nt                                        | `estimatedCost`                                              | `null` | bằng `netAmount`                                  |
| `taxEstimate` của thuê bao (string)       | `taxAmount`, `deductibleTaxAmount`, `nonDeductibleTaxAmount` | `null` | `"0"`                                             |
| nt                                        | `estimatedCost`                                              | `null` | bằng giá đơn vị (`unitPrice.amount`) của thuê bao |
| `costEstimate` / `cost` (object tiền)     | `tax`, `deductibleTax`, `nonDeductibleTax`                   | `null` | `{ amount: "0", currency }`                       |
| nt                                        | `estimatedCost`, `totalPayable`                              | `null` | bằng `preTax`                                     |

## Operation đổi (13 operation mang `NO_PROFILE`)

Route ước tính của nhà cung cấp:

- `GET /api/v1/vendors/{id}/tax-estimate` (`vendorTaxEstimate`)

Thuê bao (`taxEstimate`):

- `GET /api/v1/subscriptions` (`subscriptionList`)
- `POST /api/v1/subscriptions` (`subscriptionCreate`)
- `GET /api/v1/subscriptions/{id}` (`subscriptionGet`)
- `PATCH /api/v1/subscriptions/{id}` (`subscriptionUpdate`)
- `POST /api/v1/subscriptions/{id}/completions` (`subscriptionComplete`)
- `POST /api/v1/subscriptions/{id}/responsible-it-admin` (`subscriptionResponsibleItAdminChange`)

Yêu cầu truy cập (`costEstimate` / `cost`):

- `POST /api/v1/access-requests/preview` (`accessRequestPreview`)
- `GET /api/v1/access-requests/{id}/assessment` (`accessRequestAssessmentGet`)
- `PUT /api/v1/access-requests/{id}/assessment` (`accessRequestAssessmentSave`)
- `GET /api/v1/access-requests/{id}/spend-approval` (`spendApprovalGet`)
- `POST /api/v1/access-requests/{id}/spend-approval` (`spendApprovalDecide`)
- `POST /api/v1/access-requests/{id}/line-spend-decisions` (`spendApprovalLineDecide`)

`GET /api/v1/vendors/{id}/tax-profile` (`vendorTaxProfileGet`) không đổi so với commit trước của nhánh: `status: "MISSING"`,
`profile: null`, không có `defaultProfile`.

## Code đổi

- `src/modules/finance/tax-profile/tax-profile.policy.ts`: `estimateByProfile(null, net)` trả `{ ...estimateTax(net, []), basis: 'NO_PROFILE', group: null }`
  (thuế 0, chi phí = giá; `estimateTax` vẫn ném `MONEY_OUT_OF_RANGE` cho giá âm / quá lớn).
- `src/modules/finance/public/finance.types.ts`: `NoProfileTaxEstimate extends TaxEstimate` (số là `bigint`, không còn `null`).
- `src/modules/catalog/vendor/vendor-tax.service.ts`, `vendor.dto.ts`, `vendors.controller.ts`: route ước tính một nhánh duy nhất; schema bỏ `nullable`.
- `src/modules/catalog/subscription/subscription-view.service.ts`, `subscription.types.ts`, `subscription.dto.ts`: `TaxEstimateSummary` là một interface; schema bỏ `nullable`.
- `src/modules/requests/request-view/pricing-view.service.ts`, `access-request/access-request.dto.ts` (`costEstimateSchema` dùng chung cho preview, assessment, spend approval): tiền thuế là object tiền, không nullable.
- Chú thích/README: `src/modules/catalog/README.md`, `src/modules/finance/README.md`, fixture `shared-demo-v5/finance.ts`.
- `openapi.json` export lại.

## Sửa theo review Opus (`REVIEW-opus.md`)

- F-1: AC-11 kỳ vọng `estimatedCost: '800004'` (giá năm lưu là 12 tháng x giá tháng làm tròn) và so thêm với `created.unitPrice.amount`.
- F-2: bỏ `| null` ở type `EstimateWire` và `SubscriptionWire.taxEstimate`.
- F-3: sửa chú thích đầu 2 file unit spec.
- F-4: gom hai chuỗi mô tả vào `src/infrastructure/http/dto/no-tax-profile-docs.ts`; JSDoc `costEstimateSchema` đặt đúng chỗ.
- F-5: thêm ca "shows zero tax labelled NO_PROFILE" vào `spend-approval.integration-spec.ts` (đọc `spendApprovalGet`; ca AC-13 của
  new-software dừng trước bước duyệt chi nên không đọc được route này).

## Merge `origin/dev`

Merge commit `fb2ac8317`. Conflict ở `src/cli/seed/fixture/shared-demo-v5/finance.ts` (giữ phần dev: bỏ `afterNextCycle`, kỳ Y+1 khóa; giữ chú thích NO_PROFILE của nhánh, sửa thành "bằng 0")
và `test/integration/installation/seed.integration-spec.ts` (lấy bản dev: case drift đổi allowlist collector, dev đã làm cùng ý).

## Test đổi (không xóa test nào)

Unit:

- `src/modules/finance/tax-profile/tax-profile.policy.spec.ts`: NO_PROFILE ⟹ thuế 0, `estimatedCostMinor` = giá (RED trước, GREEN sau); giữ các case `MONEY_OUT_OF_RANGE`.
- `src/modules/catalog/vendor/vendor-tax.service.spec.ts`: route ước tính NO_PROFILE trả `"0"` và `estimatedCost` = `netAmount`.
- `src/modules/catalog/subscription/lines/subscription-view-lines.service.spec.ts`: `taxEstimate` NO_PROFILE `"0"`, `estimatedCost` `"375000"`.
- `src/modules/requests/request-view/pricing-view.service.spec.ts`: `costEstimate` NO_PROFILE có 5 số tiền, tax 0, `estimatedCost`/`totalPayable` = `preTax`.

Integration (chạy trên CI GitHub, không chạy local):

- `test/integration/catalog/subscription-tax-and-access-http.integration-spec.ts` (AC-11)
- `test/integration/catalog/vendor-tax-profile-http.integration-spec.ts` (AC-8)
- `test/integration/requests/access-request-new-software.integration-spec.ts` (thẻ người duyệt chi)
- `test/integration/requests/access-request-preview.integration-spec.ts` (AC-12)

## Kết quả kiểm

- `pnpm typecheck`: xanh. `pnpm arch:check`: 0 vi phạm. `pnpm rules:check`: 0 lỗi. `pnpm test:gates`: 19 suite, 371 test xanh.
- `pnpm openapi:export`: đã export và commit `openapi.json`, chỉ đổi mô tả/nullable của các schema ước tính thuế.
- `pnpm jest` theo file: 6 file spec liên quan (policy, vendor-tax, subscription-view-lines, subscription-view-workspace, pricing-view, tax-estimate), 65 test xanh.
- `pnpm lint` toàn repo hết bộ nhớ ở máy này (heap OOM, lỗi môi trường); chạy eslint (heap 8 GB) trên 20 file `.ts` đã đổi: sạch.
- `pnpm check`, full test, `test:integration`, `test:http`, e2e CHƯA chạy: chỉ chạy trên CI GitHub.

---

## Mở rộng Owner 03/12/2026: `NO_PRICE` và `NOT_APPLICABLE` trả 0 thay cho `null` (`fix/no-price-zero`)

Sau khi PR #132 merge vào `dev`, Owner quyết định bỏ luôn `null` ở khối `costEstimate`/`cost` (`costEstimateSchema`) và `taxEstimate` của thuê bao (12 operation): khối luôn có mặt với mọi số bằng 0 và mang cờ riêng để FE chỉ đọc một cờ `basis`/`label`, không bao giờ hiển thị `"0 ₫"` như một giá thật.

### Quy tắc cho FE / Mobile

- `costEstimate` (preview, assessment) / `cost` (spend approval) — không còn `nullable`:
  - `basis` và `label`: `PROFILE`/`ESTIMATE`, `NO_PROFILE`, `NO_PRICE`, `NOT_APPLICABLE`.
  - `NOT_APPLICABLE` (phần mềm nội bộ, `pricing.status = NOT_APPLICABLE`): `taxGroup = null`, cả 6 tiền (`preTax`, `tax`, `deductibleTax`, `nonDeductibleTax`, `estimatedCost`, `totalPayable`) là `{ "amount": "0", "currency": "VND" }`. FE hiện "Phần mềm nội bộ, không phát sinh chi phí".
  - `NO_PRICE` (chưa có giá, `pricing.status = MISSING`, thắng `NO_PROFILE`): `taxGroup = null`, cả 6 tiền là `{ "amount": "0", "currency": "VND" }`. FE hiện "Chưa có giá".
  - Có giá nhưng không có `vendorId` (phòng hờ): `NO_PROFILE`, `taxGroup = null`, `preTax` = giá thật, các số thuế = `"0"`, `estimatedCost`/`totalPayable` = `preTax`.
- `taxEstimate` của thuê bao — không còn `nullable`:
  - `basis` và `label`: `PROFILE`/`ESTIMATE`, `NO_PROFILE`, `NO_PRICE`.
  - `NO_PRICE` (khi `unitPrice` là `null`): `group = null`, các chuỗi `taxAmount`, `deductibleTaxAmount`, `nonDeductibleTaxAmount`, `estimatedCost` là `"0"`. `taxProfile.group` vẫn giữ nhóm thuế đã khai của nhà cung cấp (không bị ghi đè).
  - **Ca biên thuê bao nhiều dòng (`lines[]`)**: khi `unitPrice` là `null` nhưng các dòng đã có giá (`hasPricedLine`), `taxEstimate` vẫn trả `NO_PRICE` với các số `"0"` (không tự ước tính tổng dòng); FE xem `missing` để biết có thật sự thiếu giá hay không.
- **Không đổi**: `pricing`, `cost`/`termCost` dùng `costViewSchema` (chi phí theo năm vẫn `null` khi chưa có giá), `vendorTaxEstimate` (luôn có giá), kiểm ngân sách, cam kết, KPI, hóa đơn.

### 12 operation bỏ `nullable`

- Thuê bao (`taxEstimate`, 6 operation): `subscriptionList`, `subscriptionCreate`, `subscriptionGet`, `subscriptionUpdate`, `subscriptionComplete`, `subscriptionResponsibleItAdminChange`.
- Yêu cầu truy cập (`costEstimate` / `cost`, 6 operation): `accessRequestPreview`, `accessRequestAssessmentGet`, `accessRequestAssessmentSave`, `spendApprovalGet`, `spendApprovalDecide`, `spendApprovalLineDecide`.

### Điểm FE / Mobile cần cập nhật (đang dựa vào `null` hoặc chuỗi cũ)

- FE-web: `live-request-preview.tsx:27`, `manager-personal-request.tsx:222`, `spend-request-facts.tsx:55,273`, `assessment-financials.tsx:51`, `catalog-subscription-detail.tsx:118`
- Mobile: `request-preview.tsx:137` (còn so `ESTIMATE_NO_PROFILE`, đã cũ từ PR #132)
