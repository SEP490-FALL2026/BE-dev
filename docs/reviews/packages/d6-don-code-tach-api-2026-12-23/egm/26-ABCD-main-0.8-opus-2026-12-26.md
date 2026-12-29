# Báo cáo EGM ba vai chính: lát A, B, C, D (SPEC-D6 0.8, PLAN-D6 0.7, FE-HANDOFF)

- Người soát: Opus, chỉ đọc. Mã đối chiếu: worktree `be-docs-coordinator`; `src/`, `prisma/`, `test/` trùng `f40d30661` (`git diff` rỗng).
- Không chạy test, không chạy gate. Mọi nhận định dưới đây đọc tĩnh trên mã.
- Đường dẫn viết tắt:
  - `LP` = `src/modules/licensing/provisioning`
  - `SR` = `src/modules/licensing/subscription-renewal`
  - `CS` = `src/modules/catalog/subscription`
  - `PI` = `src/modules/requests/purchase-invoice`
- Mức: Critical = làm đúng chữ sẽ ra mã sai, hoặc không làm được. Required = phải sửa trước khi giao. Nit = nên sửa.

---

# VAI 1. DESIGN

### D-1 (Critical). Thuê bao nhiều dòng: hủy mà hãng không chịu hủy thì route mới không ghi được

- **Vị trí:** SPEC C3, dòng `cancellations` và gạch đầu dòng "`nextPeriod` cần khi hãng từ chối hoặc làm khác".
- **Kịch bản:** thuê bao Claude hai dòng, không ai cần seat. IT gửi `cancellations` với `outcome = VENDOR_REFUSED`, vì hãng đã tự gia hạn.
  1. Thiếu `nextPeriod` ⟹ 422 `NEXT_PERIOD_REQUIRED`.
  2. Có `nextPeriod` không có `lines` ⟹ 422 `LINES_REQUIRED`.
  3. Có `nextPeriod.lines` với số seat thật ⟹ 422 `QUANTITY_INVALID`. Quyết định từng dòng vừa lưu bằng 0, mà `assertLineQuantitiesFit` bắt số kỳ mới phải bằng đúng số đó, kể cả khi `outcome` không phải `AS_DECIDED`.

  Không có thân nào qua được. Hãng đã tính tiền mà hệ thống không ghi được kỳ mới. Gửi tay mọi dòng bằng 0 hôm nay cũng kẹt như vậy, nhưng SPEC đang làm đúng luồng này (`D22-13`).
- **Bằng chứng:**
  - `SR/outcome/renewal-outcome.service.ts:220-256`: `assertFits` gọi `assertLineQuantitiesFit` với mọi `outcome`; dòng 251 ném `LINES_REQUIRED`.
  - `SR/outcome/renewal-outcome.policy.ts`, `validateOutcomeLineQuantities`.
  - `SR/record/renewal-record.service.ts:356`: ghi quyết định dòng trước khi gọi `recordIn`.
  - `SR/record/renewal-record.policy.ts`, `nextPeriodProblem`.
  - Test đang có chỉ khóa ca một dòng: `test/integration/licensing/subscription-renewal-record.integration-spec.ts`, ca "records the period the vendor made of a cancellation".
- **Chữ thay (thêm vào C3):**
  > Hủy mà hãng từ chối hoặc làm khác (`VENDOR_REFUSED`, `DIFFERENT`), thuê bao từ hai dòng: `nextPeriod.lines` là số hãng thật sự ghi, **không** so với quyết định bằng 0. `assertLineQuantitiesFit` bỏ phép so số lượng khi `decision.choice = 'CANCEL'` và `outcome ≠ 'AS_DECIDED'`; vẫn kiểm đủ dòng, không trùng, đúng dòng của kỳ. Thiếu `lines` vẫn `LINES_REQUIRED`.
  >
  > VD-20g: như VD-20b, `outcome = VENDOR_REFUSED`, 1 tệp, `nextPeriod.lines` 3 và 2 seat ⟹ 201; quyết định từng dòng bằng 0; kỳ mới 3 và 2 seat; có thông báo `SUBSCRIPTION_AUTO_RENEWAL_INCIDENT`. MUT-7f: giữ phép so số lượng ⟹ VD-20g đỏ.

  Đây là vùng tiền. Nếu muốn giữ hẹp thì hỏi Owner, không để coder tự chọn.

### D-2 (Required). VD-15b và lý do đổi khóa `FOR UPDATE` dựa trên dữ liệu không thể có

- **Vị trí:** SPEC C1, bảng năm chỗ, dòng _Khóa gói_; VD-15b; MUT-6b; PLAN C1a.
- **Kịch bản:** SPEC cần `FOR UPDATE` vì "gói của ứng dụng chưa khai nhà cung cấp không có workspace". DB cấm ca đó. Ứng dụng không có hãng thì phải là `INTERNAL`, mà ứng dụng `INTERNAL` chỉ có gói `K5`. Gói `K2` luôn có hãng nên luôn có workspace để xếp hàng. Coder không dựng được VD-15b và sẽ dừng ở GAP vùng khóa. MUT-6b cũng không có test nào bắt được.
- **Bằng chứng:**
  - `prisma/migrations/20261020120000_catalog_applications/migration.sql:60`: CHECK `applications_kind_vendor`.
  - `prisma/migrations/20261020130000_catalog_plans/migration.sql:97`: trigger `plans_kind_matches_application`.
  - `test/integration/catalog/application-constraints.integration-spec.ts:141-142`.
  - `src/modules/catalog/workspace/workspace-for-subscription.service.ts:103-115`: `K2` không nêu workspace thì lấy hoặc tạo workspace của hãng.
- **Chữ thay:**
  - Bỏ VD-15b, MUT-6b và phần VD-15b trong PLAN C1a.
  - Dòng _Khóa gói_ ghi: `FOR SHARE` như nhánh dòng hôm nay. Mọi gói `K2` có hãng (CHECK `applications_kind_vendor`, trigger `plans_kind_matches_application`) nên luôn có workspace; khóa workspace `FOR UPDATE` đã xếp hàng hai lệnh khai.
  - Nếu vẫn muốn `FOR UPDATE` thì bỏ lý do sai và bỏ MUT-6b.

### D-3 (Required). MUT-6 không bị VD-15 bắt

