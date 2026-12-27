# Tiến độ Đợt 6 lát F

## F1 — giá dùng khi tính seat-tháng

Chuẩn bị trên nhánh `feat/d6-f1-money`, từ `int/d6-dev` tại `4d033aef03a64c7b046250356ef63df62e1a9570`. Giữ thứ tự tích hợp G trước F.

| Ca     | Kết quả trên PostgreSQL 17 hoặc unit                                                                                                                             |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-F1  | `shared-pool-line-identity.integration-spec.ts` tính ngày 05/12 cho quyền giữ suốt tháng 10. Mã cũ tính 360.000 đ; dùng lịch giá tháng 10 cho kết quả 300.000 đ. |
| VD-F1b | Cùng suite, hai seat mua và một seat dùng. Phòng chịu 300.000 đ, kho giữ 300.000 đ và tổng bằng 600.000 đ đã mua.                                                |
| VD-F1c | `seat-month-plan.policy.spec.ts` kiểm dòng có giá lưu 290.000 đ khi giá tháng của thuê bao là 300.000 đ. Khi tính lại, dòng giữ nguyên 290.000 đ.                |

Ca cũ Q-1 trong `seat-month-recorded-price.integration-spec.ts` vẫn kiểm 500.000 đ đã ghi và 450.000 đ cho quyền chưa có dòng. Fixture đặt hai lần đổi giá vào đúng tháng được tính. Trước đó fixture dùng tháng hiện hành để đổi giá dù tính lại tháng 6. Giữ nguyên kỳ vọng tiền và giá của ca cũ.

Đã qua 30 unit test và 5 integration test liên quan. MUT-F1 dùng giá hiện tại làm VD-F1 và VD-F1b báo 360.000 đ. Bỏ giá đã ghi làm VD-F1c báo 300.000 đ thay vì 290.000 đ.

## F2 — chi phí seat chưa phân bổ

| Ca     | Kết quả                                                                                                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VD-F2  | Sau tính tháng 10, báo cáo ghi 210.000 đ cho phòng và 100.000 đ chưa phân bổ. Trước khi tính tháng, khoản chưa phân bổ bằng 0.                          |
| VD-F2b | Unit xác nhận tháng chưa có dấu đã tính trả 0 và không đọc các dòng tiền của quyền.                                                                     |
| VD-F2c | Quyền theo vai không có phòng góp 310.000 đ vào mục quyền theo vai, 0 đ vào chưa phân bổ.                                                               |
| VD-F2d | Một seat có hai người giữ nối tiếp. Phòng chịu 150.000 đ, chưa phân bổ 160.000 đ, seat trống 0 đ. Hai trường hợp đi qua báo cáo tháng và tổng quan năm. |
| VD-F2e | Hai quyền có một ngày chưa phân bổ cho mỗi quyền, làm tròn riêng thành 20.002 đ.                                                                        |

Biến thể MUT-F2 đưa quyền theo vai vào chưa phân bổ làm VD-F2c ghi sai 310.000 đ. Biến thể cộng ngày rồi mới làm tròn làm VD-F2e trả 20.001 đ. Báo cáo theo năm cộng khoản chưa phân bổ vào tổng kho cùng các khoản đã có.

## F7 — dự báo quyền theo vai

VD-F7 đọc tổng quan năm ở ngày 15/10. Quyền 500.000 đ/tháng kéo dài đến 31/12 cho `roleRightForecast` bằng 1.500.000 đ. Khoản này đứng riêng, tổng chi phí kho và `sharedPoolUnallocated` giữ đúng số trước khi thêm quyền.

MUT-F7 bỏ tháng đang chạy làm còn 1.000.000 đ. MUT-F7 đưa dự báo vào `total` làm tổng tăng sai 1.500.000 đ. Cả hai bị VD-F7 phát hiện. Hai suite unit ngân sách qua 19 ca, suite PostgreSQL qua 7 ca gồm F1, F2 và F7.

## F3 — hóa đơn của kỳ gia hạn

VD-F3 thấy khoản năm ngày 01/12 của kỳ mới ghi ngày 15/12. VD-F3c thấy đúng hai khoản 01/10, 01/11 ở kỳ cũ và thêm khoản 01/12 ở kỳ mới sau hạn nộp. VD-F3b giữ mốc ghi nhận với thuê bao khai mới. VD-F3d giới hạn kỳ cũ ở 30/11 ngay cả khi còn dòng mở trong dữ liệu. Ba biến thể MUT-F3 đều bị các ca tương ứng phát hiện.

