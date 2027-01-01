# Review đối kháng Đợt 6: lát A, C, D, E1, E2, I1, I3, L, #141, gộp 5B (30/12/2026)

Mã kiểm: `8a47609b4` (int/d6). Riêng E2 kiểm ở `a814b69f6`.

## 1. Kết luận từng lát

| Lát | Kết luận | Lý do |
|---|---|---|
| A | **Đạt** | Đủ 9 route, thứ tự kiểm và mã lỗi khớp SPEC 4.2. Không có Required. |
| C | **Chưa đạt** | Đọc mã thấy đúng. Nhưng VD-20d và vế hai của VD-20c không có test, trong khi PROGRESS ghi là có; đột biến ở đúng chỗ đó sống (R1). |
| D2–D4 | **Chưa đạt** | NEW-05 chưa làm; `POL-MF4` còn chữ trái QĐ hiện hành (R2, R3). |
| D1, D5 | **Đạt** | 12 nhóm tag, 5 operation và 1 tag mang câu D5, có test. |
| E1 | **Đạt** | `openapi.json` không đổi, nên không mất route hay enum nào FE đang gọi. |
| E2 | **Migration đạt; chưa gộp được vào int/d6 ngay** | Git báo 0 xung đột nhưng có xung đột nghĩa với M1, và mốc migration đứng trước M1, M6 (R4, R5). |
| I1, I3 | **Đạt** | Đúng SPEC; 3 đột biến đều đỏ. |
| L | **Đạt** | Còn vài Nit. |
| #141 | **Đạt** | Không nới kỳ vọng, không bỏ test; đủ 791 suite; job đồng hồ có chạy thật. |
| Gộp 5B | **Đạt** | `ba288e30c` trùng cây tự gộp. Phần giải tay nằm ở `45f80dc30`, chỉ đụng `module-graph.md` (tệp sinh) và kiểu xuống dòng của `optimization/README.md`. |

## 2. Lỗi

### Critical
Không có.

### Required

**R1 (C3): hủy thuê bao nhiều gói sau hạn chót không có test.**
- **Chỗ:** `renewal-record.service.ts:256-260`, phép kiểm `REDUCTION_AFTER_DEADLINE` trong `checkLineCancellation`.
- **Kịch bản:** thuê bao Claude năm có Team Standard và Team Premium, đã qua hạn chót báo hủy, Premium còn 2 seat ở hạn chót. IT Lan bấm hủy, phải ra 422 `REDUCTION_AFTER_DEADLINE` kèm dòng và `minimum`. Sau này ai xóa khối này, hoặc đảo thứ tự với `CANCEL_NOT_ALLOWED`, CI vẫn xanh.
- **Trái:** SPEC-D6 VD-20d; luật "mỗi VD ≥ 1 test". `PROGRESS-D6-C` ghi VD-20b→20f đã có trong `emergency-seat-cancel.integration-spec.ts`, nhưng tệp đó chỉ có 20e và 20f.
- **Chứng minh:** xóa cả khối rồi chạy 3 tệp integration (46/46 xanh) và `renewal-record.service.spec.ts` (7/7 xanh).
- **Cùng nhóm:**
  - Vế hai của VD-20c (còn người cần, thêm `minimumSeatsTotal` 5) không có ca; ca "reports non-emergency need" không đặt mức tối thiểu.
  - VD-20b không có ca riêng, chỉ được phủ gián tiếp qua VD-20f.
- **Sửa:** thêm ca VD-20b, 20c (hai vế), 20d qua route `cancellations`; sửa PROGRESS cho đúng.

