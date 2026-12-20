# Sửa sơ đồ đợt 5 sau lượt xác nhận — Codex `gpt-6.2-sol` high — 20/12/2026

> Nguyên văn báo cáo của Codex. Điều phối đã đọc diff nguồn, đối chiếu quyết định, xuất PNG, chỉnh vị trí hai điểm kết thúc của MF-3 / MF-3-L0; `flowkit check` 31/31. Commit Docs `b1de0825`.

Đã sửa đủ **14 điểm** và sinh lại các tệp `.drawio`, Markdown và index liên quan trong worktree `docsfix`. HEAD vẫn ở `127b2a50`. MF-3 lên **13.1** và MF-3-L0 lên **2.6** vì có nhánh mới.

| Điểm | Nguồn đã sửa | Kết quả và căn cứ |
|---|---|---|
| 132 | `SBF-03.json`, Use Case | K1 năm cũ có thời hạn cố định 12 tháng. Chỉ quyền cũ thực sự thiếu ngày kết thúc đi theo ngoại lệ. `QĐ-140a`, `QĐ-116d`. |
| 139 | `MF-1.json` | Checklist có mục *Không* chặn xác nhận dùng dự phòng. Request chưa xác nhận ở lại hàng của trưởng phòng để xác nhận khi đủ điều kiện, sửa hoặc rút. `QĐ-111be`, `QĐ-97f`. |
| 144 | `MF-5.json`, `MF-5-L0.json`, `SBF-04.json`, manifest, Context, Use Case | Khuyến nghị tạm dừng trong lúc điều chuyển thu hồi quyền và kết thúc khi quyền cũ bị thu hồi. Với nghỉ dài, khuyến nghị về hàng chờ với hạn mới khi người giữ quay lại và quyền còn hiệu lực. `QĐ-103y`, `QĐ-138a`, `QĐ-131d`. |
| 150 | `MF-4.json`, `SBF-11.json`, Use Case UC20 | Sau khóa, Finance chỉ nâng riêng Trần năm kèm lý do khi tổng chuyển năm đã duyệt cộng dự phòng kho vượt Trần hiện tại, và chỉ nâng tối đa tới tổng đó. Chỉ sửa riêng dự phòng kho kèm lý do khi chưa duyệt hết các phòng và không có phiên bản chưa tách ở `SENT` hoặc `APPROVED_AWAITING_ISSUE`. Sửa dự phòng kèm trường khác trả `BUDGET_CYCLE.LOCKED`. `QĐ-142d`. |
| 151 | `SBF-11.json`, `MF-4.json`, manifest, `CTX.json`, Use Case UC20/UC83 | Số liệu tính liên tục, rà soát quý tháng 3, 6 và 9. Finance quyết và ký *Chuyển* giữa các phòng hoặc giữa phòng và quỹ chung. Người duyệt chi xem và nhận thông báo. `QĐ-122a/b/d`, `QĐ-142g`. |
| 152 | `SBF-18.json`, manifest, `CTX.json`, Use Case UC22 | Hoàn tất thu hồi bắt buộc có tệp bằng chứng. Ô chữ và `revocationNote` tùy chọn. `QĐ-114ah/ai`, `QĐ-132a/c`, `QĐ-141b`. |
| 153 | `SBF-17.json`, manifest | Kết quả cấp trả về MF-1. SBF-08 tự đóng hồ sơ sai lệch theo kết cục riêng. Quyền phát sinh từ việc cấp dở khi điều chuyển được thu hồi theo MF-3. `QĐ-130b/c`, `QĐ-138c`. |
| R01 | `MF-2-L0.json`, Use Case UC08 | Super Admin có thể ghi *đã nghỉ việc* từ ngày làm việc cuối. Hệ thống tự ghi sau ngày đó nếu chưa có. Ánh xạ dùng đúng tên `a_lock` và ghi đủ điều kiện tự đóng. `QĐ-139b`, `QĐ-110e`, BRD §5.12.3. |
| R02 | `MF-4.json` | Thiếu sàn đệm thì chặn tạo, sửa hoặc gửi theo ngưỡng của từng bước. Khi Finance ký ban hành, hệ thống tính lại và chỉ cảnh báo. `QĐ-142b`. |
| R03 | `MF-3.json`, `MF-3-L0.json` | Nhánh xin lại kết thúc ngay khi thiếu nhu cầu hoặc quyền liên quan. Nếu có việc cấp dở, nhánh cũng kết thúc khi việc đó xong mà không phát sinh quyền. Nhánh chạy độc lập với `j_settle`. `QĐ-138b/c`. |
| M01 | `MF-3-L0.json`, truy vết UC62 | Bỏ tham chiếu `f_end` và cập nhật ánh xạ theo các nút L1 hiện hành. `QĐ-138b/c`. |
| M02 | `State-diagram/tools/sm_docs.py` | Bỏ tham chiếu `g16`. Ghi `g15` cho quay lại sau nghỉ dài và `g12c` cho kết thúc khi đã thu hồi quyền cũ. `QĐ-131d`, `QĐ-103y`, `QĐ-138a`. |
| M03 | `MF-5.json` | Guard là `long leave, no transfer reclaim`. `QĐ-131d`, `QĐ-138a`, BRD `FR-3.10`. |
| M04 | `MF-5-L0.json`, `SBF-18.json` | Ánh xạ dùng đúng nhãn *Reclaim Seat (Default Grace: 0 Days)*. Mặc định là 0 ngày lịch, cấu hình được từ 0 đến 30. `QĐ-143a`. |

