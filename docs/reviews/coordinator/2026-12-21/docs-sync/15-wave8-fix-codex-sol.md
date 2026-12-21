Đã sửa **17 mục nội dung** trong phản biện Astra trên diff đợt 7 và sinh lại các bản dẫn xuất từ nguồn. **12/12 lệnh kiểm tra bắt buộc đều đạt.** Mục còn lại là PNG Logical ERD, được để chờ xuất theo yêu cầu. HEAD vẫn ở `ec21388d`, không commit hay push.

## Đối chiếu từng điểm

| Điểm Astra                         | Kết quả                                                                                                                                                                                                                             |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1 · Trùng quyền cùng gói          | `rules/domain-guardrails.md` chỉ chặn cấp quyền theo vai khi còn quyền cá nhân cùng gói đang giữ hoặc chưa bắt đầu, bất kể nguồn. Cho phép cấp lại sau khi quyền cũ kết thúc, thất bại hoặc bị hủy nếu vẫn đủ điều kiện.            |
| R2 · Ân hạn điều chuyển            | Guardrails và bộ chính sách khởi tạo quy định thu hồi quyền cũ trước, sau đó gửi Request thường ở phòng mới và áp GH-1.                                                                                                             |
| R3 · Giới hạn trên Context         | `CTX.json` và bộ sinh Context chỉ còn GH-1 và GH-4.                                                                                                                                                                                 |
| R4 · GH-3 trong Use Case           | Bỏ cờ GH-3 ở UC14 và UC16. Mô tả actor và bảng quy tắc dùng `QĐ-140b`.                                                                                                                                                              |
| R5 · _Dùng lâu dài_                | Context, UC20, UC21 và Guardrails dùng thời hạn theo `QĐ-140a`, gồm trường hợp bỏ trống và cấp qua năm. Bỏ công thức mặc định 12 tháng năm sau và nhãn hóa đơn dành riêng.                                                          |
| R6 · SoD của UC21                  | Điều kiện đủ phê duyệt áp cho nhánh Request. IT Admin phụ trách nguồn cấp trực tiếp quyền theo vai theo `QĐ-146a`.                                                                                                                  |
| R7 · Nguồn cấp của UC21            | Mua thêm theo dòng thuê bao phù hợp trong kho công ty và xác định IT phụ trách nguồn. Phòng có Request chịu chi phí seat-tháng theo ngày giữ seat.                                                                                  |
| R8 · Quét thôi vai                 | BRD, sổ quyết định, Story, MF-3, SBF-18, manifest, SM-02 và UC22 đều nêu điều kiện ngay đầu đoạn. Chỉ xét quyền theo vai còn mở của người đã thôi vai Người duyệt chi, kể cả quyền kỳ mới chưa bắt đầu. UC22 có mục thôi vai riêng. |
| R9 · Công thức chi phí phòng       | Guardrails loại ghế K2 theo vai khỏi chi phí phòng. `QĐ-82l(1)` và `QĐ-103r` giữ câu gốc, kèm chú thích vế đã thay bởi `QĐ-146e`.                                                                                                   |
| R10 · Bảng căn cứ và năm khoản kho | Context và SBF-11/SBF-20 ghi đủ năm khoản. Bảng căn cứ ghi rõ vế cũ đã thay bởi `QĐ-146e`.                                                                                                                                          |
| R11 · Chuyển ngân sách             | Guardrails, bộ chính sách và hai tài liệu giải thích phân biệt chuyển giữa hai phòng với chuyển qua quỹ dự phòng chung. Chỉ chuyển giữa hai phòng giữ nguyên tổng ngân sách các phòng.                                              |
| R12 · Workspace và lô K4           | Guardrails ghi một workspace có thể có nhiều thuê bao, mỗi gói tối đa một dòng đang chạy trong workspace, kể cả lúc khởi tạo. K4 quản lý theo lô.                                                                                   |
| R13 · Chi phí K5                   | Bỏ chi phí K5 khỏi luật hiện hành trong BRD, Story và sơ đồ liên quan. Các quyết định cũ ghi vế chi phí K5 đã thay bởi `QĐ-121h`.                                                                                                   |
| R14 · PNG Logical ERD              | Chờ xuất theo yêu cầu. Đã xác nhận XML `rel_43` là `0..n` ở đầu `budget_adjustments`, `0..1` ở đầu cha. PNG vẫn mang ký hiệu cũ ở đầu `budget_adjustments`.                                                                         |
| M1 · Hồ sơ thuế                    | `QĐ-55a` giữ câu gốc và ghi vế hồ sơ thuế đã thay bởi `QĐ-130` và `QĐ-145a`.                                                                                                                                                        |
| M2 · D19-11 trong câu luật         | Đã bỏ khỏi `QĐ-146e` và `FR-5.2`. Chi tiết GAP chỉ còn ở BRD §10.4, SD-15.                                                                                                                                                          |
| M3 · D19-11 lặp trong SBF-11       | Gộp thành một dẫn chiếu tới SD-15 tại bước tính số liệu.                                                                                                                                                                            |
| M4 · Bảng căn cứ SBF-19            | Cập nhật thành năm khoản, có chú thích số đếm cũ đã thay bởi `QĐ-146e`.                                                                                                                                                             |

