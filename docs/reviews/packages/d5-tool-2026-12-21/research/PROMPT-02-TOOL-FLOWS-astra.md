Vai: kiến trúc sư đọc mã nguồn bộ thu thập (Tool-SEP) để chuẩn bị SPEC Đợt 5. CHỈ ĐỌC, tiếng Việt, mọi kết luận kèm tệp:dòng. Không đọc .env, không đọc hồ sơ người dùng thật (~/.claude, ~/.codex, ~/.gemini), không chạy bộ thu thập. Không tự chốt nghiệp vụ.
Đọc trước: D:/FPT/FALL2026/.dev/docs/d5-research-2026-12-21/01-research-astra.md (báo cáo lượt 1). Lượt này KHÔNG lặp lại, mà đi sâu vào Tool và kiểm lại báo cáo lượt 1.
Nguồn: git -C D:/FPT/FALL2026/Code/Tool-SEP show origin/main:<tệp>. BE chỉ khi cần đối chiếu: origin/dev.
Trả lời:

1. Bản đồ thành phần Tool: từng module, ai gọi ai, tiến trình nào chạy nền, cửa vào (Desktop, CLI, lịch Windows, hook, OTel), tệp trạng thái nào ghi ở đâu, ai đọc.
2. Từng luồng hiện có, từng bước, kèm nhánh lỗi: cài đặt; ghi danh máy; xác nhận; một lượt thu; một lượt gửi; gửi lại khi mất mạng; xoay token; đổi tài khoản AI; người dùng yêu cầu dừng; BE trả dừng thu; IT thu hồi máy; đổi người giữ; gỡ cài đặt.
3. Với từng luồng: bước nào có test, bước nào chỉ có fixture, bước nào không có test.
4. Những chỗ Tool vẫn đọc hoặc lưu dữ liệu sau khi đã bị dừng. Nêu đường gọi đầy đủ.
5. Thao tác có tác dụng phụ lên máy người dùng (ví dụ tự `codex logout`, sửa cấu hình hook, OTel): điều kiện kích hoạt, có hỏi người dùng không, có hoàn lại không.
6. Kiểm lại 15 khẳng định quan trọng nhất của báo cáo lượt 1 về Tool: đúng / sai / chưa đủ bằng chứng.
7. Thiết kế đề xuất cho phần Tool của Đợt 5A (chạy đầu–cuối bằng hợp đồng hiện có): danh sách việc, tệp, thứ tự, phụ thuộc, ví dụ nghiệp vụ Cho/Khi/Thì cho từng việc, đột biến mà test phải bắt. Việc nào cần Owner chốt thì để thành câu hỏi có phương án và khuyến nghị.
8. Điều chưa kiểm được.
