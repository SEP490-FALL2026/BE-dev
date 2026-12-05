# Owner trả lời câu hỏi tài liệu (05/12/2026)

Nguồn câu hỏi: `OWNER-QUESTIONS.md`; review: `REVIEW-DOCS-DEBT-opus.md` (rút Q3, Q4, Q6, Q7, Q9, Q11, Q13, Q14, Q16.2, Q19 — sổ đã trả lời hoặc không phải câu nghiệp vụ; sửa thẳng tài liệu theo sổ).

| Câu | Owner chọn | Việc tài liệu |
| --- | --- | --- |
| Q17 Người duyệt chi có trang tổng quan | **Thêm dashboard tối giản sau demo** (không theo khuyến nghị) | Giữ chữ "trang tổng quan" ở `QĐ-121j`, `QĐ-97d`, `US-12-15` AC-10/28/37; ghi rõ *(sau demo)*; thêm nợ `SD-xx` BRD 10.4 "dashboard Người duyệt chi"; `QĐ-114u` ghi chú *thay một phần bởi quyết định 05/12* |
| Q1 Tác vụ cấp "chờ chấp nhận" | **Sửa BRD theo code** | BRD 5.12.3 `ProvisioningTask`: "chờ chấp nhận" là giai đoạn con của "đang thực thi" (lời mời chưa nhận), không phải trạng thái lưu |
| Q2 Hồ sơ nghỉ việc tự chuyển | **Sửa BRD theo code + nợ job tự chuyển sau demo** | BRD 5.12.3: Super Admin ghi "đã nghỉ việc" từ ngày cuối trở đi, hệ thống nhắc ở mốc chặn; thêm nợ `SD-xx` "job tự chuyển LEFT sau ngày cuối" |
| Q12 Sửa thuộc tính máy đang giao | **Sửa sổ theo code** | `QĐ-118i`: máy đang giao (hoặc có việc thu máy mở) chỉ IT phụ trách phòng người giữ/người làm thay; máy trong kho mọi IT Admin |
| Q5 Hai mốc quá hạn quyền hết hạn | **Chỉ giữ 5 ngày làm việc** (`QĐ-121e`) | Bỏ "mục nợ 7 ngày lịch" khỏi `US-03-05` AC-3 và chỗ liên quan; nếu code còn mục nợ 7 ngày ⟹ nợ sau demo gỡ |
| Q8 Hoàn tiền sau Request thất bại | **Sau demo, Finance xử lý tay** | `US-06-06` AC-11 ghi *(sau demo)*, khớp nợ I-4/M-1; hướng khi làm: thực chi âm cho phòng đã chịu, tháng Finance xác nhận chứng từ hoàn |
| Q16.1 Nghỉ dài bị ghi nghỉ việc | **Khuyến nghị tạm dừng đóng ngay, G2 thay thế** (như `QĐ-117b`, không vào `KPI-5`) | Ghi sổ (bổ sung `QĐ-131d`); kiểm code TV-C sau khi merge `feat/tv-all` — nếu chưa đóng ⟹ nợ/việc code |
| Q16.3 Ngưỡng 10 % | **Hằng số** (khớp code) | Sửa `QĐ-115an` |
| Q18 Hạn 10 ngày yêu cầu dữ liệu | **Ngày lịch** | `FR-10.5`, `SBF-10`, `US-14-06` AC-3, `mainflows` L42 |
| Q10 `US-08-06` | **DEFERRED** | Đổi trạng thái Story |
| Q15 `ERD/ProvisioningTask.md` | **Giữ, gắn nhãn "lịch sử — không hiện hành"** | Thêm nhãn đầu tệp |
