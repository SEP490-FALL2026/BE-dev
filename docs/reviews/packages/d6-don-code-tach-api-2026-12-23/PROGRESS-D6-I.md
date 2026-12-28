# PROGRESS Đợt 6 lát I

I1/I2 gộp từ ứng viên `6b0155273` vào `int/d6-dev` tại `f17637a7d`, sau F3 `5d5859464`. [CI ứng viên 52219111488](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52219111488), [CI tích hợp 52232803139](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52232803139) và [nightly 52232811972](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52232811972) đều xanh.

| Ca | Bằng chứng |
| --- | --- |
| VD-I1 | `pool-grant-avoided-cost.integration-spec.ts` kiểm 422 và hai lựa chọn, cấp được khi gửi thuê bao. |
| VD-I1b, VD-I1c | Cùng tệp dựng hai dòng một workspace và tác vụ đã giữ seat trước khi khai workspace mới. |
| VD-I1d, VD-I1e | `provisioning-pool-purchase.integration-spec.ts` kiểm cho mua khi chỉ workspace khác còn chỗ và từ chối khi cùng workspace còn hai chỗ. |
| VD-I1f, VD-I1g | Bộ `provisioning-pool-purchase.integration-spec.ts` qua 18 ca PostgreSQL. Hai ca kiểm phạm vi chỗ trống theo workspace và một ca dùng API Catalog tạo kỳ mới cho tác vụ đang chờ ở kỳ trước. |
| VD-I2 | `pool-grant-avoided-cost.integration-spec.ts` kiểm cảnh báo, tên workspace và bấm lại trả danh sách rỗng. |

Kỳ vọng cũ P0-05 đổi theo SPEC I1 từ tự chọn giữa hai workspace sang 422. Ca mua AC-2 nay dựng hai thuê bao cùng workspace theo VD-I1e. Trên nền F3, VD-I1b bắt MUT-I1. VD-I1d và VD-I1f bắt MUT-I1b khi đếm cả gói. VD-I1e bắt MUT-I1b khi bỏ chặn mua. VD-I1g bắt MUT-I1c. Đã khôi phục mã sau mỗi phép thử.
## I3 — Phạm vi workspace của tệp usage

I3 dựa trên bản đồng bộ 5B và mã I1/I2. Gộp từ ứng viên `ce7bf3315` vào `int/d6-dev` tại `6cc30526c`, sau `f17637a7d`. [CI ứng viên 52222104643](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52222104643), [CI tích hợp 52238594172](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52238594172) và [nightly 52238598835](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52238598835) đều xanh. Migration thêm `usage_imports.workspace_id` nullable và chỉ mục theo nguồn, workspace, trạng thái. Bản ghi cũ giữ giá trị null.

Upload chọn workspace theo dòng thuê bao đang phục vụ hoặc seat K2 còn người giữ. Xác nhận dùng workspace đã lưu. Tệp roster và quy tắc ghi đè kỳ báo cáo dùng workspace hiệu lực. Danh sách, chi tiết và audit lưu thông tin workspace. G3/G4 tính độ bao phủ và độ cũ từ báo cáo của workspace của seat, đồng thời giữ ngày có hoạt động. Thông báo báo cáo cũ mang tên workspace khi ứng dụng có nhiều workspace.

Kiểm cục bộ đã qua hành vi upload với một và hai workspace, từ chối workspace ngoài ứng dụng, giữ workspace đã lưu dù xuất hiện workspace mới, xác nhận hai kỳ chồng nhau ở hai workspace, danh sách và chi tiết. Đã qua 18 ca PostgreSQL ở ba bộ upload/roster và 9 ca ở bộ xác nhận theo workspace và đọc bằng chứng.

Bộ `vendor-import-workspace.integration-spec.ts` qua 8 ca PostgreSQL cho VD-I3 đến VD-I3k. Các ca dùng báo cáo có cả bằng chứng dương và âm, ít nhất một người khớp và khoảng bao phủ 96 ngày. Kiểm không đề nghị thu hồi nhầm workspace hoặc quyền K1, đúng lời nhắc với nguồn lịch sử và nguồn cũ, thay đúng phạm vi ngày, đọc workspace của kỳ nối trước và kỳ hết nhưng vẫn có người giữ. Cả năm phép thử đột biến của MUT-I3 đến MUT-I3d đều làm ca tương ứng thất bại. Đã khôi phục mã sau mỗi phép thử.
