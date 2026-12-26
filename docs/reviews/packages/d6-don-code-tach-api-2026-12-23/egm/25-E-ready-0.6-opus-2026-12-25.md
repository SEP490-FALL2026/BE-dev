# Soát readiness lát E, lượt xác nhận sau khi sửa (Opus, 25/12/2026)

- **Bản đã đọc:** SPEC-D6-E 0.6, PLAN-D6-E 0.5, KIEM-KE-CODE-CHET, egm/23, egm/24, phần lát E của egm/00-TONG-HOP; SPEC-D6 mục C1; tìm theo tên trong SPEC và PLAN của các lát khác.
- **Mã:** worktree `be-docs-coordinator`. `src`, `prisma`, `test`, `scripts` không khác `f40d30661`.
- **Cách kiểm:** `git grep` từng tên _chết theo_. Phát lại mọi migration bằng script để lấy bản cuối của hàm, CHECK, chỉ mục, trigger. Chạy hai lệnh tìm ở PLAN mục 5 và lệnh ở mục 4a trên mã hiện tại. Không chạy DB, test hay build.

**Kết luận: CHƯA GIAO ĐƯỢC, còn 4 Required, 0 Critical.** Cả bốn đều thuộc E2 và sửa bằng chữ, không cần Owner chọn. Phần E1 không còn điểm chặn.

---

## Phát hiện

### R-1 (Required). VD-E3b, ca _có dòng thuê bao_, không dựng được
**Vị trí:** SPEC bảng VD dòng VD-E3b, bảng MUT dòng MUT-E3; PLAN mục 6 _Test_.

**Kịch bản:** coder ghi thẳng DB một dòng `subscription_lines` cho gói `K4`. Trigger `subscription_lines_guard` chặn mọi gói khác `K2` bằng 23514 `subscription_lines_plan_is_k2`. PLAN mục 6 lại bắt tạo lại hàm này **nguyên văn**, nên sau E2 vẫn chặn. Đi vòng cũng không được: chèn dòng khi gói còn `K2` rồi đổi sang `K4` thì `plans_keep_children_valid` chặn bằng `plans_change_keeps_terms`, vì gói đang có thuê bao `TERM`.

Hậu quả: coder kẹt, hoặc bỏ ca đó. Khi bỏ, một trong ba chỗ dựng `priceKind` (`toPricedLineOfPlan`) không còn test nào bắt, tức MUT-E3 lọt ở chỗ chạm tiền. Ca _không có dòng_ thì dựng được: `K4` với `TERM` không bị trigger hay CHECK nào cấm. Ca này bắt hai chỗ còn lại (`toPricedOfPlan`, `findPricedCyclesInDb`).

**Bằng chứng:**
- `prisma/migrations/20261203000100_w3_subscription_lines_seat_ledger/migration.sql`, hàm `subscription_lines_guard`: `IF plan_type IS DISTINCT FROM 'K2' THEN RAISE …`
- `prisma/migrations/20261203000200_w3_license_lots/migration.sql`, khối `plans_change_keeps_terms`
- `src/modules/catalog/subscription/subscription-priced.repo.ts:114,237,324`; đường theo dòng là `toPricedLineOfPlan` và `collectLineCycles` (`:301`), cả hai đã `export`, hiện chưa có unit test nào

**Chữ thay, SPEC, dòng VD-E3b (tách làm hai):**
> | VD-E3b | Gói `K4` còn một thuê bao `TERM` đang chạy, trả theo tháng (ghi thẳng DB), **không có dòng thuê bao**, không có lô khóa và giá tham chiếu | Gọi `subscriptionPriceOfPlan` và `pricedCyclesOfPlans` | `kind = 'ONE_TIME'`; chu kỳ `ONE_TIME` | integration |
> | VD-E3c | Một hàng `LinePriceRow` dựng tay: gói `K4`, thuê bao `TERM` trả theo tháng. DB cấm dòng của gói khác `K2` (`subscription_lines_plan_is_k2`) nên chỉ kiểm ở mức hàm | Gọi `toPricedLineOfPlan(withLinePriceSource(row))`; gọi `collectLineCycles` với `db` giả trả hàng đó | `priceKind = 'ONE_TIME'`; chu kỳ `ONE_TIME` | unit |