- **Vị trí:** SPEC mục 8, MUT-6 và VD-15.
- **Kịch bản:**
  - Nếu giữ `FOR UPDATE` trên gói: bỏ khóa workspace, lệnh hai vẫn chờ ở khóa gói, đọc lại thấy thuê bao đầu ⟹ vẫn một 201, một 409.
  - Nếu dùng `FOR SHARE`: lệnh hai chèn dòng, bị chỉ mục `subscription_lines_workspace_plan_live` chặn ⟹ vẫn 409 cùng mã `SUBSCRIPTION.DUPLICATE_PLAN`.
- **Bằng chứng:** `CS/subscription.service.ts:231-234`; `prisma/migrations/20261203000100_w3_subscription_lines_seat_ledger/migration.sql:175`; `CS/subscription.http-errors.ts` (`SubscriptionLineLiveTakenError` ⟹ cùng mã); test `VD x20` ở `test/integration/catalog/subscription-duplicate-workspace.integration-spec.ts:125`.
- **Chữ thay (cần kèm D-2, tức `FOR SHARE`):**
  > VD-15 thêm ca hai: hai lệnh song song, một dòng **không gửi giá** (bản nháp, không tạo dòng nên chỉ mục không chặn) ⟹ một 201, một 409, đúng một thuê bao. Ca một kiểm thêm `details.subscriptionIds` là mã thuê bao đã tạo. MUT-6 phải đỏ ở ca hai.

### D-4 (Required). Khai thiếu số ghế tạo bản nháp không bao giờ hoàn tất được, mà FE-HANDOFF hướng dẫn làm vậy

- **Vị trí:** SPEC C1 dòng "Không gửi số ghế", VD-14b ca ba; SPEC C2 (bỏ `purchasedQuantity`); FE-HANDOFF dòng _Khai thuê bao_.
- **Kịch bản:** IT để trống số ghế ⟹ nháp, `missing = QUANTITY`.
  - Không route nào điền được số ghế cho nháp: PATCH đã từ chối, mua ở dòng đòi kỳ `ACTIVE`, `completions` trả `STILL_DRAFT`.
  - Nháp vẫn được tính là đang sống, nên khai lại gói đó ở workspace đó ⟹ 409 `DUPLICATE_PLAN`. Không có route xóa thuê bao, nên IT kẹt hẳn.
- **Bằng chứng:**
  - `test/integration/catalog/subscription-purchase-and-drafts-http.integration-spec.ts:346-377` khẳng định nháp giữ nguyên `missing: ['QUANTITY']`.
  - `CS/subscription.service.ts`, `completeIn`.
  - `CS/pool/subscription-pool.policy.ts`, `isLiveSubscription`: `DRAFT` ⟹ `true`.
  - `src/modules/catalog/subscription-line/purchase/seat-purchase.policy.spec.ts:51` (`PERIOD_NOT_ACTIVE`).
- Lỗi có từ trước, nhưng lát C viết lại đúng chỗ này. Cần Owner chọn vì đổi hành vi khai một gói.
- **Chữ thay đề nghị:** gói `PER_SEAT` thiếu `quantity`, dù một hay nhiều dòng ⟹ 422 `SUBSCRIPTION.STILL_DRAFT`, `details.missing = ['QUANTITY']`, không ghi. VD-14b chỉ còn hai ca giá. Nếu giữ như cũ thì FE-HANDOFF phải đổi thành: "**bắt buộc** nhập số ghế; để trống giá vẫn ra bản nháp".

### D-5 (Required). Không có VD, MUT nào khóa bước kiểm kiểu ở bốn route thu hồi

- **Vị trí:** SPEC 4.2 bước 3; mục 8.
- **Kịch bản:** VD-2, VD-3, VD-10 đều là route cấp; MUT-1 chỉ nêu `ProvisioningService`. Coder quên truyền `expected` ở `RevocationCompletionService` thì gọi `seat-revocation` cho tác vụ `K4` vẫn 422, nhưng là `REVOCATION.COMPLETION_NOT_ALLOWED` cũ. Không test nào đỏ.
- **Bằng chứng:** `LP/revocation.policy.ts:171` vẫn chặn sai kiểu ở lớp sau.
- **Chữ thay (thêm):**

| Mã | Cho | Khi | Thì |
| --- | --- | --- | --- |
| VD-8b | Tác vụ thu hồi `K4` đang làm | `seat-revocation` `ACCOUNT_REMOVED`, 1 tệp | 422 `COMPLETION_ROUTE_MISMATCH`, `expected = key-revocation`; tác vụ, quyền, khóa không đổi; tệp chưa gắn |
| VD-8c | Tác vụ thu hồi `K2` có `notBefore` là ngày mai | `key-revocation` | 409 `PROVISIONING_TASK.NOT_BEFORE`, không phải mã mới |
| VD-9b | Tác vụ **cấp** `K2` | `seat-revocation` | 409 `PROVISIONING_TASK.NOT_REVOCATION` |

  MUT-1b: bỏ kiểm ở `RevocationCompletionService` ⟹ VD-8b. MUT-2b: kiểm trước `assertNotBefore` ⟹ VD-8c.

### D-6 (Required). Hủy nhiều dòng: SPEC chỉ nói chặn `LINE_QUANTITY_NOT_TARGET`, còn một mã nữa ra trước

- **Vị trí:** SPEC C3, bước 3 của thứ tự kiểm.
- **Kịch bản:** thuê bao có `minimumSeatsTotal = 5`, _Team Premium_ còn 1 người. Dựng mọi dòng bằng 0 rồi gọi `validateProposeLines` ⟹ `shortfall > 0`, không có dòng gánh ⟹ 422 `VENDOR_MINIMUM_EVIDENCE_REQUIRED` trước khi tới `LINE_QUANTITY_NOT_TARGET`. Coder chỉ đổi mã thứ hai thì VD-20c sai với thuê bao có tối thiểu tổng.
- **Bằng chứng:** `SR/lines/subscription-renewal-lines.policy.ts:187-206`.
- **Chữ thay:**
  > Lệnh hủy **không** dựa vào `validateProposeLines` để tìm lỗi nhu cầu. Sau bước 2, gọi `readCounts` rồi `countsRefusal(counts, { choice: 'CANCEL', quantity: null })`; bị chặn ⟹ ném `CANCEL_NOT_ALLOWED` kèm `details.lines`. Qua được mới gọi `validateProposeLines` với mọi dòng bằng 0. Lệnh hủy không bao giờ trả `LINE_QUANTITY_NOT_TARGET`, `VENDOR_MINIMUM_EVIDENCE_REQUIRED`, `LINES_REQUIRED`, `QUANTITY_INVALID` do bước này.
  >
  > VD-20c thêm ca hai: thuê bao có `minimumSeatsTotal` 5 ⟹ cùng kết quả.

  Nói rõ thêm: `details.lines` chỉ thêm cho ca từ hai dòng; các ô `details` đang có giữ nguyên.

