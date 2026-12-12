# Review độc lập: `fix/seed-v5-no-tax` (NO_PROFILE trả thuế 0)

- Nhánh: `fix/seed-v5-no-tax`, HEAD `e4bd93d88`, worktree `D:/FPT/FALL2026/Code/seed-notax`.
- Phạm vi: `git diff origin/dev...HEAD` (31 file, +740/−282). Merge-base = `origin/dev` = `2879dc1a5`, nên diff ba chấm và diff hai
  chấm trùng nhau.
- Reviewer: Opus, 1 lượt, không chia subagent, không sửa code, không chạy test local (chỉ đọc tĩnh + `gh run`).

## Skill đã đọc/dùng

| Skill                                        | Mục đích                                                                                        |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `agent-skills:code-review-and-quality`       | Quy trình review 5 trục, phân mức finding (Critical / Required / Optional / Nit / FYI)          |
| `superpowers:verification-before-completion` | Mỗi kết luận phải có bằng chứng (grep, git diff, `gh run`); phần nào không kiểm được thì ghi rõ |

## Kết luận

**Cần sửa 1 lỗi trước khi mở PR vào dev**: test integration AC-11 kỳ vọng sai `estimatedCost` (`'800000'`, đúng ra là `'800004'`), nên
CI sẽ đỏ (F-1). Code sản phẩm đúng nghiệp vụ: số 0 chỉ dùng để hiển thị, không đi vào ghi sổ, khoản cam kết, kiểm ngân sách, KPI
hay hóa đơn. Phần giải conflict không làm mất thay đổi nào của dev. OpenAPI khớp code. Seed v5b không bị ảnh hưởng. Sửa F-1 (khuyến
nghị sửa luôn các Nit F-2, F-3, vì chỉ mất vài dòng), push lên, chờ CI xanh trên HEAD mới rồi mở PR.

## Findings

### F-1 — Required (CI sẽ đỏ): AC-11 kỳ vọng `estimatedCost: '800000'`, API trả `'800004'`

- File: `test/integration/catalog/subscription-tax-and-access-http.integration-spec.ts:90` (ca AC-11, khối `toEqual` dòng 83–91).
- Nhãn: luồng hiện tại (current), kích hoạt mỗi lần chạy job `integration`.
- Đường kích hoạt:
  1. Test gửi `POST /api/v1/subscriptions` với `unitPrice: { amount: '800000' }`, `billingCycle: 'ANNUAL'` (dòng 74–79).
  2. `subscription.service.ts:182` gọi `resolveSubscriptionPrices`. Vì chỉ có `sentUnit`, nhánh `resolveSentPrices`
     (`subscription.policy.ts:447-449`) tính `monthly = monthlyFromUnitRoundHalfUp(800000, 12) = (1_600_000 + 12) / 24 = 66667`,
     rồi lưu `unitMoney = 66667 × 12 = 800004`.
  3. `subscription-view.service.ts:246` ước tính với `netMinor = record.unitPrice.amountMinor = 800004`. Nhánh
     `estimateByProfile(null, 800004)` trả `estimatedCostMinor = 800004`.
  4. Response có `taxEstimate.estimatedCost = '800004'`, khác `'800000'` mà test kỳ vọng.
- Bằng chứng: bản dev của chính test này kỳ vọng `taxAmount '120000'` và `estimatedCost '840004'`, kèm chú thích "the year is
  66.667 x 12 = 800.004". Khớp phép tính: 800004 + 40000 = 840004, và dev CI xanh (run `46784312730`). Bản null trước đó của nhánh
  (`b7d64bc8c`) PASS trên CI vì lúc đó không so số. Số `'800000'` mới thêm ở `29a3f5094` và chưa có CI nào chạy qua nó.
- Cách sửa: đổi thành `estimatedCost: '800004'` và giữ lại chú thích về làm tròn giá tháng. Tốt hơn nữa là so thẳng với giá đơn vị
  để test nói đúng quy tắc "tổng sau thuế = giá":
  ```ts
  expect(created.unitPrice).toEqual({ amount: '800004', currency: 'VND' });
  expect(created.taxEstimate).toEqual({ ..., estimatedCost: created.unitPrice!.amount });
  ```
  Code sản phẩm không cần sửa: `CHANGES.md` đã ghi đúng "`estimatedCost` bằng giá đơn vị (`unitPrice.amount`)".

