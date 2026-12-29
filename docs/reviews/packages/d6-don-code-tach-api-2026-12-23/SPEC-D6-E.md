# SPEC Đợt 6 lát E — dọn code chết và giá trị đã nghỉ trong DB

- **Bản:** 0.7 (26/12/2026), theo EGM bảy vai và readiness ([tổng hợp](egm/00-TONG-HOP.md)). **Chưa giao code.** Owner đã duyệt danh sách xóa (`D24-33`, `D25-36`). Máy quét coder viết ở E3 chạy trên `int/d6` thay cho lượt quét lại của điều phối.
- **Quyết định:** `D24-6` (dọn cả code và DB), `D12-9` (tính năng chỉ ẩn thì giữ), `D12-26`, `D13-28` (code trước, xóa DB sau).
- **Danh sách:** [KIEM-KE-CODE-CHET](research/KIEM-KE-CODE-CHET-2026-12-24.md).

## E1. Code, không migration — `chore/d6-e1-dead-code`

1. Xóa nhóm 1, 2, 4 và **ba** lớp lỗi của nhóm 5 trong bản kiểm kê, trừ tên ghi **giữ**. _Máy quét_ là gate ở mục E3. Sau mỗi lượt xóa chạy lại: hàm chỉ bị gọi bởi hàm vừa xóa cũng thành chết. Dừng khi máy quét không ra tên mới.
2. Tên mới ở lượt quét sau: có trong danh sách _chết theo_ của PLAN mục 2 ⟹ xóa. Ngoài danh sách: thứ thuộc `public/`, hoặc mang luật nghiệp vụ mà không hàm đang chạy nào khác giữ ⟹ GAP. Mọi thứ còn lại ⟹ xóa và ghi vào PROGRESS.
3. README, chú thích, mô tả API nhắc tên đã xóa ⟹ sửa cùng commit.
4. E1 gỡ giá trị sắp xóa khỏi mọi câu truy vấn (PLAN mục 4a): bản đang chạy còn nêu giá trị đó thì vỡ ngay lúc E2 đổi enum. VPS có 0 dòng nên kết quả đọc không đổi.
5. Không đổi hành vi: `openapi.json` chỉ được khác ở mã lỗi, mô tả của phần đã xóa.

**Giữ nguyên:** hồ sơ ngoài quy trình, `COLLECTOR_UNLISTED`, hồ sơ thuế nhà cung cấp. Lát D ghi rõ trong Swagger là ngoài phạm vi hiện hành (SPEC-D6 mục D5).

## E2. Giá trị trong DB — `chore/d6-e2-retired-values`

**Điều kiện:** E1 và lát C đã chạy trên VPS; đếm lại trên VPS bằng 0 trước khi phát hành **E1** và ngay trước khi phát hành E2; bản sao lưu DB đã có.

