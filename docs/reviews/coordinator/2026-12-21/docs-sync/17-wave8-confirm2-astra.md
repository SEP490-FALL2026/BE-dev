**5/5 Required đã sửa đúng.**

| Lỗi           | Kết quả                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1. 4E         | ✅ Lan: 12 × 550.000 = **6.600.000**. Figma: 2 × 375.000 × 12 = **9.000.000**.                                   |
| 2. K2 cấp trễ | ✅ Ghi GAP trung thực, phân biệt yêu cầu QĐ-116ah với hiện thực chưa xác minh.                                   |
| 3. 4D         | ✅ Phòng cũ giữ 10 × 495.000 = **4.950.000**, không bù trừ. Phòng mới cam kết riêng 7 × 450.000 = **3.150.000**. |
| 4. UC62       | ✅ Đúng ngoại lệ Request nhóm và phân biệt `QUEUED` với tác vụ đang làm dở.                                      |
| 5. UC56       | ✅ Đúng ngoại lệ quyền theo vai K2, chi phí thuộc kho.                                                           |

**Lỗi mới:** Không phát hiện trong diff. `git diff --check` và `uc_build.py --check` đều PASS.

**Kết luận: GO — push được.** GAP K2 vẫn chờ đối chiếu code, không chặn lượt xác nhận tài liệu này.
