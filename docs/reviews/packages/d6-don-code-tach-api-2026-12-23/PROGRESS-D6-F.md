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
