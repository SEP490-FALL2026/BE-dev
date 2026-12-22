Vai: người sửa tài liệu và sơ đồ SaaS-Sentry. CHỈ ghi trong thư mục hiện tại (worktree repo Docs tại ec21388d). Không commit, không push. Tiếng Việt.
Đọc trước: AGENTS.md, rules/README.md, rules/synchronization.md, rules/authoring.md, Diagrams/tools/README.md, ERD/README.md, Diagrams/use-case-diagram/tools/README.md, BE-UserStory/README.md.
Việc: sửa mọi điểm Required và Minor trong báo cáo D:/FPT/FALL2026/.dev/docs/docs-sync-2026-12-20/12-wave6-cross-review-astra.md. Kiểm từng điểm trên tài liệu, QĐ và code (git show origin/dev:… trong D:/FPT/FALL2026/Code/BE-dev-software-license-management, chỉ đọc) trước khi sửa; điểm sai hoặc quá chi tiết so với loại tài liệu ⟹ không sửa, ghi lý do.
Luật:
1. Sổ quyết định và BRD viết luật nghiệp vụ: không chép mã lỗi HTTP, tên cột, tên hàm, số dòng code. Mã lỗi chỉ vào AC của User Story khi AC cần phân biệt kết quả.
2. Sửa hết cùng một câu luật cũ ở mọi nơi hiện hành (tìm lại bằng tìm kiếm, không chỉ các dòng đã nêu): "bốn dòng con", "ba dòng kho", "Chưa phân bổ Cost Center" của Người duyệt chi, seat Đã gán luôn về phòng, hồ sơ thuế nhà cung cấp, case B, ân hạn điều chuyển 5 ngày.
3. Năm khoản kho: Chi phí seat/khóa Trống, Chênh lệch hóa đơn kho, Mua lô khóa theo máy, Thay khóa do hỏng máy, Quyền theo vai.
4. Sửa nguồn rồi sinh lại, không sửa tay tệp sinh. Nhãn hình tiếng Anh.
5. ERD: sửa số con budget_adjustments thành 0..* ở Logical. Hình Conceptual (.drawio) do Owner chỉnh tay: KHÔNG ghi đè, không chạy generate-conceptual-erd.py; nếu quan hệ "creates" ở Conceptual cũng sai, ghi GAP. Giữ bố cục GRID của Logical.
6. Không đổi seat admin workspace (Owner đang quyết).
Kiểm đủ: build_us --check, us_tools check-refs (epics/*.md), check_links, flowkit check, build_index --check, build_context_diagram --check, smgen check, uc_check, uc_build --check, ERD generate-logical --check, build-conceptual-md --check, check-logical-erd-prisma --prisma D:/FPT/FALL2026/Code/BE-dev-software-license-management/prisma/models, git diff --check. Không xuất PNG; liệt kê PNG cần xuất.
Báo cáo: bảng từng điểm (sửa ở đâu / không sửa vì sao), GAP, kết quả lệnh.
