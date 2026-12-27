# Tiến độ Đợt 6 — lát L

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
