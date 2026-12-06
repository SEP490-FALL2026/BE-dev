# Quyết định đổi gói của một người — **Owner chốt 03/12**

Owner 03/12 chốt Q-1…Q-9 (`coordinator-2026-12-03/DECISIONS.md:90-92`). Q-7…Q-9 thêm theo `REVIEW-opus.md` §4. SPEC/PLAN 2.0 viết theo cột **Đã chốt**.
Ví dụ: NV-ENG4 giữ ChatGPT **Plus** (`K1`, 500.000 đ/tháng) và xin ChatGPT **Team** (`K2`, 625.000 đ/tháng).

| #   | Câu                                                                                     | Đã chốt (Owner 03/12)                                                                                                                                                    | SPEC 2.0   |
| --- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| Q-1 | "Một người một gói của một phần mềm" là luật chặn hay cảnh báo? Cờ ngoại lệ?            | **Chặn (GH-4)** cho gói `K1`/`K2` cùng ứng dụng; bắt khai "thay cho"; **không cờ ngoại lệ** (ngoại lệ thật ⟹ IT tách ứng dụng trong danh mục)                            | §3.1       |
| Q-2 | Kiểm ngân sách Request đổi gói theo gộp hay trừ phần gói cũ?                            | **Toàn bộ gói mới** (như Request cấp mới thường); phần gói cũ tự trả về khi thu hồi xong                                                                                 | §4         |
| Q-3 | Hạn tác vụ thu hồi gói cũ?                                                              | **Ngày cấp gói mới + 2 ngày làm việc**                                                                                                                                   | §3.3       |
| Q-4 | Request nhóm có "thay cho" không?                                                       | **Không:** dòng của người đang giữ gói khác bị từ chối `HOLDS_OTHER_PLAN`; người đó gửi Request cá nhân                                                                  | §3.1       |
| Q-5 | Có thay `QĐ-90d`?                                                                       | **Có QĐ mới** thay phần `F-16` (đổi gói của một người được hiện thực bằng Request cấp mới có "thay cho"); **giữ `F-24`** chỉ đặc tả                                      | §3.5, §10  |
| Q-6 | Đổi tại chỗ cùng thuê bao làm ngay?                                                     | **Hoãn.** Cấp đổi gói trên cùng thuê bao trả lỗi rõ `PROVISIONING.SWITCH_SAME_SUBSCRIPTION` thay cho lỗi trùng seat (23P01)                                              | §3.4       |
| Q-7 | Gói cũ `K1` đã trả trước (Plus tháng/năm) khi đổi giữa kỳ?                              | **Chấp nhận trả song song** tới hết kỳ đã trả; người duyệt thấy cảnh báo "Gói cũ đã trả trước tới …"; hoàn tiền của hãng xử lý **ngoài hệ thống**                        | §4         |
| Q-8 | Ghế đang có tác vụ thu hồi (ghost seat, hết hạn, giảm thuê bao) có làm "thay cho" được? | **Được.** Cấp xong chỉ **thêm lý do** `PLAN_SWITCH` vào tác vụ đang có                                                                                                   | §3.1, §3.3 |
| Q-9 | Quyền theo vai (Super Admin, Người duyệt chi) trong GH-4?                               | **Không tính** vào GH-4 và **không bị thu hồi** qua đổi gói; nhận diện = chuỗi quyền không có Request + người giữ đang mang vai (§3.6; giới hạn sau thôi vai ghi ở §3.6) | §3.6       |

## Người viết SPEC tự quyết (đã qua review, Owner không phản đối)

- Request đổi gói **vẫn đếm GH-2**; không đổi được "thay cho" sau khi gửi (rút và gửi lại); lý do `PLAN_SWITCH` không rút được; không ghi "tiết kiệm" vào KPI.
- Cột mới `switch_from_assignment_id`, không dùng lại cột R-49; `K4` ngoài luật.
- Request tiếp tục trễ (chuyển thành Request cấp mới cùng gói) không bị GH-4.
- Lỗi khi mở thu hồi lúc hoàn tất cấp: quyền đã hết ⟹ bỏ qua; hệ thống từ chối thu hồi ⟹ cấp vẫn xong, IT được báo thu hồi tay; lỗi lập trình ⟹ hoàn tất cấp hỏng (SPEC §3.3).
- AI: loại gói đang được thay khỏi dữ kiện "đang giữ gói cùng nhóm".
