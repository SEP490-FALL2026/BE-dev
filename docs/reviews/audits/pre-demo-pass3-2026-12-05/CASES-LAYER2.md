# Ca lớp 2 — chưa có dấu vết test trong ma trận 03/12: 100 % HAPPY + EXC P1/P2 (sinh bằng script từ `case-matrix-2026-12-03`, 05–06/12/2026)

Chỉ đọc bảng ca chính (9 cột); bảng errata trùng ID không tính. Kết quả đúng + nguồn: đọc dòng cùng ID trong ma trận; quyết định sau 03/12 thắng ma trận.
Ca ghi `chờ Q-n` (MF5 TV2) đã được trả lời trong gói tool-vendor (#172, `packages/tool-vendor-2026-12-02/`) — đọc SPEC đó trước khi kết luận.


## Đợt A1 (26 ca) — luồng: MF1, MF4, SBF03, SBF03A, SBF07A

| ID | Loại | Ưu tiên | Mô tả |
| --- | --- | --- | --- |
| `MF1-H-002` | HAPPY | P1 | Xem trước chi phí trước khi gửi |
| `MF1-H-020` | HAPPY | P2 | Vượt số cơ sở — Request một bước |
| `MF1-H-024` | HAPPY | P3 | Người duyệt chi chọn nhiều mục Request một bước cùng phiếu, một checklist |
| `MF1-H-026` | HAPPY | P3 | Lần mua gói năm đầu / Request `K2` thuê bao cam kết 12 tháng lúc kho hết |
| `MF1-H-042` | HAPPY | P2 | Người giữ `chatgpt-plus` gửi `chatgpt-team` khai `switchFromAssignmentId` |
| `MF1-H-043` | HAPPY | P2 | Request đổi gói được duyệt và cấp xong |
| `MF1-H-050` | HAPPY | P3 | [R] Người duyệt chi chọn nhiều mục của lô, _Từ chối_ hàng loạt với một lý do chung |
| `MF1-E-018` | EXC | P2 | Phiếu của trưởng phòng có một mục bị chặn ngân sách khi gửi |
| `MF1-E-026` | EXC | P2 | Request chưa có giá (`pricing MISSING`) hoặc phần mềm nội bộ (`NOT_APPLICABLE`) ở preview / đánh giá / màn duy |
| `MF1-E-048` | EXC | P2 | Phòng có seat đang gán không có Request (seat nền) |
| `MF1-E-059` | EXC | P2 | Checklist duyệt lô có mục _Không_ |
| `MF1-E-071` | EXC | P2 | Tác vụ cấp hoàn tất ở tháng khác tháng duyệt / _Dùng lâu dài_ |
| `MF1-E-097` | EXC | P2 | Giữ `chatgpt-plus`, gửi `chatgpt-team` không khai thay |
| `MF1-E-101` | EXC | P2 | Request đổi gói bị rút / từ chối / cấp thất bại |
| `MF1-E-119` | EXC | P2 | [R] Người thụ hưởng đang giữ ứng dụng cùng nhóm chức năng với gói đang xin |
| `MF1-E-121` | EXC | P2 | [R] Lô có một mục bị chặn (vd. báo giá hết hạn), các mục khác trong số cơ sở |
| `MF1-E-125` | EXC | P2 | [R] Người duyệt chi _Từ chối_ không nhập lý do |
| `MF1-E-127` | EXC | P2 | [R] Ngân sách / cam kết của phòng đổi sau khi Người duyệt chi đã quyết |
| `MF4-H-003` | HAPPY | P1 | Hệ thống dựng số liệu nền năm đích |
| `MF4-H-013` | HAPPY | P1 | Người duyệt chi _Trả về sửa_ kèm lý do |
| `SBF03-H-003` | HAPPY | P2 | Người giữ gửi Request tiếp tục trong cửa sổ, đúng quyền + gói, Thời gian dùng hợp lệ |
| `SBF03-H-007` | HAPPY | P2 | `K2`: quyền cũ hết 15/03 đã tính tháng 3, Request tiếp tục 3 tháng từ 16/03 |
| `SBF03-E-007` | EXC | P2 | Request tiếp tục bị từ chối / rút / chỉ là nháp / không có |
| `SBF03A-E-009` | EXC | P1 | Hoàn tất thu hồi không có tệp (chỉ chữ) |
| `SBF07A-H-002` | HAPPY | P3 | NCC chưa duyệt |
| `SBF07A-H-007` | HAPPY | P3 | Người dùng đã gửi Request cấp mới qua `MF-1` và được duyệt |

## Đợt A2 (27 ca) — luồng: SBF11, SBF11A, SBF15, SBF17, SBF19, SBF20

| ID | Loại | Ưu tiên | Mô tả |
| --- | --- | --- | --- |
| `SBF11-H-002` | HAPPY | P2 | Seat _Trống_, lô `DEVICE_KEY`, khóa thay thế, hóa đơn kho lệch |
| `SBF11-H-005` | HAPPY | P1 | Finance lập điều chỉnh (_Bổ sung / Chuyển / Trả lại / Giảm Trần năm_) khi kỳ đã khóa, Người duyệt chi duyệt |
| `SBF11-H-006` | HAPPY | P2 | Người duyệt chi từ chối điều chỉnh |
| `SBF11-H-009` | HAPPY | P3 | Finance ghi khoản chi phí phần mềm nội bộ của tháng |
| `SBF11-H-010` | HAPPY | P3 | Phòng đổi sang Cost Center mới giữa năm |
| `SBF11A-H-002` | HAPPY | P3 | Hóa đơn `K2` có tiền hàng chưa thuế lệch số kỳ vọng > 5 % |
| `SBF11A-H-003` | HAPPY | P3 | Nguyên nhân: mua đã duyệt chưa ghi thuê bao |
| `SBF11A-H-004` | HAPPY | P3 | Nguyên nhân: NCC tính sai |
| `SBF11A-H-005` | HAPPY | P3 | Nguyên nhân nghi tài khoản ngoài quy trình |
| `SBF15-H-006` | HAPPY | P3 | IT kết luận kiểu cấp khác số tháng người xin nhập |
| `SBF17-H-006` | HAPPY | P3 | Hoàn tất để trống định danh tài khoản |
| `SBF17-E-001` | EXC | P1 | Hoàn tất thiếu tệp (vắng hoặc `[]`) |
| `SBF17-E-002` | EXC | P2 | Chỉ chữ, không tệp (FE cũ) |
| `SBF17-E-003` | EXC | P2 | Có tệp, không chữ |
| `SBF17-E-013` | EXC | P2 | Đóng Request/dòng khi người nghỉ/chuyển, có tác vụ cấp cần hủy, không tệp; hoặc không có tác vụ mà gửi tệp |
| `SBF19-H-004` | HAPPY | P1 | IT tải PDF/ảnh hóa đơn đúng dạng chuẩn |
| `SBF19-H-005` | HAPPY | P1 | Hóa đơn USD, có tỷ giá VCB trong 7 ngày trước ngày hóa đơn |
| `SBF19-H-006` | HAPPY | P2 | AI đọc được thuế trên hóa đơn |
| `SBF19-H-008` | HAPPY | P1 | Finance bấm _Ký_, nhận mã 6 số qua email công ty (SMTP thật), tick câu cam kết, nhập mã |
| `SBF19-H-011` | HAPPY | P2 | Hóa đơn `SUBMITTED` quá 5 ngày làm việc (không đếm ngày nộp) |
| `SBF19-E-007` | EXC | P2 | Ký không tick câu cam kết / thiếu mã |
| `SBF19-E-008` | EXC | P2 | Nhập mã sai |
| `SBF19-E-009` | EXC | P2 | Mã hết hạn 10 phút / đã bị thay (gửi lại, hai tab) / đã dùng / của người khác |
| `SBF19-E-015` | EXC | P2 | Người nhận thư ngoài `MAIL_ALLOWED_RECIPIENTS` (vd. `@saoviet.example`) / SMTP lỗi |
| `SBF19-E-016` | EXC | P2 | Không có tỷ giá trong 7 ngày trước ngày hóa đơn |
| `SBF20-H-014` | HAPPY | P3 | Ghi quyền theo vai khi kho `K2` hết |
| `SBF20-E-017` | EXC | P2 | Kết quả `VENDOR_REFUSED`/`DIFFERENT` hoặc ghế trên nhu cầu vì tối thiểu của hãng, không có tệp |

## Đợt B1 (27 ca) — luồng: MF2, MF3

| ID | Loại | Ưu tiên | Mô tả |
| --- | --- | --- | --- |
| `MF2-H-015` | HAPPY | P1 | Hoàn tất thu hồi `K2`/`K4` + ≥ 1 tệp |
| `MF2-H-022` | HAPPY | P2 | [R] SA mở danh sách _đang bàn giao, đã qua ngày cuối — chờ chuyển đã nghỉ việc_ |
| `MF2-H-023` | HAPPY | P2 | [R] Đổi ngày cuối của trưởng phòng đã có kế nhiệm chưa hiệu lực; hoặc hủy nghỉ việc đó |
| `MF2-H-024` | HAPPY | P3 | [R] Mốc chặn tới khi tác vụ cấp còn _chờ chấp nhận_; IT đối chiếu thấy tài khoản đã là thành viên |
| `MF2-H-025` | HAPPY | P2 | [R] Người nghỉ đang giữ vai Finance hoặc Người duyệt chi, chưa có người thay |
| `MF2-H-026` | HAPPY | P3 | [R] Người nghỉ giữ quyền `K5` (phần mềm nội bộ) |
| `MF2-H-027` | HAPPY | P3 | [R] IT thu hồi hàng loạt các `G2` của người nghỉ, gõ đúng số lượng, một lý do chung |
| `MF2-H-028` | HAPPY | P2 | [R] Người nghỉ giữ quyền có thời hạn còn ≤ 1 tháng |
| `MF2-H-029` | HAPPY | P3 | [R] Kế nhiệm được chỉ định đang là người thụ hưởng của Request trả phí còn mở |
| `MF2-E-023` | EXC | P1 | Ghi (1a)/(1b)/hoàn tất thu hồi **không tệp** (vắng hoặc `[]`, kể cả gửi chỉ chữ) |
| `MF2-E-034` | EXC | P2 | [R] Để trống ngày làm việc cuối mà không chọn _chặn ngay_ |
| `MF2-E-035` | EXC | P2 | [R] Đổi ngày cuối khi hôm nay đã qua ngày cuối hiện tại; hoặc ngày mới < max(hôm nay, ngày vào) |
| `MF2-E-036` | EXC | P2 | [R] Có `G2` của người nghỉ nhưng IT không thao tác |
| `MF2-E-038` | EXC | P2 | [R] IT không phụ trách phòng người nghỉ, không được chỉ định, ghi kết quả việc thu máy |
| `MF2-E-042` | EXC | P2 | [R] Checklist `K1` biến thể nghỉ việc: tick bước (6) khóa hộp thư trước bước (3) đăng xuất mọi phiên |
| `MF3-H-013` | HAPPY | P2 | IT phụ trách phòng mới thu hồi: `K1` chỉ tắt gia hạn + tệp; `K2` gỡ workspace; `K4` ghi cách xử lý khóa |
| `MF3-H-017` | HAPPY | P3 | [R] Người chuyển là trưởng phòng của phòng mới, xin lại phần mềm trả phí |
| `MF3-H-018` | HAPPY | P2 | [R] Xin lại đúng nguồn quyền `K4` (cùng gói) trong ân hạn, được duyệt |
| `MF3-H-019` | HAPPY | P3 | [R] Xin lại đúng nguồn `K1` tháng; hoặc không xin lại / bị từ chối `K1` năm |
| `MF3-H-020` | HAPPY | P3 | [R] Request của người chuyển đang ở bước duyệt chi hoặc bước IT khi điều chuyển hiệu lực |
| `MF3-H-021` | HAPPY | P3 | [R] Hủy điều chuyển chưa hiệu lực của trưởng phòng đã có kế nhiệm chưa hiệu lực |
| `MF3-H-022` | HAPPY | P3 | [R] Người chuyển có máy đã đăng ký thu thập |
| `MF3-E-028` | EXC | P1 | Hoàn tất thu hồi quyền cũ không tệp |
| `MF3-E-030` | EXC | P2 | [R] Quyền cũ có thời hạn còn ≤ 1 tháng lúc hết ân hạn |
| `MF3-E-031` | EXC | P2 | [R] Tác vụ thu hồi điều chuyển quá hạn thu hồi thường 5 ngày LV |
| `MF3-E-032` | EXC | P2 | [R] Người chuyển đang có **miễn trừ** ghost seat trên quyền cũ |
| `MF3-E-034` | EXC | P2 | [R] Hết ân hạn khi Request **khác nguồn quyền** ở phòng mới đã duyệt, tác vụ cấp còn chờ |

## Đợt B2a (22 ca) — luồng: MF5, S04, S08

| ID | Loại | Ưu tiên | Mô tả |
| --- | --- | --- | --- |
| `MF5-H-014` | HAPPY | P2 | Miễn trừ hết hạn |
| `MF5-H-018` | HAPPY | P2 | **TV2** Nguồn ChatGPT Leaderboard `ACTIVE_IN_WINDOW` P&N ghép roster Members cùng ngày cuối |
| `MF5-H-019` | HAPPY | P2 | **TV2** Người trong Members nhưng 0 token suốt bao phủ |
| `MF5-H-020` | HAPPY | P3 | **TV2** Usage theo tài khoản `COMPANY` khớp người (Codex/Claude) |
| `MF5-H-021` | HAPPY | P3 | [R] Trưởng phòng đã quyết _Thu hồi_ rồi nghỉ việc (kế nhiệm hiệu lực sau đó) |
| `MF5-H-022` | HAPPY | P3 | [R] Miễn trừ hết hạn khi người giữ đã có hoạt động lại |
| `MF5-H-023` | HAPPY | P3 | [R] Trưởng phòng đổi quyết định sau khi IT trả lại |
| `MF5-H-024` | HAPPY | P2 | [R] Trưởng phòng mở hàng ghost seat của phòng mình |
| `MF5-E-010` | EXC | P2 | Quá hạn quyết 5 ngày LV |
| `MF5-E-026` | EXC | P2 | **TV2** Nhập Leaderboard P&N thiếu `rosterImportId` / nguồn khác có roster / roster sai |
| `MF5-E-035` | EXC | P2 | [R] Trưởng phòng gọi xem nhật ký hoạt động thô của người giữ seat |
| `MF5-E-036` | EXC | P2 | [R] IT không phụ trách phòng gọi API đọc thẻ ghost seat / usage của phòng đó |
| `S04-H-006` | HAPPY | P3 | [R] Assignment khởi tạo `RECORDED` (không có tác vụ cấp) |
| `S04-H-007` | HAPPY | P3 | [R] Ứng dụng có ngưỡng _Cần xem xét_ riêng (vd. 120 ngày) |
| `S04-E-011` | EXC | P1 | Nguồn chỉ bằng chứng dương (danh sách thành viên) |
| `S04-E-020` | EXC | P2 | [R] [TC-1] Thuê bao có lời mời nhà cung cấp chưa chấp nhận |
| `S04-E-021` | EXC | P2 | [R] [TC-2] Quyền có tác vụ cấp còn _chờ chấp nhận_; hoặc lời mời vừa được chấp nhận |
| `S08-H-002` | HAPPY | P3 | Danh tính quản trị, tài khoản khẩn cấp, quyền theo vai, seat có lời mời chờ |
| `S08-H-005` | HAPPY | P2 | **TV2** IT phụ trách thuê bao nhập _số tài khoản đang hoạt động ở hãng_; lệch số quyền đang gán |
| `S08-H-006` | HAPPY | P3 | **TV2** Gợi ý số tài khoản từ import Members |
| `S08-H-007` | HAPPY | P2 | Tài khoản khác quyết định đã có: cấp chưa xong ⟹ cấp lại (`SBF-17`); còn sau thu hồi ⟹ thu hồi lại (`SBF-18`,  |
| `S08-E-005` | EXC | P2 | IT không phụ trách phòng/thuê bao quyết hồ sơ |

## Đợt B2b (25 ca) — luồng: S01, S02, S05, S09, S10, S13, S16, S18

| ID | Loại | Ưu tiên | Mô tả |
| --- | --- | --- | --- |
| `S01-H-007` | HAPPY | P3 | Seat _tài khoản máy_ khai bằng cột cờ của tệp mẫu |
| `S02-H-002` | HAPPY | P2 | Người nghỉ dài có khuyến nghị `G3`/`G4` đang mở |
| `S05-H-009` | HAPPY | P3 | [R] Nhân viên mở _Thiết bị của tôi_ |
| `S05-E-011` | EXC | P2 | Giao/đổi người giữ/đổi tình trạng/ngừng dùng/thay/hủy máy **không tệp** |
| `S09-H-008` | HAPPY | P2 | Báo lỗi **quyền gắn máy** của máy mình đang giữ |
| `S09-H-009` | HAPPY | P2 | Người báo xem tệp bằng chứng của phiếu mình |
| `S09-H-010` | HAPPY | P3 | [R] Báo lỗi loại _lời mời/kích hoạt_ cho tác vụ cấp đang _chờ chấp nhận_ |
| `S09-H-011` | HAPPY | P3 | [R] Nhân viên phòng chưa có Cost Center báo lỗi |
| `S09-H-012` | HAPPY | P2 | [R] Quyền liên quan bị thu hồi, hoặc người báo nghỉ việc, khi phiếu còn mở |
| `S09-H-013` | HAPPY | P3 | [R] Lưu giữ phiếu đã _Đóng_ |
| `S09-E-007` | EXC | P1 | _Hoàn thành_ / _Trùng_ không tệp |
| `S09-E-014` | EXC | P2 | [R] Trưởng phòng mở nội dung phiếu của nhân viên phòng mình |
| `S10-H-001` | HAPPY | P2 | Nhân viên yêu cầu xuất dữ liệu của mình |
| `S10-H-002` | HAPPY | P2 | Yêu cầu sửa trường hồ sơ chính thức |
| `S10-H-003` | HAPPY | P3 | Yêu cầu sửa dữ liệu kỹ thuật |
| `S10-H-004` | HAPPY | P3 | Giá trị đang đúng |
| `S10-H-005` | HAPPY | P3 | Phòng hoặc trạng thái sai |
| `S10-H-006` | HAPPY | P3 | Sửa ngày vào đã qua |
| `S10-E-001` | EXC | P2 | Yêu cầu dữ liệu của người khác |
| `S13-H-008` | HAPPY | P3 | [R] Nhân viên đang có thông báo _nghỉ việc_ chờ; trưởng phòng gửi thêm loại khác (_nghỉ dài_) |
| `S13-E-013` | EXC | P2 | [R] SA ghi sự kiện với căn cứ duy nhất là mã `BM-09` |
| `S13-E-015` | EXC | P2 | [R] Trưởng phòng / Finance / Người duyệt chi / IT Admin gọi ghi hoặc từ chối thông báo |
| `S18-H-011` | HAPPY | P2 | [R] SA chỉ định IT làm thay tạm cho phòng; sau đó gỡ hoặc gán IT phụ trách mới |
| `S18-E-002` | EXC | P1 | Hoàn tất không tệp (vắng / `[]`) |
| `S18-E-003` | EXC | P2 | FE cũ gửi chỉ chữ |
