# Tiến độ Đợt 6 · Lát D

D2–D4 được gộp từ `b0220cb36` vào `int/d6` tại `9269b5953`, với cây mã trùng ứng viên `b4cf4a5f8`. [CI ứng viên 52300289734](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52300289734) · [CI tích hợp 52321614911](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52321614911) · [Nightly 52321620604](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52321620604)

| Phần | Bằng chứng |
| --- | --- |
| D2a, VD-23 | `redis-client.factory.spec.ts` kiểm thoát có chủ đích và mất kết nối Redis khi đang chạy. |
| D2b, D4, VD-26 | `installation.integration-spec.ts` và `policy-library.integration-spec.ts` kiểm bản cài mới có sáu bước quyết định, `POL-SAAS` vẫn đọc được và `GET /policies/POL-SAAS/steps/1.3` trả 404. |
| D4, VD-27 | `policy-library.integration-spec.ts` phát lại backfill đã phát hành, đọc bước lịch sử `1.3` qua API và gọi bộ xét checklist cho `1.2`, `1.7`. |
| D2c, D3, VD-28 | Test tham số và mẫu ngân sách kiểm phạm vi, lỗi mẫu và BM-10/BM-12. `department-software-proposals.http-spec.ts` kiểm hai ví dụ chấp nhận `CATALOG` và `NEW_APPLICATION`. |

MUT-9 làm trình đọc dùng tập mã bước hiện tại để giải mã phiên bản cũ. PostgreSQL trả dữ liệu lịch sử nhưng bộ đọc báo `policy_versions.content` lỗi `steps.0.code`. Đã phục hồi đúng codec trước khi push.

GAP-D-1 · Tệp nguồn chính sách bản 1.9 là bản điều phối đã công bố, blob `45dfa480`. Bộ khởi tạo dùng nội dung hiện hành. Bộ đọc, test backfill và số phiên bản giữ khả năng tương thích với dữ liệu được tạo từ migration đã phát hành.

GAP-D-2 · VD-24 và VD-29 đã được bổ sung sau khi B vào `int/d6`. VD-25 sẽ được đối chiếu với lượt seed của commit tích hợp cuối lát D.

## D1 và D5

B đã vào `int/d6` tại `5993e44fc`. D1 và D5 bắt đầu từ `91c56587e`. VD-24 đối chiếu đủ 99 tag đang dùng với 12 nhóm theo SPEC và thứ tự khai báo. VD-29 kiểm đúng năm operation và tag hồ sơ ngoài quy trình có mô tả theo QĐ-145a. Cổng kiểm mô tả giữ phép dò mã nội bộ và chấp nhận đúng câu D5 đã yêu cầu.

## Sửa sau review ngày 30/12

Bản nguồn `Decisions/Bộ chính sách khởi tạo.md` lấy từ `Docs/origin/main` tại `8093a13a`. Đối chiếu tiêu đề, mục đích, phạm vi, vai trò, quy định, ngoại lệ, căn cứ, tham chiếu và checklist của tám chính sách. Khác biệt trình bày khi nạp do tách căn cứ và tham chiếu thành hai mục, bỏ xuống dòng cứng và chuyển bảng checklist sang trường cấu trúc.

| Tệp | Kết quả |
| --- | --- |
| `pol-gen.types.ts` | Nội dung đối chiếu khớp, kể cả phần căn cứ xuống dòng trong nguồn. |
| `pol-mf1.types.ts` | Nội dung đối chiếu khớp, kể cả căn cứ tách dòng. |
| `pol-mf2.types.ts` | Nội dung đối chiếu khớp. Nguồn ghi căn cứ và tham chiếu cùng dòng. |
| `pol-mf3.types.ts` | Nội dung đối chiếu khớp. Nguồn ghi căn cứ và tham chiếu cùng dòng. |
| `pol-mf4.types.ts` | Đã chép nội dung hiện hành, gồm Chuyển giữa phòng và quỹ, giới hạn đổi mã Cost Center, phần cấp trễ và checklist 4.7. |
| `pol-mf5.types.ts` | Nội dung đối chiếu khớp, kể cả phần căn cứ xuống dòng trong nguồn. |
| `pol-saas.types.ts` | Nội dung đối chiếu khớp, gồm căn cứ và các câu checklist. |
| `pol-usage.types.ts` | Nội dung đối chiếu khớp, kể cả phần căn cứ xuống dòng trong nguồn. |
| `initial-policies.policy.ts`, `initial-policies.policy.spec.ts`, `initial-policies.types.ts`, `initial-policies.service.ts` | Ghép danh mục, cấu trúc, kiểm tra và nạp dữ liệu. Không chứa mục chính sách cần chép từ nguồn. |

NEW-05 xóa `FLOWS-V4-REPORT.md` và ghi lại vai Neon, Bảo và điều phối trong hướng dẫn. Các chú thích cũ dùng `case B` được đổi sang tên luồng hiện hành. Test sai route thu hồi kiểm mã `PROVISIONING.COMPLETION_ROUTE_MISMATCH` khi body hợp lệ và thiếu tệp.

GAP-D-3 · Người giao việc chốt giữ phép đọc dữ liệu mới sau khi khóa từng người, để xét được báo cáo vừa xác nhận trong cùng lượt. `usage-rules-seat.service.spec.ts` kiểm thứ tự lấy khóa, đọc lại dữ liệu và lưu trạng thái ghế theo dữ liệu mới.
