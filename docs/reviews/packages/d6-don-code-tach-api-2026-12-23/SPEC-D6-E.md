# SPEC Đợt 6 lát E — dọn code chết và giá trị đã nghỉ trong DB

- **Bản:** 0.2 (24/12/2026). **Chưa EGM, chưa giao code.** Owner đã duyệt danh sách xóa, trừ ba tên phải đọc kỹ (`D24-33`).
- **Quyết định:** `D24-6` (dọn cả code và DB), `D12-9` (tính năng chỉ ẩn thì giữ), `D12-26`, `D13-28` (code trước, xóa DB sau).
- **Danh sách:** [KIEM-KE-CODE-CHET](research/KIEM-KE-CODE-CHET-2026-12-24.md).

## E1. Code, không migration — `chore/d6-e1-dead-code`

1. Xóa nhóm 1, 2, 4, 5 của bản kiểm kê, sau khi Owner duyệt. Sau mỗi lượt xóa chạy lại máy quét: hàm chỉ bị gọi bởi hàm vừa xóa cũng thành chết. Dừng khi máy quét không ra tên mới.
2. Tên mới xuất hiện ở lượt quét sau mà không có trong bản kiểm kê: phương thức `private`, `repo` ⟹ xóa và ghi vào PROGRESS; thứ thuộc `public/` hoặc có luật nghiệp vụ ⟹ GAP, chờ duyệt.
3. README, chú thích, mô tả API nhắc tên đã xóa ⟹ sửa cùng commit.
4. Không đổi hành vi: `openapi.json` chỉ được khác ở mã lỗi, mô tả của phần đã xóa.

**Giữ nguyên:** hồ sơ ngoài quy trình, `COLLECTOR_UNLISTED`, hồ sơ thuế nhà cung cấp. Lát D ghi rõ trong Swagger là ngoài phạm vi hiện hành (SPEC-D6 mục D5).

## E2. Giá trị trong DB — `chore/d6-e2-retired-values`

**Điều kiện:** E1 và lát C đã chạy trên VPS; đếm lại trên VPS ngay trước khi phát hành; bản sao lưu DB đã có.

