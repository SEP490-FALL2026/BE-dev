# Tiến độ Đợt 6 — lát L

## L #40–42

- #40 khóa điều kiện truy vấn thuê bao đang cấp ghế. Bộ ca trách nhiệm nguồn cũng kiểm IT Admin không còn dùng được và kết quả `null`.
- #41 kiểm chọn tác vụ thu hồi quá hạn, quy tắc phân luồng thông báo, audit khi ghi mới, lịch quét và việc chuyển cờ từ điều chuyển sang nghỉ dài.
- #42 các phép thử đơn vị phát hiện đủ M08–M10, M56–M58, M62 và M73–M75. M62 mô phỏng trạng thái đổi giữa lượt đọc danh sách và lượt khóa hàng. Đã khôi phục từng tệp mã sau mỗi phép thử.

## L #82

PostgreSQL và HTTP cục bộ với tài khoản NV-SA từ bộ dữ liệu cài đặt demo. Sau khi đẩy ngày nghiệp vụ thêm ba ngày, 200 trên 200 lần đăng nhập trả HTTP 200. Không tái hiện lỗi 500. Đã bỏ tệp chạy kiểm chứng tạm khỏi worktree.

## L #83, #104 và #110

- #83 thêm thuê bao Canva Business cam kết 12 tháng. Giá fixture năm là 12 lần giá tháng 625.000 đồng và kỳ gia hạn cách ngày seed 365 ngày. Ca seed trên PostgreSQL kiểm thuê bao năm, HR Portal K5, tài khoản đang dùng ChatGPT Plus và chi phí ghế ở nhiều phòng.
- #104 chuẩn hóa tên và tên miền khi dò phần mềm trùng. Chấp nhận URL tham chiếu để trống, đối chiếu cả dữ liệu tên miền có tiền tố `www.` và thêm định danh đề xuất vào audit tạo hồ sơ. Form thiếu trong kỳ ngân sách được kiểm ở lát D.
- #110 bỏ nhánh đánh giá bằng chứng giá hết hạn trong kết quả mới và giữ khả năng đọc lịch sử đã lưu. Ca PostgreSQL làm chứng từ hết hạn sau bước kiểm tra và xác nhận bộ gắn chứng từ trả `BUDGET_ATTACHMENT.NOT_ATTACHABLE` mà giao dịch không gắn chứng từ.

Kiểm thử tại máy đã qua 26 ca catalog seed, 51 ca đơn vị dò trùng và ngân sách cùng 18 ca PostgreSQL đề xuất phần mềm và yêu cầu ngân sách.

## Kiểm thử trên nhánh L