| Giá trị | Migration |
| --- | --- |
| `ProvisioningType.K3` | Kiểm 0 hàng ở mọi cột dùng kiểu này, dừng migration nếu còn; tạo kiểu mới không có `K3`; đổi cột; xóa kiểu cũ |
| `SubscriptionKind.PERPETUAL` | Như trên. Còn một giá trị `TERM` ⟹ giữ cột trong đợt này; bỏ cột là việc khác vì chạm API |
| `BillingCycle.QUARTERLY` | Như trên. **`OTHER` giữ lại:** `pricing.policy.ts` ghi nó cho giá mua một lần, VPS đang có 3 Request dùng. Chỉ thêm ràng buộc `subscriptions.billing_cycle <> 'OTHER'`. Thuê bao đang chạy phải có chu kỳ và ngày bắt đầu: `subscriptions_active_complete` **đã chặn**; E2 viết lại CHECK này không còn vế `PERPETUAL`, không thêm ràng buộc thứ hai (đóng nợ #14) |
| `RenewalState.STALE` | Như trên. **Giữ `PROPOSED`, `DECIDED` và giá trị mặc định `PROPOSED`:** mỗi lần ghi gia hạn đều đi qua hai trạng thái này trong một giao dịch. Đếm trên VPS ra 0 vì chúng không bao giờ còn lại sau khi commit, không phải vì đã nghỉ. Hẹp hơn `D24-6` ở điểm này |

- Mọi trigger, hàm, CHECK, chỉ mục nhắc giá trị cũ phải tạo lại từ bản **mới nhất**; tìm bằng `strpos` trên thân hàm, không đoán theo tệp migration.
- Migration dừng bằng lỗi rõ ràng khi còn dữ liệu, không tự đổi dữ liệu.
- Giá trị bị bỏ khỏi enum trong API ⟹ ghi vào [FE-HANDOFF](FE-HANDOFF.md).
- **Đếm trên VPS 24/12 09:55** (bản `d9b80449d`, chỉ đọc; lệnh: `coordinator/2026-12-24/tools/dem-gia-tri-cu-vps.sql`):

| Giá trị | Số dòng |
| --- | ---: |
| `K3`, `PERPETUAL`, `QUARTERLY`, `PROPOSED`, `DECIDED`, `STALE` ở mọi cột dùng kiểu này | 0 |
| `OTHER` ở `subscriptions` / `access_requests` | 0 / **3** |
| Thuê bao thiếu ngày bắt đầu hoặc chu kỳ (nợ #14) | 0 trên 8 |

  Kết luận: nợ #14 đóng được. Danh sách đầy đủ hàm, CHECK, chỉ mục, trigger phải tạo lại ở [PLAN-D6-E](PLAN-D6-E.md) mục 6. `STALE` ở `ai_invocations` là trạng thái khác, **không** đụng.
- **Không quay lại được.** Còn dưới hai ngày trước demo mà E2 chưa chạy trên VPS ⟹ điều phối hỏi Owner trước khi phát hành.

## E3. Gate chống tái phát — cùng nhánh E1

Test mới `test/gates/dead-code.gate-spec.ts`: liệt kê export cấp tệp và phương thức `public` của lớp mà **toàn `src` chỉ nhắc đúng một lần, là chỗ khai báo** (không tính `src/generated` và `*.spec.ts`). Export chỉ dùng trong chính tệp của nó **không** bị báo. Có danh sách miễn trừ, mỗi dòng một lý do. Tên không còn chết mà vẫn nằm trong danh sách ⟹ cũng đỏ. Chạy dưới 10 giây. Không thêm thư viện.

Bỏ qua: hàm vòng đời Nest (`onModuleInit`…), tệp `*.controller.ts`, `src/generated`, phương thức cài đặt `interface` hoặc lớp trừu tượng.

## Ví dụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-E1 | Thêm một phương thức `public` không ai gọi | Chạy gate | Đỏ, nêu tệp và tên | gate |
| VD-E1b | Xóa một tên nhưng quên bỏ khỏi danh sách miễn trừ | Chạy gate | Đỏ | gate |
| VD-E2 | Một dòng còn giữ `K3`; lặp lại với `PERPETUAL`, `QUARTERLY` (cả `subscriptions` và `access_requests`), `STALE` | Chạy migration E2 | Dừng, báo bảng, giá trị, số hàng; DB không đổi | integration |
| VD-E2b | DB sạch | Chạy migration E2; rồi ghi một gia hạn qua luồng thật | Chạy xong; `pg_enum` không còn `K3`, `PERPETUAL`, `QUARTERLY`, `STALE` ở bốn kiểu; không hàm, CHECK, chỉ mục, trigger nào chứa bốn chữ đó, trừ đúng hai CHECK không liên quan: `ai_invocations_final_state_finished_at_check` (`STALE` của AI) và `spend_batch_items_stop_check` (`STALE_COST_EVIDENCE`). Ghi gia hạn vẫn được | integration |
| VD-E2c | Thuê bao đang chạy, không có chu kỳ; ca hai: `billing_cycle = 'OTHER'` | Ghi thẳng vào DB | 23514 `subscriptions_active_complete`; ca hai 23514 `subscriptions_billing_cycle_not_other` | integration |
| VD-E2d | Một kết nối đã chèn **và commit** một dòng `license_assignments`, một dòng `subscription_lines`, một dòng `license_lots`, một thuê bao có `renewed_from_id`; kết nối vẫn mở, không còn giao dịch dở | Chạy migration E2 bằng kết nối khác; kết nối cũ chèn thêm bốn dòng như vậy | Chèn được cả bốn. Không lỗi `cache lookup failed for type` | integration |
| VD-E3 | Gói `K4` có lô khóa giá 2.000.000 đ | Đọc giá gói; mở danh sách gói xin được | `kind = 'ONE_TIME'`, 2.000.000 đ, như trước E2 | integration |
| VD-E3b | Gói `K4` còn một thuê bao `TERM` đang chạy, trả theo tháng (ghi thẳng DB), **không có dòng thuê bao**, không có lô khóa và giá tham chiếu | Gọi `subscriptionPriceOfPlan` và `pricedCyclesOfPlans` | `kind = 'ONE_TIME'`; chu kỳ `ONE_TIME` | integration |
| VD-E3c | Một hàng `LinePriceRow` dựng tay: gói `K4`, thuê bao `TERM` trả theo tháng. DB cấm dòng của gói khác `K2` (`subscription_lines_plan_is_k2`) nên chỉ kiểm ở mức hàm | Gọi `toPricedLineOfPlan(withLinePriceSource(row))`; gọi `collectLineCycles` với `db` giả trả hàng đó | `priceKind = 'ONE_TIME'`; chu kỳ `ONE_TIME` | unit |

| Mã | Đột biến | Phải đỏ |
| --- | --- | --- |
| MUT-E1 | Gate chỉ xét tệp khác, bỏ qua lần nhắc trong chính tệp | ca mã thật của gate |
| MUT-E2 | Bỏ khối đếm trong migration / quên tạo lại `subscription_renewals_guard` | VD-E2 / VD-E2b |
| MUT-E2b | Chỉ mục kỳ gia hạn tạo lại không `UNIQUE` | `subscription-renewal-adjustment-data.integration-spec.ts` |
| MUT-E2c | Bỏ phần tạo lại sáu hàm khai biến kiểu `"ProvisioningType"`; ca hai: chỉ bỏ `subscriptions_renewal_chain` | VD-E2d |
| MUT-E3 | Một trong ba chỗ dựng `priceKind` ở `subscription-priced.repo.ts` trả `RECURRING` cho `K4` | VD-E3b (hai chỗ đọc thuê bao), VD-E3c (chỗ đọc dòng) |

## Kế hoạch

Xem [PLAN-D6-E](PLAN-D6-E.md).

Kiểm: `pnpm check`, `pnpm test:http`, integration đủ mọi module trên CI, nightly xanh. So `pg_dump --schema-only` trước và sau E2.

## Đã chốt

Danh sách xóa, trừ ba tên phải đọc kỹ (`D24-33`); lệnh đếm chỉ đọc trên VPS (`D24-34`, đã chạy 24/12).

`D24-40`: bỏ `SUBSCRIPTION_RENEWAL_LATE` và `VENDOR_ADMINS_BELOW_MINIMUM` cùng chữ, biến và đích mở của chúng, làm ở E1. **Giữ** `WORKSPACE_ADMIN_NOT_WORKING` và `REQUEST_*` còn nơi gửi. VPS 24/12 không còn thông báo nào dùng hai mã này hay `REQUEST_TERM_MONTHS_CLEARED`; đếm lại trước khi phát hành.

**Ba tên phải đọc kỹ:** điều phối đã đọc 24/12, không tên nào thiếu nối dây (việc so mã ở kho mã, job gọi thẳng `announceDue`, `closeStale` không luồng nào gọi) ⟹ xóa cả ba như PLAN mục 3.

**Kiểm thêm trước E2:** khuyến nghị thu hồi đã lưu có ghi kiểu cấp trong JSON; còn bản ghi `K3` thì giữ giá trị này ở riêng bộ đọc đó. **Sửa 25/12:** bốn trong bảy lớp lỗi của danh sách xóa vẫn đang trả lỗi thật nên được giữ; `PROPOSED`, `DECIDED` cũng giữ. Điều phối báo Owner.