**R2 (D2, BL-#130): `POL-MF4` cài mới còn chữ cũ.**
- **Chỗ:** `src/modules/policies/initial/pol-mf4.types.ts`. So từng đoạn từ 40 ký tự trở lên với bản 1.9 mà PROGRESS nêu (blob `45dfa480`): 184 đoạn, lệch 10, **cả 10 ở MF4**. Bảy tệp SPEC liệt kê đã khớp hết.
- **Kịch bản:** cài lại dữ liệu, trưởng phòng Minh mở `POL-MF4`:
  - thấy "đổi Cost Center giữa năm ⟹ _Chuyển_, miễn luật sàn", trong khi `QĐ-153` chỉ cho đổi khi mã cũ hết Request có chi phí và cam kết mở;
  - không thấy _Chuyển_ giữa phòng và quỹ dự phòng chung (`QĐ-142g`), cũng không thấy đề nghị _Chuyển_ của trưởng phòng.
- **Trái:** SPEC D2 "chép lại từ bản hiện hành". SPEC liệt kê bảy tệp "đã thấy lệch", không có MF4, nên đọc được hai nghĩa; coder không ghi GAP.
- **Sửa:** chép lại MF4. Nên có test so toàn bộ `initial/` với bản nguồn.

**R3 (D2c, NEW-05): chưa làm và không báo.**
- `FLOWS-V4-REPORT.md` vẫn còn ở gốc `8a47609b4`.
- `docs/guides/quy-trinh-code-ai.md` không đổi, bảng vai chưa có Neon.
- `PROGRESS-D6-D` không nhắc tới.
- Cùng SPEC D2: còn 7 chú thích "case B" trong `src`: `catalog.api.ts:155`, `department-software-proposals.controller.ts:35`, `department-software.policy.ts:40`, `licensing.errors.ts:97`, `routing.policy.ts:28`, `one-step-conversion.service.ts:11`, `department-without-head.policy.ts:4`.

**R4 (E2 gộp vào int/d6): xung đột nghĩa mà git không thấy.**
- **Chỗ:** `test/integration/requests/purchase-invoice-m1.integration-spec.ts:480` chạy `UPDATE subscriptions SET billing_cycle = 'QUARTERLY'`. E2 đã bỏ giá trị này.
- **Chứng minh:** chạy cùng kiểu câu lệnh trên DB sau E2 ra `22P02 invalid input value for enum "BillingCycle"`. Ca VD-M1j/m/p sẽ đỏ ngay sau khi gộp.
- **Gốc:** `SPEC-D6-M.md:119` (VD-M1m, trả theo quý) trái SPEC-D6-E mục E2. **Cần quyết định:** bỏ vế trả quý của VD-M1m khi gộp E2 (khuyến nghị, vì VPS đếm ra 0 dòng), hoặc giữ `QUARTERLY`.
- **Sửa kèm:** hai kiểu ở dòng 89 và 136 của tệp test đó.

**R5 (E2): mốc migration `20261231021000` đứng trước migration đã có.**
- int/d6 có `20261231030000_purchase_invoice_unit_price_optional`; nhánh M6 có `20261231040000_seat_purchase_replaces_line`.
- E2 phát hành **sau** int/d6. Khi hai migration kia vào `merged-migrations.txt`, `migration-order.gate-spec.ts` sẽ đỏ, và VPS sẽ áp E2 theo thứ tự chưa ai thử.
- **Sửa:** đổi mốc sang sau `20261231040000`, giữ hậu tố (test tìm theo hậu tố), rồi chạy lại spec E2 trên cây đã gộp.

### Optional

- **O1 (E2, phát hành):** đã thử giữ một giao dịch ghi trên `subscriptions` lúc migrate. Kết quả 55P03 sau 5 giây; lần chạy lại bị chặn bằng **P3009**. DB không đổi, nhưng deploy kẹt tới khi `migrate resolve --rolled-back`. `deploy-release.sh:319` chỉ báo fail. Khuôn cũ cũng vậy, nên ghi bước này vào runbook E2.
- **O2 (E2, test):** VD-E2d không chạm `workspace_emergency_seats_before_insert` và `plan_terms_fit_plan`. Bỏ phần tạo lại từng hàm, test vẫn xanh. Bản hiện tại có đủ cả hai; nên thêm hai lệnh ghi này.
- **O3 (A, test):** đưa phép kiểm route thu hồi xuống **sau** bước gắn tệp, 39/39 vẫn xanh. DB không sai vì giao dịch hoàn tác; chỉ sai mã lỗi khi vừa sai route vừa thiếu tệp. Nên thêm ca này.
- **O4 (I3, hiệu năng):** `usage-rules-seat.service.ts:114` gọi `evidenceFor` cho từng seat, và mỗi lần đọc lại **mọi** seat của ứng dụng (`serving-workspace.service.ts:20`). 200 seat là 200 lần đọc 200 dòng. Nên tính workspace phục vụ một lần mỗi ứng dụng.

### Nit

- `renewal-record.policy.ts:103`: JSDoc của `countsRefusal` nằm trên `cancellationDetailsOf`.
- `budget-check.policy.ts:76`: chú thích của trường đã xóa còn sót.
- `checklist-kit.ts:16`: còn nói bước 1.3.
- `version-form-check.policy.spec.ts:1`: dính BOM.
- `catalog/README.md`: dòng 158 còn ghi khai thuê bao khóa gói `FOR UPDATE` trước (nay khóa workspace trước, gói `FOR SHARE`); dòng 164 mất đầu gạch đầu dòng.
- `PrimaryRefusal` (`subscription.errors.ts:160`) chết theo C2 nhưng đang được miễn trừ ở gate mã chết.
- `PROGRESS-D6-L1` dẫn run 29/01 `52508864134`, là run **đỏ**. Run xanh sau sửa là `52521156767`.

## 3. Đối chiếu SPEC

| Mục | Chỗ kiểm | Kết quả |
|---|---|---|
| A 4.2: kiểm route trước khi gắn tệp, cả cấp và thu hồi | `provisioning-grant-completion.service.ts:75`; `revocation-completion.service.ts:131` | Đúng |
| A: thứ tự người phụ trách → loại tác vụ → `notBefore` → route | `revocation-completion.service.ts` (`complete`, `open`) | Đúng |
| A: bảng mã lỗi 9 route | so bằng script với `openapi.json` | Khớp hết |
| C1: khai một dòng giống khai một gói | `subscription-lines.service.ts:174, 241`, so với mã cũ `5e2dd50d7^1` | Đúng: giá 0, tối thiểu ghế, nháp, sổ ghế, audit |
| C2: `workspace-change`, `PATCH` bỏ ô | `subscriptions.controller.ts`, `subscription-change.service.ts` | Đúng |
| C3: hủy nhiều gói, thứ tự 4 bước | `renewal-record.service.ts:200-268` | Mã đúng, thiếu test (R1) |
| C4: xóa route `outcome` | openapi | Đúng |
| D2 | xem R2, R3 | **Lệch** |
| D3, D4, D5 | openapi, `system-guards.policy.ts` | Đúng |
| E1-5: thôi nêu giá trị cũ trong truy vấn | `git grep` ở `8a47609b4` | Đúng: chỉ còn khai kiểu và so sánh TypeScript |
| E2: migration | mục 4 | Đúng |
| I1, I3 | `shared-pool.policy.ts`, `evidence-workspace.policy.ts`, `import-workspace.policy.ts` | Đúng |

FE-web `main` `b14d852a`: các route bị xóa mà tôi tra chỉ được gọi ở những màn FE-HANDOFF đã liệt kê. Mobile chỉ có client sinh sẵn.

## 4. Migration E2 trên Postgres 17.7

Áp tới `92e277641`, nhân bản DB, áp E2, rồi so mọi hàm, CHECK, index, trigger, cột, enum.

- **Đổi thân hàm (5):** `plan_workspace_profiles_for_workspace_kinds`, `plans_keep_children_valid`, `plans_keep_workspace_kind`, `subscription_renewals_guard`, `subscriptions_fit_plan`. Chỉ mất vế `K3`, `PERPETUAL`, `STALE`; không rơi điều kiện nào khác.
- **Tạo lại nguyên văn (7):** `license_assignment_check_capacity`, `license_assignments_k1_terms`, `license_lots_guard`, `plan_terms_fit_plan`, `subscription_lines_guard`, `subscriptions_renewal_chain`, `workspace_emergency_seats_before_insert`.
- **Trigger:** 237 trước, 237 sau, giống hệt (5 cái gỡ rồi tạo lại).
- **CHECK:**
  - bỏ 2: `subscriptions_perpetual_no_term`, `subscriptions_perpetual_no_commitment`;
  - đổi 3: `subscriptions_active_complete`, `plans_pricing_model_by_kind`, `subscription_renewals_decision_whole`;
  - thêm 1: `subscriptions_billing_cycle_not_other`;
  - 8 cái còn lại nguyên văn.
- **Index:** `subscription_renewals_one_live_per_period` thành duy nhất, không điều kiện.
- **Thứ tự khóa:** `plans` → `subscriptions` → `subscription_renewals` → `access_requests`, sau khối đếm đã đọc cả bốn bảng.
- **Dữ liệu cũ:** 5 ca (`K3`, `PERPETUAL`, `QUARTERLY` ở hai bảng, `STALE`) đều dừng bằng `P0001`, DB không đổi. Spec E2 10/10 xanh trên máy.
- **Gộp với `8a47609b4`:** 0 xung đột chữ. Tệp cả hai bên cùng sửa: `FE-HANDOFF.md`, `openapi.json`, `provisioning.http-errors.ts`, `purchase-invoice-pool-expectation.policy.ts`, `license-lot-http.integration-spec.ts`, `openapi-example-route-codes-licensing.ts`. `licensing_capacity_at_ledger_opening` đã đổi mốc 011000 → 011100 bên int/d6, nội dung y nguyên, git tự theo. Migration của M1 và M6 không sửa hàm nào E2 tạo lại. Gộp với nhánh M6 cũng 0 xung đột chữ.

## 5. Đột biến đã tự chạy (trên `a814b69f6`)

| Đột biến | Test | Kết quả |
|---|---|---|
| A: bỏ kiểm route thu hồi | VD-8b, `k4-key-pool-return` | Đỏ |
| A: bỏ kiểm route cấp | VD-2, cùng tệp | Đỏ |
| A: kiểm route thu hồi sau khi gắn tệp | 3 tệp, 39 ca | **Sống** (O3) |
| C: không chép `minimumSeats` lên thuê bao | VD-14c | Đỏ |
| C: lưu giá 0 | VD-14b | Đỏ (2 ca) |
| C: bỏ kiểm trễ hạn khi hủy nhiều dòng | 46 integration + 7 unit | **Sống** (R1) |
| E2: bỏ đếm `access_requests` `QUARTERLY` | VD-E2 | Đỏ |
| E2: bỏ tạo lại hàm seat khẩn cấp | VD-E2d | **Sống** (O2) |
| E2: bỏ tạo lại `plan_terms_fit_plan` | VD-E2d | **Sống** (O2) |
| I3: tệp cũ vẫn kết luận khi có 2 workspace | VD-I3d | Đỏ |
| I3: bỏ workspace còn người giữ seat | VD-I3k | Đỏ |
| I1: đếm seat đang thu hồi của cả gói | unit VD-I1d | Đỏ (integration sống) |

## 6. Kỳ vọng test cũ, GAP, ca hai nghĩa

- **A:** `KEY_REQUIRED`, `KEY_NOT_APPLICABLE`, `K1_CHECKLIST_NOT_ALLOWED`… thành `VALIDATION_ERROR`. Đúng SPEC 4.2.
- **C:** thiếu số ghế từ 201 nháp thành 422; `SEAT_COUNT_VIA_LEDGER` thành `VALIDATION_ERROR`; K4 thành `PLAN_NOT_K2`. Đúng C1, C2.
- **E1:** test tiền chuyển sang `allocationOf` trong `test/support`; hàm này gọi đúng policy đang chạy, không phải bản giả.
- **E2:** các ca K3, PERPETUAL, QUARTERLY bị bỏ theo PLAN mục 6.
- **I1:** ca P0-05 từ tự chọn thành 422, đúng SPEC.
- **#141:** không số tiền hay trạng thái kỳ vọng nào bị nới. Hai ca đổi cách dựng ngày hoặc dữ kiện, có GAP-10, GAP-11.
- **Cần Owner chọn:** R4 (trả theo quý); GAP-L-01, GAP-L-02 (ngưỡng seed trong tháng 1).
- **Hai nghĩa mà coder không ghi GAP:** danh sách bảy tệp chính sách (R2).

**#141, số liệu job (run `52521156767`, đồng hồ 29/01/2027):** ba shard 252 + 252 + 251, job đồng hồ 14 + 1 suite (113 test qua), PostgreSQL xác nhận ngày 26/12/2026. Job đồng hồ nằm trong `needs` của `deploy`.

## 7. Đã làm, chưa làm

**Đã đọc:** SPEC-D6 mục A, C, D, E; SPEC-D6-E; SPEC-D6-I; phần L của JKL; PLAN-D6-E; prompt R1; PROGRESS của A, C, D, E, I, L, L1. Diff `src/` và `prisma/` của A, C, D1/D5, D2–D4 (trừ chữ chính sách, so bằng script), I1, I3, L; trọn migration E2 và mọi dòng `src` thêm/bớt của E2.

**Chỉ đọc một phần:**
- E1: đọc các tệp có dòng thêm và vài tệp xóa rủi ro; phần xóa còn lại dựa vào typecheck và CI.
- Diff test: chủ yếu lọc theo kỳ vọng, không đọc hết từng tệp.
- PLAN-D6, PLAN-D6-I, PLAN-D6-KL, `ARCHITECTURE.md`, `docs/rules/`: chưa đọc trọn.

**Dựa vào CI:** `92e277641` CI và nightly xanh; `a814b69f6` CI xanh (`52493503990`), không thấy nightly. **Tra `gh` không thấy CI nào cho `8a47609b4`.**

**Chưa làm:** chưa typecheck hay chạy test trên cây gộp E2 + int/d6 (giới hạn RAM); không đếm lại VPS; không review lại 5B.

**Chưa chứng minh:** hủy nhiều gói sau hạn chót khi còn seat khẩn cấp thì `target`, `seatsNeeded` lưu khác 0 dù số ghi là 0 (`subscription-renewal-lines.policy.ts:234`). Chưa thấy nơi nào bị ảnh hưởng.

Worktree `rv-e2` sạch ở `a814b69f6`; đã xóa các DB `rvb_*`; không giữ khóa `.test-nang`.