### D-7 (Required). D5 đặt câu "ngoài phạm vi" lên mô tả tag sẽ đánh dấu nhầm cả tag `vendors`

- **Vị trí:** SPEC D5 ("Mô tả tag và mô tả từng operation…"); PLAN D5.
- **Kịch bản:** hồ sơ thuế nhà cung cấp nằm ở tag `vendors`, cùng `vendorList` và `vendorTaxEstimate`. Ghi câu đó lên tag thì cả danh sách nhà cung cấp thành "outside the current product scope". VD-29 chỉ kiểm operation nên không bắt. Ngoài ra D1 đòi mô tả tag **mở đầu** bằng `[nhóm]`, còn D5 đòi câu kia là **câu đầu**: hai câu tranh một chỗ.
- **Bằng chứng:** `openapi.json`: tag `vendors` có `vendorList`, `vendorTaxProfileGet`, `vendorTaxProfileSet`, `vendorTaxProfileHistory`, `vendorTaxEstimate`; tag `out-of-process-cases` có đúng hai operation.
- **Chữ thay:** "Năm operation dưới đây có `description` mở đầu bằng câu … Mô tả **tag** chỉ `out-of-process-cases` mang câu này, đặt ngay sau `[Luồng phụ]`; tag `vendors` không mang." VD-29 thêm: tag `vendors` không chứa câu đó.

---

# VAI 2. CODEBASE DETAILS

### C-1 (Critical). Lát B trái với lát H: xem trước phải nhận `documentIds`

- **Vị trí:** SPEC mục 5, câu "route xem trước không có `documentIds`"; PLAN B1, B2.
- **Kịch bản:** H vào `dev` trước B. H cho xem trước nhận `documentIds?` để tra tên hãng và trả cờ `SELLER_NAME_DIFFERS`. Làm đúng chữ B thì bốn route xem trước mới bỏ ô này: FE gửi theo FE-HANDOFF dòng _Xem trước, ký hóa đơn_ ⟹ 422 `VALIDATION_ERROR`, và cờ của H biến mất ở xem trước.
- **Bằng chứng:** `SPEC-D6-H.md` H2, mục API: "Xem trước nhận thêm `documentIds?`"; FE-HANDOFF phần F–K, dòng lát H; `PLAN-D6-HIJKL.md` dòng 59.
- **Chữ thay:** "Thân nộp có `documentIds` bắt buộc (1–20). Thân xem trước có `documentIds?` đúng như lát H đã thêm (thiếu hoặc rỗng ⟹ không có cờ tên hãng)." VD-13 đổi thành: "Cùng số tiền, cùng nhãn, cùng cờ, kể cả `SELLER_NAME_DIFFERS` và `sellerName`."

### C-2 (Critical). Controller mới của lát B phải nhận và truyền `InvoiceSellerNameHook`

- **Vị trí:** PLAN B2.
- **Kịch bản:** H nối hook qua constructor của `PurchaseInvoicesController`, truyền vào tham số cuối của `preview`, `submit`, `resubmit`. B chuyển nộp và xem trước sang controller mới mà PLAN không nhắc hook. Tham số tùy chọn thì mã vẫn biên dịch, và mọi hóa đơn nộp sau đó mất cảnh báo tên hãng, không lỗi nào hiện ra.
- **Bằng chứng:** `PLAN-D6-HIJKL.md` dòng 55; SPEC-H cấm inject hook vào dịch vụ của `RequestsModule`.
- **Chữ thay (B2):**
  > Constructor của `PurchaseInvoiceSubmissionsController`: `PurchaseInvoiceSubmissionService`, `PurchaseInvoiceQueryService`, `InvoiceSellerNameHook`; cả 8 route truyền hook vào tham số cuối như `PurchaseInvoicesController` của lát H. `PurchaseInvoicesController` giữ hook cho `resubmit`. Test integration của lát H (VD-H2, H2c, H2f, H2g) chạy lại qua route mới.
  >
  > MUT-5c: controller mới không truyền hook ⟹ VD-H2 đỏ.

### C-3 (Critical). Mã lỗi `SUBSCRIPTION.LINE_PLAN_NOT_K2` không tồn tại

- **Vị trí:** SPEC C1 gạch thứ tư; VD-16.
- **Bằng chứng:** mã thật là `SUBSCRIPTION_LINE.PLAN_NOT_K2`, 422 (`CS/subscription.http-errors.ts:116-117`; `src/modules/catalog/subscription-line/subscription-line.http-errors.ts:85`; `test/support/openapi-example-route-codes-catalog.ts:271`). `LINE_PLAN_NOT_K2` chỉ là tên khóa ví dụ nội bộ.
- **Hậu quả:** coder theo VD-16 sẽ đặt mã mới, làm vỡ route `subscription-lines` đang dùng cùng lớp lỗi.
- **Chữ thay:** đổi cả hai chỗ thành `SUBSCRIPTION_LINE.PLAN_NOT_K2`.

### C-4 (Required). Bảng năm chỗ lệch của C1 còn sót

| Chỗ sót | Khai một gói | Khai một dòng | Bằng chứng |
| --- | --- | --- | --- |
| **Dòng sống của gói đã có trong thuê bao nhiều gói khác cùng workspace** | Chỉ xét thuê bao có `plan_id` là gói đó. Có giá: chèn dòng bị chỉ mục chặn ⟹ 409. **Không có giá: 201, nháp trùng** | Hỏi `hasLiveLine` ⟹ 409 ở cả hai ca | `CS/lines/subscription-lines.service.ts:156`; `CS/subscription.repo.ts:359-384`; `CS/subscription.service.ts:234` |
| Trần số | `purchasedQuantity`, `vendorMinimumSeats` tới 1.000.000.000 | `quantity`, `minimumSeats` tới 1.000.000 | `CS/subscription.dto.ts:22,28,53-58` |
| Giá theo chu kỳ | Nhận `unitPrice`, tự quy ra tháng | Chỉ nhận giá tháng | `CS/subscription.service.ts:178-190` |
| Thứ tự lỗi | Lỗi workspace trước, rồi ứng dụng ngừng dùng | Ứng dụng ngừng dùng trước, rồi workspace | `CS/subscription.service.ts:225-233`; `CS/lines/subscription-lines.service.ts:120-140` |

