Đã ghi **QĐ-146a–e** và đồng bộ quyền theo vai Đợt 3b trong worktree Docs. Quyết định ghi thẩm quyền Owner ngày 16–20/12/2026, chưa có xác nhận của GVHD/mentor. Đã đối chiếu BE tại `4fc6f0cdc`, gồm PR #271, #274 và #275. Không commit, không push. `ERD/` không có diff.

| Tài liệu | Thay đổi |
| --- | --- |
| Sổ quyết định và Bộ chính sách khởi tạo | Thêm QĐ-146 vào bảng tra, mục theo chủ đề, ghi chú và lịch sử. Sửa các điều khoản hiện hành của QĐ-121b, QĐ-106c, QĐ-127i và các dẫn chiếu liên quan. |
| BRD 4.24, Định nghĩa phạm vi 2.19 và domain guardrails | Cập nhật nguồn K2/K4, người nhận, bằng chứng, quyền xem, gia hạn, thôi vai và chi phí kho. Ghi trạng thái Đợt 3b tại SD-15. |
| `mainflows.md`, Quy trình và chính sách 1.17, tài liệu giải thích kho | Đồng bộ cấp trực tiếp, từ chối khi hết nguồn, hạn thu hồi và khoản *Quyền theo vai* thuộc dòng kho dùng chung. |
| User Stories v0.23 | Viết lại US-07-14, đánh dấu AC-2 đã bỏ, giữ AC-3 kèm trạng thái triển khai. Rà EP-01, 03, 04, 05, 06, 12, 13 và sinh lại index cùng 16 Epic. |
| Sơ đồ và Use Case | Cập nhật nguồn CTX, MF-1/1-L0, MF-3/3-L0, MF-4, SBF-01a/04/08/11/17/18/20, manifest, SM-02 và `uc_content`, rồi sinh lại. Các flow giữ nguyên mã nút và cạnh. |

### GAP

- **Seat admin workspace của IT Admin** — US-07-14 AC-3 và QĐ-121b giữ luật ghi seat theo vai. QĐ-77d ghi danh tính quản trị nhà cung cấp ở danh sách admin và không ghi quyền quản trị thành Assignment. Cách liên kết hai bản ghi chưa được chốt cho Đợt 3b. Đã ghi *chưa làm trong Đợt 3b* tại các mục liên quan.
- **Thôi vai lần nữa sau khi IT đóng lỗi** — QĐ-146d và US-07-14 ghi **đang chờ code** trên `fix/d3b-role-right-end` theo D20-2.
- **Chi phí D19-11** — Baseline năm sau còn tính ghế theo phòng người giữ. Màn rà soát kỳ và dòng kho seat-tháng chưa hiện khoản riêng. Dự báo chưa có chi phí tương lai của ghế này.
- **State Machine của quyền** — Bộ hiện hành có SM-02 cho tác vụ, chưa có trang riêng cho Assignment. Vòng đời quyền kỳ cũ và kỳ mới đã được ghi trong mô tả SM-02 và SBF-20.

### Kiểm tra

| Lệnh | Kết quả |
| --- | --- |
| `build_us.py --write` và `--check` | Đạt. 205 Story, 162 đang dùng, 2.074 AC. |
| `us_tools.py check-refs` | Đạt. 1.272 tham chiếu, 0 lỗi. |
| `BE-UserStory/tools/check_links.py` | Đạt. 386 liên kết, 0 lỗi. |
| `flowkit.py check` | 31/31 đạt. Hai cảnh báo định tuyến cạnh ở SBF-11. |
| `smgen.py check` | 7/7 đạt. |
| `build_index.py --check` | Đạt cả ba tệp sinh. |
| `build_context_diagram.py --check` | Đạt. 8 tác nhân, 45 luồng dữ liệu. |
| `uc_build.py --check` | Đạt. |
| `uc_check.py` | 123/124 đạt. PNG đang nhúng XML cũ. |
| `Diagrams/tools/check_links.py` | Hai liên kết lịch sử đã có ở `HEAD` trỏ tới các tệp vắng trong worktree là `Reviews/main-flow-focus-2026-11-04/DESIGN.md` và `Reviews/main-and-supporting-flow-coverage-2026-10-26/REPORT.md`. |
| `git diff --check` | Đạt. |

**PNG cần xuất lại** — `Diagrams/use-case-diagram/saas-sentry-use-case-diagram.drawio.png`. Bản `.drawio` đã được sinh theo mô hình Use Case hiện hành. Các trang còn lại có diff ở phần mô tả, không đổi nội dung hình.

Chưa xuất PNG, chưa kiểm ảnh bằng mắt và chưa chạy runtime BE.