| Giá trị | Migration |
| --- | --- |
| `ProvisioningType.K3` | Kiểm 0 hàng ở mọi cột dùng kiểu này, dừng migration nếu còn; tạo kiểu mới không có `K3`; đổi cột; xóa kiểu cũ |
| `SubscriptionKind.PERPETUAL` | Như trên. Còn một giá trị `TERM` ⟹ giữ cột trong đợt này; bỏ cột là việc khác vì chạm API |
| `BillingCycle.QUARTERLY` | Như trên. **`OTHER` giữ lại:** `pricing.policy.ts` ghi nó cho giá mua một lần, VPS đang có 3 Request dùng. Chỉ thêm ràng buộc `subscriptions.billing_cycle <> 'OTHER'`. Thêm ràng buộc: thuê bao đang chạy phải có chu kỳ và ngày bắt đầu (đóng nợ #14) |
| `RenewalState.PROPOSED`, `DECIDED`, `STALE` | Như trên; đổi giá trị mặc định của cột sang `OUTCOME_RECORDED` |

- Mọi trigger, hàm, CHECK, chỉ mục nhắc giá trị cũ phải tạo lại từ bản **mới nhất**; tìm bằng `strpos` trên thân hàm, không đoán theo tệp migration.
- Migration dừng bằng lỗi rõ ràng khi còn dữ liệu, không tự đổi dữ liệu.
- Giá trị bị bỏ khỏi enum trong API ⟹ ghi vào [FE-HANDOFF](FE-HANDOFF.md).
- **Đếm trên VPS 24/12 09:55** (bản `d9b80449d`, chỉ đọc; lệnh: `coordinator/2026-12-24/tools/dem-gia-tri-cu-vps.sql`):

| Giá trị | Số dòng |
| --- | ---: |
| `K3`, `PERPETUAL`, `QUARTERLY`, `PROPOSED`, `DECIDED`, `STALE` ở mọi cột dùng kiểu này | 0 |
| `OTHER` ở `subscriptions` / `access_requests` | 0 / **3** |
| Thuê bao thiếu ngày bắt đầu hoặc chu kỳ (nợ #14) | 0 trên 8 |

  Kết luận: nợ #14 đóng được sau khi E2 thêm ràng buộc. Bốn hàm DB còn nhắc giá trị cũ, phải tạo lại: `plans_keep_workspace_kind`, `plan_workspace_profiles_for_workspace_kinds`, `subscriptions_fit_plan`, `plans_keep_children_valid`. CHECK phải xem: `subscriptions_perpetual_no_term`, `subscriptions_perpetual_no_commitment`, `subscriptions_active_complete`, `plans_pricing_model_by_kind`, `subscription_renewals_decision_whole`. `STALE` ở `ai_invocations` là trạng thái khác, **không** đụng.
- **Không quay lại được.** Còn dưới hai ngày trước demo mà E2 chưa chạy trên VPS ⟹ điều phối hỏi Owner trước khi phát hành.

## E3. Gate chống tái phát — cùng nhánh E1

Test mới `test/gates/dead-code.gate-spec.ts`: liệt kê export và phương thức `public` của lớp trong `src` mà không tệp nào khác trong `src` nhắc tên. Có danh sách miễn trừ, mỗi dòng một lý do. Tên không còn chết mà vẫn nằm trong danh sách ⟹ cũng đỏ. Chạy dưới 10 giây. Không thêm thư viện.

Bỏ qua: hàm vòng đời Nest (`onModuleInit`…), tệp `*.controller.ts`, `src/generated`, phương thức cài đặt `interface` hoặc lớp trừu tượng.

## Ví dụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-E1 | Thêm một phương thức `public` không ai gọi | Chạy gate | Đỏ, nêu tệp và tên | gate |
| VD-E1b | Xóa một tên nhưng quên bỏ khỏi danh sách miễn trừ | Chạy gate | Đỏ | gate |
| VD-E2 | DB có một gói `K3` | Chạy migration E2 | Dừng, báo số hàng; DB không đổi | integration |
| VD-E2b | DB sạch | Như trên | Chạy xong; `pg_get_functiondef` không còn hàm nào nhắc giá trị cũ | integration |
| VD-E2c | Thuê bao đang chạy, không có chu kỳ | Ghi thẳng vào DB | Bị ràng buộc chặn | integration |

## Kế hoạch

| Task | Việc | Commit |
| --- | --- | --- |
| E1-1 | Gate E3 với danh sách miễn trừ đầy đủ theo hiện trạng | `test(gates): …` |
| E1-2 | Xóa nhóm 1 theo module: `budgets`, `catalog`, `licensing`, `requests`, còn lại | một commit mỗi module |
| E1-3 | Đọc ca test của nhóm 2, bảng quyết định từng tên vào PROGRESS, rồi xóa | một commit mỗi module |
| E1-4 | Nhóm 4, 5; `pnpm openapi:export`, `arch:graph`, `arch:routes` | một commit |
| E2-1 | Bỏ giá trị khỏi kiểu TypeScript và nhánh xử lý | một commit |
| E2-2 | Migration và test | một commit |

Kiểm: `pnpm check`, `pnpm test:http`, integration đủ mọi module trên CI, nightly xanh. So `pg_dump --schema-only` trước và sau E2.

## Câu mở cho Owner

Đã chốt: danh sách xóa, trừ ba tên phải đọc kỹ (`D24-33`); lệnh đếm chỉ đọc trên VPS (`D24-34`, đã chạy 24/12).

Đã chốt thêm (`D24-40`): bỏ `SUBSCRIPTION_RENEWAL_LATE` và `VENDOR_ADMINS_BELOW_MINIMUM` cùng chữ, biến và đích mở của chúng, làm ở E1. **Giữ** `WORKSPACE_ADMIN_NOT_WORKING` và `REQUEST_*` còn nơi gửi. VPS 24/12 không còn thông báo nào dùng hai mã này hay `REQUEST_TERM_MONTHS_CLEARED`; đếm lại trước khi phát hành.

Không còn câu mở.