- PLAN C1a dặn "lệch thêm ⟹ GAP, dừng", nên coder chắc chắn dừng ở dòng đầu.
- **Chữ thay (thêm vào bảng C1):**
  > _Gói đã có dòng đang sống trong thuê bao khác cùng workspace_: giữ nhánh dòng, 409 `SUBSCRIPTION.DUPLICATE_PLAN` kể cả khi không gửi giá. _Trần số, thứ tự hai lỗi `APPLICATION_RETIRED` và workspace_: giữ nhánh dòng. _`unitPrice` theo chu kỳ_: bỏ có chủ ý.
  >
  > VD-14e: thuê bao S1 có hai dòng A, B ở workspace W; khai một dòng gói B vào W, không gửi giá ⟹ 409 `SUBSCRIPTION.DUPLICATE_PLAN`, không ghi.

### C-5 (Required). Từ hai dòng thiếu số ghế: mã hiện nay không bắt

- **Vị trí:** SPEC C1, câu "Có từ hai dòng trở lên…, như luật hiện nay"; VD-14d.
- **Kịch bản:** hôm nay thiếu ô là lỗi schema, không phải `STILL_DRAFT`. Khi `quantity` thành tùy chọn, `buildPeriodInsertState` cộng `line.quantity ?? 0` và chỉ báo `QUANTITY` khi **mọi** dòng đều thiếu. Một dòng 5 ghế, một dòng không gửi ⟹ tổng 5, thành thuê bao hiệu lực, dòng thiếu không mở sổ ghế.
- **Bằng chứng:** `CS/lines/subscription-lines.service.ts`, `buildPeriodInsertState` (`totalQuantity`), và `SubscriptionPeriodLinesService.createForPeriod` (bỏ qua dòng `quantity === null`).
- **Chữ thay:**
  > Từ hai dòng: **bất kỳ** dòng nào thiếu giá hay giá 0 ⟹ `UNIT_PRICE`; **bất kỳ** dòng nào thiếu số ghế ⟹ `QUANTITY`; 422 `SUBSCRIPTION.STILL_DRAFT`, `details.missing` gồm các mục đó. Trước Đợt 6 thiếu ô là `VALIDATION_ERROR`.
  >
  > VD-14d thêm ca hai: dòng thứ hai không gửi số ghế ⟹ 422, `missing = ['QUANTITY']`. MUT-6e: cộng dòng thiếu số ghế là 0 ⟹ VD-14d ca hai.

### C-6 (Required). PLAN C2b sót năm suite đang gọi route `outcome`

- **Vị trí:** PLAN C2b, C4.
- PLAN nêu ba nơi. Còn các suite gọi qua harness (`h.outcome`, `legacyDecidedRenewal`), nên lệnh tra ở mục 0 không thấy:
  - `emergency-seat-late-renewal.integration-spec.ts:301`
  - `emergency-seat-renewal-http.integration-spec.ts:80-124`
  - `emergency-seat-renewal.integration-spec.ts:89-90`
  - `in-place-switch-retro-renewal.integration-spec.ts:78-83`
  - `subscription-renewal-record.integration-spec.ts:668,690` (chỉ dựng hồ sơ `DECIDED`, **giữ**)
- "Giữ `RenewalOutcomeService`" cũng chưa đủ rõ: `record`, `awaitingOutcome` chỉ route cũ dùng (`SR/subscription-renewals.controller.ts:291`), `recordIn` thì hai nơi khác dùng.
- **Chữ thay (C4):**
  > Xóa route, `recordOutcomeBodySchema`, `RenewalOutcomeService.record`, `awaitingOutcome`, tham số `parties`, `peopleLock` nếu hết nơi dùng, mã `NOT_AWAITING_OUTCOME`. **Giữ** `recordIn`, `existingCaseOf`, `decidedCancelOf`. Bốn suite trên và `year-start-in-place-switch` chuyển sang ghi qua `POST /subscription-renewals`, giữ kỳ vọng về quyền mang sang; ca nào chỉ kiểm route cũ thì xóa, ghi lý do. `legacyDecidedRenewal` ở `renewal-harness.ts` giữ cho hai ca `ALREADY_PROPOSED`. Sửa mô tả 409 của `subscriptionRenewalAdjustmentGet` và câu lỗi `ALREADY_PROPOSED`: bỏ chỗ bảo IT ghi kết quả hồ sơ cũ trước.

### C-7 (Required). SPEC C3 nói sai: hủy sau hạn chót **đã có** test khóa

- **Vị trí:** SPEC C3 gạch cuối, "nay chưa có test nào khóa".
- **Bằng chứng:** `test/integration/licensing/emergency-seat-cancel.integration-spec.ts:103-120`, ca `VD-40 checks open requests after the annual deadline…`: thuê bao năm, sàn hạn chót 0, `openRequests` 1 ⟹ 409 `CANCEL_NOT_ALLOWED`. Khác VD-20e ở chỗ Request giả bằng spy và có seat khẩn cấp.
- **Chữ thay:** "VD-40 của gói khẩn cấp đã khóa nhánh này bằng số Request giả; VD-20e thêm ca Request thật, không seat khẩn cấp. Cả hai chạy qua route `cancellations`."

### C-8 (Required). Danh sách test cũ đổi kỳ vọng còn thiếu; luật cứng 3 cấm coder tự sửa

| Lát | Test | Cũ ⟹ mới |
| --- | --- | --- |
| A | `LP/tasks/provisioning-grant-completion.service.spec.ts:92,106` | `attach` trước `provisioningTypeOf`; không đọc kiểu khi tệp bị từ chối ⟹ với `GRANT`, đọc kiểu **trước** `attach` |
| A, B, C | `test/http/platform/openapi-presentation.http-spec.ts:322` | `toHaveLength(511)` ⟹ cộng 7 (A), 6 (B), 1 (C) trên số lúc đó, kèm dòng ghi chú |
| C1 | `subscriptions.http-spec.ts:175-201`, `subscription-duplicate-plan…:156,191`, `shared-pool-subscription-http…:87,118`, `subscription-purchase-and-drafts-http…:78-93`, `catalog-licensing-write-integrity…:414` | `PERPETUAL_IS_LICENSE_LOT`, `K1_HAS_NO_SUBSCRIPTION` ⟹ `VALIDATION_ERROR` (gửi `kind`) hoặc `SUBSCRIPTION_LINE.PLAN_NOT_K2` |
| C1 | `catalog-licensing-write-integrity…:409`; `plan-key-binding…:292`; `subscription-tax-and-access-http…:157` | `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` ⟹ `SUBSCRIPTION_LINE.PLAN_NOT_K2` |
| C1 | `subscription-lines.http-spec.ts:338`, `subscription-purchase.http-spec.ts:152`, `subscription-lines-create.service.spec.ts:95` | `LINES_XOR_PLAN` ⟹ `VALIDATION_ERROR`; ca unit xóa |
| C2 | Sáu tệp đang đòi `SEAT_COUNT_VIA_LEDGER`; `quantity-change/*.spec.ts`; `subscription-primary-lock.service.spec.ts`; `seat-guard.policy.spec.ts`; `test/support/seat-ledger-calls.ts:20`; `subscription-http-harness.ts:209` | 409 ⟹ 422 `VALIDATION_ERROR`, hoặc xóa theo hàm |
| C2 | `subscription-duplicate-workspace…:82` (`patchWorkspace`), `emergency-seat-close…:89`, `subscription-audit-lines…:211`, `subscription-workspace.http-spec.ts:221,233` | `PATCH` với `workspaceId` ⟹ `workspace-change` |
| C3 | `emergency-seat-cancel…:122-142`; `subscription-renewal-rules…:242`; `test/flows/mf5-rightsizing-edges.flow-spec.ts:67-85` | `QUANTITY_INVALID` ⟹ `VALIDATION_ERROR` (mọi dòng 0, hoặc `choice: 'CANCEL'` ở route cũ) |

