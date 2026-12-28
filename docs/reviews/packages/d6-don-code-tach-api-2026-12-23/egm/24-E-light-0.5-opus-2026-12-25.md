# Soát EGM lát E, bốn vai nhẹ (Opus, 25/12/2026)

- **Bản đã đọc:** SPEC-D6-E 0.5, PLAN-D6-E 0.4, KIEM-KE-CODE-CHET, SPEC-D6 mục 1 → 3 (thêm C1, 7a), egm/23, egm/00-TONG-HOP.
- **Mã:** worktree `be-docs-coordinator`; `src`, `prisma`, `test`, `scripts` không khác `f40d30661`.
- **Cách kiểm:** đếm từ cho 48 + 59 tên; bỏ thử các tên đó rồi đếm lại để tìm tên chết theo; phát lại mọi migration bằng regex để lấy bản cuối của hàm, CHECK, chỉ mục, trigger.

**Kết luận: CHƯA SẴN SÀNG.** 0 Critical, 8 Required, 3 Nit. Không thấy mục nào trong danh sách xóa còn sống. Bảng đối tượng ở PLAN mục 6 khớp bản phát lại, chỉ thiếu phần nêu ở V-2. Các điểm Required là chỗ coder làm đúng chữ sẽ kẹt, đỏ test hoặc bỏ sót.

---

## Vai 1: Zoom-out (quá mức, bỏ sót gốc)

### Z-1 (Required). PLAN bảo test gọi hai hàm mà gate sẽ bắt xóa; luật cho tên chết theo còn hở
**Vị trí:** SPEC E1 điểm 2; PLAN mục 2 bước 2–3; PLAN mục 3, bảng _Tên mà harness test đang gọi_.

**Kịch bản:**
- Xóa `renewalEndOf` thì `effectiveEndOf` chỉ còn chỗ khai báo trong `src`. Xóa `createUnitCostCenter` và `createUnitForInstallation` thì `CostCenterRepo.createCostCenter` cũng vậy. Gate báo chết cả hai, luật E1 bảo `repo` thì xóa, nhưng PLAN lại bảo test gọi chúng.
- Luật chỉ nói hai nhóm: `private`/`repo` thì xóa, `public/` hoặc có luật nghiệp vụ thì GAP. Hàm service công khai, hàm policy, kiểu và schema không thuộc nhóm nào.
- Hai tên chết theo nằm trong `public/`, nên coder chắc chắn phải dừng chờ duyệt.

**Bằng chứng:**
- `src/core/term-limit.ts:293-294,314`
- `organization/cost-center/cost-center.repo.ts:62`, `cost-center-catalogue.service.ts:15-16`
- `getItAdminInChargeOfDepartment`: chỉ `escalation-facts.service.ts:78` gọi, trong `isInCharge` sẽ xóa
- `getOrganizationShared`: chỉ `finance.api.ts:69` gọi, trong `snapshotMoney` sẽ xóa

**Chữ thay, PLAN mục 3, hai dòng của bảng:**
> | `OrganizationApi.createUnitCostCenter` | Test ghi thẳng `tx.costCenter.create({ data: { …, kind: 'UNIT', createdAt: now, linkedAt: now } })` (`http-test-app.ts`, `organization.integration-spec.ts`). Xóa theo cả `createUnitForInstallation` và `CostCenterRepo.createCostCenter` |
> | `renewalEndOf` | Test dùng `termEndOf(renewalStartOf(…), months)`. Xóa theo `effectiveEndOf`; `provisioning-grant-http.integration-spec.ts` và `term-limit.spec.ts` cũng đổi sang `termEndOf` |

**Chữ thay, thêm cuối PLAN mục 2:**
> **Tên chết theo đã biết, xóa luôn, không cần GAP:** `seedCalendar`, `termLimitOf`, `effectiveEndOf`, `MonthlyInvoiceVariance`, `addFromCatalogLink`, `DepartmentSoftwareFromCatalogLink`, `DepartmentSoftwareEntryResult`, `createUnitForInstallation`, `createCostCenter`, `getItAdminInChargeOfDepartment`, `getOrganizationShared`, `QuotePricingInput`, `QuotePricing`. `ticketItemReasonSchema` chỉ bỏ `export` nếu còn được dùng trong chính tệp. Vẫn `git grep` từng tên trước khi xóa.