### F-2 — Nit: type trong harness/test bị nới thành `| null`, sót lại từ vòng "null"

- `test/support/subscription-http-harness.ts:42-46`: `taxAmount`, `deductibleTaxAmount`, `nonDeductibleTaxAmount`, `estimatedCost`
  đang là `string | null`.
- `test/integration/catalog/vendor-tax-profile-http.integration-spec.ts:34-37` (`EstimateWire`): cùng 4 field, cũng `string | null`.
- Contract hiện tại không còn null ở các field này. Assertion dùng `toEqual` nên không lọt lỗi runtime, nhưng type sai lệch với
  contract. Cách sửa: đưa về `string`, chỉ giữ `group: string | null`.

### F-3 — Nit: chú thích trong spec mô tả hành vi cũ (null)

- `src/modules/requests/request-view/pricing-view.service.spec.ts:5` ghi "the block keeps the price before tax and nulls the rest".
  Thực tế phần còn lại là 0 và bằng `preTax`.
- `src/modules/catalog/vendor/vendor-tax.service.spec.ts:5` ghi "only `netAmount` is answered". Thực tế mọi số đều có, thuế bằng `"0"`.
- Cách sửa: viết lại 2 câu theo quy tắc NO_PROFILE = thuế 0.

### F-4 — Nit: JSDoc đặt lệch, và chuỗi mô tả bị lặp ở 3 file

- `src/modules/requests/access-request/access-request.dto.ts:112-119`: JSDoc của `costEstimateSchema` giờ nằm trên
  `const noProfile`, nên IDE gắn nó vào hằng chứ không vào schema. Dòng 110 có thêm một JSDoc mồ côi; dòng này có từ trước, không do
  nhánh này gây ra. Cách sửa: chuyển 2 hằng lên trên khối JSDoc.
- `noProfile` và `zeroNoProfile` được khai báo lặp ở `subscription.dto.ts:145-146`, `vendor.dto.ts:86-87` và
  `access-request.dto.ts:118-119`. Optional: gom về một chỗ dùng chung. Không chặn PR.

### F-5 — Optional: ca test thiếu

- Ca AC-13 (`test/integration/requests/access-request-new-software.integration-spec.ts:674`) có tên "shows the spending approver…"
  nhưng lại đọc `h.assessmentWire` (route `accessRequestAssessmentGet`), không đọc `spendApprovalGet`. Route spend approval dùng chung
  `PricingViewService.costEstimate` (`spend-approval-view.service.ts:90`) và chung `costEstimateSchema` (`spend-approval.dto.ts:236`),
  nên unit test `pricing-view.service.spec.ts` cùng schema strict đã che được phần lớn rủi ro. Nên thêm 1 assertion
  `h.approvalOf(id, boss).spendApproval.cost` với `basis: 'NO_PROFILE'` và thuế `'0'` để đúng với tên ca.
- Kiểm ngân sách với NO_PROFILE: đã trace tĩnh. Không có code nào trong `budgets/`, `finance/` (ngoài tax-profile), `dashboards/`,
  `optimization/`, `installation/` hay `ai-assist/` gọi `estimateTax`/`estimateTaxMany` hoặc đọc `costEstimate`, `taxEstimate`,
  `estimatedCostMinor`. `spend-commitments.integration-spec.ts:84` đã khóa quy tắc "giữ đúng giá trước thuế, không cộng thuế ước
  tính". Ca đó dùng vendor có hồ sơ; thêm một ca NO_PROFILE là tùy chọn, không bắt buộc.
- `MONEY_OUT_OF_RANGE`: unit `tax-profile.policy.spec.ts` kiểm cả có và không có hồ sơ (`-1`, `10^15+1`).
  `vendor-tax-profile-http.integration-spec.ts:227-228` kiểm qua HTTP với vendor không có hồ sơ. Đủ.