Ô **I** ở mục 0.2 đã về tiếng Việt, nêu rõ seat cấp qua Request, phòng chịu chi phí seat-tháng theo ngày và chốt tháng giải phóng phần dư. **EP-12 AC-9** giữ ví dụ gốc và thêm ca biên `80 + 5 + 460 + 50 + 10 = 605 triệu đồng`. Bốn khoản đầu chỉ đạt 595 triệu đồng, nên cảnh báo Finance chỉ phát sinh sau khi cộng 10 triệu đồng Quyền theo vai vào dự phòng 600 triệu đồng.

## Kết quả quét lại mục 4

| Nội dung                           | Kết quả                                                                                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GH-2, GH-3                         | Các chỗ áp luật hiện hành đã chuyển sang GH-1 và GH-4. Giữ nhật ký, tiêu chí đã bỏ và anchor lịch sử.                                                                                 |
| _Dùng lâu dài_                     | Đã sửa các công thức, ví dụ, nhãn và hướng dẫn còn dùng lựa chọn này, kể cả trang giải thích thời hạn và walkthrough Mobile. Giữ các dòng ghi rõ lựa chọn đã bỏ và lịch sử phiên bản. |
| Ân hạn điều chuyển                 | Đã gỡ khỏi luật đang áp dụng. Giữ lịch sử và các quy tắc ân hạn có hiệu lực cho ghost seat.                                                                                           |
| Bốn dòng con kho                   | Các bảng căn cứ đã chuyển sang năm khoản và dẫn quyết định thay thế. Số đếm cũ còn trong lịch sử.                                                                                     |
| _Ở mọi nơi_                        | Đã sửa các công thức K2 hiện hành để nêu ngoại lệ ghế theo vai. Giữ nguyên cách dùng ngoài công thức K2, lịch sử và câu gốc trong sổ đã chú thích.                                    |
| Tổng ngân sách các phòng không đổi | Đã giới hạn phát biểu này cho chuyển giữa hai phòng. Chuyển từ quỹ vào phòng làm tổng tăng và chuyển theo chiều ngược lại làm tổng giảm.                                              |
| K5 có chi phí                      | Đã sửa các câu còn quy chi phí cho phòng. K5 chỉ quản lý danh mục và quyền.                                                                                                           |

Lượt quét áp dụng các ngoại lệ thư mục đã giao. Các tệp API Integration theo revision ghim, điều khoản seat admin workspace (`QĐ-121b`, `QĐ-77d`) và hình Conceptual ERD được giữ nguyên.

## GAP và PNG

- **D19-11** · BRD §10.4, SD-15 ghi chênh hiện thực tại BE `4fc6f0cdc` về số liệu nền năm sau, hiển thị riêng khoản Quyền theo vai và dự báo chi phí tương lai.
- **D20-2** · Quy tắc tạo lại tác vụ sau khi đóng lỗi vẫn chờ BE hiện thực. Docs giữ trạng thái này.
- **PNG cần xuất** · `ERD/logical/LOGICAL-ERD.drawio.png`. Đây là PNG duy nhất trong 46 ảnh có XML nhúng được kiểm tra còn lệch nguồn. Khi xuất lại, cần cập nhật manifest xuất ảnh và kiểm trực quan ký hiệu Crow’s Foot ở hai đầu `rel_43`.

## Kết quả lệnh

| Lệnh                                                | Kết quả                                                   |
| --------------------------------------------------- | --------------------------------------------------------- |
| `build_us --check`                                  | PASS · 205 Story, 2.074 AC                                |
| `us_tools check-refs BE-UserStory/epics/*.md`       | PASS · 1.272 tham chiếu node, 0 lỗi                       |
| `check_links.py` với bản gộp và 16 epic             | PASS · 386 liên kết, 0 lỗi                                |
| `flowkit check "Diagrams/specs/*.json"`             | PASS · 31 luồng. SBF-11 có 2 cảnh báo chọn cạnh dự phòng. |
| `build_index --check`                               | PASS · 3 tệp                                              |
| `build_context_diagram.py --check`                  | PASS · 8 tác nhân, 45 luồng                               |
| `smgen check`                                       | PASS · 7 state machine, 0 lỗi                             |
| `uc_check`                                          | PASS · 124 phép kiểm, 0 lỗi                               |
| `uc_build --check`                                  | PASS                                                      |
| `generate-logical-erd --check`                      | PASS                                                      |
| `check-logical-erd-prisma --prisma …/prisma/models` | PASS · 35/35 bảng, 330 cột                                |
| `git diff --check`                                  | PASS                                                      |

Kiểm tra bổ sung Mobile xác nhận Markdown khớp template. Checker tổng của Mobile vẫn báo 223 lỗi truy vết cũ và 85 lỗi đối chiếu hình draw.io vẽ tay. Các lỗi này cũng xuất hiện khi đối chiếu với nội dung Mobile trước sửa.

Chưa xuất PNG, kiểm trực quan bản render mới hay chạy integration test BE. Bản PNG Logical ERD hiện vẫn thể hiện cardinality cũ.