**Chữ thay, SPEC E1 điểm 2:**
> Tên mới ở lượt quét sau: có trong danh sách _chết theo_ của PLAN mục 2 ⟹ xóa. Ngoài danh sách: thứ thuộc `public/` hoặc mang luật nghiệp vụ mà không hàm đang chạy nào khác giữ ⟹ GAP; mọi thứ còn lại (hàm `private`, `repo`, service, policy, kiểu, schema) ⟹ xóa và ghi vào PROGRESS.

### Z-2 (Required). Trình biên dịch không chỉ ra phần lớn chỗ còn `K3`, `PERPETUAL`, `QUARTERLY`
**Vị trí:** PLAN mục 5, dòng `QUARTERLY` và gạch _Sửa kiểu gốc trước rồi để trình biên dịch chỉ ra các nhánh_.

**Kịch bản:** mã có hàng chục kiểu liệt kê viết tay. Giá trị kiểu hẹp gán vào kiểu rộng vẫn hợp lệ, nên bỏ `K3` khỏi kiểu gốc không làm chúng đỏ. `Record<string, number>` và `Set<string>` cũng im. Coder thấy `typecheck` xanh, dừng, và mã vẫn còn giá trị đã nghỉ. PLAN chỉ kể hai nhánh tính của `QUARTERLY`, thực tế nhiều hơn.

**Bằng chứng, nhánh `QUARTERLY` chưa kể:**
- `core/seat-month-cost.ts:167`
- `subscription-pool.policy.ts:102,122`; `subscription-price.policy.ts:44` (`Record<string, number>`); `subscription.policy.ts:405`; `subscription-period.service.ts:129`
- `purchase-invoice-missing-periods.policy.ts:19,51`, `purchase-invoice-missing-periods-query.service.ts:79`, `purchase-invoice-pool-expectation.policy.ts:103`
- `request-preview.service.ts:206`, `access-request-view-facts.service.ts:117`, `request-cost-view.service.ts:8`
- `quote-pricing.policy.ts:8`; `vendor-charge.policy.ts:23` (`Set<string>`)

**Chữ thay, PLAN mục 5, thay gạch _Sửa kiểu gốc trước…_:**
> - Sửa kiểu gốc trước, rồi sửa theo lỗi biên dịch. Trình biên dịch **không** báo kiểu liệt kê viết tay ở phía nhận, `Record<string, …>`, `Set<string>`, `z.enum` của phản hồi và chú thích. Vì vậy phải chạy tới khi rỗng: `git grep -nwE "K3|PERPETUAL|QUARTERLY" -- src ':!src/generated'` và `git grep -nE "'STALE'" -- src/modules/licensing`. Chỗ duy nhất được còn: `K3` trong `ghost-seat-evidence.json.ts`, khi điều phối đã báo còn bản ghi. Cấm `as` để qua lỗi kiểu.

### Z-3 (Required). Bỏ `K3` làm vài luật thành luôn đúng, PLAN không nói xử lý hợp đồng API ra sao
**Vị trí:** PLAN mục 5, đoạn `K3`.

**Kịch bản:**
- `isRevocableType` liệt kê `K1`, `K2`, `K4`, `K5` nên sau E2 luôn đúng. Trường phản hồi `revocable` mô tả _false only for K3_. Không câu nào nói giữ hay bỏ; bỏ trường là đổi hợp đồng với FE.
- `assertGrantableType` chỉ có một nhánh `K3`, xóa nhánh thì thành hàm rỗng.
- `TYPE_NOT_SUPPORTED` mất nơi sinh nhưng còn bị bắt ở nơi khác.

**Bằng chứng:** `departure-impact.policy.ts:4-5`; `offboarding.dto.ts:255`; `offboarding.http-errors.ts:177-178`; `provisioning.policy.ts:109-111`; `revocation.policy.ts:48`; `return-seat-gate.service.ts:83-84`; `expiry.http-errors.ts:48`; còn hai nhánh PLAN chưa kể là `baseline-target.policy.ts:29` và `plan.policy.ts:192`.

**Chữ thay, thêm cuối đoạn `K3` ở PLAN mục 5:**
> Thêm hai nhánh: `baseline-target.policy.ts` (chỉ còn `K4`), `referencePriceOnKindChange` (chỉ còn `K5`). `assertGrantableType` xóa cả hàm và chỗ gọi. `RevocationProblem` bỏ `TYPE_NOT_SUPPORTED`, kéo theo nhánh bắt ở `return-seat-gate.service.ts`, lý do `PLAN_NOT_SUPPORTED` của trả quyền và ví dụ ở `expiry.http-errors.ts`. **Giữ** trường phản hồi `revocable`, hàm `isRevocableType` và mã `OFFBOARDING…REVOCATION_NOT_SUPPORTED`: không đổi hình API; chỉ sửa mô tả thành _always true for the kinds in use_ và đổi ví dụ không dùng `K3`.

