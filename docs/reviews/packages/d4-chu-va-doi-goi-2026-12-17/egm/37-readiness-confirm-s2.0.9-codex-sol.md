# Codex (gpt-6.2-sol, high, chỉ đọc) — readiness xác nhận hẹp — SPEC-S 2.0.9 trên `8e28d5dc8` — 21/12/2026 — NGUYÊN VĂN

Đã dùng persona EGM Implementation Readiness, chuẩn `implementation-readiness-standard` và skill `verification-before-completion` để đối chiếu SPEC 2.0.9 với SHA `8e28d5dc84ff8fbadf7216946224b2b8c3cc7b8e`.

| Điểm xác nhận | Kết quả | Bằng chứng |
|---|---|---|
| VD-41(b) | **ĐÃ** | Mở `N` ngày **03/01/Y+1** qua được §5.1. `S` chưa có kỳ kế, `L` đã bắt đầu trước 03/01 và vẫn là quyền đang giữ trên `S`. Fixture giữ các điều kiện K2, `FIXED`, seat trống, tài khoản kế thừa và không có tác vụ thu hồi. Sau khi hoàn tất ngày **05/01**, route `/outcome` nhận hồ sơ legacy `DECIDED` và cho ghi kỳ kế bắt đầu **03/01**. Carry chỉ chọn `L` vì `N.valid_from = startDate`, tạo `L′ [03/01, 05/01)` và lùi `L.valid_until` về **03/01**, thỏa CHECK. Ca (i) ghi đúng **một** hàng dấu vết. Lượt đầu năm đọc đuôi `L′`, giữ **310.000** cho tháng 1, ghi đúng một `REVOKED` **270.000** và để lại **40.000**. `RQ-B` vẫn có cam kết Y+1 và một `LATE_GRANT` **80.000**. Lượt dùng số duyệt đã lưu, giá ngày 01/01 và ngày cấp 05/01. `SPEC-S-2.0.md:106–118,148,370,378–379,535` · `renewal-outcome.service.ts:240–248,301–351` · `assignment.policy.ts:83–89` · `assignment-carry.repo.ts:29–44` · `open-grant-task.repo.ts:199–223` · `year-start-commitments-batch.service.ts:354–369,494–528` · `subscription-priced.repo.ts:154–175` · `seat-release.policy.ts:167–217`. |
| Giới hạn đã biết, backlog 144 | **ĐÃ** | Khi `N` đã hoàn tất, vẫn đủ điều kiện carry và có `valid_from < startDate < granted_on`, carry hiện tại hạ `N.valid_until` về `startDate`. Với CHECK S1, thao tác đó làm giao dịch ghi kết quả gia hạn rollback. Mô tả nhất quán với kiểm tra `TARGET_NOT_SERVING` lúc hoàn tất, quy định giữ nguyên carry và mốc bằng nhau của VD-41(b). `SPEC-S-2.0.md:67,75,141–144,285,379` · `subscription-renewal-seat.repo.ts:19–20,37–53` · `assignment.policy.ts:83–89` · `assignment-carry.repo.ts:42–44`. |

Bảng lỗi mới: không có.

Xác nhận bằng đọc mã và tính lại số tiền. Chưa chạy PostgreSQL hoặc integration test.

**SẴN SÀNG cho Neon bắt đầu.**