- Sau khi đưa L lên nền F3 và I3, [CI 52232868087](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52232868087) phát hiện ca Debt 97 phụ thuộc `NV-CEO` có ghế trong fixture. Fixture hiện vẫn có tài khoản này, nên unit test dựng trực tiếp một dòng ghế rồi đối chiếu địa chỉ ghi ra với email công ty và xác nhận cấu hình đổi email đăng nhập có hiệu lực. Bộ `baseline.steps.spec.ts` xanh 13/13. Số đếm và dữ liệu seed vẫn được kiểm ở các ca tích hợp.
- Trên nền tích hợp, bộ seed và lịch nghiệp vụ chạy tại máy xanh 14/14. Lượt seed qua kết nối mô phỏng 100 ms tại máy vượt giới hạn 600 giây ở lần áp dụng đầu, làm các ca sau gặp khóa của lượt đang chạy. Cần đối chiếu kết quả bộ đầy đủ trên CI của commit cuối.
- Chạy lại `seed-rerun` riêng trên `b08acfa28` qua 22/22 tại máy. Lượt Linux trước đó cũng qua bộ này ở [CI 52232868087, shard 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52232868087/job/161525327917).
- [CI mô phỏng 02/01 52253037492](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52253037492) đã qua D-87 sau khi dựng lịch sử trước khi có lát tháng. Ca xem trước K2 đếm tháng lịch theo QĐ-104k(1). Kỳ vọng tổng thuế ghi bằng số nguyên đồng để không phụ thuộc số dấu phẩy động.
- Bản thử seed tháng Một giữ lịch sử thuê bao đủ cho khuyến nghị và rà soát kho tháng 12. Bốn yêu cầu R44, R56, R57 và R21 đạt trạng thái đích sau khi tính lại ngân sách ENG từ chi phí dự kiến. Lượt đó còn lỗi `BELOW_FORECAST_FLOOR` ở điều chuyển và thiếu dòng tiền seat của tháng 12. Các ngưỡng và kỳ vọng hiện hành của `seed-rerun` được giữ để kiểm lại sau khi sửa.
- #79 so tập người nhận và mã thông báo khi các bản ghi trùng thời điểm. Bộ kiểm thử hủy hồ sơ có người hưởng lợi đã rời công ty qua PostgreSQL.
- #115 và #116 qua unit. Bỏ phép so tier cũ hoặc điều kiện cùng dòng xét duyệt đều làm test tương ứng đỏ. Đã phục hồi mã sau khi chạy.
- #102 cho GitHub và Jira bắt đầu từ đầu tháng thứ ba trước tháng seed. Kiểm đủ 365 ngày năm 2027 và chạy PostgreSQL ngày 15/01/2027. Bước `demo.invoice-period-tasks` kết thúc `done`, toàn lượt không có bước báo `partial`. Lượt chẩn đoán trên nền F1 trả mã 4 do R44, R56, R57, R21, quyết định khuyến nghị và rà soát kho. VD-L1 tổng thể còn phải chạy lại sau khi tích hợp các phần liên quan.
- #92 giữ năm seat Standard với giá 649.000 đ/tháng, thêm gói tham chiếu Premium 2.595.000 đ/tháng. Tổng danh mục tăng đúng một bản ghi gói. Unit catalog, giá, dự toán và kỳ hóa đơn qua 77 ca.
- #107 chuyển ba seat từ FIN sang ITO. Tại 31/12/2026, thực chi dự kiến của FIN giảm 3.699.000 đ, ITO tăng cùng số. Chi phí seat cơ sở năm tới chuyển 14.796.000 đ giữa hai phòng. Unit nhân sự, usage và dự toán qua 62 ca. Luồng demo qua 71 ca, 9 ca skip.
- #145 VD-5 có thuê bao lịch sử vẫn ở trạng thái `ACTIVE` nhưng đã ghi `closed_at`. PostgreSQL trả đúng hai admin hợp lệ. Bỏ lọc `closedAt: null` làm kết quả có ba admin, test đỏ. Đã phục hồi mã sau khi chạy.
- CI của bộ seed chạy chậm xác nhận #102 tạo thêm đúng hai chứng từ kỳ mà fixture yêu cầu. Jira P3 thêm một `SUBMITTED` và một tác vụ `DONE:INVOICED`. GitHub P2 thêm một `RETURNED` và một tác vụ `OPEN:NONE`. Hai lượt seed chạy lại kiểm các số đếm mới với cùng dữ liệu.

## L #98 — lịch xếp phòng và tiền seat-tháng của seed

Tách từ `int/d6-dev` tại `0a84e09c8` để xử lý trước lát F theo xác nhận ngày 26/12. CI F2 ghi chênh lệch 33.909.000 đ ở VD-3 và dùng 191,49% quỹ kho ở VD-12. Các tháng được đánh dấu đã tính khi chưa có chi phí seat, còn phần lớn người giữ seed được xếp phòng từ ngày chạy.

Seed đặt lịch xếp phòng đầu tiên từ ngày vào làm, ghi audit `DEMO_DATASET.PLACEMENT_BACKDATED`, và tính tiền từng tháng đã kết thúc qua `SeatMonthService` trước khi chạy Request. Đồ thị seed dùng phần đọc giá và ghi thông báo in-app để tính seat-tháng. Lượt quét và xử lý kết chuyển cam kết tiếp tục chạy ở đồ thị API.

| Ca                      | Bằng chứng                                                                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Giới hạn ngày xếp phòng | `local-demo-placement.api.spec.ts` kiểm ngày trước khi tuyển, ngày chạy seed, ngày tương lai và người đã điều chuyển.                                                                                                                                   |
| Ghi lịch và audit       | `demo-backdate-placement.integration-spec.ts` qua 3 ca PostgreSQL. Kiểm ngày vào làm, audit người vận hành và một lần áp dụng.                                                                                                                          |
| Tiền seat-tháng         | `budget-targets.spec.ts`, `shared-demo-v5-chatgpt.spec.ts` kiểm số tiền từ ngày cấp tới hết tháng đã chốt. FIN là 9.588.000 đ và DES là 5.628.000 đ tại ngày 26/12/2026. `seed-rerun.integration-spec.ts` đối chiếu hai khoản với các dòng tiền đã ghi. |

