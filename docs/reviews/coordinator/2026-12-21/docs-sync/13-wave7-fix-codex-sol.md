Đã xử lý **42 điểm Required/Minor** trong worktree Docs `ec21388d`, đối chiếu với QĐ, SPEC Đợt 3b và mã nguồn BE đọc bằng `git show origin/dev:…` tại `4fc6f0cdc`. Đã sửa nguồn và sinh lại các bản dẫn xuất. Không commit, push hay ghi vào checkout BE.

## Kết quả theo từng điểm

| Điểm trong báo cáo                     | Sửa ở đâu và kết quả                                                                                                                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 · Trùng quyền cùng gói             | QĐ-146a, BRD, US-07-14 AC-10 và luồng cấp. Chỉ quyền cá nhân đang giữ hoặc chưa bắt đầu mới chặn cấp.                                                                                         |
| 1.2 · Dòng K2 đã ghi kỳ kế             | QĐ-146a, BRD, AC-10 và UC21. Dòng phải đang hoạt động và phục vụ hôm nay. AC xác nhận `NEXT_PERIOD_RECORDED` kèm mốc kỳ mới.                                                                  |
| 1.3 · Hạn hợp đồng                     | QĐ-146b, BRD INV-07 và AC-14. Ba loại nhân sự hữu hạn phải khai ngày dự kiến từ hôm nay trở đi. Hợp đồng hết đúng hôm nay vẫn đạt điều kiện về ngày. Quyền theo vai giữ ngày dự kiến đã khai. |
| 1.4 · Email và tệp bằng chứng          | QĐ-146b, BRD, AC-14/15 và UC21. Bỏ khoảng trắng hai đầu trước khi kiểm miền và yêu cầu 1–3 tệp khác nhau.                                                                                     |
| 1.5 · Kết quả từ chối                  | AC-4/14 ghi mã để phân biệt kết quả. BE trả `AUTHORIZATION.FORBIDDEN` cho IT ngoài phạm vi, nên dùng mã này thay cho `FORBIDDEN` trong đề xuất. QĐ và BRD giữ diễn đạt nghiệp vụ.             |
| 1.6 · Danh sách và bằng chứng          | QĐ-146c, BRD và AC-5/15. Mỗi chuỗi hiện một mục, IT lọc theo nguồn hiện tại trước khi phân trang và bằng chứng thuộc lần ghi gốc. Chi tiết cột hiển thị nằm trong AC.                         |
| 1.7 · Gia hạn khi còn tác vụ           | QĐ-146c, BRD, AC-16, SBF-20 và UC29. Ghế cần chuyển còn tác vụ mở thì phải xử lý tác vụ trước khi ghi gia hạn.                                                                                |
| 1.8 · Quét thôi vai                    | QĐ-146d, BRD, Quy trình, mainflows, AC-11/16 và nguồn luồng liên quan. Xét từng quyền, ưu tiên tác vụ đang mở và ghi điều kiện mở lại sau đóng lỗi theo D20-2.                                |
| 1.9 · Công thức Quyền theo vai         | QĐ-146e, BRD FR-5.2 và AC-17. Tính theo seat-ngày, giá tháng, số ngày trong tháng và làm tròn tiền. Khoản này cộng vào chi kho và phần dự phòng đã dùng.                                      |
| 1.10 · Chi phí lô K4                   | QĐ-146e và AC-13. Cấp quyền theo vai giữ nguyên bên chịu chi phí của khóa và không phát sinh thêm chi phí lô.                                                                                 |
| 2.1 · Dòng audit 88                    | EP-12 giới hạn người nhận Đợt 3b là Người duyệt chi, do IT phụ trách nguồn ghi. Seat admin workspace giữ căn cứ riêng.                                                                        |
| 2.2 · Người duyệt chi và Cost Center   | SBF-11, manifest và bản sinh. Bỏ quy tắc đưa ghế theo vai vào _Chưa phân bổ Cost Center_.                                                                                                     |
| 2.3 · Bất biến chi phí K2              | QĐ-103k, BRD INV-03, thuật ngữ, mainflows và tài liệu giải thích. Đối chiếu đủ chi phí seat-tháng các phòng, Quyền theo vai K2 và seat Trống K2, có sai số làm tròn.                          |
| 2.4 · Chargeback US-12-18              | EP-12, BR-116 và domain guardrails loại ghế K2 theo vai khỏi seat-tháng của phòng. Ghế vẫn chiếm sức chứa.                                                                                    |
| 2.5 · Quy tắc phân bổ tổng quát        | Bổ sung ngoại lệ QĐ-146e trong QĐ, BRD, Phạm vi, Quy trình, User Stories và các nguồn luồng còn lặp quy tắc.                                                                                  |
| 2.6 · Bốn dòng kho và ví dụ AC         | QĐ-104i/QĐ-116bf, BRD, Quy trình, EP-04 và EP-12 dùng năm khoản. Ví dụ AC-9 ghi khoản Quyền theo vai bằng 0.                                                                                  |
| 2.7 · Lũy kế và dashboard              | MF-4, MF-5, SBF-11, manifest và SBF-19 dùng đủ năm khoản khi so dự phòng. Giới hạn hiển thị giữ theo D19-11.                                                                                  |
| 2.8 · Cơ cấu kho trong Use Case        | UC20, UC29, UC32, UC73 và UC56 cập nhật cơ cấu, lũy kế và phạm vi hiển thị.                                                                                                                   |
| 2.9 · Danh sách đánh số                | `mainflows.md` và tài liệu giải thích ghi _Quyền theo vai_ thành khoản thứ năm riêng.                                                                                                         |
| 2.10 · Hết kho khi cấp theo vai        | M1, SBF-20 và bản sinh ghi từ chối khi hết ghế hoặc khóa đủ điều kiện. Mua cho Request và điều chỉnh theo số thực tế của hãng có căn cứ riêng.                                                |
| 2.11 · Nhãn sau demo                   | EP-07 và Quy trình cập nhật phần quyền theo vai đã vào Đợt 3b. D20-2 vẫn ghi chờ hiện thực.                                                                                                   |
| 2.12 · Dẫn chiếu seat admin workspace  | Quy trình C-01 sửa dẫn chiếu sang QĐ-121b và QĐ-77d. Luật seat này vẫn theo quyết định đang có của Owner.                                                                                     |
| 3.1 · Đầu vào SBF-18                   | Nguồn, manifest và bản sinh nhận lượt quét thôi vai, kể cả quyền kỳ mới chưa bắt đầu.                                                                                                         |
| 3.2 · Chi phí khi thu hồi              | SBF-18 và manifest phân biệt dừng chi phí phòng với dừng khoản Quyền theo vai. Ghế còn trả tiền chuyển sang tính seat Trống.                                                                  |
| 3.3 · State Machine và tác vụ sống     | SM-02, SBF-18 và bản sinh mô tả ưu tiên bổ sung lý do vào tác vụ đang mở, xét mở lại theo từng quyền và giữ tác vụ đã đóng.                                                                   |
| 3.4 · Hai nhánh UC21                   | Tách điều kiện cấp qua Request theo phạm vi phòng và ghi quyền theo vai theo phạm vi nguồn. Nhánh theo vai không tạo Request hay tác vụ cấp.                                                  |
| 3.5 · K4, lời mời và điều chuyển       | UC21 ghi K4 `ACCOUNT` cấp theo người. Lời mời chưa nhận vẫn giữ ghế và IT có thể thu lại thủ công. Người điều chuyển gửi Request mới sau thu hồi.                                             |
| 3.6 · Truy vết AC của US-07-14         | UC21, UC22, UC29, UC32 và bảng truy vết đã sinh lại. Loại AC-2/8/9, ghi phạm vi AC-3 và nối các AC còn hiệu lực với cấp, xem, thu hồi, gia hạn và chi phí.                                    |
| 3.7 · Ân hạn điều chuyển               | `domain-guardrails.md`, UC và các bản tóm tắt hiện hành dùng QĐ-138a/b. Mở thu hồi tại ngày hiệu lực, sau đó gửi Request thường nếu còn nhu cầu.                                              |
| 3.8 · Dữ liệu Slack của AC-6           | AC-6 nêu rõ `C1` có quyền K2 Slack và email công ty khớp thành viên workspace. AC-1 vẫn là ca cấp K2 tổng quát.                                                                               |
| 4.1 · Cardinality `budget_adjustments` | Logical đổi số con thành `0..*`, số cha giữ `0..1`. Đã kiểm XML Crow’s Foot và xác nhận chỉ một cạnh đổi, `GRID` giữ nguyên.                                                                  |
| 4.2 · Mô tả thuê bao                   | Logical mô tả cam kết K2 có kỳ, gồm một hoặc nhiều dòng gói. Giá trị vĩnh viễn thuộc dữ liệu cũ và K4 quản lý theo lô.                                                                        |
| 4.3 · Kiểu cấp                         | Logical liệt kê K1, K2, K4, K5 hiện hành và ghi rõ Prisma giữ K3 cho dữ liệu cũ.                                                                                                              |
| 4.4 · Quan hệ hợp đồng                 | Logical bổ sung liên kết thuê bao K2 qua `contract_subscriptions`, liên kết lô K4 và danh mục bảng nối không vẽ.                                                                              |
| 4.5 · Tác vụ nộp hóa đơn               | Logical sửa mốc mở theo ngày thanh toán hoặc ngày mua lô, hạn thường và ngoại lệ QĐ-129d.                                                                                                     |
| 4.6 · Mục L23                          | Mainflows ghi các thực thể đã có ở Logical 4.1, kết quả sửa cardinality và GAP của Conceptual.                                                                                                |
| 5.1 · UC10 và hồ sơ thuế               | Bỏ bước khai hồ sơ thuế và thuế ước tính mặc định khi thiếu hồ sơ.                                                                                                                            |
| 5.2 · UC32 và thuế hóa đơn             | Thuế in được điền sẵn _không khấu trừ_ và tô kiểm. Người nộp hoặc Finance sửa theo chứng từ. Bỏ hồ sơ thuế khỏi dữ liệu UC32.                                                                 |
| 5.3 · Context G22                      | Sửa nguồn `CTX.json` và sinh lại mô tả. G22 giữ dòng thuế và cờ khấu trừ theo chứng từ. Nhãn hình vẫn khớp.                                                                                   |
| 5.4 · UC16 và case B                   | UC16 chỉ ghi quyết định từng Request trả phí sau kiểm ngân sách. UC15 xử lý đề xuất bổ sung danh mục.                                                                                         |
| 5.5 · Dữ liệu đề xuất UC15             | `CATALOG` chỉ chọn ứng dụng thì để gói trống và không lập BM-02. `NEW_APPLICATION` yêu cầu đủ dữ liệu theo AC-23 trước khi gửi.                                                               |
| 5.6 · Lý do từ chối UC15               | Bổ sung `US-05-18` AC-10 và ghi rõ vẫn phải nhập lý do khi thiếu phương án thay thế.                                                                                                          |