**GAP nghiệp vụ:** Không có điểm nào trong 14 điểm phải treo vì thiếu căn cứ hoặc vì mâu thuẫn với quyết định gốc.

### Kiểm chứng

| Lệnh | Kết quả |
|---|---|
| `flowkit.py build "specs/*.json"` | **31/31 đạt**. Sau lượt tinh chỉnh cuối, sinh lại 5 spec bị ảnh hưởng, **5/5 đạt**. |
| `flowkit.py check "specs/*.json"` | **28 đạt, 3 fail**. Cả 3 lỗi đều do nguồn nhúng trong PNG cũ. Markdown và draw.io khớp bộ sinh. SBF-11 còn 2 cảnh báo định tuyến đã có ở baseline. |
| `smgen.py index` và `smgen.py check` | Sinh lại index. **7/7 State Machine, 0 lỗi**. So thêm XML và xác nhận **7/7** tệp draw.io khớp bộ sinh. |
| `build_index.py` và `build_index.py --check` | **Đạt** cả `index.md`, `supporting-business-flows/index.md` và `open-items.md`. |
| `build_context_diagram.py --check` | **Đạt**. |
| `check_links.py` kèm các tệp State Machine và Use Case | Kiểm **5.512 liên kết, 4.883 anchor**. Còn đúng 2 liên kết hỏng đã có ở baseline, trỏ tới `Reviews/main-flow-focus-2026-11-04/DESIGN.md` và `Reviews/main-and-supporting-flow-coverage-2026-10-26/REPORT.md`. |
| Kiểm tham chiếu L0 → L1 và các nhánh sửa | **5/5** bảng ánh xạ hợp lệ. Đã kiểm ba kết cục xin lại của MF-3 ở cả hai cấp và ba guard định tuyến của MF-5. |
| `uc_build.py --check` và `uc_check.py` | Còn lệch ở hướng dẫn vẽ Use Case. `uc_check.py` giảm từ **9 xuống 6 lỗi** so với baseline. Các lỗi còn lại thuộc truy vết Story đã nghỉ dùng, node UC15 và bộ bản vẽ Use Case. |
| `check-rules.mjs --workspace` | Không chạy được vì worktree không có checkout BE chứa checker. |
| `git diff --check` | **Đạt**. Thay đổi nội dung nằm trong `Diagrams/`. |

### PNG cần xuất lại

Trong `Diagrams/main-workflows-activity-diagram/`:

- `L0/MF-3-L0-adjust-access-of-a-transferring-employee.drawio.png`
- `MF-3-department-transfer-access-adjustment.drawio.png`
- `MF-5-usage-review-reclaim-subscription-rightsizing.drawio.png`

Ba PNG này vẫn là bản cũ theo yêu cầu. Phần kiểm trực quan bản render mới còn chờ lượt xuất của điều phối.

