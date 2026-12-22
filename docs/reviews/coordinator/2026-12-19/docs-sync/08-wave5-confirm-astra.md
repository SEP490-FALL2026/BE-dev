# Xác nhận đợt 5 sơ đồ Docs (`127b2a50`) — Codex `gpt-6.3-astra` high, chỉ đọc — 20/12/2026

> Nguyên văn đầu ra của Codex.

# Kết quả xác nhận đợt 5 — `127b2a50`

**Còn Required.** Trong 30 điểm Required của báo cáo `07.md`, có **23 điểm đã sửa, 7 điểm sửa chưa đủ, 0 điểm chưa sửa**. Ngoài ra, bản sửa phát sinh thêm 3 lỗi Required và 4 lỗi Minor.

Đã đối chiếu trực tiếp commit `127b2a50` với bản cha `a8ee212d`, theo QĐ-138–145, BRD 4.23, US v0.22 và bổ sung D19-7.

## A. Xác nhận từng điểm Required

Quy ước đường dẫn giống báo cáo trước. `manifest` là `Diagrams/supporting-business-flows/manifest.json`, `SM index` là `Diagrams/State-diagram/index.md`. Cột đầu ghi số dòng trong `07.md` để tiện đối chiếu.

| Dòng 07 | Nội dung | Kết quả | Bằng chứng tại `127b2a50` |
|---|---|---|---|
| 127 | MF-3 xin lại độc lập theo từng quyền | ĐÃ SỬA | `MF-3.json:384–390,579–599`, `MF-3-L0.json:206–212,334–355`. Nhánh `e_ret → a_sub` độc lập với `j_settle`. |
| 128 | MF-3 không có quyền cũ | ĐÃ SỬA | `MF-3.json:365–377,559–576`, `MF-3-L0.json:187–199,314–331`. Có đường bỏ qua SBF-18, vẫn xử lý việc cấp dở. |
| 129 | MF-3 L0 dùng activity final sau fork | ĐÃ SỬA | `MF-3-L0.json:180–185`. `end_ok` đã là `flowfinal`. |
| 130 | Ân hạn điều chuyển còn trong manifest | ĐÃ SỬA | `manifest:1020,4503,4661,5121,5129,5494`. Hạn điều chuyển đã tách khỏi hạn thường, bỏ ân hạn và cập nhật US-03-13. |
| 131 | US-05-22 còn GH-2 | ĐÃ SỬA | `manifest:5738–5740`, `EP-05.md:895`. Còn GH-1 và GH-4. |
| 132 | SBF-03 còn luật thời hạn cũ | **SỬA CHƯA ĐỦ** | `SBF-03.json:450,652`, `SBF-03.md:11,57` vẫn xếp K1 năm cũ vào nhóm không ngày kết thúc, trái chính `:28,35,59` và QĐ-140a, QĐ-116d. |
| 133 | Đổi gói bị hướng dẫn thành cấp mới | ĐÃ SỬA | `SBF-03.json:102`, `SBF-03.md:38,55,87`, `manifest:798`. Đã khai *thay cho*, chỉ mở `PLAN_SWITCH` sau khi cấp thành công. |
| 134 | Request tiếp tục K5 đi qua tài chính | ĐÃ SỬA | `SBF-03.md:38`, `manifest:798`, `MF-1.md:40`. Đã tách K5, bao gồm trường hợp thiếu trưởng phòng. |
| 135 | MF-5 còn lựa chọn Dùng lâu dài | ĐÃ SỬA | `MF-5.md:35,42`, `manifest:2989`. Phân biệt quyền có hạn và dữ liệu cũ thực sự không có ngày kết thúc. |
| 136 | SBF-17 còn đếm hạn, nhắc lời mời | ĐÃ SỬA | `SBF-17.json:91,343`, `SBF-17.md:41,48`, `manifest:4290,4335`. Giữ đối soát và SLA cấp đúng điều kiện. |
| 137 | Case B còn trong SM-03, MF-1, MF-5 | ĐÃ SỬA | `sm_sm03.py:14`, `SM index:112,188`, `MF-1.md:11,35,135,140`, `SBF-15.md:35–41`. Đã tách đề xuất khỏi Request. |
| 138 | SBF-15 bắt CATALOG chọn lại gói, sai actor | ĐÃ SỬA | `SBF-15.json:72–85,137–150,178–204,277–307`, `manifest:4010,4059,4098`. CATALOG giữ đúng mục đề xuất, hệ thống thêm vào danh sách. |
| 139 | MF-1 thiếu kết cục trả về, xác nhận dự phòng, rút | **SỬA CHƯA ĐỦ** | `MF-1.json:325` vẫn ghi có mục *Không* thì “chỉ từ chối / trả về”, trái `MF-1.md:74,103`. Đường sửa/trình lại và rút đã phân biệt tại `MF-1.json:408`. |
| 140 | MF-1 L0 trả về duyệt chi làm xét lại nhu cầu | ĐÃ SỬA | `MF-1-L0.json:212–230,311–312,346–355`, `.md:82`. Vòng lặp trở về `m_bud → s_chk`. |
| 141 | Thiếu merge MF-1 và MF-4 | ĐÃ SỬA | `MF-1.json:331,839,868,887`, `MF-1-L0.json:226`, `MF-4.json:360`, `MF-4-L0.json:182`. Các đường loại trừ đã nhập qua merge. |
| 142 | Thiếu merge SBF-17/18/19/11 | ĐÃ SỬA | `SBF-17.json:193–213`, `SBF-18.json:219`, `SBF-19.json:248`, `SBF-11.json:374–387`. Đã tách merge khỏi decision và đầu vòng lặp. |
| 143 | MF-5 activity final hủy nhánh workspace | ĐÃ SỬA | `MF-5.json:351–374`. Cả ba kết cục đã chuyển thành `flowfinal`. |
| 144 | Guard định tuyến ghost seat và hậu quả tạm dừng | **SỬA CHƯA ĐỦ** | `MF-5.json:227,241,375–399` đã tách nhánh, nhưng `:796–803`, `MF-5.md:54`, `MF-5-L0.json:69` vẫn cho điều chuyển quay lại hàng chờ như nghỉ dài. `manifest:1258` còn quy trình rà soát sau điều chuyển. |
| 145 | SM-07 trùng guard resume và cho quyết khi PAUSED | ĐÃ SỬA | `sm_sm07.py:36–41`, `SM index:377–382,389`. Đã bỏ hai cạnh resume điều chuyển, `g12b` giới hạn `[decidable]`. Còn tham chiếu hỏng riêng ở B. |
| 146 | SM-07 thiếu kiểm hạn và giới hạn trả lại | ĐÃ SỬA | `sm_sm07.py:30–32,42`, `SM index:372–374,383`. Có `term gate`, `first return` và `LEFT_TO_EXPIRE`. |
| 147 | SM-01 thiếu K5 cấp thẳng, gửi lại, quyền rút | ĐÃ SỬA | `sm_sm01.py:34–40,56`, `SM index:72–78,86,94`. Gửi lại qua choice, trưởng phòng được rút ở hàng đợi trình. |
| 148 | SM-06 guard hồ sơ cũ, hủy Request, nghỉ việc tiếp quản | ĐÃ SỬA | `sm_sm06.py:15–20`, `SM index:320–325`. Đã giới hạn theo người, việc chưa thực thi và bổ sung `d07`. |
| 149 | SM-04 thiếu sàn đệm và biểu mẫu | ĐÃ SỬA | `sm_sm04.py:24,26,28,30`, `SM index:231–237`. Đã kiểm tạo/sửa, gửi, gửi lại; khi ký chỉ cảnh báo. |
| 150 | MF-4 điều kiện sửa Trần và dự phòng sau khóa | **SỬA CHƯA ĐỦ** | `MF-4.json:147`, `MF-4-L0.json:80` đã đúng, nhưng `MF-4.json:741`, `MF-4.md:64` vẫn khẳng định Trần không đổi. `SBF-11.json:577` cũng ghi Trần không tăng sau khóa. |
| 151 | SBF-11 chốt tháng, điều chỉnh và quỹ chung | **SỬA CHƯA ĐỦ** | `manifest:2067,2135,2161,2187,2250` và `MF-4.md:122` đã sửa. `manifest:2047,2175`, `SBF-11.json:239,764,822,826` vẫn giữ quyền duyệt điều chỉnh của Người duyệt chi hoặc giới hạn chuyển giữa phòng. |
| 152 | SBF-18 tệp bằng chứng và lưu ý thu hồi | **SỬA CHƯA ĐỦ** | `SBF-18.json:83`, `SBF-18.md:35`, `manifest:4518` vẫn ghi danh sách tệp tùy chọn rồi lại bắt buộc trong cùng đoạn. Điều kiện trước và tình huống tại `.md:27,59` đã đúng. |
| 153 | Sai nơi gọi SBF-17/18, xử lý cấp dở | **SỬA CHƯA ĐỦ** | `SBF-17.json:133`, `.md:35`, `manifest:4376` còn trả về SBF-08 để đóng hồ sơ sai lệch. Các nơi gọi SBF-18 và xử lý cấp dở đã sửa tại `SBF-18.md:26,55,76`, `SBF-17.md:49`. |
| 154 | Tạo task một lần và thu lại lời mời qua FAILED | ĐÃ SỬA | `SBF-17.json:180–220,269–276,328`, `.md:43`, `manifest:4403–4417`. Retry trở về thực thi, thu lời mời ghi lỗi trước khi đóng thất bại. |
| 155 | D19-7 thứ tự khóa tài khoản và đặt lại mật khẩu K1 | ĐÃ SỬA | `MF-2.md:40–41,102,121`, `MF-2-L0.md:68`, `SBF-18.md:35`, `manifest:4518`. Đúng ngày cuối, khóa tài khoản công ty trước, khóa hẳn hộp thư sau cùng. |
| 156 | Hồ sơ thuế nhà cung cấp và SBF-07a | ĐÃ SỬA | `SBF-11.md:105,134`, `manifest:2039,3567,4447,4481`. Đã bỏ khỏi điều kiện và nơi gọi hiện hành. Bản ghi coverage tại `manifest:6229–6232` có trạng thái `OMIT`. |

