# Tiến độ Đợt 6 · Lát A

Ứng viên `e33152e41` đã qua [CI 52197721781](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52197721781). Bản kiểm tương thích trên nền L `3415eb36c` qua 92 ca HTTP và 7 ca PostgreSQL tập trung. OpenAPI có 518 operation. SHA gộp, CI cuối và nightly sẽ được ghi khi A vào `int/d6`.

| VD | Bằng chứng |
| --- | --- |
| 1, 2 | `k4-key-pool-return.integration-spec.ts` kiểm sai route giữ tệp ở trạng thái chờ và đúng route cấp khóa, gắn tệp. |
| 3 | `renewal-window-extension.integration-spec.ts` thử route ghế trước route gia hạn và kiểm quyền kế tiếp trong DB. |
| 4, 22 | `provisioning.http-spec.ts` kiểm thiếu checklist ở route cá nhân và 404 cho hai route hoàn tất cũ. |
| 5 | `plan-switch-in-place.integration-spec.ts` kiểm hai quyền trước và sau hoàn tất đổi gói trên route ghế. |
| 6, 7, 9, 9b | `provisioning-revocation-complete.integration-spec.ts` kiểm lưu `ALREADY_GONE` và ngày hết quyền, thu hồi K1 tới ngày đã trả, cùng mã lỗi cũ cho tác vụ sai loại trước và sau khi nhận. |
| 8, 8b | `k4-key-pool-return.integration-spec.ts` kiểm thiếu `keyDisposition` và gọi route ghế cho K4, đối chiếu tác vụ, quyền, khóa và tệp. |
| 8c | `provisioning-revocation-open.integration-spec.ts` kiểm `NOT_BEFORE` sau khi rút lý do không có hạn, dù gọi route sai loại. |
| 10 | `provisioning-evidence-files.integration-spec.ts` kiểm `NOT_IN_CHARGE` khi IT Admin ngoài phạm vi gọi route khóa cho K2. |

| MUT | Kết quả khi đột biến |
| --- | --- |
| 1 | VD-2 mất `COMPLETION_ROUTE_MISMATCH`. VD-3 trả 200 qua route ghế. |
| 1b | VD-8b trả `REVOCATION.COMPLETION_NOT_ALLOWED` thay cho mã route không khớp. |
| 2 | VD-10 trả 422 thay cho 403. |
| 2b | VD-8c trả 422 thay cho 409. |
| 3 | VD-2 trả `PROVISIONING.KEY_REQUIRED` sau khi đột biến bỏ qua lỗi sai route. |
| 4 | VD-6 thấy `ACCOUNT_REMOVED` thay cho `ALREADY_GONE`. |

GAP-A-1 · Sau khi đưa A lên nền I1, mã sai kiểu hoàn tất và mã yêu cầu chọn workspace cùng được khai báo trong danh mục lỗi. Cả hai mục được giữ trong tệp sau khi xử lý xung đột.

GAP-A-2 · Ca thu hồi K1 dùng ngày đã trả tính từ ngày nghiệp vụ của harness. Ca kiểm `valid_until` bằng đúng ngày gửi và trạng thái giữ quyền đến ngày đó. Ngày ví dụ 31/01 chưa chạy riêng với đồng hồ mô phỏng.
