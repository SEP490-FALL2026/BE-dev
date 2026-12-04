# Owner trả lời 16 điểm của `DECISION-INVENTORY.md` §2 (04/12/2026, chat điều phối lượt 6)

> File này **thắng** khuyến nghị trong `DECISION-INVENTORY.md` và `DOCS-SYNC-PLAN.md` ở mọi điểm dưới đây.

| Điểm | Owner chốt |
| --- | --- |
| M-1 | Đánh số **theo chủ đề `QĐ-121` → `QĐ-135`** như inventory §1; kèm bảng ánh xạ mã tạm trong BE ⟹ mã chính thức. |
| M-2 | **Giữ cảnh báo SLA cấp** (`GRANT_SLA_REMINDER`, `due_on` tác vụ — đã code #134/#137). `121g` sửa thành "giữ SLA cấp"; không ghi bỏ `QĐ-94j`. `SBF-REMAINING-v2.md` dòng #8 sai (điều phối ghi code = 0) — #8 còn lại chỉ là nhắc/thu lại lời mời chưa nhận. |
| M-3 | `QĐ-104g`, `QĐ-106f`, `QĐ-117a`, `QĐ-108c` xuống mục 5 (bị thay); `QĐ-127i` chỉ áp dữ liệu cũ (quyền nhập lúc khởi tạo không có Request). |
| M-4 | **Xóa sơ đồ `SBF-07a`**; bước đóng hồ sơ vẽ như nhánh của `SBF-08` (kiểm soát thành viên workspace); catalog ghi `SBF-07a` ngoài phạm vi 04/12. |
| M-5 | Trần 20 % tính trên **dự phòng ban đầu**, Request nhóm/phiếu nhiều mục cộng cả Request — ghi là quyết định Owner. |
| M-6 | **Giữ `KPI-1`** cho PP-3, ghi "chưa hiện thực, tính thủ công"; code thuộc nợ sau demo. |
| M-7 | **Giữ luật 03/12:** *Chuyển* ngân sách trong năm chỉ Finance quyết + ký OTP; Người duyệt chi chỉ xem/nhận thông báo. (Ngân sách năm `MF-4`: Người duyệt chi duyệt ⟹ Finance ký OTP ban hành.) Nhãn `decider_role` sai trong code ⟹ backlog sau demo. |
| M-8 | Luật: **collector cài cho nhân viên dùng công cụ AI có trong allowlist của công ty**; Tool demo hiện hỗ trợ 3 công cụ (Codex, Claude Code, agy), công ty mở rộng được — con số 3 **không** phải luật. `BM-06` và thông báo theo dõi khi giao máy giữ như cũ cho mọi máy. |
| M-9 | Tài liệu theo **logic code hiện hành** = luật 9 dạng hóa đơn của hãng (`QĐ-128h`, 03/12); `133g` chỉ còn phần "bỏ ô đơn vị xuất hóa đơn". |
| M-10 | **FDD 7 nhánh, ~25 lá**: 5 nhánh theo 5 MF (Yêu cầu & cấp quyền · Nghỉ việc & thu hồi · Điều chuyển · Ngân sách năm · Rà soát sử dụng & tối ưu) + Danh mục/thuê bao/hóa đơn + Quản trị & hỗ trợ (tài khoản, khởi tạo, báo cáo, AI). Mỗi nhánh 3–4 lá; chỉ chức năng chính quanh 5 MF và vài flow phụ. |
| M-11 | Super Admin không xếp phòng **chỉ là seed demo** (ghi runbook seed), không ra QĐ. |
| M-12 | **Xác nhận cả lô** (`124d`, `123d`, `122a`, `123b`/M-5, O-5, seat nền F-1) là quyết định Owner; `135d` là kỹ thuật, không ghi mã. |
| M-13 | **7 SM lõi**: `AccessRequest`, `ProvisioningTask`, `Application` (trạng thái danh mục — giáo viên yêu cầu), `BudgetVersion`, `OffboardingCase`, `DepartmentTransfer`, `GhostSeatRecommendation`. Bỏ `PurchaseInvoice`, `Subscription`, `BudgetReviewPeriod`. |
| M-14 | ERD có thực thể/bảng AI (`ai_invocations` = lịch sử gọi AI, `request_analyses`, `purchase_invoice_readings`); màn lịch sử AI vẫn hoãn (`QĐ-118b`). |
| M-15 | **Conceptual 24 thực thể** như `DOCS-SYNC-PLAN.md` §3.8, **không** Contract. **Logical ~35 bảng**: 29 bảng §3.8 + `contracts`, `license_keys`, `access_request_lines` (phiếu nhiều mục), `budget_review_periods`, bảng tác vụ nộp hóa đơn kỳ (tên theo lane L1a khi đã merge, nếu chưa merge thì ghi tên theo SPEC gói hóa đơn kỳ), `policies`. Gate `check-logical-erd.py` giữ 28–35. Contract có trong code (`catalog.prisma:556`, `QĐ-111t`) nhưng chỉ là bản ghi nhẹ gắn thuê bao/lô. |
| M-16 | Ghi QĐ ngay với nhãn **"sau demo"** cho phần đã chốt chi tiết (`121a`, `121c`, `121e`, `121f`); Tool T-1…T-3 (`131j`) **chưa** ghi tới khi code xong. |
