# EGM Đợt 6 — tổng hợp

## Lát G (thu hồi) — SPEC, PLAN 0.2 — 24/12/2026: CHƯA ĐẠT

Ba vai chính đã chạy ([01](01-G-main-astra-2026-12-24.md)). Bốn vai nhẹ **chưa chạy**: chờ bản 0.3, vì bản 0.2 phải viết lại nhiều.

Phiên chính đã mở mã và xác nhận năm điểm nặng:

| Mã | Lỗi của SPEC / PLAN | Kiểm trên mã |
| --- | --- | --- |
| C-01 | VD-G4 trên mã cũ ra **422** `OFFBOARDING_CASE.ASSIGNMENT_NOT_AVAILABLE`, SPEC ghi 409; coder sẽ dừng nhầm | Đúng: `offboarding.http-errors.ts` dòng 36 là `UNPROCESSABLE_ENTITY` |
| D-01 | Khóa hộp thư do hệ thống ghi **không** xét mốc chặn, nên có thể ghi ngay trong ngày làm việc cuối | Đúng: `systemMailboxLockDue` chỉ xét bốn điều kiện, không có mốc chặn |
| D-02 | Hủy hồ sơ nghỉ ngay trong ngày cuối thì bỏ qua việc rút thu hồi đã mở | Đúng: `settleBlock` chỉ gọi `withdrawRevocations` khi `inForce` |
| D-08 | Thuê bao đếm theo thành viên: sổ seat giảm theo dòng của quyền trên tác vụ, sai dòng khi tác vụ nằm ở quyền kỳ sau | Đúng: `recordMemberReduction` lấy `task.assignment.subscriptionId` |
| D-10 | `D24-23`: quyền đã hết cùng kỳ cũ thì IT **không hoàn tất được** tác vụ còn mở | Đúng: `AssignmentEndService.end` ném lỗi khi `validUntil` đã có |

**Bản 0.3 đã viết** (24/12), xử lý D-01 → D-12, C-01 → C-10, I-01 → I-11; G1d đã chốt ở `D24-39` (bản 0.4). Đọc thêm trên mã khi viết: `AssignmentCarryRepo`, `AssignmentEndService`, `RevocationCompletionService`, `OffboardingCancelTakeBack`, `renewalCarryChainsOf`, `continueInto`. Chưa chạy test nào. **Chưa EGM lại**, theo lời Owner. Việc đã nêu cho bản 0.3:

1. Viết lại G1 (hộp thư, hủy hồ sơ, dời ngày cuối) và G2 (chỉ đi qua cạnh gia hạn, dùng `renewalCarryChainsOf` của gói khẩn cấp).
2. G3: tách chuỗi được sửa khỏi chuỗi tra tiền; kiểm từng câu ghi qua trigger trên Postgres thật; hai loại thuê bao; cách ghép vào luồng hoàn tất mà không quá 8 tham số.
3. Phần 2: một công thức ngày mang sang cho cả ba nơi. Phần 3: đường hoàn tất tác vụ trên quyền đã hết; bảng lệnh được thử lại.
4. Viết trên `dev` **sau khi** gói khẩn cấp vào: ba tệp chính của G2, G3 bị gói đó viết lại, và nhánh đã lên `baef82c1a`.
