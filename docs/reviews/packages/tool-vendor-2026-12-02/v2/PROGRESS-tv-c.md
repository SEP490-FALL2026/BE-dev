# Tiến độ TV-C

Nhánh `feat/tv-mf5-rules` bắt đầu từ `origin/dev` tại `a5f4da87`.

- C1 đã áp `20261228000200_tv_ghost_seat_leave_pause` trên PostgreSQL riêng `tv-c` ở cổng `55442`. Validate, generate và unit repo qua.
- C2 `2baf861b` bổ sung tạm dừng và mở lại G3/G4 khi nghỉ dài ngày.
- C3 `cab87fbc` giữ đề xuất đang tạm dừng do nghỉ dài ngày và xử lý bàn giao.
- C4 `61f7fb89` loại đề xuất đã bác bỏ khỏi cổng sử dụng.
- C5 `fca19db9` tính hạn quyết định thu hồi theo ngày làm việc, kể cả đề xuất mở lại.
- C7 `70c11941` gửi thông báo khi tác vụ thu hồi ghost seat quá hạn.
- CI `47453793826` của `e0f53d40` xanh toàn bộ cho C1–C5 và C7, bao gồm `seed-rerun.integration-spec.ts` và ca HTTP danh mục tham số.
- C6 đã triển khai trên nhánh TV-C sau khi tích hợp TV-A theo D-9. Ghế K1 loại cửa sổ Leaderboard khỏi dữ liệu dùng để kết luận vắng hoạt động. Ghế K2 vẫn dùng cửa sổ đó để xét G3.