### F-6 — FYI: delta contract so với dev lớn hơn bảng trong `CHANGES.md`

Bảng "Trước/Sau" trong `CHANGES.md` so với commit `null` trước đó của nhánh, chưa so với dev. FE/Mobile sẽ nhận toàn bộ delta so với
dev:

- `basis`: `DEFAULT_NO_PROFILE` đổi thành `NO_PROFILE`; `label`: `ESTIMATE_NO_PROFILE` đổi thành `NO_PROFILE`.
- `group`/`taxGroup` trở thành nullable.
- `vendorTaxProfileGet` bỏ `defaultProfile`.
- Các số thuế không đổi kiểu (vẫn non-null) nhưng đổi giá trị: không còn thuế T2 mặc định mà là 0.

Nên ghi đủ các điểm này trong mô tả PR và chạy `/api-contract-sync` cho FE/Mobile.

Lưu ý thêm cho FE: hồ sơ đã khai nhưng không có dòng thuế (`PROFILE`, thuế 0) và `NO_PROFILE` (thuế 0) có cùng các số tiền. FE chỉ
phân biệt được bằng `basis`/`label`. Hành vi này đúng ý Owner, đã ghi trong mô tả OpenAPI.

## Kiểm theo 6 mục

### (1) Đúng nghiệp vụ

- Số 0 chỉ là số hiển thị. `estimateTax` của `FinanceApi` chỉ có 3 nơi gọi: `vendor-tax.service.ts:88`,
  `subscription-view.service.ts:243` và `pricing-view.service.ts:188`. Cả 3 chỉ dựng view. Kết quả của `pricing.costEstimate` chỉ đi
  vào preview, assessment và spend-approval view. Không có đường nào ghi sổ, tạo khoản cam kết, kiểm ngân sách, tính KPI hay điền hóa
  đơn từ số ước tính. Hóa đơn đọc thuế theo chứng từ (`ai-assist/invoice-reading`), không liên quan.
- `estimateByProfile(null, net)` = `{ ...estimateTax(net, []), basis: 'NO_PROFILE', group: null }`, nên thuế 0,
  `estimatedCostMinor = net`, `totalPayable = net + 0`. `MONEY_OUT_OF_RANGE` vẫn ném trong `estimateTax`. Đúng yêu cầu.
- `vendor-tax.service.ts:92` vẫn tính `payer` khi `group = null`, cho ra `VENDOR_COLLECTS`, nhưng `lines` rỗng nên giá trị này không
  bao giờ được dùng. Vô hại.
- Các chỗ còn `null` đều hợp lý:
  - `taxEstimate` của thuê bao chưa có giá: chưa có giá thì không có số nào để ước tính.
  - `costEstimate`/`cost` khi yêu cầu chưa có giá, hoặc phần mềm nội bộ không có NCC (`pricing-view.service.ts:185`).
  - `group`/`taxGroup` khi không có hồ sơ: đây là nhóm thuế, không phải số tiền.

  Unit test có ca cho null toàn object (`pricing-view.service.spec.ts:78`).

### (2) Giải conflict merge

- Merge `fb2ac8317` có parent `b7d64bc8c` + `2879dc1a5`; `2879dc1a5` = tip `origin/dev` hiện tại = merge-base.
- `test/integration/installation/seed.integration-spec.ts`: không có diff với `origin/dev`, tức là lấy nguyên bản dev.
- `src/cli/seed/fixture/shared-demo-v5/finance.ts`: so với `origin/dev` chỉ khác 2 dòng chú thích (dòng 20–21). `taxProfiles: []` và
  mọi số liệu cycle/budget đều giữ đúng bản dev.
- Trong 31 file có diff, không thấy hunk nào đảo ngược thay đổi của dev. Riêng `openapi.json`, mọi hunk đều thuộc schema thuế/ước tính;
  đã lọc các dòng còn lại và chỉ thấy dấu ngoặc cấu trúc. **Không mất thay đổi của dev.**

### (3) Test

- Đã sửa đúng:
  - Unit: policy, vendor-tax, subscription-view-lines, pricing-view.
  - Integration: catalog read-model, vendor-tax-profile AC-8, new-software AC-13, preview AC-12. Ngoại lệ là AC-11 (F-1).
