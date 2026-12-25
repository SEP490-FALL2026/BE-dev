# EGM Đợt 6 — tổng hợp

## Lát G — SPEC, PLAN 0.5 — 25/12/2026: CHƯA ĐẠT ⟹ bản 0.6

Ba vai chính, Codex `gpt-6.3-astra` high ([02](02-G-main-0.5-codex-astra-2026-12-25.md)): 32 phát hiện (12 Critical, 19 Required, 1 Nit). Phiên chính mở mã, nhận 31; **D-05 nhận một phần**.

| Điểm | Kiểm trên mã | Xử lý ở 0.6 |
| --- | --- | --- |
| D-01 | Đúng. `listAdjustmentSubjectIds` lọc `FIXED`, `pointOf` trả `MEMBER_COUNTED` ⟹ thuê bao theo thành viên không bao giờ có quyền mang sang sớm | Bỏ nhánh `MEMBERS` của G3, VD-G5i thành ca hồi quy |
| D-02 | Đúng. Trigger cấm hủy quyền đã có `valid_until` | Quyền như vậy ở lại kỳ cũ như nay; ca 8 của VD-G7c |
| D-03 | Đúng. Hai lượt nhắc dùng hai tiêu chí | Hỏi `personnel` qua điểm mở rộng; ba luật xét theo thứ tự |
| D-04 | Đúng. Quyền kết thúc do đổi gói cũng lọt | Bốn điều kiện, VD-G8f |
| D-05 | Một phần. Kỳ cũ đóng bằng `closed_on`, không ghi bút toán giảm, và `takeBack` đã chạy như vậy khi hủy cấp ⟹ ca thường an toàn. Rủi ro chỉ khi có bút toán sau ngày hết | VD-G5f thêm hai ca trên đúng dòng vừa mở lại; bị từ chối ⟹ GAP |
| D-06 | Đúng. `A` và `S` đang bị đếm thành hai quyền chưa thu xong | Một chuỗi là một quyền, một điều kiện SQL chung |
| D-07, C-07, I-05 | Đúng. Hôm nay không có thông báo nào nói mở lại tài khoản công ty | Mã thông báo mới, VD-G3c |
| D-08 | Đúng | Quyền bắt đầu từ ngày đầu kỳ kế mà đang thu hồi ⟹ chặn tự gia hạn như nay |
| C-01, C-02 | Đúng. `recordAccessCut` dùng chung tham số; `takeBack` trả `true` cả khi không mở lại được | Đường riêng cho cắt truy cập; đọc lại sau mỗi `takeBack` |
| C-03 | Đúng. Lỗi hiện có không mang mã nào và nằm trong `catalog` | Hỏi `findLive` trước khi chèn, lỗi công khai mới |
| I-04 | Đúng. Ba kỳ vọng của gói khẩn cấp trái `D24-22` | Bảng _kỳ vọng cũ bị thay_ |
| Còn lại | Đúng | Sửa theo đề xuất |

**Bốn vai nhẹ trên 0.6**, Codex `gpt-6.2-sol` high ([03](03-G-light-0.6-codex-sol-2026-12-25.md)): 3 Critical, 10 Required, 1 Nit ⟹ bản 0.7.

| Điểm | Kiểm trên mã | Xử lý |
| --- | --- | --- |
| Z-01 Critical | **Không nhận mức.** Quyền đã hết, không ai nối tiếp, IT xác nhận đã gỡ: trả tiền từ ngày hết là đúng, dù quyền hết vì lý do gì. Nhưng điều kiện _nối tiếp_ thiếu đường đổi gói tại chỗ | Thêm `switch_source_assignment_id`, VD-G8f (e) |
| Z-02 Critical | Đúng. `pageLate` chỉ lấy hồ sơ đã quá hạn | Hỏi _hôm nay hồ sơ có nhắc không_, VD-G6d |
| V-01 Critical | Đúng | Chỉ bỏ lại quyền **không** có tác vụ loại khác, VD-G8d ca hai |
| V-02 | Đúng, cực hiếm: hai người cùng lúc gia hạn hai thuê bao trùng nhau hai gói | Không thêm khóa: 503 rồi gọi lại ra 409; VD-G7e ghi rõ |
| H-02 | Nhận, trừ `FAILED`: tác vụ lỗi là việc còn dở, vẫn tính là đã bắt đầu | Bộ trạng thái ghi rõ ở G1d |
| Còn lại | Đúng | Sửa theo đề xuất |

**Readiness trên 0.7**, Codex `gpt-6.2-sol` high ([04](04-G-ready-0.7-codex-sol-2026-12-25.md)): 2 Critical, 9 Required ⟹ bản 0.8.

| Điểm | Kiểm trên mã | Xử lý |
| --- | --- | --- |
| R-1 Critical | Ca ba của VD-G5f bị Postgres từ chối là đúng, nhưng **dữ kiện đó không thể tồn tại**: dòng còn mở thì trigger sức chứa của sổ từ chối giảm seat, dòng đã đóng thì `seat_changes_effective_on_in_service` từ chối | Bỏ ca ba, ghi lý do. `takeBack` giữ nguyên |
| R-2 Critical | Nửa đầu đúng: tác vụ thu hồi đã rút hết lý do lọt qua hai cờ mới. Nửa sau không nhận: quyền bị `carriedPast` loại thì nằm lại kỳ cũ như hiện nay | Giữ `hasOpenTask` làm phép chặn, VD-G8d ca ba |
| R-3 → R-8, R-10, R-11 | Đúng, phần lớn là dữ kiện VD chưa đủ để dựng | Sửa dữ kiện, danh sách test cũ, cách dựng vòng chờ |
| R-9 | Đúng: K1 báo muộn một ngày | `PLAIN` giữ công thức cũ |

**Lát G xong phần soát tài liệu.** Các chỗ sửa ở 0.8 chỉ có phiên chính đọc. Soát lại tên hàm trên `dev` sau khi máy chủ 5B vào.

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
