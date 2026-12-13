# Điều chỉnh test W8 · làn AI

| Gói | Điều chỉnh                                                                                                                    | Lý do                                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A5a | Fixture kiểm trần 12 quan hệ nhóm dùng fact công cụ tương đương thay cho TERM, có thêm ca riêng kiểm TERM lưu do backend tính | TERM đã rời danh sách quan hệ hỏi model theo W8-ANL-01                                  |
| A6a | Bổ sung danh sách gói và người vào kỳ vọng lỗi/audit hiện có                                                                  | W8-XCK-01 đưa các trường tùy chọn vào response và bản ghi                               |
| A6b | Cố định thời gian của spec confirmation ở tháng 11/2026                                                                       | Bốn kỳ vọng `varianceMonth` dùng tháng 11 cố định, trong khi service lấy tháng hiện tại |
| A8  | Kiểm tham số locale ở lời gọi từ controller                                                                                   | Controller giờ chuyển ngôn ngữ đã nhận diện vào tầng trình bày                          |

## Review vòng 1

| Mục | Ca được cập nhật                                                                                                                  | Lý do                                                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F5  | `invoice-reconciliation.integration-spec.ts` đặt `MODEL` trước khi kiểm bản đọc SIMULATED                                         | Ca xác nhận MODEL bỏ qua bản đọc SIMULATED, rồi đổi mode để kiểm fallback demo. F5 dùng chung `ProviderModeService` trong cả luồng đọc và ghi bản chụp. |
| F7  | `analysis-findings.policy.spec.ts` bỏ ca “contrary term” dựa trên kết quả từ model                                                | TERM do backend tính từ lý do nghiệp vụ và thời hạn được yêu cầu, được kiểm bởi các ca TERM xác định.                                                   |
| F7  | `cross-check-confirmation.integration-spec.ts` thêm confirmation vào “approves a passing request”                                 | Ca kiểm thêm rằng confirmation thừa không sinh audit override khi đối chiếu đã PASS.                                                                    |
| F7  | `invoice-reading.service.spec.ts` bỏ mock `latestFailed` và chuyển các ca lỗi tạm thời sang `invoice-reading.integration-spec.ts` | Kho đọc mới chỉ tìm dòng đang sống. Hai ca hồi quy lưu dòng FAILED thật trước khi POST lại.                                                             |
| F11 | `password-forgot-http.integration-spec.ts` kỳ vọng `Đã tiếp nhận yêu cầu đặt lại mật khẩu.`                                       | A7a2 cung cấp bản dịch vi cho `AUTH.PASSWORD_RESET_REQUESTED`.                                                                                          |
| F11 | `password-reset-http.integration-spec.ts` kỳ vọng `Đã đặt lại mật khẩu.`                                                          | A7a2 cung cấp bản dịch vi cho `AUTH.PASSWORD_RESET`.                                                                                                    |
| F11 | `password-change-http.integration-spec.ts` kỳ vọng `Đã đổi mật khẩu.`                                                             | A7a2 cung cấp bản dịch vi cho `AUTH.PASSWORD_CHANGED`.                                                                                                  |
| F11 | `super-admin-recovery-forgotten-password.integration-spec.ts` kỳ vọng `Đã tiếp nhận yêu cầu đặt lại mật khẩu.`                    | Luồng khôi phục dùng cùng mã `AUTH.PASSWORD_RESET_REQUESTED`.                                                                                           |
| F11 | `invocation-content-http.integration-spec.ts` kỳ vọng `Đã lấy nội dung lần gọi AI.`                                               | A7a1 cung cấp bản dịch vi cho `AI.CONTENT_READ`.                                                                                                        |
| F12 | `decision-analysis-scan.integration-spec.ts` kiểm riêng TERM `SILENT` và duy nhất lần thử 1                                       | Khi model trả sai, backend vẫn lưu TERM. Các phần cần đầu ra model rỗng.                                                                                |

## Review vòng 4

- R4-1/R4-2 cập nhật fixture chủ ngữ, danh sách bí danh và phiên bản dấu vân tay trong `analysis-postcheck.policy.spec.ts` và `analysis-context.policy.spec.ts`. Thêm probe phủ định, chủ ngữ bên thứ ba, tên gói và câu hỏi trạng thái T03.
- R4-4 dùng ca phủ định tuyệt đối cho kỳ vọng mâu thuẫn. Câu phủ định có mục đích và câu nghi vấn có ca âm riêng.
- R4-6 cập nhật nội dung lỗi tệp hóa đơn trong HTTP spec và trường nguồn trong fixture hợp đồng v2. Các mã lỗi và HTTP status giữ nguyên.
