Đã sinh lại **Conceptual ERD v6.1** với **24 thực thể, 40 quan hệ** và **Logical ERD v4.1** với **35 bảng, 60 quan hệ**. Logical khớp Prisma `origin/dev` tại `4fc6f0cdc` cho **35/35 bảng và 330 cột**. Đặc tả Use Case v8.5 còn **55 use case hiện hành**. Mọi thay đổi nằm trong worktree Docs. Không commit, không push.

## Thay đổi ERD

| Bảng hoặc phần | Cũ ⟹ mới | Căn cứ |
| --- | --- | --- |
| `budget_version_lines` | Bỏ bảng, quan hệ tới `budget_versions` và hai enum dòng ngân sách đã xóa. Dữ liệu BM-12 đã đọc nằm ở `budget_versions.form_lines`, kèm `form_warnings`. | `20261231001000_budgets_drop_proposal_lines`, `20261231005600_budgets_form_documents`, QĐ-142c |
| `department_software_proposals` | Thêm một bảng Logical. Đây là hồ sơ IT xét trước khi nhân viên xin phần mềm trong MF-1. Thể hiện `CATALOG` và `NEW_APPLICATION`, với quan hệ tới phòng, ứng dụng và gói. `application_id` có thể trống ở đề xuất mới. | `20261231010000_licensing_proposal_new_application`, QĐ-140c/d |
| `access_requests`, `access_request_steps` | Thêm `term_months`, `term_until_year_end`. Bỏ mô tả case B và bước đánh giá IT trong Request. Ghi nhận Prisma còn giá trị `FINANCE_REVIEW`. | `20261231001400`, `20261231001500`, `20261231003000`, `20261231010100`, QĐ-140a–d |
| `access_request_lines` | Sửa đường tới `employees` từ FK trực tiếp thành quan hệ qua `access_request_beneficiaries`. FK thực là cặp `request_id`, `employee_id`. | `20261024130100_requests_group_lines`, kiểm lại với Prisma hiện tại |
| `plans` | Bỏ `data_loss_on_removal`. Thêm `tier VARCHAR(100)` cho gói K2. | `20261231005800`, `20261231005900`, QĐ-141a/b |
| `license_assignments` | Thêm `role_right BOOLEAN` và FK `role_right_lot_id` tới `license_lots`. Từ điển ghi thêm FK tự tham chiếu `role_right_origin_id` ở mức mô tả. | `20261231010400`, `20261231010500` |
| `invoice_tasks`, `purchase_invoices` | `invoice_tasks` chuyển từ ngoại lệ theo SPEC sang bảng kiểm trực tiếp với Prisma. Ba liên kết theo `subject_id` vẫn là tham chiếu mềm. | `20261227000200_invoice_tasks` |
| `provisioning_tasks`, `department_transfers`, `offboarding_cases` | Thêm `not_before` vào hình. Cập nhật hạn thu hồi, bỏ ân hạn điều chuyển và R-49, ghi cách hệ thống hủy việc `QUEUED` và tự ghi đã nghỉ. [ProvisioningTask.md](C:/Users/Asus/AppData/Local/Temp/claude/s/689286203306/scratchpad/docs6/ERD/ProvisioningTask.md) | `20261231005000`, `05010`, `05200`–`05400`, QĐ-138 và QĐ-139 |
| Ngân sách, usage và AI | Cập nhật ánh xạ BM-10, giải trình quý và chuyển với quỹ dự phòng chung. Thêm `usage_activity_days.window_from`, `ghost_seat_recommendations.paused_for_leave` và ghi `AiFeature.CEILING_DOCUMENT_READING`. Mốc thu hồi ghost seat mặc định 0 ngày được đối chiếu với cấu hình BE. | `20261229000100`, `20261231004000`, `05500`–`05700`, `10200`–`10300`, `20261228000000`–`00200`, QĐ-142–144 |