---

## Vai 2: Inventive-catalyst (mâu thuẫn)

### V-1 (Required). VD-E2b không thể xanh: `STALE` còn nằm trong `STALE_COST_EVIDENCE`
**Vị trí:** SPEC bảng VD, dòng VD-E2b; PLAN mục 6 _Test_.

**Kịch bản:** test quét bằng `strpos(định nghĩa, 'STALE')` và chỉ cho **đúng một** ngoại lệ. CHECK `spend_batch_items_stop_check` chứa `'STALE_COST_EVIDENCE'` nên test đỏ mãi. Coder có thể đi sửa CHECK của lô duyệt chi để test xanh.

**Bằng chứng:** `prisma/migrations/20261224000200_budget_lite_reserve_draw_cap/migration.sql:18-20`.

**Chữ thay, VD-E2b:**
> …không hàm, CHECK, chỉ mục, trigger nào chứa bốn chữ đó, trừ đúng hai CHECK không liên quan: `ai_invocations_final_state_finished_at_check` (`STALE` của AI) và `spend_batch_items_stop_check` (`STALE_COST_EVIDENCE`). Ghi gia hạn vẫn được

### V-2 (Required). PLAN mục 6: các bước mâu thuẫn với bảng đối tượng
**Vị trí:** PLAN mục 6, bước 2, bước 3 và câu _Đối tượng ngoài bảng ⟹ GAP_.

**Kịch bản:**
- Bước 2 chỉ gỡ CHECK và trigger _nhắc giá trị cũ_. Bảng bên dưới còn đòi gỡ tám CHECK, năm trigger chỉ phụ thuộc kiểu cột, và một chỉ mục. Theo bước 2 thì `ALTER COLUMN TYPE` lỗi.
- _Đổi giá trị mặc định_ không rõ nghĩa: phải bỏ rồi đặt lại, vì mặc định `PROPOSED` thuộc kiểu cũ.
- Liệt kê `pg_index` sẽ ra thêm `subscription_renewals_state_notice_base_date_idx`. Chỉ mục thường này PostgreSQL tự dựng lại, nhưng theo chữ thì coder phải dừng vì GAP.
- PLAN không hề nhắc sửa `prisma/models/*.prisma`.

**Bằng chứng:** `20261101000200_licensing_subscription_renewals` (chỉ mục trên `state, notice_base_date`); `licensing.prisma:595,628,630,687`; `catalog.prisma:183,305,315`; `budgets.prisma:508-510` (chú thích cũ mà bản kiểm kê mục 6 đòi sửa, PLAN bỏ sót).

**Chữ thay, bước 2 và 3:**
> 2. Gỡ **mọi** CHECK, trigger, chỉ mục có trong bảng dưới, kể cả nhóm chỉ phụ thuộc kiểu cột.
> 3. Mỗi enum: đổi tên kiểu cũ thành `…_old`, tạo kiểu mới cùng tên gốc, đổi cột bằng `USING (cột::text::"Kiểu")`, xóa `…_old`. Riêng `subscription_renewals.state`: `DROP DEFAULT` trước, `SET DEFAULT 'PROPOSED'` sau khi đổi kiểu.

**Chữ thay, thêm sau câu _Đối tượng ngoài bảng ⟹ GAP_:**
> Trừ `subscription_renewals_state_notice_base_date_idx`: chỉ mục thường, PostgreSQL tự dựng lại khi đổi kiểu, không gỡ. Cùng commit: bỏ bốn giá trị ở `catalog.prisma`, `licensing.prisma`, sửa chú thích _not STALE_ ở `licensing.prisma` và chú thích cột đã xóa của `BudgetCycle` ở `budgets.prisma`; chạy lại `prisma generate`.

### V-3 (Required). VD-E3 không bắt được MUT-E3
**Vị trí:** SPEC VD-E3, MUT-E3; PLAN mục 5, gạch `priceKind`.

**Kịch bản:** gói `K4` **có lô khóa** lấy giá qua `priceOfK4Plan`, nơi ghi cứng `ONE_TIME`. Chu kỳ cũng lấy từ `lotStock`. Đường này không đi qua ba chỗ dựng `priceKind` ở `subscription-priced.repo.ts`. Coder đổi nhầm ba chỗ đó thành `RECURRING` thì VD-E3 vẫn xanh. Đây là chỗ chạm tiền.

