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

## Luật vẽ sơ đồ (Owner 04/12 — áp mọi sơ đồ giai đoạn 4, reviewer kiểm từng điểm)

1. Dây (cạnh/mũi tên) rõ ràng: không cắt ngang khối, hạn chế giao nhau, đi theo đường gấp khúc gọn, nhãn dây không đè lên dây/khối khác.
2. Khối không chồng lên nhau, không chồng lên nhãn; khoảng cách đều, căn lưới.
3. Chữ nghĩa rõ ràng, ngắn, đúng thuật ngữ nghiệp vụ hiện hành; không chữ bị cắt/tràn khỏi khối.
4. Không chèn ký tự lạ (emoji, ký hiệu trang trí, mã escape, `&#…;`, ký tự điều khiển, dấu ⟹ thay mũi tên thật…).
5. Vẽ **đúng chuẩn loại sơ đồ** đang vẽ (UML activity có swimlane/nút đầu-cuối/rẽ nhánh có guard; UML state machine có trạng thái đầu/cuối, nhãn `sự kiện [điều kiện] / hành động`; use case UML có actor, ranh giới hệ thống, include/extend đúng; ERD Conceptual/Logical đúng ký pháp quan hệ và bội số; FDD dạng cây phân rã; context diagram một khối hệ thống + thực thể ngoài + luồng dữ liệu có nhãn).
6. Mỗi sơ đồ xuất PNG và **mở xem ảnh** để kiểm 1–5 trước khi báo xong (không chỉ đọc XML).

## Điểm giai đoạn 2 (Owner 04/12)

- **R-1:** quyền theo vai **thu gọn**, không bỏ hẳn — Super Admin/Người duyệt chi vẫn không gửi Request; IT ghi thẳng quyền theo vai từ kho sẵn có (căn cứ theo vai + audit), bỏ cửa mua seat theo vai và giữ 5 ngày khi thôi vai. `QĐ-121b` *(sau demo)*. Thay M-3 phần "người giữ vai xin qua Request".
- **R-4:** giữ "sửa ngày vào đã qua không tính lại chi phí/quyền" — vào `QĐ-121c`.

## Điểm giai đoạn 3 (Owner 04/12)

- **OQ-36:** **GH-4 thắng** — phiếu nhiều mục có hai gói trả phí `K1`/`K2` cùng ứng dụng cho cùng người thụ hưởng ⟹ chặn; ngoại lệ thật thì IT tách ứng dụng. Sửa `QĐ-116az`(1), `QĐ-126b`.
- **OQ-37:** collector **gửi hằng ngày** (Tool demo 17:00), mỗi lô ≤ 7 ngày, gửi lại khi mất mạng; máy chủ giữ bản dựng sau cùng mỗi ngày. Sửa `QĐ-101a`.
- **OQ-38:** AI điền sẵn toàn bộ thuế in vào **không khấu trừ** và tô kiểm; người nộp/Finance **sửa được** sang *khấu trừ* theo chứng từ. `QĐ-60a` và `QĐ-128a` khớp nhau theo câu này.
- **Phần dưới Trần chưa phân bổ:** giữ như code — không dùng trong năm (không *Bổ sung*); phòng thiếu thì đề nghị *Chuyển* (`ASK`) từ phòng khác.

## Điểm giai đoạn 4 (Owner 04/12)

- **State machine:** không có mẫu của trường ⟹ vẽ **UML state machine chuẩn** (trạng thái đầu/cuối, nhãn `sự kiện [điều kiện] / hành động`, có nhánh exception), draw.io + PNG, theo phản hồi giáo viên `Requiments/REVIEW 2/review 2.txt` dòng 29-35.
- **Ngôn ngữ trên hình:** giữ quy ước bộ hiện tại (tên chức năng/hoạt động động từ + đối tượng tiếng Anh theo `QĐ-105d`; mô tả tiếng Việt ở file `.md` kèm).

## Điểm còn mở của giai đoạn 3c (Owner 04/12)

- **Cắt ngân sách giữa năm:** ngoài phạm vi, ghi giới hạn — Trần năm khóa cả năm; cắt giữa năm xử lý ngoài hệ thống hoặc bằng *Chuyển* giữa phòng; Trần mới áp từ phiên bản năm sau. Không code. (Ghi vào sổ/BRD ở lượt audit cuối.)
- **Request mới cho gói `K1` năm có sẵn:** seed mới **không** tạo gói `K1` năm; chặn Request mới cho gói `K1` năm ⟹ nợ sau demo (backlog).

## Điểm giai đoạn 4–5 (Owner 04/12)

- **US-15-06** (AI diễn giải báo cáo chi phí): **giữ, `DEFERRED` sau demo** (code AI hiện chỉ 3 tính năng).
- **MF-1 L1 in A3 chữ nhỏ:** báo cáo/slide dùng **L0**; L1 để phụ lục, xem file hoặc in A2 — không vẽ lại.
- **ERD Logical:** **giữ 1 trang** (chấp nhận hình dày).