Các bảng biểu mẫu, giá theo kỳ, công việc thu máy và dữ liệu truy vết được giải thích ở mức ánh xạ. Conceptual giữ 24 hộp, dùng nhãn tiếng Anh và giữ cách trình bày chỉ tên thực thể của bản Owner. Đường nối Conceptual được định tuyến lại từ bộ sinh. [ERD index](C:/Users/Asus/AppData/Local/Temp/claude/s/689286203306/scratchpad/docs6/ERD/README.md)

## Thay đổi Use Case và GAP

| Mục | Kết quả |
| --- | --- |
| `US-12-09` và `UC67` | Đưa vào lịch sử theo QĐ-145a. Gỡ ánh xạ đang dùng và gỡ oval khỏi **mô hình sinh**. |
| `UC15` | Bỏ truy vết đến case B trong MF-1. Truy vết SBF-15 theo các bước đề xuất, kiểm danh mục, lập phiếu kiểm soát, đăng ký ứng dụng/gói và ghi quyết định. Cập nhật các AC hiện hành theo QĐ-140c/d. |
| Drawing guide và index | Sinh lại từ nguồn, cùng catalog, specification, traceability và các bảng ánh xạ. Tên use case và actor hiện hành được giữ nguyên. |
| **GAP hình tổng** | Commit `72ca8be1` của Owner dời *Review Access Need* từ `(802, 1169)` sang `(732, 1066)`. Hình Owner vẫn có *Maintain Vendor Tax Profiles* nối Finance, còn PNG đang nhúng XML khác bản Owner. Giữ nguyên `.drawio`, PNG và DOCX tổng. [GAP trong Drawing Guide](C:/Users/Asus/AppData/Local/Temp/claude/s/689286203306/scratchpad/docs6/Diagrams/use-case-diagram/use-case-drawing-guide.md#diagram) |

## Kết quả kiểm

| Lệnh | Kết quả |
| --- | --- |
| `generate-conceptual-erd.py` | Sinh thành công. Không truyền `--check`. |
| `generate-logical-erd.py --check`, `build-conceptual-md.py --check` | PASS cả hai. |
| `check-logical-erd-prisma.py --prisma …` | PASS 35/35 bảng, 330 cột. Phép thử riêng xác nhận checker bắt FK trỏ sai bảng cha. |
| `check-erd-consistency.py`, `check-logical-erd.py` | FAIL ở XML nhúng trong PNG và SHA nguồn của manifest. Các kiểm tra mô hình, quan hệ và Markdown đạt. |
| `test_check_erd_consistency.py` | FAIL ở điều kiện bản gốc do PNG cũ. Hai phép sửa thử đều bị phát hiện. |
| `test_check_logical_erd.py` | Dừng ở điều kiện bản gốc do PNG cũ, trước khi chạy các phép sửa thử. |
| `uc_check.py` | **122/124 đạt**. Hai lỗi còn lại là `.drawio` lệch bộ sinh và PNG lệch `.drawio`, đúng GAP hình tổng. |
| `test_uc_check.py` | **86/87 đạt**. Test còn lại yêu cầu hai bản xuất tổng khớp nguồn. |
| `uc_build.py --check`, `build_us.py --check`, `build_index.py --check`, `git diff --check` | PASS cả bốn. |
| `flowkit.py check` | **31/31 đạt**, có hai cảnh báo định tuyến ở SBF-11. |
| `export-erd-png.py all` | Draw.io Desktop báo `Access is denied` và hết thời gian sau 180 giây ở bước xuất SVG Conceptual. |

**PNG cần xuất** gồm `ERD/SaaS-Sentry-Conceptual-ERD.drawio.png` và `ERD/logical/LOGICAL-ERD.drawio.png`, kèm hai manifest. `Diagrams/use-case-diagram/saas-sentry-use-case-diagram.drawio.png` và DOCX tổng cần cập nhật sau khi Owner chốt hình. Chưa kiểm tra bằng mắt bản render mới vì bước xuất bị chặn.