**Chữ thay, SPEC, dòng MUT-E3, cột _Phải đỏ_:**
> VD-E3b (hai chỗ đọc thuê bao), VD-E3c (chỗ đọc dòng)

**Chữ thay, PLAN mục 6 _Test_, thêm:**
> VD-E3c là unit ở `src/modules/catalog/subscription/subscription-priced.repo.spec.ts`. Không tắt trigger để dựng dòng của gói `K4`.

### R-2 (Required). Hàm thứ bảy cũng hỏng trên kết nối cũ: `subscriptions_renewal_chain`
**Vị trí:** PLAN mục 6, dòng `CREATE OR REPLACE`; SPEC VD-E2d, MUT-E2c.

**Kịch bản:** tiêu chí của bảng là _hàm khai biến bằng một trong bốn kiểu_. `subscriptions_renewal_chain` không khai biến kiểu đó, nhưng đọc `s."kind"` vào biến `RECORD` rồi so `previous."kind" <> 'TERM' OR NEW."kind" <> 'TERM'`. PostgreSQL giữ biểu thức đã biên dịch theo kết nối, với OID của kiểu cũ. Biểu thức này không đọc bảng nào nên đổi cột không làm nó biên dịch lại.

Sau E2, kết nối nào của container cũ từng ghi một kỳ gia hạn mà ghi tiếp kỳ nữa sẽ gặp `type of parameter … does not match that when preparing the plan`. Đây là đường ghi gia hạn tay và tự gia hạn. Trigger là `UPDATE OF "renewed_from_id"`, không nêu cột đổi kiểu, nên lệnh liệt kê bằng `pg_trigger` theo cột ở PLAN cũng không ra nó.

Các hàm khác đọc trường `kind`, `state`, `billing_cycle`, `provisioning_type` của bốn bảng đã rà hết: chúng nằm trong bảng đối tượng, hoặc trigger bị gỡ rồi tạo lại nên được biên dịch mới, hoặc ép `::text` ngay trong câu truy vấn (`contract_subscription_check`). Chỉ thiếu đúng một hàm này.

**Bằng chứng:**
- `prisma/migrations/20261109000000_shared_pool_grant/migration.sql`, hàm `subscriptions_renewal_chain` (`previous RECORD`) và trigger cùng tên
- Nơi ghi: `src/modules/catalog/subscription/period/subscription-period.service.ts:278,369`

Tôi suy lỗi này từ cách plpgsql hoạt động, **chưa chạy thử**. Điều phối nên thử như đã làm với sáu hàm kia.

**Chữ thay, PLAN mục 6, dòng `CREATE OR REPLACE`, cột đầu:**
> `CREATE OR REPLACE` **nguyên văn** mọi hàm giữ kiểu cũ trong bản biên dịch: hàm khai biến bằng một trong bốn kiểu (`plan_terms_fit_plan`, `license_assignment_check_capacity`, `subscription_lines_guard`, `license_lots_guard`, `license_assignments_k1_terms`, `workspace_emergency_seats_before_insert`) **và** hàm so một trường của `NEW`, `OLD` hoặc `RECORD` mang kiểu đó mà trigger của nó không bị gỡ (`subscriptions_renewal_chain`)

**Chữ thay, SPEC, dòng VD-E2d:**
> | VD-E2d | Một kết nối đã chèn **và commit** một dòng `license_assignments`, một dòng `subscription_lines`, một dòng `license_lots`, một thuê bao có `renewed_from_id`; kết nối vẫn mở, không còn giao dịch dở | Chạy migration E2 bằng kết nối khác; kết nối cũ chèn thêm bốn dòng như vậy | Chèn được cả bốn. Không lỗi `cache lookup failed for type` hay `type of parameter … does not match` | integration |

Chữ _commit_ là cần: để giao dịch mở thì migration dừng vì `lock_timeout = '5s'`.

**Chữ thay, SPEC, dòng MUT-E2c, cột đầu:**
> Bỏ phần tạo lại sáu hàm khai biến kiểu `"ProvisioningType"`; ca hai: chỉ bỏ `subscriptions_renewal_chain`

### R-3 (Required). Chỉ mục kỳ gia hạn thành duy nhất đầy đủ nhưng schema Prisma không khai, nên cổng lệch schema đỏ
**Vị trí:** PLAN mục 6, dòng `subscription_renewals_one_live_per_period` và đoạn _Cùng commit_; PLAN mục 7 (_`prisma migrate diff` không còn lệch_).