Đổi kỳ vọng cũ theo SPEC F3. Lịch kỳ đã có kỳ kế vẫn xuất hiện và kết thúc trước ngày kỳ kế bắt đầu. Các ca kỳ gia hạn kiểm cả mã kỳ và ngày phải trả. Chưa đối chiếu số tác vụ nhắc hóa đơn của toàn bộ bộ seed.

## F5 — trạng thái duyệt của phòng có Unit Cost Center

VD-F5 kiểm API trả `409 BUDGET_CYCLE.LOCKED` sau khi hai phòng có Unit Cost Center đã được duyệt, dù một phòng đang hoạt động chưa có Unit Cost Center. VD-F5b kiểm tập rỗng và tập chỉ có phòng chưa có Unit Cost Center đều chưa được duyệt. VD-F5c kiểm phòng bắt đầu có hiệu lực năm sau chỉ ảnh hưởng đến năm sau. Cả ba biến thể MUT-F5 đều bị ca tương ứng phát hiện. Hai suite PostgreSQL qua 8 ca, suite unit qua 42 ca.

## F12 — số tiền kho khả dụng khi chuyển sang phòng

- VD-F12 xác nhận lại khi quỹ thay đổi sau lúc xin mã. Ngày 30/11, chuyển 500.000 đ bị từ chối vì ước tính tháng 11 là 600.000 đ và chỉ còn 400.000 đ.
- VD-F12b kiểm ngày 01/11, xin mã 400.001 đ bị từ chối, xin mã và xác nhận đúng 400.000 đ thành công. Mỗi ca đặt lại quỹ hữu hiệu trước khi gọi API.
- VD-F12c kiểm năm sau không dùng tháng đang chạy. VD-F12d kiểm năm seat chưa có người giữ vẫn tính 1.500.000 đ và chỉ tính kỳ đang phục vụ.
- MUT-F12 bỏ phần tháng hiện tại, chia theo ngày hoặc bỏ thuê bao chưa có người giữ đều làm ca tương ứng nhận 201 thay vì 422.

Theo SPEC F12, ca VD-9 của `budget-pool-transfer.integration-spec.ts` giữ thêm một đồng cho seat tháng 12 và kiểm `runningMonthEstimate`. Hai suite PostgreSQL qua 13 ca, hai suite unit qua 24 ca.

CI hợp đồng HTTP của F2 phát hiện dữ liệu giả lập chưa có `roleRight`, `emergencySeat` và `unplaced`. Fixture đã bổ sung đủ ba trường do dịch vụ trả. Ca HTTP của `seat-month-charges` đã qua tại máy.

GAP-F1 tại `seed-rerun.integration-spec.ts`, [CI 51941876080](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51941876080). VD-3 lệch 33.909.000 đ so với ngưỡng 1.559.850 đ, VD-12 dùng 191,49% quỹ kho. Seed ghi dấu đã chốt cho tháng chưa sinh dòng tiền seat và chỉ xếp phòng từ ngày seed cho phần lớn người giữ. L #98 sửa đồng thời lịch xếp phòng và việc ghi tiền tháng. Phần này được tách và kiểm trước khi tích hợp F. Giữ các ngưỡng của `seed-rerun`.


## F3 — bộ lọc cam kết, số cơ sở và kỳ review

| Ca | Bằng chứng |
| --- | --- |
| VD-F4 | HTTP kiểm `releasable=true`, `false` và từ chối `state` khác `HELD`. PostgreSQL kiểm đúng tổng của trang và trả cam kết qua luồng chính. |
| VD-F6 | PostgreSQL giữ dòng Premium có 3 seat theo vai khi không còn seat trống. Phòng chỉ có 2 seat thường. Kho ghi 28.800.000 đ tiền theo vai trong tổng 70.800.000 đ. |
| VD-F8, VD-F8b | Chốt tháng 9 và đọc lại 500.000 đ theo vai, 100.000 đ chưa phân bổ, 200.000 đ khẩn cấp, tổng 800.000 đ. PostgreSQL từ chối sửa từng cột trước ký. Ảnh cũ vẫn đọc tổng 250.000 đ và ba khoản `null`. Ca chốt dựng số đầu vào tại `yearFigures`. |
| VD-F10, VD-F10b | Chuyển từ kho sang phòng tạo phiên bản do `FINANCE` quyết. Nâng cấp fixture cũ sửa 1 hàng có bằng chứng audit và giữ 1 hàng thiếu bằng chứng, dù tài khoản hiện không còn vai Finance. UPDATE và DELETE vẫn trả `23001`. |

Migration ghi số hàng đã sửa và số hàng thiếu bằng chứng vào NOTICE. Hai số trên là kết quả trên DB kiểm thử.