- **Chữ thay:** thêm bảng này vào PLAN, mỗi lát một bảng _Kỳ vọng cũ bị thay_, như PLAN của lát G.

### C-9 (Required). Số dòng của hàm và tệp sẽ vượt trần gate

- **Vị trí:** PLAN 1b chỉ nêu số tệp.
- **Đo ở `f40d30661`** (bỏ dòng trống, chú thích). Trần hàm 60 (`eslint.config`, `max-lines-per-function`):

| Chỗ | Nay |
| --- | --- |
| `RevocationCompletionService.complete` | **59** |
| `SubscriptionMultiLineService.insertPeriodAndLines` | **57** |
| `RenewalRecordService.checkLineProposal` | 49 |
| `buildPeriodInsertState` | 48 |
| `renewal-record.service.spec.ts` (trần 400) | **397** |
| `subscription-lines-create.service.spec.ts` (trần 400) | 380 |
| `subscription-renewal-record.integration-spec.ts` (trần 800) | 769 |
| `test/support/api-coverage-manifest.ts` (trần 400) | 391 |
| `subscription.repo.ts` (trần 500) | 491 |

- Thêm `planOf` cùng phép kiểm vào `complete` là vượt 60. Lát G sửa chính hàm này trước nên phải đo lại.
- **Chữ thay (A5):** "Phần gắn tệp, `BEFORE_WORK` và kiểm route tách thành phương thức riêng `private async open(...)`, thân `complete` ≤ 60 dòng. Test mới của hủy nhiều dòng đặt ở `record/renewal-record-cancel.service.spec.ts` và `test/integration/licensing/subscription-renewal-cancellation.integration-spec.ts`; VD của C1 đặt ở `lines/subscription-lines-single.service.spec.ts`."

### C-10 (Required). Xóa `tellSeatIncrease`, `tellSeatReduction` làm mồ côi cả một dịch vụ và hai mã thông báo

- **Vị trí:** SPEC C2, gạch đầu.
- **Bằng chứng:** `SubscriptionChangeGuard` là nơi gọi duy nhất của `SubscriptionSeatIncreaseService.told`, `toldReduction` (`CS/subscription-change-guard.service.ts:32,37`). Dịch vụ này là nơi duy nhất phát `SUBSCRIPTION_SEATS_INCREASED`, `SUBSCRIPTION_SEATS_REDUCED`. `seat-guard.policy.ts` cũng chỉ `assertNotBelowOccupied` dùng.
- SPEC không nói xóa hay giữ. Gate chống code chết của lát E sẽ đỏ, và danh sách kiểm kê E không có các tên này (đã tra `KIEM-KE-CODE-CHET`).
- **Chữ thay:** "Xóa cùng: `SubscriptionSeatIncreaseService` và policy, `seat-guard.policy.ts`, spec của chúng, provider ở `catalog.module.ts`. **Giữ** hai mã thông báo cùng câu chữ, vì hộp thư có thể còn bản ghi cũ. **Giữ** `SeatOccupancyHook` (`application-retirement`, `application-view` còn dùng)."

### C-11 (Nit). Bảng §9 và câu chữ cũ

- Dòng C ghi "Nhánh Bảo": nhánh này không còn. Đổi thành "Lát A đã vào `int/d6`, `int/d6` đã gộp `dev` có F, G, H, I".
- D2, `1.2-02`: Docs bản hiện hành ghi `GH-1` hoặc **`GH-4`** (`Bộ chính sách khởi tạo.md:98`). SPEC chỉ nói "bỏ `GH-2` và case B", nên coder dễ để mỗi `GH-1`. Thay: "`1.2-02` còn `GH-1` và `GH-4`."
- D4: bỏ hai guard thì chú thích "The sixteen questions" ở `system-guards.policy.ts` thành **fourteen**. Các nơi còn chữ _seven_: `initial-policies.policy.ts:13`, `initial-policies.policy.spec.ts:28`, `checklist-judge.service.ts:86`, `library-content.policy.ts:22`, `library.errors.ts:43`, `library-content.policy.spec.ts:95`, `test/support/decision-checklist.ts`, `test/support/vendor-usage-harness.ts:74`. PLAN D4 chỉ nêu một phần.

---

# VAI 3. IMPLEMENTATION READINESS

### I-1 (Required). Lát A: phải đưa bảng mã lỗi từng route, không để coder tự suy

- **Vị trí:** SPEC 4.2 đoạn cuối; PLAN A9 ("tập mã lỗi mỗi route phải đúng").
- Câu "gỡ khỏi OpenAPI của route không thể trả nó" dễ làm sai, vì vài mã vẫn trả được:
  - `K1_CHECKLIST_NOT_ALLOWED` ở `personal-completion`: gửi bước lạ hoặc trùng (`LP/k1-checklist/provisioning-k1-checklist.policy.ts:120-162`).
  - `REVOCATION.COMPLETION_NOT_ALLOWED` ở `personal-revocation` (bước lạ) và ở `key-revocation` (`RETURN_TO_STORE` kèm `withdrawalReason`, `LP/revocation.policy.ts:145`).
  - `ACCESS_STATE_REQUIRED` ở `personal-revocation`: `CUT` thiếu `accessCutOn`.
  - `PAID_THROUGH_REQUIRED` thì không route nào trả nữa; SPEC không nhắc.