- Không có test nào bị nới lỏng về assertion: các ca chuyển từ `toMatchObject` sang `toEqual`, tức là chặt hơn. Chỉ có type harness bị
  nới (F-2).
- Registry nested: đã đóng `vendorTaxProfileGet#defaultProfile.lines` bằng event `closed`, giữ registry ban đầu đóng băng. Đúng mẫu.
- Ca còn thiếu: xem F-5 (tùy chọn).

### (4) OpenAPI khớp code

Đã quét `openapi.json`. Đúng 13 operation trả schema chứa `NO_PROFILE`, khớp danh sách trong `CHANGES.md`. Ở cả 4 schema
(`TaxEstimateResponseDto`, `taxEstimate` của thuê bao, `costEstimate` của preview/assessment, `cost` của spend approval):

- `group`/`taxGroup` có `nullable: true`;
- `taxAmount`, `deductibleTaxAmount`, `nonDeductibleTaxAmount`, `estimatedCost`, `tax`, `deductibleTax`, `nonDeductibleTax` và
  `totalPayable` không nullable.

Điều này khớp Zod DTO. `assessment.dto.ts` giờ dùng chung `costEstimateSchema`, bỏ được bản sao. Việc file export có đồng bộ với code
hay không do job `quality` của CI kiểm (`pnpm openapi:export && git diff --exit-code -- openapi.json`, `ci.yml:189-190`); reviewer
không tự chạy.

### (5) Seed demo v5b

Fixture `shared-demo-v5` không khai hồ sơ thuế nào (`taxProfiles: []`), giống dev. `finance.steps.spec.ts:39` khóa điều này. Seed
không đọc số ước tính thuế: grep `src/cli` không ra `taxEstimate`, `costEstimate` hay `NO_PROFILE` ngoài chú thích. Các spec seed
(`seed`, `seed-rerun`, `seed-bootstrap`, `seed-check-runtime`) trên nhánh giống hệt dev, và dev đang xanh. Vì vậy seed v5b vẫn dựng
được; xác nhận cuối cùng là CI trên HEAD.

### (6) CI GitHub

- **Chưa có CI trên HEAD `e4bd93d88`**, cũng như trên các commit sau merge (`fb2ac8317`, `13abb8079`, `29a3f5094`, `8bd00fe46`).
- Các run cũ của nhánh đều trước merge và đều đỏ:

  | Run           | Commit      | Job đỏ                                     |
  | ------------- | ----------- | ------------------------------------------ |
  | `46723801274` | `b7d64bc8c` | `integration-inband`, `integration (1..3)` |
  | `46716949416` | `615b91550` | các job trên và `quality`                  |
  | `46703929559` | `32af17afa` | `integration`                              |

  Test fail ở run `46723801274`: `year-start-commitments`, `seed`, `seed-rerun`, `seed-bootstrap`, `seed-check-runtime`,
  `group-request-edge`, `department-effective-year-r2`. Không có test thuế nào trong danh sách này; `subscription-tax-and-access`
  PASS ở bản null. Giả thuyết là các lỗi này do nền cũ trước khi dev sửa seed v5b và các ca theo ngày, vì dev tip `2879dc1a5` đã xanh
  ở run `46784312730`. Reviewer chưa xác minh từng lỗi; CI trên HEAD sau khi sửa F-1 sẽ trả lời.

## Việc cần làm trước khi mở PR

1. Sửa F-1: `'800000'` thành `'800004'`, hoặc so với `created.unitPrice.amount`.
2. (Khuyến nghị) Sửa F-2, F-3, F-4 (chỉ phần JSDoc lệch).
3. Push, chạy `Backend CI` (workflow_dispatch) trên HEAD mới. Chỉ mở PR vào `dev` khi tất cả job xanh, gồm `quality` (có kiểm
   OpenAPI), `integration (1..3)`, `integration-inband`, `http-contract` và `e2e-smoke`.
4. Mô tả PR ghi đủ delta contract so với dev (F-6) để đồng bộ FE/Mobile.