## B. Lỗi mới và mâu thuẫn phát sinh trong bản sửa

Chỉ tính các vấn đề phát sinh từ thay đổi của commit, hoặc do nội dung mới tạo ra mâu thuẫn với phần giữ lại. Không tính lại bảy Required chưa đóng ở mục A.

### Required

| ID | Tệp:dòng | Bằng chứng và tác động | Căn cứ / hướng sửa |
|---|---|---|---|
| R01 | `MF-2-L0.json:425,435`, `MF-2-L0.md:34,36,69` | Bảng ánh xạ L0 → L1 vẫn ghi Super Admin là người thực hiện `a_left` và hồ sơ chỉ tự đóng sau khi Super Admin chuyển *đã nghỉ việc*. L1 mới đã chuyển `a_left` sang hệ thống tại `MF-2.json:301–307`. Ca Super Admin không thao tác sẽ bị diễn giải sai thành không thể đóng hồ sơ. | QĐ-139b, BRD `5.12.3:1558`. Đồng bộ actor, điều kiện đóng và tên bước `a_lock` trong bảng ánh xạ. |
| R02 | `MF-4.json:173,190,736–737`, `MF-4.md:39–40,63` | Bước gửi mới chặn khi thiếu sàn đệm, nhưng tình huống *ngân sách thấp hơn cam kết chạy sang* vẫn ghi “Không chặn gửi hay duyệt”. Ví dụ chuyển năm đã duyệt 100 triệu, cơ sở và dự phòng chỉ 90 triệu, hai đoạn cho kết quả ngược nhau. | QĐ-142b, BRD `1161,1468`. Thiếu sàn phải chặn tạo/sửa/gửi theo từng mức. Chỉ cảnh báo khi tính lại lúc ký ban hành. |
| R03 | `MF-3.json:226,384–390,579–599`, `MF-3-L0.json:100,206–212,334–355` | Fork mới luôn kích hoạt nhánh chờ `e_ret`. Với người không có quyền cũ và không có việc cấp dở, sự kiện *Relevant Access Revoked* không bao giờ đến. Các nhánh khác kết thúc bằng flow final nên hoạt động UML vẫn còn nhánh chờ, dù hồ sơ nghiệp vụ đã đóng. | QĐ-138b/c, `tools/README.md:44–45`. Bổ sung đường không phát sinh nhu cầu/quyền cần xin lại để kết thúc riêng nhánh này. Không đưa nhánh xin lại trở lại `j_settle`. |

