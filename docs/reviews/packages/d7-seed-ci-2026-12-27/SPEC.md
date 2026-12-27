# SPEC Đợt 7 — seed dùng được mọi năm, CI nhanh hơn

- **Bản:** 0.2 (27/12/2026), bản nháp; Owner đã chốt Q1, Q2 (`D27-16`, `D27-17`), còn Q3. Chưa EGM, chưa giao code. PLAN và prompt viết sau khi Đợt 6 xong (`D27-12`), vì Đợt 6 còn đổi luật tiền và thêm test.
- **Quyết định:** `D27-9`, `D27-12`, `D27-13`, `D27-16`, `D27-17`. Nợ: #83, #92, #97, #102, #107, NEW-06, NEW-07, NEW-10, FB-28 → FB-30.
- **Mã đối chiếu:** `origin/int/d6-dev` `846279610`. Số đo lấy từ CI `51963295477` (26/12), chạy đủ mọi test.

## 1. Vì sao làm

**Seed hỏng từ 01/01/2027.** Chạy thử ngày 02/01 ra 6 bước xung đột, 4 bước bị chặn. Ba nguyên nhân gốc:

| # | Nguyên nhân | Hậu quả |
| --- | --- | --- |
| G1 | Ngân sách phòng Kỹ thuật viết cứng 90 triệu và 7 % dự phòng. Tháng 12 phòng cần 30 triệu; tháng 1 cần 167 triệu, giữa tháng 6 vẫn cần 107 triệu | Bốn Request `R21`, `R44`, `R56`, `R57` bị chặn vì hết ngân sách |
| G2 | Thuê bao trả tháng không được bắt đầu trước 01/01 của năm seed (`monthlyDates`) | Đầu năm thiếu kỳ hóa đơn, thiếu seat trống của tháng trước, số liệu dùng có trước ngày cấp nên nhiều người bị coi là không có quyền |
| G3 | Mọi người vào phòng từ ngày seed; tháng cũ bị đánh dấu _đã tính_ với 0 đồng. **Đã sửa ở Đợt 6** (#98, sau SHA đối chiếu) | Thực chi của phòng luôn bằng 0. PLAN đo lại G1 trên mã đã có #98 |

**CI chậm.** Một lượt đầy đủ mất 43 phút, ba nhóm test tích hợp chạy 33, 35 và 43 phút.

| Khoản (770 tệp tích hợp, tổng 12.595 giây chạy) | Giây | Tỷ lệ |
| --- | --- | --- |
| Khởi động ứng dụng và dữ liệu nền ở đầu mỗi tệp (723 tệp, khoảng 7 giây mỗi tệp) | 5.290 | 42 % |
| Năm suite seed, mỗi suite tự nạp seed từ đầu | 1.743 | 14 % |
| 135 tệp chỉ có một hoặc hai test | 2.438 | 19 % |
| 52 suite kiểm migration và nâng cấp cũ | 633 | 5 % |

Các khoản có phần chồng nhau. Ba nhóm còn chia lệch: nhóm nặng nhất 4.920 giây, nhẹ nhất 3.710 giây.

## 2. Phần A — seed

**A1. Nạp được mọi ngày, mọi năm.** Lượt đầu mã 0, lượt hai mã 2, không bước nào `partial`. Ngày viết cứng trong bộ dữ liệu chỉ còn là số ngày so với ngày seed.

**A2. Ngân sách mọi phòng tính từ nhu cầu thật của ngày seed.** Phòng rộng rãi (ENG, HCN) cũng tính như DES, FIN, ITO đang làm: nhu cầu nhân biên an toàn, không viết số cứng. Đèn ngân sách và Trần năm phải trông hợp lý ở mọi tháng: hôm nay công thức cho ITO 580 triệu nếu seed giữa tháng 2, trong khi tháng 1 là 69 triệu.

**A3. Có lịch sử của các tháng trước, kể cả năm trước.** Thuê bao được bắt đầu ở năm trước; người vào phòng từ ngày vào làm và tiền seat các tháng đã qua tính thật (**đã có** từ #98 ở Đợt 6, cho các tháng của năm nay). Lịch sử gồm **ba tháng gần nhất**, kể cả khi rơi vào năm trước: hóa đơn, seat, số liệu dùng (`D27-16`). Không dựng ngân sách của năm trước, nên đầu tháng 1 thực chi năm nay gần bằng 0 là đúng.

**A4. Ca mẫu.** Mỗi trạng thái của mỗi luồng có 2 đến 3 bản ghi. Gồm các ca còn thiếu: #83 (đổi gói ChatGPT, thực chi ít nhất hai phòng, cam kết 12 tháng, đúng một phần mềm nội bộ), #107 (Người duyệt chi không thuộc phòng nào), #92 (giá ChatGPT Business đúng trang hãng), và ca của luật mới Đợt 5, 6: số liệu theo tài khoản AI, hai workspace cùng gói, cấp trễ qua năm.

**A5. Một bảng dữ liệu demo duy nhất.** `DEMO-DATA-MAP.md` là nguồn: ca demo, người đăng nhập, bản ghi, trạng thái. Test đọc bảng này để kiểm, không chép số đếm ra nhiều tệp.

**A6. Hộp thư thật.** Đặt `SEED_DEMO_*_EMAIL` không làm seed hỏng (#97): tệp số liệu dùng sinh theo email thật sau khi đổi.

**A7. Số khớp giữa các màn** (FB-19, FB-20, FB-30). Sau seed, một test đọc cùng một con số ở mọi màn hiện nó rồi so.

## 3. Phần B — CI

**B1. Giữ cái gì.** Không bỏ test duy nhất bắt một luật tiền, quyền, thu hồi, khóa DB, hợp đồng API, hay một ca trong bảng VD của mọi SPEC. Năm luồng chính và mọi ngoại lệ quan trọng phải còn test đi từ API tới DB.

**B2. Bỏ hoặc gộp một test chỉ khi** có bảng ghi test nào còn lại bắt cùng hành vi, và đột biến của hành vi đó vẫn đỏ ở test còn lại. Không có bằng chứng thì giữ.

**B3. Bốn việc, theo thứ tự lợi nhiều trước:**

| Việc | Cách | Tiết kiệm ước tính |
| --- | --- | --- |
| Seed nạp một lần | Các suite seed chỉ đọc dùng chung một mẫu đã nạp, như job `flows` đang làm. Suite thử chạy lại, đứt kết nối vẫn nạp riêng | tới 1.000 giây |
| Gộp tệp nhỏ | Tệp một, hai test cùng module, cùng dữ liệu nền gộp chung một lần khởi động. Trần 800 dòng mỗi tệp giữ nguyên | khoảng 900 giây |
| Suite migration cũ | Theo Q3 | khoảng 600 giây ở lượt thường, nếu chọn (a) |
| Chia nhóm theo thời gian đo | Thay cách chia theo tên tệp; tăng từ ba lên năm nhóm | nhóm nặng nhất từ 41 phút còn dưới 20 phút |

Các số tiết kiệm là **ước tính từ số đo**, chưa thử. PLAN phải thử từng việc và ghi số thật.

**B4. Mục tiêu:** mỗi PR vào `dev` **luôn chạy trọn bộ** (`D27-17`), nên bỏ bước chọn module bị ảnh hưởng. Lượt đầy đủ dưới **25 phút**, tổng phút máy không tăng. Khi đó `quality` (15 phút) là việc dài kế tiếp.

**B5. Đồng hồ.** Sau A1, bốn suite seed và job `flows` về lại đồng hồ thật; mười suite nâng cấp ở lại job đồng hồ 2026 (`D27-8`). Thêm một lượt hằng tuần chạy với đồng hồ của ngày khó: 02/01 và ngày cuối tháng.

## 4. Phần C — kiểm thử cuối và Test Report

Không phải code sản phẩm, làm sau A và B:

- NEW-07: CI đầy đủ trên `main`, nạp lại VPS, chạy kịch bản demo theo từng tài khoản.
- FB-28, FB-29: đổi tên sheet theo tính năng, chạy thật ba vòng, có ngày và minh chứng.
- FB-30: kịch bản demo từng luồng, thử ít nhất hai lần.

## 5. Ví dụ

| Mã | Cho | Khi | Thì | Test |
| --- | --- | --- | --- | --- |
| VD-7A1 | DB trống, ngày seed lần lượt 02/01, 31/01, 28/02, 30/06, 31/12 | Nạp seed; nạp lại | Mã 0 rồi mã 2; không `partial`, không xung đột | integration, đồng hồ giả |
| VD-7A2 | Mọi ngày của năm 2027 và năm 2028 (năm nhuận) | Tính ngân sách từng phòng | Request của phòng nào ra đúng kết quả bảng demo muốn: qua, dùng dự phòng, hay bị chặn | unit |
| VD-7A3 | Seed ngày 15/03; seed ngày 05/01 | Đọc thực chi, hóa đơn, seat trống các tháng trước | 15/03: ít nhất hai phòng khác 0 ở tháng 1, 2, tổng bằng tiền seat tính tay từ số ngày giữ. 05/01: có hóa đơn và số liệu dùng của tháng 10 → 12 năm trước, thực chi năm nay bằng 0 | integration |
| VD-7A4 | `NV-FIN1` dùng hộp thư thật | Nạp seed | Mã 0; không thêm hồ sơ `UNMATCHED_IDENTITY` nào | integration |
| VD-7A5 | Seed xong | Đọc bảng dữ liệu demo | Mọi dòng có bản ghi đúng trạng thái | integration |
| VD-7A6 | Seed xong | Đọc số Request chờ cấp và tiền trả về ở mọi màn hiện chúng | Các màn ra cùng số | integration |
| VD-7B1 | Danh sách test trước và sau | So | Mỗi test bị bỏ có dòng chỉ test thay thế; mọi đột biến đã có vẫn đỏ | script |
| VD-7B2 | Một lượt CI đầy đủ | Đo | Dưới 25 phút; số suite chạy bằng số suite có trong repo | CI |

## 6. Câu mở cho Owner

| # | Câu hỏi | Phương án | Đề xuất |
| --- | --- | --- | --- |
| Q3 | Suite kiểm migration cũ | (a) Chạy khi `prisma/` đổi, vào `main`, hằng tuần. (b) Bỏ hẳn các suite của migration đã phát hành | **(a)** |

## 7. Ngoài phạm vi

Đổi luật nghiệp vụ; sửa API sản phẩm; test của FE và Mobile; nâng cấp công cụ test.