**Kịch bản:** hôm nay chỉ mục có điều kiện `WHERE state <> 'STALE'`. Prisma không so chỉ mục có điều kiện, nên schema chỉ ghi chú thích mà CI vẫn xanh. E2 bỏ điều kiện thì nó là chỉ mục duy nhất thường và Prisma sẽ so. Schema không có `@@unique` ⟹ `prisma migrate diff … --exit-code` báo lệch. PLAN chỉ bảo sửa chú thích _not STALE_. Coder làm đúng chữ thì CI đỏ, và cách sửa dễ nhất nhưng sai là bỏ `UNIQUE` hoặc đặt lại điều kiện, mất chốt chống ghi trùng gia hạn.

**Bằng chứng:**
- `prisma/models/licensing.prisma:628` (chú thích), cuối model `SubscriptionRenewal`: chỉ có `@@index([state, noticeBaseDate])`, `@@index([subscriptionId])`
- `.github/workflows/ci.yml:167`; `docs/rules/database-business.md:24`
- Test cũng gọi cổng này: `test/integration/platform/finance-invoices-upgrade.integration-spec.ts:219-222`, `test/integration/catalog/contract-fields-migration.integration-spec.ts:210-211`

**Chữ thay, PLAN mục 6, đoạn _Cùng commit_, thêm:**
> Model `SubscriptionRenewal` thêm `@@unique([subscriptionId, noticeBaseDate], map: "subscription_renewals_one_live_per_period")`: chỉ mục không còn điều kiện nên Prisma bắt đầu so nó; thiếu dòng này thì `prisma migrate diff` đỏ. Chú thích ở `subscriptionId` đổi thành _one case per (subscription, notice_base_date)_. Không bỏ `UNIQUE`, không đặt lại điều kiện để qua cổng.

### R-4 (Required). `subscription-line-unique…`: đổi `K3` sang `K5` thì test không dựng được
**Vị trí:** PLAN mục 6, đoạn _Test đỏ ở E2_, gạch `shared-pool-subscription-http…`.

**Kịch bản:** ca này kiểm _gói không phải gói seat thì không có dòng_ (`subscription_lines_plan_is_k2`). Hàm dựng `w.plan` luôn tạo phần mềm loại `SAAS`. Gói `K5` chỉ hợp với phần mềm `INTERNAL`, nên lệnh chèn gói lỗi 23514 `plans_kind_matches_application` trước khi tới chỗ cần kiểm. Kiểu tham số của `w.plan` cũng không nhận `K5`. `K1` thì dựng được ngay và ra đúng lỗi cần kiểm.

**Bằng chứng:**
- `test/integration/catalog/subscription-line-unique.integration-spec.ts:71,78-81`
- `test/support/w3-lines-world.ts:86` (kiểu tham số), và câu chèn `applications` với `'SAAS'::"ApplicationKind"` ngay dưới
- `prisma/migrations/20261020130000_catalog_plans/migration.sql`, hàm `plans_kind_matches_application`

**Chữ thay:**
> `subscription-line-unique…`: đổi gói `K3` sang **`K1`** (`w.plan(anthropic.vendorId, 'Claude Docs', 'K1')`), giữ nguyên kỳ vọng `subscription_lines_plan_is_k2`.

---

## Câu 1: các phát hiện trước đã đóng chưa

| Phát hiện | Trạng thái |
| --- | --- |
| 23: D-1, D-2, D-3 | Đóng. Mục 4a đủ mọi câu truy vấn trong `src` nêu giá trị sắp xóa |
| 23: C-1, C-3, C-4, C-5, C-6 | Đóng |
| 23: C-2 | Đóng phần hàm, CHECK, trigger, chỉ mục theo cột: bảng khớp bản tôi phát lại. Còn hệ quả ở schema Prisma (R-3) |
| 23: I-1 → I-9 | Đóng |
| 24: Z-1, Z-2, Z-3 | Đóng |
| 24: V-1, V-2 | Đóng |
| 24: V-3 | **Chưa đóng hết:** ca có dòng thuê bao không dựng được (R-1) |
| 24: H-1 | Đóng |
| 24: S-1 | Đóng, trừ một tệp chỉ sai gói thay (R-4) |
| 24: S-2, S-3, S-4 | Đóng |
| 24: phần _chưa kiểm_ về kết nối cũ | Đóng cho sáu hàm, sót một hàm (R-2) |