- **Chữ thay (thêm bảng). Chung mọi route:** 403 `NOT_IN_CHARGE`; 404 `PROVISIONING_TASK.NOT_FOUND`; 409 `NOT_MANUAL`, `NOT_IN_PROGRESS`, `EMPLOYEE.NOT_STARTED`; 422 `VALIDATION_ERROR`, `EVIDENCE_FILE_REQUIRED`, `EVIDENCE_FILE_INVALID`, `COMPLETION_ROUTE_MISMATCH`. Năm route cấp thêm 409 `IS_REVOCATION`; bốn route thu hồi thêm 409 `NOT_REVOCATION`, `NOT_BEFORE`.

| Route | Mã riêng |
| --- | --- |
| `personal-completion` | 422 `K1_CHECKLIST_INCOMPLETE`, `K1_CHECKLIST_OUT_OF_ORDER`, `K1_CHECKLIST_NOT_ALLOWED` |
| `seat-completion` | 409 `SWITCH_SOURCE_BUSY`, `SWITCH_SOURCE_CHANGED` |
| `key-completion` | 404 `LICENSE_KEY.NOT_FOUND`; 409 `LICENSE_KEY.NOT_IN_STORE`, `WITHDRAWN`, `SUBSCRIPTION_MISMATCH`, `PLAN_BOUND_TO_DEVICE` |
| `internal-completion`, `extension-completion` | không |
| `personal-revocation` | 422 `ACCESS_STATE_REQUIRED`, `ACCESS_STATE_INVALID`, `K1_CHECKLIST_INCOMPLETE`, `K1_CHECKLIST_OUT_OF_ORDER`, `COMPLETION_NOT_ALLOWED` |
| `seat-revocation`, `internal-revocation` | không |
| `key-revocation` | 422 `KEY_DISPOSITION_REQUIRED`, `WITHDRAWAL_REASON_REQUIRED`, `COMPLETION_NOT_ALLOWED` |

  Ghi thêm: `PAID_THROUGH_REQUIRED`, `KEY_REQUIRED`, `KEY_NOT_APPLICABLE` giữ trong policy, không nêu ở route nào. Phân bổ này đọc tĩnh, coder kiểm lại khi chạy.

### I-2 (Required). Route hủy thiếu hợp đồng: trạng thái, `message`, quyền, mã lỗi

- **Vị trí:** SPEC C3, bảng route.
- SPEC không ghi `message`, mã trạng thái (chỉ suy từ VD-19), vai, schema phản hồi, hay tập lỗi. Lát G thêm 409 `PLAN_ALREADY_SERVED` cho ghi gia hạn; route hủy có `nextPeriod` nên cũng trả được.
- **Chữ thay:**
  > Vai `IT_ADMIN`, 201, `SubscriptionRenewalResponseDto`, `message` `SUBSCRIPTION_RENEWAL.OUTCOME_RECORDED` như route ghi gia hạn. Lỗi: 403 `NOT_RESPONSIBLE`; 404 `NOT_FOUND`; 409 `NOT_RENEWABLE`, `CONTRACT_DATA_INCOMPLETE`, `BEFORE_ADJUSTMENT_POINT`, `CANCEL_NOT_ALLOWED`, `ALREADY_PROPOSED`, `EXCESS_NOT_REVOKED`, `SEATS_HAVE_OPEN_TASKS`, `PERIOD_REFUSED`, `PLAN_ALREADY_SERVED`; 422 `VALIDATION_ERROR`, `REDUCTION_AFTER_DEADLINE`, `NEXT_PERIOD_REQUIRED`, `OUTCOME_MISMATCH`, `LINES_REQUIRED` và `QUANTITY_INVALID` (của `nextPeriod.lines`), chứng từ, tiền. `closure` là tùy chọn trong schema, `superRefine` bắt buộc cả hai `true` khi `AS_DECIDED`; gửi `closure` với `outcome` khác vẫn nhận như nay. Route ghi gia hạn bỏ `CANCEL_NOT_ALLOWED` khỏi OpenAPI.

### I-3 (Required). `workspace-change` thiếu mã trạng thái và danh sách lỗi; mô tả PATCH phải dọn

- **Vị trí:** SPEC C2, gạch _Mới_.
- VD-17 ghi 200. `ApiSuccessResponse` không truyền `status` thì ra 200 (`src/infrastructure/http/decorators/api-success-response.decorator.ts`), nhưng coder dễ đặt 201 vì là `POST`. "Cùng mã lỗi" cũng mơ hồ: PATCH có hơn 30 mã, đa số không trả được với riêng `workspaceId`.
- **Chữ thay:**
  > 200. Lỗi: 404 `NOT_FOUND`; 409 `DUPLICATE_PLAN`, `STALE`; 422 `VALIDATION_ERROR`, `WORKSPACE_NOT_FOUND`, `WORKSPACE_VENDOR_MISMATCH`, `STILL_DRAFT` (dữ liệu cũ giá ngoại tệ). Chuyển về chính workspace đang ở ⟹ 200, không audit, như nay. `PATCH` bỏ `WORKSPACE_*`, `PRIMARY_*`, `VERSION_REQUIRED`, `QUANTITY_*`, `SEAT_COUNT_VIA_LEDGER`, `MID_TERM_REDUCTION_NOT_ALLOWED` khỏi OpenAPI; mô tả `expectedUpdatedAt` bỏ câu nói về `purchasedQuantity`.

### I-4 (Required). Lát A: `EXTEND` có đọc kiểu cấp không, và thứ tự sau lát G

- **Vị trí:** SPEC 4.3 đoạn hai; PLAN A1, A4, A5.
- `EXTEND` hôm nay không gọi `provisioningTypeOf` và route đúng không phụ thuộc kiểu. Chữ ký `grantCompletionRouteOf(kind, type)` lại buộc phải có `type`. SPEC cũng không nói thứ tự so với bốn câu khóa của đổi gói tại chỗ.
- PLAN-G chốt thứ tự thu hồi là "gắn tệp → `BEFORE_WORK` → `planOf` → `lockForCompletion`"; A5 đảo lại mà không nói.
- **Chữ thay:**
  > Chữ ký: `grantCompletionRouteOf(kind, type: ProvisioningKind | null)`; `EXTEND` không đọc kiểu. `GRANT`: `provisioningTypeOf` → `assertCompletionRoute` → `attach` → `readSource` → các khóa như cũ, dùng lại kiểu đã đọc. Thu hồi, sau lát G: `assertNotBefore` → `planOf` → `assertCompletionRoute` → `attach` → `BEFORE_WORK` → `lockForCompletion` → phần còn lại như lát G. Hai hàm đọc này không khóa hàng nào nên thứ tự khóa không đổi.

