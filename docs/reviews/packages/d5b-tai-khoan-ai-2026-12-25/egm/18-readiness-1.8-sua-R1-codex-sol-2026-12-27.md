### 11 điểm CÒN của lượt trước

- **#2 ĐÓNG** — Chỉ tính lượt kiểm sau khi lấy khóa. VD-69(d) có `setup_busy`.
- **#5 ĐÓNG** — VD-74(d) giữ phạm vi gốc, nên câu hỏi Claude không chuyển thành Antigravity.
- **#11 CÒN · Required** — Runbook bật `SCHEDULE yes` ở thư mục mới trước khi gắn lại. Lượt lịch đầu có thể gửi được nhưng bước gắn lại xóa `desktop-consents.json`, làm mất câu trả lời vừa lưu. **Sửa:** Lệnh `SCHEDULE yes` gắn lại trước khi tạo lịch và lưu câu trả lời. [enrollment.py](D:/FPT/FALL2026/worktrees/tool-5a/ai_collector/enrollment.py:1498)
- **#12 ĐÓNG** — VD-78 kiểm xóa lại sau khi mở app với thư mục trạng thái tùy chỉnh. Phép xóa dùng `schedule_root` đã lưu.
- **#14 ĐÓNG** — VD-81(b) coi lỗi lưu `historyLostAt` là lỗi tạm thời, giữ tệp cũ và áp luật chọn ngày.
- **#15 CÒN · Critical** — Khoản 21 đã phân loại khi mở sổ và tra email, nhưng chưa áp rõ cùng nhánh ngay trước POST. Bỏ chọn Claude giữa hai lô có thể làm lô 2 trả `tool_not_allowed` dù Codex vẫn được phép. **Sửa:** Áp cùng phép phân loại trước POST, thu hẹp và dựng lại lô cho Codex trước khi kết luận lỗi lời đồng ý. [be_uploader.py](D:/FPT/FALL2026/worktrees/tool-5a/ai_collector/be_uploader.py:399)
- **#16 ĐÓNG** — VD-79 chốt ngày 20/12 bằng biên nhận sáng 21/12 trước lần CLI đầu tiên trả B.
- **#21 ĐÓNG** — VD-84 chốt đúng 10 lượt. Khoản 25 vẫn xét riêng `pendingRefs`.
- **#22 ĐÓNG** — VD-60 ghim `lastActiveDate = null` và email của Minh đúng ứng dụng.
- **#23 ĐÓNG** — VD-75 có ca 20 + 20 giây và phải báo lỗi ở giây 25.
- **#26 ĐÓNG** — Điều kiện bàn giao là bộ 1.8 đã vào `origin/dev`, theo xác nhận của bạn.

### 9 phát hiện của lượt trước

- **Claude qua nửa đêm — CÒN · Required** — VD-83(d) đã chặn gán sai, nhưng VD-83(a,c) vẫn ghi log có email A, trái §6. **Sửa:** Ghi rõ năm lượt trong log ghép với năm dòng OTLP cùng ngày mang `R` và email A.
- **VD-80(b,c) — ĐÓNG** — Mã 5, giữ `days` và kiểm từ lúc cổng từ chối.
- **Lịch chưa bật tự gửi — ĐÓNG** — App vẫn hỏi. Bản nguồn trả `awaiting_consent`.
- **Tạm dừng rồi tiếp tục — ĐÓNG** — Nút tiếp tục khóa đến khi worker kết thúc.
- **VD-51(c) — ĐÓNG** — Khoản 13 chốt câu hỏi riêng xuất hiện sau lượt.
- **EXE thiếu `stdout` — ĐÓNG** — VD-75 C kiểm EXE đóng gói, mã thoát và tệp trạng thái.
- **SQLite bận và sổ hỏng — ĐÓNG** — Khoản 20 và VD-81(d,e) tách hai ca.
- **Gắn lại dở dang — ĐÓNG** — VD-82 giữ mốc 14:00 khi thử lại lúc 16:00.
- **Câu email trong HTML — ĐÓNG** — Dựa vào email khác `null` trong payload được nhận. Kỳ vọng HTML và MUT-51 vế 4 đã sang A3.

### Lỗi mới

- **Critical — VD-83(a) vẫn để máy chủ tính lượt cho email cũ.** Máy Lan đã gửi `R` mang email Minh. Khi sổ phát hiện thêm email B, Tool gửi lại 5 lượt chưa gắn nhưng bỏ `R`. Theo §4, máy chủ giữ dòng cũ, nên vẫn hiển thị email Minh và tính ngày dùng cho Minh. **Sửa:** Quy định tín hiệu xung đột theo `(ngày, công cụ, ref)` để máy chủ vô hiệu hóa email cũ và tính các lượt đó là chưa gắn. [ai-usage-account.repo.ts](D:/FPT/FALL2026/worktrees/be-5b-b/src/modules/usage/ai-usage/ai-usage-account.repo.ts:29)
- **Required — VD-51b(b) còn trái khoản 13.** Khi worker nhận phiên cấp thêm Claude đã chọn, với `autoSend.tools = {Codex}`, VD-51b(b) ghi “không hỏi” còn khoản 13 yêu cầu hỏi Claude sau lượt. **Sửa:** Ghi “gửi Codex, sau khi lượt kết thúc hiện đúng một câu hỏi riêng cho Claude”. [SPEC-DOT-5.md](D:/FPT/FALL2026/worktrees/be-docs-coordinator/docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/SPEC-DOT-5.md:525)
- **Required — Chọn tự gửi trong câu hỏi Claude có thể hủy chính lượt vừa duyệt.** Ở VD-53(b), app hiện lưu Claude vào `autoSend.tools` trước khi cấp quyền. Nếu tính lại `scope` ngay lúc cấp quyền theo khoản 13, Claude đã ra khỏi tập công cụ mới và câu hỏi bị bỏ. **Sửa:** Chốt `scope` trước khi lưu lựa chọn tự gửi, rồi cấp quyền cho lượt hiện tại theo `scope` đã chốt. [desktop.py](D:/FPT/FALL2026/worktrees/tool-5a/ai_collector/desktop.py:840)

Đối chiếu tĩnh tại `411692ff5` và `dcd3aa9`. Chưa kiểm hành vi lúc chạy trên Windows.

**CHƯA SẴN SÀNG**