Tại máy đã qua 105 unit test, 134 ca kiểm đồ thị và bố cục, kiểm tra dependency và kiểm tra tài liệu. `seed-rerun` kiểm nguyên các ngưỡng nghiệp vụ và số đếm đã có.

Lượt PostgreSQL đầu ghi đúng tiền ghế và qua VD-12. VD-8 và VD-16 phát hiện hai hồ sơ đã ghi khóa tài khoản và hộp thư, nhưng thiếu lượt thông báo chặn. Bộ kiểm thử chạy lượt thông báo thực trước lượt đóng hồ sơ. Lượt kiểm lại đã qua cả VD-8 và VD-16.

VD-3 ghi thực chi 31.197.000 đ và chênh lệch 33.909.000 đ. Hóa đơn cũ phản ánh tiền kho trước khi chi phí ghế được ghi vào các phòng. Seed thêm chứng từ đã thanh toán cho Canva, Figma và Microsoft 365 ở tháng −3 và −2, cùng ChatGPT và Google Workspace ở tháng −3, nếu thuê bao đã bắt đầu. Tại ngày 26/12/2026 có tám chứng từ, tổng tiền trước thuế 31.087.000 đ theo số ghế mua và giá của từng dòng. Các kỳ GitHub và Jira phục vụ tình huống hóa đơn chưa thanh toán vẫn giữ nguyên. Bộ kiểm thử đối chiếu tên, kỳ dịch vụ, tiền và chữ ký của tám chứng từ riêng, đồng thời giữ số đếm của bộ hồ sơ cũ và ngưỡng 5% của VD-3.

## Tích hợp và kiểm tra đổi năm

- L được gộp từ `6733ed420` lên nền `6cc30526c`. Commit tích hợp `c36d5cf25` có cùng cây mã với nhánh L đã qua [CI 52258234357](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52258234357). Đã khởi chạy [CI tích hợp 52278352491](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52278352491) và [nightly 52278358173](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52278358173).
- [Lượt 02/01/2027](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/52258229773) chạy trên cùng mã L với thay đổi đồng hồ chỉ ở workflow chẩn đoán. Hai bộ tính tiền và các bộ bootstrap, ghế khẩn cấp, seed cơ bản và seed runtime đều qua. Bộ seed chạy chậm qua các kiểm tra mã thoát và trạng thái bước, còn bốn phép đo đỏ.
- Ngày 02/01 cần lịch sử thuê bao tháng liền mạch cho quyết định dựa trên 90 ngày và phải tính ghế của tháng 12 vừa đóng. Giữ mốc tương đối 95 ngày xuyên năm cho các thuê bao tháng mặc định, giữ mốc ba tháng cho GitHub và Jira, và chạy tính tiền tháng 12 của năm trước. Ngân sách fixture ENG bao gồm dự báo và khoản điều chuyển đã có.

| GAP      | Ca                                       | Kết quả 02/01 và hướng xử lý                                                                                                                                                                                                                                            |
| -------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-L-01 | VD-2 và lượt chạy lại trong `seed-rerun` | R39, R54 và R51 cấp ChatGPT Plus đúng kỳ ba tháng trong fixture. Cả ba kết thúc 01/04/2027, vượt D0 + 45 nhưng thấp hơn mốc 30/12/2027 mà test áp dụng. Giữ kỳ đã khai báo. Cần chốt giới hạn ngày có áp dụng cho quyền cấp từ các Request này hay chỉ cho dữ liệu nền. |
| GAP-L-02 | VD-3 và VD-12 trong `seed-rerun`         | Thực chi công ty và tỷ lệ dùng quỹ kho của năm mới đều bằng 0 vào 02/01. Chưa có tháng đã chốt trong năm mới. Cần chốt kỳ báo cáo áp dụng cho các ngưỡng 5% và 85–95% khi chưa kết thúc tháng đầu tiên.                                                                 |