### I-5 (Required). VD chưa đủ dữ kiện để dựng

| VD | Thiếu | Chữ thay |
| --- | --- | --- |
| VD-11 | Request gói `K2` ra 422 `SEAT_PURCHASE_REQUIRED` (`PI/purchase-invoice-plan.service.ts`, `refuseK2ByRequest`) | "Request gói **`K1`** đã duyệt chi" |
| VD-13, MUT-5 | Thuê bao một dòng, không gửi `subscriptionLineIds` thì đột biến sống | "Thuê bao **hai dòng**, gửi `subscriptionLineIds` chỉ có dòng thứ hai; dòng đã lưu đúng một, là dòng thứ hai" |
| VD-20c | Không nêu thứ tự với tối thiểu tổng | Xem D-6 |
| VD-20d | Thiếu mã HTTP | "**422** `SUBSCRIPTION_RENEWAL.REDUCTION_AFTER_DEADLINE`, `details.lines` nêu dòng và `minimum`" |
| VD-6 | Quyền bắt đầu hôm nay thì hết **ngày mai** (`endFloor`) | "quyền bắt đầu trước hôm nay" |
| VD-22 | Chỉ kiểm `planId` | Thêm `kind`, `purchasedQuantity`, `unitPrice`, `vendorMinimumSeats` ở cấp ngoài ⟹ 422 |

### I-6 (Required). FE-HANDOFF chưa khớp SPEC

- **Dòng _Nhập hóa đơn_:** "đưa các ô của `link` **ra ngoài thân**" nghĩa là bỏ khỏi thân. Thay: "bỏ object `link`, đặt các ô đó **thẳng trong thân**. Thân xem trước gửi kèm `documentIds` (lát H). Nộp lại (`resubmission`) không đổi."
- **Dòng _Khai thuê bao_:** thiếu ba ô bị xóa. Thay: "bỏ `planId`, `kind`, `purchasedQuantity`, `unitPrice`, `monthlyUnitPrice`, `vendorMinimumSeats` ở ngoài; tối thiểu của hãng gửi ở `lines[].minimumSeats`". Phần để trống số ghế: xem D-4.
- **Dòng _Sửa thuê bao_:** đúng là màn này không gửi ô nào bị bỏ (đã đọc `subscription-update.ts` của `6de874db`), nhưng tài liệu không nêu route mới. Thêm: "Muốn chuyển workspace: `subscriptionWorkspaceChange`, `workspaceId` + `expectedUpdatedAt`; hôm nay chưa màn nào có."
- **Dòng _Ghi gia hạn_:** thêm "đường dẫn `POST /subscription-renewals/cancellations`; hãng từ chối thì gửi `nextPeriod`, thuê bao nhiều gói gửi `nextPeriod.lines`; mọi dòng bằng 0 ở route cũ ⟹ 422".
- **Lỗi mới, lỗi đổi** chỉ nêu một. Thêm:
  - `CANCEL_NOT_ALLOWED` có `details.lines` (`subscriptionLineId`, `need`): hiện tên gói còn người cần.
  - `SUBSCRIPTION_LINE.PLAN_NOT_K2` thay `K1_HAS_NO_SUBSCRIPTION`, `K4_PERPETUAL_ONLY`, `PLAN_HAS_NO_SUBSCRIPTION` khi khai thuê bao.
  - Không còn trả: `LINES_XOR_PLAN`, `PERPETUAL_IS_LICENSE_LOT`, `SEAT_COUNT_VIA_LEDGER` (của PATCH), `PRIMARY_RETIRED`.
  - `COMPLETION_ROUTE_MISMATCH` có `details.expected`.
- **Dòng _Hoàn tất thu hồi_:** ô bắt buộc của `K1` (`paidThroughOn`, `accessState`, `k1Checklist`) nay thiếu là `VALIDATION_ERROR`, không còn mã riêng.

### I-7 (Required). `VD-12b`, quyền xem trước và lô khóa chưa được khóa ở route mới

- Quyền hóa đơn khác nhau theo đích (`PI/subscription-link/purchase-invoice-subscription-link.service.ts`). SPEC mục 5 chỉ kể thuê bao và lần mua thêm; bỏ sót Request (IT đang làm thay phòng của Request) và lô (IT phụ trách lô, hoặc theo Request nếu lô mua cho Request).
- Không VD nào cho `license-lot` và cho xem trước của người không phụ trách.
- **Chữ thay (thêm):** VD-12d: lô khóa do A phụ trách, không gắn Request; A gọi `license-lot/preview` rồi `license-lot` ⟹ 200, 201; B gọi cả hai ⟹ 403 `PURCHASE_INVOICE.NOT_RESPONSIBLE`; nộp lần hai ⟹ 409 `LOT_ALREADY_INVOICED`.

  Thêm bảng mã theo route: `REQUEST_NOT_PURCHASABLE`, `SEAT_PURCHASE_REQUIRED` chỉ ở `request`; `INVALID_LINE_SELECTION`, `LINE_ALREADY_INVOICED` chỉ ở `subscription`; `SEAT_PURCHASE_INVOICED` chỉ ở `seat-purchase`; `LOT_ALREADY_INVOICED` ở `license-lot` và `request`.

### I-8 (Nit). Lát D còn chỗ coder phải tự nghĩ

- **D1:** SPEC viết "hôm nay 99 tag". Đã đếm: đúng 99, bảng phủ đủ, không trùng. Lát D làm sau F–K và Đợt 5 nên có thể có tag mới. Thêm: "tag mới của các lát trước chưa có trong bảng ⟹ GAP, đề xuất nhóm, không tự xếp".
- **D2a:** chưa nêu tên hàm. Đề nghị: `closeRedisClient(client: Redis): Promise<void>` trong `redis-client.factory.ts`, đánh dấu trước rồi mới `quit` hoặc `disconnect`; `watchConnection` bỏ qua `close`, `end` khi đã đánh dấu. Năm nơi đóng gọi hàm này.
- **D3:** ví dụ `CATALOG` là `{}` không qua schema của thân (đòi `applicationId`). VD-28 chỉ kiểm ví dụ kia, ghi rõ là cố ý để coder không nới schema.
- **A7:** `personnel.steps.ts`, `returns.steps.ts` chỉ thu hồi `K2` (`ACCOUNT_REMOVED`) ⟹ ghi thẳng `seat-revocation`, `outcome: 'ACCOUNT_REMOVED'`, không cần tra kiểu.