## Câu 2: danh sách _chết theo_ và mục 5

- **Danh sách _chết theo_ (PLAN mục 2):** đã tìm từng tên. Không tên nào còn nơi dùng thật sau khi xóa nhóm 1 và 2.
  - `ticketItemReasonSchema` chỉ được `ticketItemRefusalSchema` (sắp xóa) dùng.
  - `termLimitOf` chỉ được `checkTerm` (sắp xóa) gọi.
  - `createCostCenter` ở `test/support/builders/organization.builder.ts` là hàm khác, PLAN đã nói.
- **Các lát khác:** cả 107 tên nhóm 1 và 2 đã tìm trong mọi tài liệu lát A → D, F → L, T. Chỉ `listEvidence` và `workspaceOfSubscription` được dùng, và cả hai đã ghi **giữ**.
- **Hàm thay cho harness (PLAN mục 3):** `emit`, `announceDue`, `readDepartment`, `readCostCenter`, `lockForEntry`, `recordFailure` đều có thật ở đúng service.
- **`K3` ở mục 5:** các chỗ PLAN nêu đúng mã. `TYPE_NOT_SUPPORTED` của `RevocationProblem` chỉ sinh ở `revocation.policy.ts:48`; `PLAN_NOT_SUPPORTED` của trả quyền chỉ sinh từ hai chỗ PLAN đã kể.
- **Hai lệnh tìm:** chạy tới rỗng được, không có kết quả nào buộc phải giữ ngoài ngoại lệ `ghost-seat-evidence.json.ts`. Các JSON khác có `provisioningType` dùng `z.string()`, nên bản ghi cũ vẫn đọc được.
- **`SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT`:** không mâu thuẫn. Lát C đã bỏ ô `kind` và mã này khỏi `POST /subscriptions` (SPEC-D6 mục C1) trước khi E bắt đầu.

## Câu 3: từng VD

| VD | Dựng được | Làm đúng PLAN có ra cột _Thì_ |
| --- | --- | --- |
| VD-E1, VD-E1b | Có | Có |
| VD-E2 | Có. Cả bốn giá trị chèn được ở DB dừng trước E2 | Có |
| VD-E2b | Có | Có. Trong mọi thân hàm, bốn chữ chỉ nằm ở năm hàm mà bảng đã bắt sửa |
| VD-E2c | Có | Có. CHECK chạy theo tên, `subscriptions_active_complete` ra trước `subscriptions_active_term_monthly_price` |
| VD-E2d | Có, nếu ghi rõ đã commit | Có với ba dòng đang nêu; thiếu đường gia hạn (R-2) |
| VD-E3 | Có | Có |
| VD-E3b, không có dòng | Có | Có |
| VD-E3b, có dòng | **Không** | R-1 |

MUT-E1, MUT-E2, MUT-E2b bắt được. MUT-E2c và MUT-E3 sửa theo R-2, R-1.

## Giao được hay chưa

**Chưa.** Chép chữ thay của R-1 → R-4 vào SPEC, PLAN là giao được. Theo tôi không cần thêm một lượt readiness đầy đủ; phiên chính đọc lại bốn chỗ sửa và thử R-2 trên Postgres cục bộ là đủ. E1 không phụ thuộc bốn điểm này.

## Phần chưa kiểm

- Không chạy migration, test, build hay `prisma migrate diff`. R-2 và R-3 suy từ mã và cách PostgreSQL, Prisma hoạt động.
- Danh sách hàm, CHECK, chỉ mục, trigger lấy bằng phát lại tệp migration; vẫn phải liệt kê lại từ `pg_catalog` như PLAN đã yêu cầu.
- Chưa đọc hết ca test của các tên nhóm 2 để xác nhận không mất luật; PLAN mục 3 đã bắt coder lập bảng trước khi xóa.
- Chưa đối chiếu từng tệp test integration dùng `PERPETUAL` phải chuyển sang `license_lots`; chỉ xem danh sách từ `git grep`.
- Chưa kiểm FE, Mobile, VPS. Chưa đo gate dưới 10 giây.
- Mã của lát A → D, F → L chưa có trong `dev`; chỉ đối chiếu theo tên trong tài liệu.
