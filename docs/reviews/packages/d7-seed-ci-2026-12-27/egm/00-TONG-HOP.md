# EGM Đợt 7 — tổng hợp

## Phần A (seed), SPEC 0.6, PLAN 0.2 — 30/12/2026: CHƯA ĐẠT ⟹ SPEC 0.7, PLAN 0.3

Ba vai chính, Opus `medium` thay Codex theo `D25-24` ([01](01-main-0.6-opus-2026-12-30.md)). Phiên chính kiểm trên mã `e0a3368d0`: D-1, D-2, D-3, C-1, C-4; tính lại độc lập số ghế, tiền ghế trống, Dự phòng kho và số hóa đơn: khớp báo cáo.

| Điểm                                                                    | Xử lý                                                                                                                                            |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-1, D-2, D-5 (số ghế từ 01/01/Y làm hỏng bước việc rà kho, phiếu lệch) | Owner chọn tháng liền trước ngày nạp, `D30-16`                                                                                                   |
| D-3 (kho 85 tới 95 % không đạt ở phần lớn ngày)                         | Owner chọn tính theo ngày nạp, `D30-17`, mục A11. Thử thêm mọi ngày 2027, 2028: trần năm không vượt 1,2 lần                                      |
| D-4 (Claude có 30 triệu ghế trống)                                      | Owner chọn không có dữ liệu cũ, `D30-18`                                                                                                         |
| D-6 (chênh hóa đơn thiếu trong Dự phòng kho 2026)                       | Lượt 02 chứng minh sai: chênh ghi vào tháng ký. Dự phòng 18 triệu; giữ VD-7H9                                                                    |
| C-1                                                                     | Nhận: cho sửa `demo-accounts.api.ts`, giữ một chỗ mở giao dịch và ghi audit                                                                      |
| C-2, C-3, C-4, C-5, C-7, C-8, D-7                                       | Nhận theo đề xuất                                                                                                                                |
| I-1, C-6                                                                | Làm khác: `withHistory(fixture)` thay cho cờ trong ngữ cảnh. Không có lịch sử thì chạy đúng như chặng 1, nên không phải đổi kỳ vọng các suite cũ |
| I-2 → I-10                                                              | Nhận theo đề xuất; thêm 08/01/2027 vào `seed-dates`                                                                                              |

## Phần A, SPEC 0.7, PLAN 0.3 — 30/12/2026: CHƯA ĐẠT ⟹ SPEC 0.8, PLAN 0.4

Bốn vai nhẹ và phần readiness của chỗ mới sửa, Opus `medium` ([02](02-light-0.7-opus-2026-12-30.md)). Phiên chính kiểm trên mã R-1, R-2, V-2, R-5 và bộ đếm mã ký: đúng. Chạy lại Dự phòng kho mọi ngày 2027, 2028 theo công thức mới: 10,8 tới 44,6 triệu, trần không vượt 1,2 lần.

| Điểm                                           | Xử lý                                             |
| ---------------------------------------------- | ------------------------------------------------- |
| R-1 (20 mã ký một giờ)                         | Owner chọn lệnh seed tự lấy mã, `D30-19`          |
| R-2, S-2 (chênh hóa đơn ghi vào tháng ký)      | Bỏ chênh khỏi công thức; 18 triệu                 |
| Z-1                                            | Task 0: nạp thử ba ngày tháng 1 trước             |
| Z-2                                            | Cảnh diễn kiểm trên bản có lịch sử                |
| Z-3                                            | Owner chọn gộp khi ba ngày tháng 1 xanh, `D30-20` |
| V-1, V-2, H-1 → H-5, S-1, S-3 → S-5, R-3 → R-7 | Nhận theo đề xuất                                 |
| R-8 (chuông đầy thông báo hóa đơn cũ)          | Nhận, chỉ khi không che thông báo dùng để diễn    |

## Readiness, SPEC 0.8, PLAN 0.4 — 30/12/2026: chặng 1 ĐẠT, chặng 2 CHƯA ĐẠT ⟹ SPEC 0.9, PLAN 0.5

Opus `medium` ([03](03-readiness-0.8-opus-2026-12-30.md)). Phiên chính kiểm C-1, C-2 trên mã: đúng, cổng `module-graph` cấm `NotificationsModule` trong đồ thị seed.

| Điểm                    | Xử lý                                                                   |
| ----------------------- | ----------------------------------------------------------------------- |
| C-1, C-2                | Nhận: ghi thẳng kho mã và sổ ghế bằng lớp thấp hơn, không kéo thông báo |
| R-1 (117 thư biên nhận) | Theo `D30-19` _không gửi thư_: chọn (a), thư về địa chỉ demo            |
| R-2                     | Nhận: `history.invoices` trước `demo.invoice-period-tasks`              |
| N-1 → N-12              | Nhận                                                                    |

Còn: kiểm lại Task 7 → 9 một lượt trước khi giao chặng 2.

## 31/12/2026: phần B (CI) và chặng 2 của phần A

Phiên chính kiểm từng điểm Critical và Required trên mã trước khi sửa.

| Lượt | Kết quả | Xử lý |
| --- | --- | --- |
| [04](04-ci-main-0.2-codex-astra-2026-12-31.md): PLAN-CI 0.2, ba vai chính, Codex astra | Chưa đạt | Sửa thành 0.3 |
| [05](05-ci-light-readiness-0.3-opus-2026-12-31.md): PLAN-CI 0.3, bốn vai nhẹ và readiness, Opus | 1 Critical, 11 Required | Sửa thành 0.4; Owner chọn `D31-15` |
| [07](07-ci-readiness-0.4-opus-2026-12-31.md): PLAN-CI 0.4, readiness, Opus | 0 Critical, 7 Required, đều sửa bằng chữ | Sửa thành 0.5. Phiên chính tự đối chiếu bảy chỗ với `ci.yml`, `nightly.yml`; không chạy lượt thứ tư. **Giao được**: [PROMPT-D7-CI.md](../PROMPT-D7-CI.md) |
| [06](06-seed-chang-2-readiness-opus-2026-12-31.md): PLAN-SEED 0.6, chặng 2, Opus | 4 Required | Sửa thành 0.7 |
| [08](08-seed-chang-2-xac-nhan-opus-2026-12-31.md): PLAN-SEED 0.7, xác nhận, Opus | **Đạt**, 3 Nit | Nhận cả ba, bản 0.8. Giao sau khi chặng 1 đã gộp |