**Bằng chứng:** `subscription-price.service.ts:28` (rẽ `K4`), hàm `priceOfK4Plan` và `pricedCyclesOfPlans` cùng tệp; `subscription-priced.repo.ts:114,237,324`. Unit ở `subscription-price.service.spec.ts:17-60` giả lập kết quả repo nên cũng không bắt.

**Chữ thay, thêm dòng VD và sửa MUT-E3:**
> | VD-E3b | Gói `K4` còn một thuê bao `TERM` đang chạy, trả theo tháng, không có dòng thuê bao, không có lô khóa và giá tham chiếu (ghi thẳng DB); thêm ca có dòng thuê bao | Gọi `subscriptionPriceOfPlan` và `pricedCyclesOfPlans` | `kind = 'ONE_TIME'`; chu kỳ `ONE_TIME`, ở cả hai ca | integration |
>
> | MUT-E3 | Một trong ba chỗ dựng `priceKind` trả `RECURRING` cho `K4` | VD-E3b |

---

## Vai 3: Comprehension (đọc được hai nghĩa)

### H-1 (Required). Thời điểm đếm chưa khớp với việc cần quyết
**Vị trí:** SPEC E2 _Điều kiện_; PLAN mục 0 và mục 5 (`ghost_seat_recommendations`).

**Kịch bản:**
- SPEC đòi đếm VPS bằng 0 trước khi phát hành **E1**; bảng điều kiện ở PLAN mục 0 không có. Nếu còn dòng `PERPETUAL`, E1 bỏ vế `kind = 'PERPETUAL'` là mất giá gói.
- Kết quả đếm JSON `K3` quyết định **cách viết** `ghost-seat-evidence.json.ts`, nhưng PLAN bảo đếm _trước khi phát hành_, tức sau khi đã viết xong.

**Bằng chứng:** `ghost-seat-evidence.json.ts:22`; `subscription-priced.repo.ts:26,45,147,166`.

**Chữ thay, PLAN mục 0:**
> - Dòng E1, thêm: _Trước khi phát hành, điều phối đếm lại VPS: bốn giá trị sắp xóa và ba mã thông báo đều 0._
> - Dòng E2, thêm: _Trước khi **giao** E2, điều phối chạy câu đếm `K3` trong `ghost_seat_recommendations` (mục 5) và ghi kết quả vào prompt._

**Chữ thay, PLAN mục 5:** _Điều phối đếm trước khi phát hành_ ⟹ _Điều phối đếm trước khi giao E2 và lần nữa trước khi phát hành_.

---

## Vai 4: Cấu trúc và văn phong

### S-1 (Required). Danh sách test phải sửa ở E2 thiếu, trong đó có một harness dùng chung
**Vị trí:** PLAN mục 6, _Test đỏ ở E2_.

**Kịch bản:** `spend-harness.ts` chạy SQL `WHEN billing_cycle = 'QUARTERLY'`. Sau E2 câu này trả `22P02`, nên mọi suite gọi `setPayments` đỏ. Khoảng 180 tệp test import harness này. PLAN không nhắc; coder dễ tưởng migration sai.

**Bằng chứng:** `test/support/spend-harness.ts:145`. Các tệp khác chưa kể: `shared-pool-subscription-http.integration-spec.ts:131-139`, `k4-key-pool-grant.integration-spec.ts:214`, `provisioning-grant-http.integration-spec.ts:307-314`, `subscription-line-unique.integration-spec.ts:71`, `plan-declaration.http-spec.ts:212`.

**Chữ thay, thêm vào đoạn _Test đỏ ở E2_:**
> `test/support/spend-harness.ts` (`setPayments`): bỏ vế `WHEN billing_cycle = 'QUARTERLY'`, làm ngay ở **E1**. Bỏ ca dữ liệu cũ `QUARTERLY` ở `shared-pool-subscription-http…`; bỏ ca dựng gói `K3` ở `k4-key-pool-grant…`, `provisioning-grant-http…`, `plan-declaration.http-spec.ts`; `subscription-line-unique…` đổi gói `K3` sang `K5`, hoặc bỏ ca nếu nó chỉ kiểm `K3`. Ca **gửi** `K3` hay `QUARTERLY` vào API để nhận 422 `VALIDATION_ERROR` giữ nguyên. Trước khi báo xong: `git grep -nE "'(K3|PERPETUAL|QUARTERLY)'" -- test` chỉ còn ca gửi sai và test migration dừng trước E2.

