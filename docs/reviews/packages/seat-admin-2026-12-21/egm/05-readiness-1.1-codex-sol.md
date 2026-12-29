**CHƯA SẴN SÀNG giao Neon.** D21-11 đã chốt luật `MEMBER`, nhưng SPEC 1.1 chưa đủ để chạy seed §4 và PROMPT vẫn có thể dẫn Neon tới SPEC 0.1.

**Đối chiếu từng phát hiện cũ**

| Phát hiện 1.0                    | Xác nhận                                                                                                                                                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1 trái quyết định Owner         | **Đã xử lý.** D21-11 duyệt miễn `MEMBER` cho admin đã khai còn làm việc. `ACTIVITY` và hồ sơ cũ giữ nguyên.                                                                                                                  |
| Hai Request admin kẹt MF-1       | **Một phần.** Trưởng phòng ITO mới có vai `MANAGER` đúng quyết định. Cặp người xin, người có quyền cấp và dòng kho đủ ghế vẫn chưa chốt.                                                                                     |
| T1 làm mất ca demo `NV-ITA2`     | **Đã xử lý trong SPEC.** Thay ca `MEMBER` bằng nhân viên thường. VD-7 cần kiểm thêm `NV-ITA2` vẫn có tên, không hoạt động, không có ghế ChatGPT và không có evidence `MEMBER`.                                               |
| Phạm vi workspace                | **Một phần.** Đã chốt phạm vi toàn ứng dụng, loại dòng đóng và chỉ fallback cho thuê bao không dòng. Điều kiện vẫn có thể nhận kỳ nháp, chưa bắt đầu hoặc đã hết hạn. Chốt mốc hiệu lực cho cả hai nhánh và thêm ca âm VD-5. |
| Admin nghỉ, bị chặn hoặc mất vai | **Đã xử lý.** Dùng `workingAdminsAmong` trong cùng `DbTx`, có VD-6 và MUT-6.                                                                                                                                                 |
| VD/MUT chưa bám đường ghi        | **Đã xử lý.** Có ca hồ sơ cũ, `ACTIVITY` riêng, khác ứng dụng cùng vendor, hai nhánh truy vấn và khử trùng trên DB thật.                                                                                                     |
| Allowlist và lệnh kiểm           | **Một phần.** Đã có CI chạy tay, đối chiếu SHA và apply lại. Cần pin SPEC/PROMPT từ `b59056d50` trong bước bắt đầu, ghi đường dẫn log cụ thể và mở allowlist cho các tệp seed bị tác động.                                   |
| Tên, kiểu, `DbTx`, cổng docs     | **Đã xử lý.**                                                                                                                                                                                                                |

**Lỗi mới và sửa tối thiểu cho §4**

- **R07–R09 và R53.** Chốt người gửi R07–R09 ở phòng không trưởng có Cost Center. Chuyển cả ba IT Admin hiện tại khỏi ITO sẽ làm mất người xin cho hai Request mới. Riêng R53 của `NV-ITO1` sẽ vào `PENDING` khi ITO có trưởng phòng, còn runner đòi `WAITING_CONTROLLED`. Đổi đích trước điều chuyển của R53 thành `PENDING`, giữ `CANCELLED/SYSTEM_BENEFICIARY_TRANSFERRED` sau điều chuyển và mở allowlist cho `shared-demo-v5-usage.spec.ts`.
- **Hai ghế từ kho.** `NV-ITA1` đã có ghế cả ChatGPT Business lẫn GitHub Team. `NV-ITA2` là ứng viên GitHub sẵn có, nhưng fixture chưa có cặp thứ hai hợp lệ. Chốt cho từng Request mã, người xin, workspace, dòng và số ghế trống lúc cấp, cùng IT khác có quyền cấp cho ITO. VD-7 phải xác nhận người cấp thực tế, nguồn ghế từ kho và `CC-ITO`.
- **Gate tổ chức, ngân sách và chạy lại.** `shared-demo-v5-organization.spec.ts` khóa số người, số phòng và ITO là phòng duy nhất không trưởng. Thêm trưởng ITO cũng khiến seed ngân sách đi qua BM-10, làm đổi snapshot đề xuất Y+1. Mở allowlist cho các tệp liên quan và ghi chính xác kỳ vọng đổi trong SPEC. Với VD-7, chạy `--continue` trên cùng DB, kỳ vọng exit `2` và hai Request, tác vụ cấp, ghế không phát sinh thêm.

Đối chiếu tĩnh trên mã `8e28d5dc8`. Chưa chạy seed, test hoặc CI.
