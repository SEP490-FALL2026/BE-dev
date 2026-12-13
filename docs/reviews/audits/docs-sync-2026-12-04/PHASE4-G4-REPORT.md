# PHASE4-G4-REPORT — Use case diagram (04/12/2026)

Nhóm G4, thư mục `D:/FPT/FALL2026/Docs/Diagrams/use-case-diagram/`. Căn cứ: sổ QĐ tới `QĐ-135n`, `OWNER-ANSWERS.md` (luật vẽ 6 điểm), `DOCS-SYNC-PLAN.md` §3.9. Phiên bản bộ UC: 8.3 -> **8.4** (04/12/2026, baseline BRD 4.20 / QĐ-135).

## File đã sửa / sinh lại
Sửa nguồn: `tools/uc_diagram_model.py`, `tools/uc_model.py`, `tools/uc_content/A.json`, `tools/uc_content/B.json`, `tools/uc_check.py`, `tools/test_uc_check.py` (chỉ đổi tên một check).
Sinh lại (không sửa tay): `saas-sentry-use-case-diagram.drawio`, `.drawio.png`, `use-case-catalog.md`, `use-case-specification.md`, `use-case-traceability.md`, `use-case-drawing-guide.md`, `index.md`, `use-case-function-trace.json`, `SaaS-Sentry_Use_Case_Description.docx` (bằng `uc_diagram_docx.py`, không sửa tay). `uc_build.py` cũng ghi `BE-UserStory/src/uc-trace.json`: nội dung không đổi so với HEAD (git không báo thay đổi).
Không tạo / xóa file.

## Thay đổi mô hình (hình + đặc tả)
| QĐ | Thay đổi |
| --- | --- |
| `QĐ-130` (Shadow IT, `SBF-07a`) | `UC42` đổi tên **Control Workspace Members** (Kiểm soát thành viên workspace công ty không có quyền); viết lại toàn bộ nội dung: hồ sơ `NO_ASSIGNMENT`/`UNMATCHED_IDENTITY` hệ thống tự mở, IT khác quyết, IT không tự quyết hồ sơ về mình, Super Admin xem chỉ đọc; bỏ `COLLECTOR_UNLISTED`, `ACCOUNT_COUNT`, `RE_EXECUTION`, ghi tiền, nhánh `SBF-07a`. Finance từ *primary* xuống *support* (chỉ thấy). Nhóm `OOC` đổi tên. `UC23`, `UC15`, `UC11`, `UC32` bỏ chỗ nhắc hồ sơ ngoài quy trình |
| `QĐ-121h` (chi phí nội bộ) | Bỏ oval **Record Internal Software Cost** và oval cha **Reconcile Costs** (cha chỉ còn một con); *Confirm Purchase Invoices* nối thẳng Finance. `UC32` đổi tên *Confirm Purchase Invoices* |
| `QĐ-121j`, `QĐ-122a` (tóm tắt tháng, rà soát quý) | `UC73` đổi tên **Review Quarter and Publish Report** (rà soát quý 3/6/9, Finance ký biên bản bằng mã email); bỏ chữ "bản tóm tắt hằng tháng" ở `UC56`, `UC69`, `UC85`, `UC29`, mô tả `DASH` |
| `QĐ-122b/c/d/e`, `QĐ-123a/b` (ngân sách v2) | Thêm 3 oval: **Issue Budget Version** (Finance ký ban hành OTP), **Transfer Budget Between Departments** (Finance *Chuyển* + OTP), **Propose Budget Transfer** (trưởng phòng GIVE/ASK); cả ba là con của *Manage Annual Budget*. `UC20`, `UC82`, `UC83` viết lại phần điều chỉnh/ban hành/dự phòng số tự do/trần 20 %; Người duyệt chi không còn duyệt điều chỉnh; không còn *Bổ sung/Trả lại/Giảm Trần năm* |
| `QĐ-127`, `QĐ-126h`, `QĐ-121b` | `UC11`: đổi gói GH-4 ("thay cho", tự mở thu hồi gói cũ), `K1` chỉ tháng; quyền theo vai thu gọn *(sau demo)* ở `UC11`, `UC21` |
| `QĐ-128`, `QĐ-129` (hóa đơn) | `UC91` tác vụ nộp kỳ; `UC32` Finance ký OTP, chặn kỳ trùng, `SBF-11a` thuộc PP-3 |
| `QĐ-131`, `QĐ-121a/d/i` | `UC24` nhập tệp vendor, người nhập, Members+leaderboard; `UC26` collector hằng ngày, cờ tài khoản máy; `UC28` tạm dừng nghỉ dài; `UC86`/`UC87` báo lỗi gắn máy dùng phiếu SaaS; `UC62` thu máy `PC` *(sau demo)* |
| `QĐ-121c`, `QĐ-121e`, `QĐ-132` | `UC44`/`UC47` thu gọn *(sau demo)*; `UC22`, `UC21`, `UC03` bỏ trần giữ quyền, tệp bằng chứng |
| `QĐ-134` (mobile) | Kênh `Web+Mobile` thêm cho `UC13`, `UC28`, `UC85`, `UC90` (kênh là thuộc tính, không tách UC); checker mobile cập nhật theo `QĐ-134b` |
| FDD / flow | `fdd` của mọi UC ánh xạ sang FDD mới 7 nhánh (qua `fdd-code-map-v8.json`); `main_flows` của `UC20/23/32/42/44/47/73/82` trỏ node `SBF-08`, `SBF-10`, `SBF-11`, `SBF-19` hiện hành |