### Minor

| ID | Tệp:dòng | Lỗi và hướng sửa |
|---|---|---|
| M01 | `MF-3-L0.json:621`, `MF-3-L0.md:36` | Bảng ánh xạ mới trỏ tới `f_end`, không tồn tại trong MF-3 hiện hành. Đổi sang `f_eff`, `e_ret`, `a_sub`, `ff_sub`. |
| M02 | `sm_docs.py:300`, `SM index:399` | Ghi chú SM-07 vẫn dẫn `g16` sau khi commit đã xóa `g16` và `g17`. Cần diễn giải lại theo nhánh nghỉ dài `g15` và kết thúc quyền cũ. |
| M03 | `MF-5.json:533–538,595–599` | Guard tiếng Anh `long leave` thiếu điều kiện loại trừ quyền đang thu hồi do điều chuyển, trong khi `vi` có điều kiện này. Đổi nhãn thành `long leave, no transfer reclaim` để phản ánh đúng thứ tự ưu tiên. |
| M04 | `MF-5-L0.json:120,405`, `MF-5-L0.md:35,68` | Nhãn hành động mới là *Reclaim Seat (Default Grace: 0 Days)*, bảng ánh xạ dùng *Reclaim This Member's Access, 0-Day Grace*. Cần thống nhất và giữ nghĩa **mặc định** theo QĐ-143a, vì tham số vẫn cấu hình được. |

## C. Phạm vi đã kiểm chứng

- **20 spec JSON**, gồm MF-1 đến MF-5, đủ năm L0 và SBF-03, 03a, 04, 04a, 11, 15, 17, 18, 19, 20.
- **396 nút, 409 cạnh, 67 decision, 32 merge**. Đã kiểm đầu nguồn/đích, số cạnh vào/ra, guard và các điểm nhập luồng được yêu cầu.
- Manifest, Markdown tương ứng, bảng ánh xạ L0 → L1, index và nguồn sinh của cả **7 State Machine**.
- Truy vết các EP-01, 03, 04, 05, 10, 12 có thay đổi, đối chiếu thêm EP-07 và các đoạn BRD, quyết định, mainflows liên quan.

Không sửa tệp, không chạy Git ghi, không chạy generator. Chưa kiểm PNG, bố cục render hoặc runtime BE theo phạm vi review chỉ đọc.

**Kết luận: Còn Required.**