---

# KẾT LUẬN

**Chưa sẵn sàng giao code.** Tổng: 4 Critical, 19 Required, 2 Nit.

- **Critical:** D-1, C-1, C-2, C-3.
- **Theo lát:**
  - **A:** gần sẵn sàng; sửa D-5, I-1, I-4 và phần của lát A trong C-8, C-9.
  - **B:** chưa; hai Critical do lát H đổi hợp đồng xem trước và cách nối hook.
  - **C:** chưa; nhiều điểm nhất, có hai chỗ chạm tiền (D-1, C-5).
  - **D:** gần sẵn sàng; sửa D-7 và các Nit.
- **Cần Owner chọn:** D-1 (hủy nhiều gói mà hãng vẫn gia hạn), D-4 (khai thiếu số ghế).

**Đụng nhau với các lát trước:**

| Lát | Kết quả |
| --- | --- |
| G | Sửa cùng `RevocationCompletionService.complete`; phải chốt thứ tự mới (I-4) và độ dài hàm (C-9). `planOf` vẫn còn sau G. Thêm `PLAN_ALREADY_SERVED` vào route hủy (I-2) |
| H | Trái nhau hai chỗ: C-1, C-2 |
| I | Không thấy trái. I đổi `POST /provisioning-tasks` và chọn workspace lúc cấp, không đổi thân hay thứ tự hoàn tất. Đường khai thuê bao không bị I sửa |
| F | PLAN-F không sửa tệp nào trong `subscription-renewal/`; không thấy đụng |
| J, K | Không thấy đụng; có thể thêm tag, operation (I-8, C-8) |
| E (sau) | Danh sách code chết của E cần cộng thêm C-10 |

## Bảng từng VD

"Dựng được" = dữ kiện dựng được trên mã và DB hiện tại. "Ra đúng" = làm theo PLAN thì ra cột Thì.

| VD | Dựng được | Ra đúng | Ghi chú |
| --- | --- | --- | --- |
| VD-1 | Có | Có | |
| VD-2 | Có | Có | |
| VD-3 | Có | Có | |
| VD-4 | Có | Có | Trước đây là `K1_CHECKLIST_INCOMPLETE` |
| VD-5 | Có | Có | |
| VD-6 | Có | Có | Quyền phải bắt đầu trước hôm nay (I-5) |
| VD-7 | Có | Có | |
| VD-8 | Có | Có | |
| VD-9 | Có | Có | |
| VD-10 | Có | Có | Kiểm người phụ trách nằm trong `frame.work`, trước `write` |
| VD-11 | Thiếu dữ kiện | Chỉ với gói không phải `K2` | I-5 |
| VD-12 | Có | Có | |
| VD-12b | Có | Có | |
| VD-12c | Có | Có | |
| VD-13 | Thiếu dữ kiện | Sai nếu theo chữ B hiện nay | C-1, I-5 |
| VD-14 | Có | Có | |
| VD-14b | Có | Có | Ca ba tạo nháp kẹt (D-4) |
| VD-14c | Có | Có | |
| VD-14d | Có | Có, chỉ ca giá | Thiếu ca số ghế (C-5) |
| VD-15 | Có | Có | Không bắt MUT-6 (D-3) |
| VD-15b | **Không** | — | DB cấm dữ kiện (D-2) |
| VD-16 | Có | **Sai mã lỗi** | C-3 |
| VD-17 | Có | Có | |
| VD-18 | Có | Có | |
| VD-19 | Có | Có | |
| VD-20 | Có | Có | |
| VD-20b | Có | Có | |
| VD-20c | Có | Có, trừ khi có tối thiểu tổng | D-6 |
| VD-20d | Có | Có | Thiếu mã HTTP: 422 |
| VD-20e | Có | Có | Đã có VD-40 gần giống (C-7) |
| VD-20f | Có | Có | `droppedLinesApplied` đã xử lý |
| VD-21 | Có | Có | Làm đỏ ba suite cũ (C-8) |
| VD-22 | Có | Có | Thêm các ô khác (I-5) |
| VD-23 | Có | Có | |
| VD-24 | Có | Có | |
| VD-25 | Có | Chưa kiểm | nightly |
| VD-26 | Có | Có | 404 là `POLICY.STEP_NOT_FOUND`; tham số bước là chuỗi tự do |
| VD-27 | Có | Có | Dựng phiên bản cũ bằng SQL |
| VD-28 | Có | Có | |
| VD-29 | Có | Có | Không bắt lỗi ở tag (D-7) |

## Bảng từng MUT

| MUT | Test đã ghi có bắt được không |
| --- | --- |
| 1, 2, 3, 4 | Có. MUT-1 chỉ phủ phía cấp, phía thu hồi thiếu (D-5) |
| 5 | Chỉ khi VD-13 dùng hai dòng và gửi `subscriptionLineIds` (I-5) |
| 5b | Có |
| 6 | **Không** (D-3) |
| 6b | **Không**, dữ kiện không tồn tại (D-2) |
| 6c, 6d | Có |
| 7, 7b, 7c, 7d, 7e | Có |
| 8 | Có. Nhưng phải bỏ cả hai chỗ kiểm (`judgeChange` và `assertLinesFitWorkspace`); bỏ một chỗ thì chỗ kia, hoặc chỉ mục DB, vẫn ra 409. Ghi rõ trong đột biến |
| 9 | Có |

## Phần chưa kiểm

- Không chạy test, gate, `tsc`, `openapi:export` hay đột biến nào; kết luận về VD và MUT là đọc tĩnh.
- Không thấy được mã của Đợt 5, AI Gói 4 và F–K vì chưa có; chỉ đọc phần liên quan trong SPEC và PLAN của các lát đó, không đọc trọn từng gói.
- Không đối chiếu từng câu `policies/initial/*` với Docs. Mới xem `POL-SAAS`, `1.2-02` và lịch sử phiên bản; chưa xác nhận con số "bảy tệp" lệch, cũng chưa xác nhận `pol-mf4` không lệch.
- Chưa kiểm BL-#146 ("bốn nơi"), BL-#104 (các ca biên), NEW-05, và các kết luận đóng BL-#55, NEW-04.
- Chưa đếm lại hồ sơ gia hạn trên VPS (không gọi mạng).
- FE: chỉ đọc bản `6de874db` ở `Code/FE-web` cho các tệp liên quan; Mobile không đọc.
- Bảng mã lỗi ở I-1, I-2, I-3, I-7 suy từ mã nguồn, chưa đối chiếu bằng test ví dụ OpenAPI.

