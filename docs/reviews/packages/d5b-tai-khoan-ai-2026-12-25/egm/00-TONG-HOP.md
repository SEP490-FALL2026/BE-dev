# EGM SPEC-5B — tổng hợp

| Lượt | Vai | Model | Bản SPEC | Báo cáo | Kết quả |
| --- | --- | --- | --- | --- | --- |
| 1 | design, codebase-details, implementation-readiness | Codex `gpt-6.3-astra` high | 0.1 | [01](01-main-3-roles-0.1-codex-astra-2026-12-25.md) | 47 điểm: 12 Critical, 33 Required, 2 Optional. Đã xử lý trong 0.2 |
| 2 | zoom-out, inventive-catalyst, comprehension, structural + style | Codex `gpt-6.2-sol` high | 0.2 | [02](02-light-4-roles-0.2-codex-sol-2026-12-25.md) | 23 điểm: 4 Critical, 15 Required, 3 Optional, 1 Nit. Đã xử lý trong 0.3 |

## Xử lý lượt 1

Cột _Kiểm_: **mã** = phiên chính đã đọc đúng chỗ đó trên `origin/dev` hoặc Tool `52abe45`; **lý lẽ** = suy ra từ phép tính hay từ chính SPEC.

| Mã | Kiểm | Xử lý ở 0.2 |
| --- | --- | --- |
| D-01, IR-04 | lý lẽ | Lưu phần chưa gắn tài khoản theo **từng lần gửi**, giữ mức lớn nhất (§4). VD-8b, 8c |
| D-02, D-07, IR-02 | mã | Xét chủ tài khoản trước, email công việc sau; nhiều chủ thì tính cho mọi chủ; khoảng `[validFrom, validUntil)`; tài khoản máy không tính cho ai. VD-5b → 5d, 6, 6b |
| D-03 | mã | Bỏ ca IT sửa tài khoản đã cấp: trigger `license_assignment_reject_change` cấm. Không mở nghiệp vụ sửa hồi tố |
| D-04, CB-04, IR-03 | mã | Trạng thái và cờ đọc trong một câu SQL; khóa đăng ký khi nhận lô. VD-11b, 11c |
| D-05 | mã | Xử như 409: chỉ dựng lại khi phiên mới `ACTIVE`, chung một lần dựng lại. VD-35, 35b |
| D-06, IR-11 | mã | `ref` gồm mã người dùng và workspace. VD-31b |
| D-08 | lý lẽ | Hai email khác nhau ⟹ bỏ email, coi là không rõ. VD-7b |
| D-09, IR-08 | mã | Sự kiện theo cặp (ứng dụng, người), một lần mỗi lô. VD-14c, 14d |
| D-10 | mã | Bớt ngày dùng không mở lại đề nghị đã đóng, lượt quét tuần lo (§1 khoản 8) |
| D-11, IR-09 | lý lẽ | Ngày `COLLEAGUE` không vào `otherAccountDates`. VD-5, 16 |
| D-12 | — | Owner chốt `D25-14` |
| D-13, IR-14 | mã | §7 Tương thích. VD-4, 8c, 18, 30 |
| CB-01 | mã | Hàm đọc mới ở `LicensingUsageApi` |
| CB-02, IR-07 | mã | Đọc thêm dòng theo email của người đang xét. VD-14 |
| CB-03 | mã | Giữ dòng có giải thích dù `appeared = false` |
| CB-05 | mã | Chỉ ghi theo `verdict.rows`. VD-17 |
| CB-06, IR-05 | mã | `ACCEPTED` xét cả phần tài khoản; câu gộp ngày giữ nguyên. VD-7, 8, 8d, 8e |
| CB-07 | mã | Rollback như 409, không ghi `intake_rejections` |
| CB-08, IR-10 | mã | Hợp đồng GET ở §3, bảng quyền xem ở §1. VD-12, 13 |
| CB-09 | mã | Owner chốt `D25-15` |
| CB-10, CB-11 | mã, trừ `confidence.policy.ts` | §5 |
| CB-12 | mã | Câu trong fixture đúng là hứa không gửi email; §2 và §10 bắt sửa cùng lúc bật cờ |
| CB-13 | mã | `NV-FIN1`, `SV-LT-009` là ứng viên; `dayValue` đang ép `NOT_OBSERVABLE`. Chưa chạy thử |
| CB-14 | — | §10 |
| CB-15 | mã | Checkpoint nhớ `ref` còn thiếu email. VD-36 |
| CB-16, IR-12 | mã | Sổ Claude thêm khóa ghép cùng cách băm với log. VD-32, 32b |
| CB-17 | mã | §6, dòng Codex và Antigravity. VD-34 |
| CB-18 | lý lẽ | §6 Hiển thị. VD-39 |
| CB-19 | mã | Cam kết 6 tháng chỉ cho DB đang chạy và dữ liệu tại máy; bản sao lưu theo chính sách riêng |
| CB-20 | — | Không đổi KPI-5 |
| IR-01 | mã | Tách VD-2a → 2d |
| IR-06 | — | VD-9 thêm mức HTTP |
| IR-13 | lý lẽ | HTML hiện phần đã đưa vào request; VD-40 so JSON trên đăng ký mới |

## Xử lý lượt 2

| Mã | Xử lý ở 0.3 |
| --- | --- |
| ZO-1 | Bước 0 tách ra làm ngay, không chờ T3 |
| ZO-2 | Chốt một cảnh demo: `NV-FIN1`, `G4` bậc `REVIEW`, 75 ngày (§10). Suy từ mã và số liệu mẫu, chưa chạy |
| ZO-3 | Nhận: bảng con bỏ cột tổ chức |
| ZO-4 | Không nhận: phần SQL ở §4 giữ trong SPEC vì đó là chỗ dễ làm sai mức bao phủ, có VD-8e canh |
| IC-1 | Nhận phần nói rõ: các số không cam kết cộng lại bằng tổng (§3). Không nhận phương án "một lần quan sát": phải chọn bản nào là đúng, trái phép giữ mức lớn nhất của `QĐ-148a` |
| IC-2 | **Đúng, VD-14 cũ tự mâu thuẫn.** Sửa VD-14, thêm VD-14e |
| IC-3 | Một hàm chung trả nhóm và người được tính; thêm VD-5e, sửa VD-5d |
| IC-4 | Định nghĩa lại `otherAccountDates`, đổi câu hiển thị; VD-16c |
| IC-5 | Không thêm lần hỏi máy chủ trước mỗi lô: giữ mức tin 15 phút của 5A (P18), máy chủ vẫn từ chối và không lưu. VD-35b viết lại cho đúng khả năng của Tool |
| IC-6 | `ref` chỉ hết chờ khi đúng `ref` đó được nhận kèm email; VD-36b. Không làm API bổ sung riêng |
| IC-7 | Lưu và trả email đã chuẩn hóa; VD-7c |
| CO-1 → CO-7 | §0 Thuật ngữ, bảng chuyển phiên bản thông báo, khuôn dữ liệu đầy đủ, bối cảnh chung có ngày cụ thể, bảng đầu vào của `ref`, bảng nội dung HTML |
| ST-1 → ST-5 | Tách VD-8b và VD-8f, thêm ca cho MUT thiếu chỗ đỏ, JSON mẫu chạy được, chú giải mức test |
| Kiểm lại lượt 1 | Phần còn hở đã vào các mục trên; thêm VD-17b (rollback khi lỗi dòng con), VD-18b, VD-11d, dòng quay lui ở §7 |
