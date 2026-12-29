# Đợt 5 — câu hỏi cần Owner chốt trước khi viết SPEC (21/12/2026)

Nguồn: `01-research-astra.md` (Tool ↔ BE ↔ MF-5), `02-tool-flows-astra.md` (từng luồng của Tool). Điều phối đã kiểm các điểm ở §1 trên code `Tool-SEP` `8d62838` và BE `4fc6f0cdc`. Chưa chạy thử Tool thật.

## 1. Đã kiểm trên code

| Điểm                                                                                                    | Bằng chứng                                                                                               |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Desktop kiểm tài khoản AI trước khi hỏi BE; BE từ chối mà chưa thu thì vẫn tạo báo cáo tại máy          | `desktop_worker.py` `upload_main`                                                                        |
| Lịch chạy bản nguồn tạo báo cáo trước, hỏi BE sau                                                       | `scripts/scheduled_upload.ps1`                                                                           |
| Hook Antigravity và bộ nhận telemetry Claude ghi dữ liệu mà không hỏi trạng thái BE                     | `agy_invocation_hook.py`, `claude_otel.py` `do_POST`                                                     |
| Tool tự `codex logout` một lần khi thiếu cửa sổ quota                                                   | `desktop_accounts.py`                                                                                    |
| Ngày bị BE từ chối vẫn báo `uploaded: true`                                                             | `be_uploader.py` `upload`                                                                                |
| Gỡ cài đặt không nhắc tới credential                                                                    | `desktop_uninstall.py` (tìm không thấy)                                                                  |
| Báo cáo HTML ghi "không tải lên, không gửi đi" dù có luồng gửi BE                                       | `report_html.py`                                                                                         |
| BE: ngày 0 response vẫn tính là "đã xuất hiện" ⟹ có thể đổi G3 thành G4 và qua cổng danh tính chưa khớp | `usage-evidence.service.ts` `employeeOfCollector`, `usage-assessment.policy.ts`, `usage-gates.policy.ts` |

## 2. Câu hỏi

| #   | Câu hỏi                                                          | Khuyến nghị                                                     | Phương án khác                                                                             |
| --- | ---------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1   | Phạm vi trước 30/12                                              | **5A:** chạy đầu–cuối bằng dữ liệu theo máy và báo cáo của hãng | Làm luôn kênh theo tài khoản AI: thêm thông báo mới, migration, quyền riêng tư; rủi ro trễ |
| 2   | Máy đã bị dừng thu                                               | **Dừng cả thu và gửi**                                          | Chỉ dừng gửi                                                                               |
| 3   | Không liên lạc được BE                                           | **Không thu**, có mạng lại thì gửi bù từ lịch sử còn trên máy   | Cho thu tạm trong một thời hạn                                                             |
| 4   | Hook Antigravity, telemetry Claude                               | **Tắt ở bản chạy với công ty**                                  | Giữ, thêm cổng kiểm riêng cho từng cái                                                     |
| 5   | Tự `codex logout`                                                | **Bỏ**, chỉ cảnh báo                                            | Hỏi trước khi logout                                                                       |
| 6   | Codex / Claude dùng chung lịch sử giữa CLI, extension và Desktop | **Thu cả**, ghi rõ trong thông báo cho nhân viên                | Chỉ CLI, phải lọc và mất một phần số liệu                                                  |
| 7   | Tool báo 0 response                                              | **Không** tính là đã xuất hiện                                  | Giữ như hiện nay                                                                           |
| 8   | Gửi bù khi mất mạng                                              | **14 ngày**, chia lô tối đa 7 ngày                              | Giữ 7 ngày                                                                                 |
| 9   | Lịch 17:00                                                       | Lần chạy thử đầu **hỏi từng lượt**; sau đó xác nhận một lần     | Tự gửi ngay từ đầu                                                                         |
| 10  | Đổi người giữ máy                                                | **Bắt buộc xóa** credential và dữ liệu của người cũ trong Tool  | Để người dùng chọn                                                                         |
| 11  | Có nhân viên dùng lại sau khi đã sinh khuyến nghị thu hồi        | BE **kiểm lại khi nhận dữ liệu mới**                            | Chờ lượt quét sau                                                                          |

Một workspace cho mỗi ứng dụng ở lần chạy thử (nhiều workspace là backlog #22).

## 3. Sau khi chốt

Viết SPEC/PLAN 5A thành hai làn song song: Tool (`Tool-SEP`) và BE (`usage`, `optimization`). Làn BE không đụng làn T; làn S Đợt 4 có đổi cách đọc seat nên phải chạy lại ca đổi gói sau khi tích hợp.