Năm khoản kho hiện hành là **Chi phí seat/khóa Trống, Chênh lệch hóa đơn kho, Mua lô khóa theo máy, Thay khóa do hỏng máy và Quyền theo vai**.

## GAP

- **Conceptual ERD.** Cạnh `creates` trong hình Owner chỉnh tay và mô tả Conceptual vẫn thể hiện `0..1` ở cả hai đầu. Logical và Prisma cho phép một phiên bản có `0..*` điều chỉnh trỏ tới. Hình Conceptual được giữ nguyên và `generate-conceptual-erd.py` không chạy.
- **BE D20-2 và D19-11.** `origin/dev` vẫn chặn mở lại sau lần đóng lỗi cũ. D19-11 còn chênh ở số liệu nền năm sau, khoản hiển thị riêng trên một số màn và dự báo chi phí tương lai. Các mục này vẫn được ghi là việc còn mở.
- **API reference.** Bộ API cho FE đang ghim production `2fd0c5cd9`. Đã thêm dẫn chiếu luật hiện hành ở README và giữ các bản sinh theo revision đã ghim.
- **Liên kết lịch sử của sơ đồ.** Lệnh bổ sung `Diagrams/tools/check_links.py` báo hai đích trong `Reviews/` vắng mặt từ baseline, `main-flow-focus-2026-11-04/DESIGN.md` và `main-and-supporting-flow-coverage-2026-10-26/REPORT.md`.