Số đếm: 9 actor, 56 UC đặc tả (không đổi), 77 association, 7 extend, 1 include. Hình: **74 oval** (73 - 2 + 3), 9 actor, 90 cạnh UC, 0 lỗi hình học.

## Sơ đồ
PNG: `D:/FPT/FALL2026/Docs/Diagrams/use-case-diagram/saas-sentry-use-case-diagram.drawio.png` (đã mở xem bằng Read).
Tự kiểm 6 điểm luật vẽ: (1) dây rõ, không xuyên oval, không cắt nhau — đạt (`0 geometry problems`); (2) oval không chồng, cột căn lưới — đạt; (3) chữ ngắn, không bị cắt — đạt; (4) không ký tự lạ — đạt (chỉ `«extend»`, `«include»`, `«system»`); (5) UML chuẩn: actor, ranh giới hệ thống, generalization, include/extend — đạt; (6) đã xuất PNG và xem — đạt.
Chỗ còn kém: cột Finance có 10 oval nên một số tia dài, oval *Forecast Costs*/*Review Quarter and Publish Report* bị đẩy lệch phải do thuật toán fan; *Review Invoice Reconciliation Sheet (AI)* không còn dây trực tiếp tới Finance (chỉ qua «extend» tới *Confirm Purchase Invoices*, giống *Buy Additional Seats*) vì dây trực tiếp luôn xuyên oval — Finance vẫn là actor của `UC94` ở đặc tả.

## Checker thật
- `uc_check.py` (đầy đủ): `checks: 123  failed: 2` — hai lỗi đều là `external.*` ngoài nhóm G4: `external.build_us_check` (`BE-UserStory/user-stories-and-epics.md` STALE) và `external.us_check_refs` (49 tham chiếu node trong User Stories trỏ node đã đổi/xóa của `SBF-*` do nhóm flow). Với `--skip-external`: `checks: 120  failed: 0`.
- `uc_build.py --check`: `parity: OK`. `uc_diagram_build.py`: `0 geometry problems`.
- `test_uc_check.py` (chạy dạng script): 87 test, **1 fail** — `test_template_link_resolved_from_the_template_folder_is_caught` phụ thuộc `ERD/tools/conceptual_template.md` (nhóm ERD đang sửa), không liên quan G4.
- Trước khi sửa, baseline đã có 3 fail (drawio/PNG/traceability lệch định dạng do draw.io Electron lưu lại); nay hết.

## Việc chưa làm / còn mở
1. `UC72` giữ trạng thái `MERGED -> UC32` (đã sửa lý do thành "bỏ hẳn, QĐ-121h"); nên đổi `RETIRED` nhưng bảng disposition cũ (kiểu `merge`) buộc `MERGED` — để Owner quyết.
2. Story (`US-12-11`, `US-13-*`, `US-06-*`) chưa có Story cho đề nghị *Chuyển*, hồ sơ thành viên workspace, tác vụ nộp kỳ; không thêm UC mới vì không có Story và `BE-UserStory` ngoài nhóm. Cần nhóm BE-UserStory cập nhật rồi chạy lại `uc_build.py`, `build_us.py --write` để hai lỗi `external.*` hết.
3. `UC20` gộp ban hành OTP + *Chuyển* (hình tách thành 2 oval, `old` trỏ `UC20`); `UC82` gộp đề nghị *Chuyển*. Nếu Owner muốn UC riêng cần Story mới.
4. Super Admin xem chỉ đọc hồ sơ thành viên workspace (`QĐ-130e`) chỉ ghi ở đặc tả `UC42`, không vẽ dây (dây xuyên cả hình).
5. `use-case-specification.md`, `catalog` còn các đoạn lịch sử (bảng disposition v3–v8) nhắc Shadow IT/UC72 — giữ vì là nhãn lịch sử, không phải luật hiện hành.
6. `fdd` đang ánh xạ theo `fdd-code-map-v8.json` hiện tại của nhóm FDD; nếu nhóm FDD đổi `function-tree.json` nữa phải chạy lại `uc_build.py`.
7. Nội dung các phần `main/alternates` của UC không liệt kê hết từng QĐ nhỏ (ví dụ `QĐ-124`, `QĐ-125`, `QĐ-133` đã nằm ở UC khác theo gói); chỉ cập nhật các UC bị đổi nghĩa theo `DOCS-SYNC-PLAN.md` §3.9.