### S-2 (Nit). Bản kiểm kê và SPEC-D6 còn câu trái với bản đã chốt
**Vị trí và chữ thay:**
- Kiểm kê, bảng đầu, dòng nhóm 4: _Xóa một; hai mã Owner đang giữ…_ ⟹ _Xóa cả ba (`D24-40`)_. Mục 4, dòng hai mã: thêm _Đã chốt xóa (`D24-40`)_.
- Kiểm kê, câu cuối mục 2 (_Cần đọc kỹ ba chỗ…_): thêm _Điều phối đã đọc 24/12: không tên nào thiếu nối dây, xóa cả ba_.
- Kiểm kê mục 6: dòng `QUARTERLY`, `OTHER` ⟹ _chỉ `QUARTERLY`; `OTHER` giữ_. Dòng `PROPOSED`, `DECIDED`, `STALE` ⟹ _chỉ `STALE`_.
- `SPEC-D6.md` mục 7a điểm 4: danh sách ứng viên ⟹ _`K3`, `PERPETUAL`, `QUARTERLY`, `STALE` của `RenewalState`; danh sách chốt ở SPEC-D6-E mục E2_.

### S-3 (Nit). SPEC E1 điểm 1 và mục _Câu mở_ lẫn việc đã xong với việc phải làm
_Sau khi Owner duyệt_ đọc như còn chờ, trong khi đầu tệp ghi đã duyệt. _Máy quét_ không được định nghĩa. Bốn đoạn dưới tiêu đề _Câu mở_ đều là điều đã chốt.

**Chữ thay, SPEC E1 điểm 1:**
> Xóa nhóm 1, 2, 4 và **ba** lớp lỗi của nhóm 5 trong bản kiểm kê, trừ tên ghi **giữ** (Owner đã duyệt: `D24-33`, `D24-40`). _Máy quét_ là gate ở mục E3. Sau mỗi lượt xóa chạy lại máy quét…

Đổi tiêu đề _Câu mở cho Owner_ thành _Đã chốt_, bỏ dòng _Không còn câu mở_.

### S-4 (Nit). PLAN mục 5 thừa một dòng trống trước gạch _Sửa kiểu gốc…_
Các gạch đó áp cho cả bốn giá trị nhưng nằm ngay dưới đoạn `K3`. **Chữ thay:** thêm dòng dẫn _**Chung cho bốn giá trị:**_ và bỏ một dòng trống.

---

## Đã kiểm và đúng
- 48 tên nhóm 1 và 59 tên nhóm 2: mỗi tên chỉ có một lần nhắc trong `src` (không tính `*.spec.ts`), là chỗ khai báo. Nhóm 1 không có nơi dùng ở `test`, `scripts`.
- Ba lớp lỗi được xóa không nơi nào `throw`. Ba mã thông báo không có nơi phát.
- Năm hàm DB nhắc giá trị cũ, các CHECK, trigger `UPDATE OF` và chỉ mục có điều kiện đều có trong bảng PLAN mục 6. Chỉ còn đúng năm cột dùng bốn kiểu này. Không có view phụ thuộc.
- Mục 4a đủ mọi câu truy vấn trong `src` nêu giá trị sắp xóa. `ON CONFLICT DO NOTHING` chạy được với cả chỉ mục cũ và mới.

## Phần chưa kiểm
- Không chạy migration, test hay build. Danh sách đối tượng lấy bằng regex, vẫn phải liệt kê lại từ `pg_catalog`.
- Danh sách _chết theo_ ở Z-1 là kết quả vòng đầu, đếm gần đúng theo từ; đã `git grep` lại các tên nêu ở phần bằng chứng cùng `seedCalendar`, `termLimitOf`, `addFromCatalogLink`, `ticketItemReasonSchema`, chưa `git grep` riêng bốn tên kiểu còn lại.
- Sáu hàm plpgsql ngoài bảng khai biến `"ProvisioningType"` (ví dụ `license_assignment_check_capacity`, `license_lots_guard`). Kết nối cũ có thể còn giữ bản biên dịch với kiểu đã xóa trong lúc phát hành. Tôi chưa thử; điều phối nên thử trên Postgres cục bộ với một kết nối mở sẵn trước và sau migration.
- Chưa đọc từng ca test của 59 tên nhóm 2 để xác nhận không mất luật. Chưa kiểm FE, Mobile, VPS. Chưa đo gate dưới 10 giây.
