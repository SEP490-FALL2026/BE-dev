Vai: người phản biện tài liệu và sơ đồ SaaS-Sentry. CHỈ ĐỌC, không sửa tệp nào, không commit. Tiếng Việt. Mục tiêu: tìm lỗi, không xác nhận.
Thư mục hiện tại là worktree Docs tại ec21388d với thay đổi CHƯA commit của đợt 7 (xem `git diff`). Báo cáo của người sửa: ../7.md. Báo cáo lỗi gốc: D:/FPT/FALL2026/.dev/docs/docs-sync-2026-12-20/12-wave6-cross-review-astra.md.
Đọc trước: AGENTS.md, rules/README.md, rules/synchronization.md, rules/authoring.md.
Kiểm:

1. Từng điểm Required và Minor của báo cáo gốc: đã sửa đúng chưa, sửa ở mọi nơi hiện hành chưa (tự tìm lại câu luật cũ bằng tìm kiếm). Không tin bảng của người sửa.
2. Đợt 7 có tạo lỗi mới không: luật sai so với Decisions/project-decisions.md, số liệu sai, câu mâu thuẫn giữa BRD, Định nghĩa phạm vi, mainflows, Quy trình, User Stories, Use Case, MF/SBF/SM, ERD; tệp sinh lệch nguồn; kiến thức code chép vào sổ quyết định hoặc BRD.
3. Đối chiếu code thật khi câu luật nói về hành vi hệ thống: `git -C D:/FPT/FALL2026/Code/BE-dev-software-license-management show origin/dev:<tệp>` (chỉ đọc). Việc còn chờ code (D20-2) phải ghi rõ là chờ.
4. Năm khoản kho: Chi phí seat/khóa Trống, Chênh lệch hóa đơn kho, Mua lô khóa theo máy, Thay khóa do hỏng máy, Quyền theo vai.
   Không góp ý về seat admin workspace: Owner đang quyết riêng. Không góp ý hình ERD Conceptual (Owner chỉnh tay).
   Trả: bảng lỗi `mức (Required / Minor) | tệp:dòng | trích câu | vì sao sai, nguồn | cách sửa`; bảng các điểm gốc chưa xong; điều chưa kiểm được; kết luận được push hay chưa.