## Kiểm chứng

| Lệnh                                                                                                      | Kết quả                                      |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `build_us --check`                                                                                        | PASS, khớp nguồn                             |
| `us_tools check-refs` trên toàn bộ `epics/*.md`                                                           | PASS, 1.272 tham chiếu, 0 lỗi                |
| `BE-UserStory/tools/check_links.py`                                                                       | PASS, 386 liên kết, 0 lỗi                    |
| `flowkit check`                                                                                           | PASS, 31 luồng                               |
| `build_index --check`                                                                                     | PASS, 3 tệp                                  |
| `build_context_diagram --check`                                                                           | PASS, 8 tác nhân, 45 luồng dữ liệu           |
| `smgen check`                                                                                             | PASS, 7 state machine, 0 lỗi                 |
| `uc_check`                                                                                                | PASS, 124 phép kiểm, 0 lỗi                   |
| `uc_build --check`                                                                                        | PASS, khớp nguồn                             |
| `generate-logical-erd --check`                                                                            | PASS, khớp nguồn                             |
| `build-conceptual-md --check`                                                                             | PASS, Markdown khớp nguồn Conceptual hiện có |
| `check-logical-erd-prisma --prisma D:/FPT/FALL2026/Code/BE-dev-software-license-management/prisma/models` | PASS, 35/35 bảng, 330 cột                    |
| `git diff --check`                                                                                        | PASS                                         |

**PNG cần xuất lại:** [LOGICAL-ERD.drawio.png](C:/Users/Asus/AppData/Local/Temp/claude/s/203473630321/scratchpad/docs7/ERD/logical/LOGICAL-ERD.drawio.png). Đây là PNG duy nhất có nguồn `.drawio` thay đổi về nội dung. Chưa xuất PNG, kiểm trực quan bản render hay chạy integration test BE.
