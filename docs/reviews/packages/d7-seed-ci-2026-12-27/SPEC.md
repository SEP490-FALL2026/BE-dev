# SPEC Đợt 7 — seed dùng được mọi năm, CI nhanh hơn

- **Bản:** 0.4 (28/12/2026), bản nháp: bỏ #92, #102, #107 vì đã làm ở Đợt 6 (`D27-26`). Bản 0.3 thay ước tính bằng số đo thật, trên seed đã có #98. Owner đã chốt Q1, Q2 (`D27-16`, `D27-17`); Q3 theo `D27-17` thì giữ hết, xem mục 6. Chưa EGM, chưa giao code. PLAN và prompt viết sau khi Đợt 6 xong (`D27-12`).
- **Quyết định:** `D27-9`, `D27-12`, `D27-13`, `D27-16`, `D27-17`, `D27-26`. Nợ: #83, #97, NEW-06, NEW-07, NEW-10, FB-28 → FB-30.
- **Mã đối chiếu:** `origin/int/d6-dev` `fa267af21` (có #141 bản đầu, G1, G2, #98; chưa có F, I). Số đo CI: lượt `52038610638` trên chính SHA này và `52058824938` trên `dev` `ca56ee0dc`; lượt thử tốc độ `52069171913`, chạy hai lần. Đo seed: nạp thật qua API và PostgreSQL 17, đồng hồ ứng dụng giả.

## 1. Vì sao làm

**Seed hỏng khi nạp ở mọi ngày đã thử của năm 2027, không chỉ tháng 1.** Nạp thật, 124 bước:

| Ngày nạp | Xung đột | Bị chặn | Request không tới được trạng thái demo |
| --- | --- | --- | --- |
| 27/12/2026 | 0 | 0 | không |
| 02/01/2027 | 6 | 4 | `R21`, `R44`, `R56`, `R57` |
| 15/03/2027 | 2 | 4 | `R21`, `R57` |
| 30/06/2027 | 1 | 4 | `R21` |

Bốn bước bị chặn là điều chỉnh gia hạn, thẻ phân tích AI, điều chỉnh ngân sách và đề nghị điều chỉnh, đều dùng để demo. Bước `demo.invoice-period-tasks` ra `partial` ở **cả bốn** ngày, kể cả 27/12/2026 (#102, Đợt 6 sửa; PLAN đo lại sau khi Đợt 6 vào `dev`).

| # | Nguyên nhân | Bằng chứng |
| --- | --- | --- |
| G1 | Ngân sách phòng Kỹ thuật viết cứng 90 triệu, dự phòng 7 %, tức 96,3 triệu (`finance.ts`) | Nhu cầu tính trên bộ dữ liệu: 27/12/2026 36,1 triệu; 01 đến 31/01 167,2; 15/03 147,2; 15/06 113,0; 15/09 76,5. Thử nới lên 250 triệu: ở hai ngày đã xem khi đang chạy, 02/01 (kèm sửa G2) và 30/06, seed qua hết các bước Request và vào bước thẻ phân tích AI, bước này đòi **mọi** Request đã xong. Chưa chạy trọn seed nên chưa biết các bước sau |
| G2 | Thuê bao trả tháng không được bắt đầu trước 01/01 của năm seed (`monthlyDates` ở `catalog.steps.ts`) | Đầu năm thiếu kỳ hóa đơn của cả GitHub và Jira, `demo.budget-lite-stock` cần 5 thuê bao có seat trống mà ra 0, `ghost.decisions` xung đột. Suy từ mã; **chưa kiểm được** bằng lượt chạy, PLAN phải thử |
| G3 | Hệ số an toàn của ngân sách phòng có đèn xanh là `max(1,2; 12 / (1,1 × số tháng đã khép) + 0,1)` (`budget-targets.ts`) | Mới khép một tháng thì hệ số khoảng 11: ITO 623 triệu ở 15/02, 307 triệu ở 15/03, trong khi tháng 1 là 69 triệu. Seed không hỏng, nhưng số trông vô lý khi demo |

Đã hết: thực chi của phòng luôn bằng 0. Sau #98, seed ngày 27/12/2026 ra FIN 9.588.000 đ, DES 5.628.000 đ, ITO 10.568.333 đ.

**CI chậm.** Trên `int/d6-dev`, ba nhóm tích hợp mất 37, 44 và 31 phút; trên `dev` 32, 34 và 28 phút. Việc dài kế tiếp là `quality`, 12 đến 17 phút.

| Khoản (770 tệp tích hợp, 12.826 giây chạy trên `int/d6-dev`) | Giây | Ghi chú |
| --- | --- | --- |
| Năm suite nạp seed | 1.916 | mỗi suite nạp trong hoàn cảnh riêng, xem B3 |
| 52 suite migration và nâng cấp cũ | 642 | khoảng 1 đến 2 phút cho mỗi nhóm |
| 133 tệp chỉ có một, hai test (trừ seed) | 1.725 | trong đó 1.076 giây là khởi động |

Ba điều tìm thấy khi đo: máy CI có **4 nhân** mà test chỉ dùng 2 luồng; nhóm chia theo tên tệp nên lệch 12 phút; CI không lưu bộ nhớ đệm biên dịch, nhưng khoản này chỉ khoảng 13 đến 17 giây mỗi luồng.

## 2. Phần A — seed

**A1. Nạp được mọi ngày, mọi năm.** Lượt đầu mã 0, lượt hai mã 2, không bước nào `partial`. Ngày viết cứng trong bộ dữ liệu chỉ còn là số ngày so với ngày seed.

**A2. Ngân sách mọi phòng tính từ nhu cầu thật của ngày seed.** Phòng rộng rãi (ENG, HCN) cũng tính như DES, FIN, ITO đang làm: nhu cầu nhân biên an toàn, không viết số cứng. Đèn ngân sách và Trần năm phải trông hợp lý ở mọi tháng: nhu cầu của phần năm còn lại giảm dần theo tháng, nên ngân sách seed ở tháng sau không cao hơn ngân sách seed ở tháng 1 cùng năm (hôm nay ITO 69 triệu ở tháng 1 mà 623 triệu ở tháng 2, G3). _Đề xuất, chốt khi viết PLAN._

**A3. Có lịch sử của các tháng trước, kể cả năm trước.** Thuê bao được bắt đầu ở năm trước; người vào phòng từ ngày vào làm và tiền seat các tháng đã qua tính thật (**đã có** từ #98 ở Đợt 6, cho các tháng của năm nay). Lịch sử gồm **ba tháng gần nhất**, kể cả khi rơi vào năm trước: hóa đơn, seat, số liệu dùng (`D27-16`). Không dựng ngân sách của năm trước, nên đầu tháng 1 thực chi năm nay gần bằng 0 là đúng.

**A4. Ca mẫu.** Mỗi trạng thái của mỗi luồng có 2 đến 3 bản ghi. Gồm các ca còn thiếu: #83 (đổi gói ChatGPT, thực chi ít nhất hai phòng, cam kết 12 tháng, đúng một phần mềm nội bộ) và ca của luật mới Đợt 5, 6: số liệu theo tài khoản AI, hai workspace cùng gói, cấp trễ qua năm.

**A5. Một bảng dữ liệu demo duy nhất.** `DEMO-DATA-MAP.md` là nguồn: ca demo, người đăng nhập, bản ghi, trạng thái. Test đọc bảng này để kiểm, không chép số đếm ra nhiều tệp.

**A6. Hộp thư thật.** Đặt `SEED_DEMO_*_EMAIL` không làm seed hỏng (#97): tệp số liệu dùng sinh theo email thật sau khi đổi.

**A7. Số khớp giữa các màn** (FB-19, FB-20, FB-30). Sau seed, một test đọc cùng một con số ở mọi màn hiện nó rồi so.

## 3. Phần B — CI

**B1. Giữ cái gì.** Không bỏ test duy nhất bắt một luật tiền, quyền, thu hồi, khóa DB, hợp đồng API, hay một ca trong bảng VD của mọi SPEC. Năm luồng chính và mọi ngoại lệ quan trọng phải còn test đi từ API tới DB.

**B2. Bỏ hoặc gộp một test chỉ khi** có bảng ghi test nào còn lại bắt cùng hành vi, và đột biến của hành vi đó vẫn đỏ ở test còn lại. Không có bằng chứng thì giữ.

**B3. Việc làm, theo thứ tự.** Hai việc đầu là đủ đạt mục tiêu và **không bỏ, không gộp test nào**.

| # | Việc | Cách | Số đo |
| --- | --- | --- | --- |
| 1 | Chia nhóm theo thời gian | Bộ xếp test của Jest đọc tệp thời gian đã lưu, xếp tệp dài trước vào nhóm nhẹ nhất. Tệp chưa có số thì lấy trung vị | Mẫu thử: 770 tệp, không sót, không trùng. Lập theo lượt này, chấm bằng lượt khác: năm nhóm ra 17,4 đến 18,2 phút |
| 2 | 4 luồng thay vì 2 | `--maxWorkers=4` ở `integration` và `http-contract` | Cùng nhóm 154 tệp, 1.448 test, hai lượt đều xanh. CPU EPYC 7763: 2 luồng 17,8 phút, 3 luồng 14,3, 4 luồng 12,2. EPYC 9V74: 3 luồng 10,8, 4 luồng 9,6. HTTP: 6,5 và 8,6 phút xuống 4,4 và 4,6 |
| 3 | Gộp `seed-emergency-seat` vào một suite đang nạp seed cùng cấu hình | Giữ nguyên mọi phép kiểm của VD-26 | bớt một lần nạp, 246 đến 303 giây |
| 4 | Lưu bộ nhớ đệm biên dịch của Jest | `actions/cache`, khoảng 83 MB | 13 đến 17 giây mỗi luồng. Làm sau cùng; không thấy lợi thì bỏ |

**Ước tính sau việc 1 và 2:** bốn nhóm, mỗi nhóm 12 đến 15 phút test, cộng khoảng 2 phút cài đặt. Đây là **suy từ một phần năm bộ test**, PLAN phải đo trọn bộ.

**Không làm** (sửa bản 0.2): _nạp seed một lần dùng chung, bớt 1.000 giây_ là sai. Bốn suite còn lại cố ý nạp trên đường truyền chậm, ngày tháng 12, bị đứt giữa chừng, hoặc từ DB trống. _Gộp tệp nhỏ_ bớt nhiều nhất 1.076 giây chia cho 16 luồng, khoảng một phút, không đáng rủi ro.

**B4. Mục tiêu:** mỗi PR vào `dev` **luôn chạy trọn bộ** (`D27-17`), nên bỏ bước chọn module bị ảnh hưởng. Lượt đầy đủ dưới **25 phút**, tổng phút máy không tăng.

**B5. Điều kiện nhận.** Trọn bộ chạy **ba lượt liền** ở 4 luồng, không test nào chập chờn; test nào đỏ vì tranh tài nguyên thì tìm nguyên nhân, không tăng giờ chờ cho qua. Tổng số suite và số test trước, sau bằng nhau. Suite `_serial` và `*.timing-spec.ts` vẫn chạy một luồng. Giữ nguyên `permissions` và các cổng của `ci.yml`; `nightly.yml` dùng cùng cách chia. Tệp thời gian cập nhật bằng lệnh, từ báo cáo CI, không sửa tay.

**B6. Đồng hồ.** Sau A1, bốn suite seed và job `flows` về lại đồng hồ thật; mười suite nâng cấp ở lại job đồng hồ 2026 (`D27-8`). Thêm một lượt hằng tuần chạy với đồng hồ của ngày khó: 02/01 và ngày cuối tháng.

- **Bẫy đã gặp:** giả `Date` của ứng dụng mà để DB chạy giờ thật thì thẻ phân tích AI luôn bị coi là cũ (`isStale` so `assignedAt` của ứng dụng với `createdAt` của DB) và chạy lại không dứt, bước `ai.analysis-levels` không bao giờ xong. Vòng chờ 180 giây của bước này cũng đọc `Date`, nên đồng hồ giả **đứng yên** thì chờ mãi. Test seed ở ngày khác hôm nay phải đổi giờ của cả ứng dụng lẫn DB, và giờ phải **chạy**, không đứng. Không vô hiệu phép kiểm này trong test.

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
| VD-7B2 | Ba lượt CI đầy đủ liền nhau | Đo | Mỗi lượt dưới 25 phút, xanh; số suite chạy bằng số suite có trong repo | CI |
| VD-7B3 | Thêm một tệp test mới chưa có số đo; xóa một tệp có số đo | Chia nhóm | Tệp mới chạy đúng một lần; không nhóm nào lỗi vì tệp đã xóa | unit |

## 6. Câu mở cho Owner

| # | Câu hỏi | Phương án | Đề xuất |
| --- | --- | --- | --- |
| Q3 | Suite kiểm migration cũ | (a) Giữ ở mỗi PR. (b) Chỉ chạy khi `prisma/` đổi, vào `main`, hằng tuần. (c) Bỏ hẳn các suite của migration đã phát hành | **(a)**, khớp `D27-17`: chỉ tốn 1 đến 2 phút mỗi nhóm, nay không còn lý do bỏ |

## 7. Ngoài phạm vi

Đổi luật nghiệp vụ; sửa API sản phẩm; test của FE và Mobile; nâng cấp công cụ test.
