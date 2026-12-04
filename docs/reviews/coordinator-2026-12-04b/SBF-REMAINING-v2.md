# Flow phụ chưa code — bản chốt 04/12/2026 (thay `../coordinator-2026-12-03/SBF-REMAINING.md`)

> Kiểm trên `origin/dev` = `a179d5670` (04/12) bằng `git grep`; quyết định Owner 04/12 (AskUserQuestion, chat điều phối lượt 6). Không chạy test.
> Phạm vi: chỉ việc **chưa code**. Tìm code chết/thừa và gỡ flow/logic đã bỏ ⟹ **Prompt 4+6** (sau demo), không làm ở đây.

## 1. Bảng chốt

| # | Việc | Code `origin/dev` | Quyết định | Còn làm (sau demo) |
| --- | --- | --- | --- | --- |
| E | Bằng chứng IT phải có tệp | có (#157) | xong | — |
| 10 | `SBF-02` tạm dừng khuyến nghị khi nghỉ dài | 0 | đang làm (TV-C) | — |
| 11a | `SBF-01` bước 5 checklist đọc usage thật | 0 | đang làm (TV-B) | — |
| 7 (MF-5) | Hạn thu hồi + nhắc quá hạn nguồn `GHOST_SEAT` | 0 | đang làm (TV-C) | — |
| 5, 6, O-1, O-3 | Ô số tài khoản ở hãng, `RE_EXECUTION`, connector, `SBF-07a` | 0 | **bỏ** (bỏ Shadow IT, DECISIONS 04/12) | gỡ code `SBF-07a` ở Prompt 4+6 |
| 1 | Quyền theo vai `ROLE_RIGHT` (IT cấp thẳng không Request, tự mua seat, giữ 5 ngày LV) | luồng cấp 0; chỉ có mã chặn `ROLE_RIGHT` ở đổi gói (`requests/plan-switch/plan-switch-facts.service.ts:250,270`) | **thu gọn** (Owner sửa 04/12, R-1: Super Admin/Người duyệt chi không gửi được Request nên không bỏ hẳn được) — IT ghi thẳng quyền theo vai cho Super Admin/Người duyệt chi, căn cứ "theo vai" + audit, chỉ lấy từ kho sẵn có; bỏ tự mua seat và giữ 5 ngày (thôi vai ⟹ thu hồi thường) — `QĐ-121b` | code luồng ghi quyền, cỡ M |
| 2 | `SBF-10` xuất/sửa dữ liệu cá nhân | 0 route | **thu gọn** — nhân viên tải file dữ liệu của mình ngay (đồng bộ) + gửi yêu cầu sửa dạng phiếu cho Super Admin xử lý tay; bỏ link kiểm soát, định tuyến 4 điểm `QĐ-116r`, việc đổi email cho IT | SPEC + code, cỡ M |
| 3 | `SBF-09` báo lỗi phần mềm gắn máy (`/me/device-software/{id}/issues`) | 0 | **bỏ** — dùng phiếu báo lỗi SaaS hiện có, ghi mã máy trong mô tả | — |
| 4 | Máy `PC` khi điều chuyển sinh việc thu máy | 0 (`device_return_tasks.offboarding_case_id` NOT NULL) | **giữ như 03/12** (`coordinator-2026-12-03b/DECISIONS.md:44-51`): chỉ `PC`; sinh ở ngày hiệu lực; IT phụ trách phòng cũ; hạn 1 ngày LV, quá hạn cảnh báo; quyền gắn máy về kho cùng máy; kết quả _Đã nhận_/_Không thu được_, không chặn đóng điều chuyển. **QĐ-121** sửa `QĐ-115x` | migration nguồn điều chuyển + code, cỡ S–M |
| 7 (chung) | `QĐ-116q` hạn thu hồi thường + nhắc quá hạn cho nguồn hết hạn / hoàn trả / điều chuyển; trần giữ quyền 10 ngày LV khi Request tiếp tục chờ | 0 | **giữ hạn + nhắc** (mở rộng job/tham số `REVOCATION_DUE_WORKING_DAYS` của TV-C cho 3 nguồn); **bỏ trần 10 ngày** | cỡ S |
| 8 | `SBF-17` lời mời chưa nhận (nhắc 3 ngày, thu lại + đóng thất bại 14 ngày) + cảnh báo SLA cấp 2 ngày LV (`QĐ-94j`) | tham số `INVITATION_REMINDER_DAYS`/`INVITATION_WITHDRAW_DAYS` có, không job đọc; **SLA cấp đã code** (`GRANT_SLA_REMINDER`, #134/#137 — bản đầu ghi sai "0") | **giữ lời mời**; **giữ cảnh báo SLA cấp đã code** (Owner sửa 04/12, M-2) | job, cỡ S–M |
| 9 | `SBF-11` Finance ghi chi phí phần mềm nội bộ (`QĐ-49g`) | 0 | **bỏ** — phần mềm nội bộ chỉ quản lý danh mục + quyền, không tính chi phí; thực chi chỉ gồm mua ngoài | — |
| 11b | Cột cờ _tài khoản máy_ trong file nhập hiện trạng ghế (`QĐ-116z`) | 0 (cố ý, `seat-baseline-rows.policy.ts:125-132`) | **bỏ cột**; **giữ cờ** tài khoản máy (`QĐ-110m`) — IT bật tay từng ghế sau khi nhập, mỗi lần báo Super Admin (TV-B) | — |
| O-2 | Bản tóm tắt hằng tháng cho Người duyệt chi (`FR-5.14`) | 0 (chỉ cảnh báo license vào hộp thư) | **bỏ khỏi BRD** — xem dashboard/đèn ngân sách có sẵn | — |

## 2. Gói flow phụ sau demo (còn lại)

| Việc | Cỡ |
| --- | --- |
| #1 quyền theo vai thu gọn | M |
| #2 `SBF-10` thu gọn | M |
| #4 thu máy `PC` khi điều chuyển (QĐ-121) | S–M |
| #7 phần chung — hạn + nhắc cho 3 nguồn | S |
| #8 lời mời chưa nhận | S–M |

Trước: 11 việc + 3 điểm mở (2 L · 4 M · 3 S–M · 2 S). Sau: **5 việc** (2 M · 2 S–M · 1 S).

## 3. Tài liệu phải sửa (đi cùng lượt đồng bộ QĐ-121+)

- QĐ mới: bỏ quyền theo vai cấp thẳng (`QĐ-104g`, `QĐ-106f`, `QĐ-117a`), thu gọn `SBF-10` (`QĐ-116r`, `QĐ-114c` phần liên quan), bỏ báo lỗi phần mềm gắn máy (`QĐ-116p` phần `SBF-09`),
  `QĐ-121` thu máy `PC` khi điều chuyển (sửa `QĐ-115x`), `QĐ-116q` bỏ trần 10 ngày, `QĐ-94j` bỏ cảnh báo SLA cấp, bỏ chi phí nội bộ (`QĐ-49g`), bỏ `QĐ-116z`, bỏ bản tóm tắt tháng (`FR-5.14` phần tóm tắt).
- BRD (FR liên quan), Định nghĩa phạm vi, User Stories, sơ đồ `SBF-02`, `SBF-03`, `SBF-09`, `SBF-10`, `SBF-11`, `SBF-17`, `SBF-18`, `SBF-20`, `MF-1` (quyền theo vai), `MF-3` (thu máy PC), ERD nếu có bảng/cột bị bỏ.
