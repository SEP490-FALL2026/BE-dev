# PROGRESS Đợt 6 lát I

Nhánh `feat/d6-i1-workspace` dựng trên `74faf091e`. Cần gộp nền tích hợp sau F rồi chạy CI lại trước khi gộp vào `int/d6-dev`.

| Ca | Bằng chứng |
| --- | --- |
| VD-I1 | `pool-grant-avoided-cost.integration-spec.ts` kiểm 422 và hai lựa chọn, cấp được khi gửi thuê bao. |
| VD-I1b, VD-I1c | Cùng tệp dựng hai dòng một workspace và tác vụ đã giữ seat trước khi khai workspace mới. |
| VD-I1d, VD-I1e | `provisioning-pool-purchase.integration-spec.ts` kiểm cho mua khi chỉ workspace khác còn chỗ và từ chối khi cùng workspace còn hai chỗ. |
| VD-I1f, VD-I1g | Tách phạm vi chỗ trống và tác vụ đang chờ theo workspace. Bộ `seat-purchase-concurrency.integration-spec.ts` xanh, còn cần chạy đúng hai fixture trong SPEC. |
| VD-I2 | `pool-grant-avoided-cost.integration-spec.ts` kiểm cảnh báo, tên workspace và bấm lại trả danh sách rỗng. |

Kỳ vọng cũ P0-05 đổi theo SPEC I1 từ tự chọn giữa hai workspace sang 422. Ca mua AC-2 nay dựng hai thuê bao cùng workspace theo VD-I1e. Cần chạy MUT-I1, MUT-I1b và MUT-I1c trên các fixture tương ứng. I3 chờ nhánh 5B vào tích hợp.
## I3 — Phạm vi workspace của tệp usage

Nhánh dựa trên bản đồng bộ 5B và mã I1/I2. Migration thêm `usage_imports.workspace_id` nullable và chỉ mục theo nguồn, workspace, trạng thái. Bản ghi cũ giữ giá trị null.

Upload chọn workspace theo dòng thuê bao đang phục vụ hoặc seat K2 còn người giữ. Xác nhận dùng workspace đã lưu. Tệp roster và quy tắc ghi đè kỳ báo cáo dùng workspace hiệu lực. Danh sách, chi tiết và audit lưu thông tin workspace. G3/G4 tính độ bao phủ và độ cũ từ báo cáo của workspace của seat, đồng thời giữ ngày có hoạt động. Thông báo báo cáo cũ mang tên workspace khi ứng dụng có nhiều workspace.

Kiểm cục bộ đã qua hành vi upload với một và hai workspace, từ chối workspace ngoài ứng dụng, giữ workspace đã lưu dù xuất hiện workspace mới, xác nhận hai kỳ chồng nhau ở hai workspace, danh sách và chi tiết. 18 ca PostgreSQL ở ba bộ upload/roster, 9 ca PostgreSQL ở bộ xác nhận theo workspace và đọc bằng chứng. Unit kiểm các trường hợp báo cáo lịch sử, roster khác workspace và đường xét seat. Các ca tích hợp VD-I3 còn lại và mutation toàn bộ vẫn cần kiểm trước khi gộp.
