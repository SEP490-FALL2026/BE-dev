# Log TV-C

Worktree `D:/Đồ án/tv-c`, nhánh `feat/tv-mf5-rules` từ `origin/dev` tại `a5f4da87`. Áp dụng SPEC 2.2, PLAN 2.2 và ERRATA 2.3. Dùng `using-git-worktrees` để tách lane, `executing-plans` để chạy tuần tự, `test-driven-development` để kiểm tra hành vi, `create-migration` cho Prisma, `be-quick-check` và `verification-before-completion` cho các mốc kiểm tra.

- Bắt đầu trong khi CI TV-A `47344999561` đang chạy.
- PostgreSQL project `tv-c` dùng cổng `55442`. Đã đặt bảng metadata rỗng trong `template1` theo hướng dẫn L3 của Owner. Baseline 338 migration và Prisma generate đã qua.
- C1 `52ce1c7f` đã áp migration `20261228000200_tv_ghost_seat_leave_pause` trong dự án Docker riêng. Prisma validate và generate đã qua.
- Đã commit C2 `2baf861b`, C3 `cab87fbc`, C4 `61f7fb89`, C5 `fca19db9`, C7 `70c11941`.
- 979 unit test trong 27 suite đã qua. `arch:check`, `rules:check` và `arch:docs:check` đã qua. OpenAPI được tạo bằng Node.js 22 trên Windows.
- Rà soát C2 và C7 trong `e965c512`: luồng quyết định chờ khóa; nhắc quá hạn theo phòng làm việc của người giữ ghế. CI `47349779191` báo lỗi kiểu trả về và định dạng. `8928e815` chuyển ca bàn giao sang bộ test nghỉ dài, giữ file G3/G4 ở 799 dòng; test gate kích thước chạy lại qua. `0f1b5de8` sửa kiểu trả về của danh sách IT Admin và đã kích hoạt CI `47351516672`. Lượt `47351167599` thay thế bằng lượt có bản sửa build.
- `WAITING TV-C for TV-A merged since 21:13 04/12/2026 ICT`. Đã xác minh GitHub chưa có PR từ `feat/tv-chatgpt-window` merge vào `dev`. C6 bắt đầu sau mốc đó.
- Đã chạy lại 371 static gate thành công. CI `47351516672` qua integration chạy tuần tự và báo định dạng ở ca bàn giao. `5cfb31db` chỉnh định dạng; `71903667` sửa lint của matcher trong unit repo. Hai file đã qua lint và unit repo qua. CI hiện tại `47353611841`.
- Shard 3 của CI `47351516672` phát hiện hai lỗi trong dữ liệu kiểm thử. Ca quyết định gửi `items` theo DTO công khai. Ca nhắc quá hạn dùng ghế có phòng sở hữu khác phòng làm việc ngay khi tạo, rồi kiểm tra thông báo đến IT Admin của phòng làm việc.
- Đã khởi chạy CI `47356820879` cho bản sửa hai fixture. Shard 2 của lượt trước qua `seed-rerun` và ca chuyển từ tạm dừng điều chuyển sang nghỉ dài. Ca HTTP danh mục tham số cần thêm đúng khóa C5, ghi D-8.
- CI `47357971928` qua quality, HTTP contract, e2e-smoke, integration chạy tuần tự và shard 1, 3. Shard 2 qua `seed-rerun` và chỉ còn một kỳ vọng cũ về tổng số tham số khi đọc dữ liệu trước đây. Cập nhật 37 thành 38 để tính tham số C5, giữ kiểm tra khóa đã bỏ.
- CI `47453793826` của `e0f53d40` qua toàn bộ job kiểm tra. Shard 2 qua 229 suite, gồm danh mục tham số, `seed-rerun` và chuyển từ tạm dừng điều chuyển sang nghỉ dài. Shard 3 qua các ca nghỉ dài và nhắc quá hạn.
- `WAITING TV-C for TV-A merged since 21:13 04/12/2026 ICT`. Xác minh lại lúc 07:57 ngày 05/12/2026 ICT. TV-A đã xanh ở CI `47356202231` và GitHub chưa ghi nhận PR merge vào `dev`.
- Theo yêu cầu mới của Owner, đã tích hợp TV-A `c844214d` vào nhánh TV-C và làm C6 (D-9). Unit tái hiện K1 bị xếp `INACTIVE`, sau sửa trả `INSUFFICIENT_EVIDENCE` và giữ kết quả K2. Đã bổ sung ca integration dùng hai loại ghế trên cùng ứng dụng. Lượt CI của nhánh kết hợp để sau theo yêu cầu.
- Đã xác minh nhánh kết hợp với typecheck, Prisma validate/generate, 27 unit test và 371 static gate. Kiểm tra kiến trúc và sinh lại OpenAPI đã qua.
