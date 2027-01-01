# Review phần A, sửa sau review bản gộp `dev` (Neon, 01/01/2027)

**Kết luận: CHƯA ĐẠT, còn một lượt sửa nhỏ.** Mười trên mười một việc đúng. Việc A3 làm hỏng hóa đơn tiếng Anh có dòng giảm giá trong ngoặc; nguyên nhân gồm cả câu chữ của đề bài (điều phối viết thiếu dòng hàng). Chưa gộp vào `int/d6`.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                      |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`               |
| 2   | Nhánh, SHA                      | [x]        | `merge/d7-dev-vao-d6` `cd4c4c1b1c2730d19c1716e41ed1990c69005d61`, gốc `a6f36a5e6`, 12 commit, 18 tệp, +778 −80                  |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Đủ mọi tệp `src`. Không có `prisma/`                                                                                            |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Không kỳ vọng cũ nào bị nới. A10 đổi cách đo sang trung vị năm lần, giữ ngưỡng, đúng đề bài                                     |
| 5   | Đối chiếu đề bài, GAP           | [x]        | Mục 1. GAP-A1, A2-LOC, A2-TEST, A9, A-PROGRESS: duyệt. **GAP-A3: thay** bằng cách khác, Owner chốt `D01-3`                      |
| 6   | Kiến trúc                       | [x]        | Không đổi ranh giới module. CI `quality` xanh                                                                                   |
| 7   | Migration                       | [-]        | Không có                                                                                                                        |
| 8   | Production wiring               | [x]        | VD-A2e đi trọn từ xếp việc đọc tới nộp hóa đơn                                                                                  |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới. Biểu thức A1 đã tuyến tính; **cùng hàm còn hai đường chậm** (R3)                                               |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 10 đột biến: 8 đỏ, 2 lọt (mục 3)                                                                                                |
| 11  | CI, nightly đúng SHA            | [x]        | CI `53068730056` (job cuối 09:12 ngày 01/01), nightly `53068733602` (09:04). Đều xanh, chạy thật trong ngày 01/01               |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`, so hai bản trên 18.000 hóa đơn sinh tự động; tôi tự chạy lại. Không chạy chéo hãng: Codex hết hạn mức |
| 13  | Tra chéo                        | [x]        | `git show`, `git grep` đúng SHA                                                                                                 |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D6-SUA-B4-ADVERSARIAL-OPUS-2027-01-01.md`, nguyên văn                                                                   |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                           |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                        |

## 1. Từng việc

| Việc                    | Kết quả                                         |
| ----------------------- | ----------------------------------------------- |
| A1 biểu thức số hiệu    | Đúng: 11.900 chữ còn 1 ms                       |
| A2 giữ tên hãng         | Đúng. Thiếu chiều ngược lại (`D01-5`)           |
| **A3 giữ nghi ngờ dấu** | **Hỏng ca thường gặp** (R1), còn hở một ca (R2) |
| A4, A5 test ngày 01/01  | Đúng, 24/24 trên máy, chạy ngày 01/01           |
| A6 → A11                | Đúng                                            |

## 2. Phải sửa

| Mã     | Chuyện gì                                                                                                                                                                                                         | Bằng chứng tự chạy                                                                                                                                                 |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **R1** | Hóa đơn tiếng Anh có `Discount (500.00)`, AI trả hai lượt giống hệt nhau: bản cũ đọc đúng, bản mới trống tổng, thuế, đơn giá, số lượng. Kèm theo: hóa đơn VND ghi thêm giá USD trong ngoặc cũng mất phần điền sẵn | Điền đúng ở hóa đơn giảm giá, số kiểu Anh, hai lượt giống nhau: cũ 219, mới 177, bản thử 219 (trên 453). Hóa đơn VND: cũ 12.500.000, mới trống, bản thử 12.500.000 |
| **R2** | Lượt hai mất ô tổng nhưng có thuế âm thì vẫn mất nghi ngờ và tự điền                                                                                                                                              | `Total (2,200.00)`, `Tax credit (200.00)`: cũ và mới đều điền 52.000.000, bản thử để trống                                                                         |
| **R3** | `verifyCeilingSpans` còn hai đường chậm, có từ trước: dò ngày trong căn cứ, và mở rộng cụm số tiền                                                                                                                | 7.267 ms và 3.051 ms; bản thử 157 ms và 3 ms, 60.000 văn bản ngẫu nhiên cho kết quả giống hệt                                                                      |
| **R4** | Thuế âm mà AI không đọc ra tạm tính: điền tổng làm tiền hàng, có từ trước                                                                                                                                         | Tạm tính 200, thuế −20, tổng 180: điền 180. Owner chốt để trống (`D01-4`)                                                                                          |

**Bản thử của điều phối:** `ban-thu-dieu-phoi-sua-b4-2027-01-01.diff.txt`. Để tham khảo, không phải mã sản phẩm: chưa có test mới, ESLint báo `trySecondPass` vượt độ phức tạp. Đã chạy: typecheck sạch, 1.919/1.919 unit của `ai-assist` (đổi một dòng kiểm gắn với cách cũ), điểm 94 hóa đơn đã lưu không đổi (`holdout-2` 990/1057, `tune-2` 894/949).

| 18.000 hóa đơn sinh tự động | Điền đúng | Trống  | Điền sai |
| --------------------------- | --------- | ------ | -------- |
| Trước phần A (`a6f36a5e6`)  | 6.337     | 11.630 | 33       |
| Phần A (`cd4c4c1b1`)        | 5.910     | 12.057 | 33       |
| Bản thử                     | 6.175     | 11.816 | 9        |

So với trước phần A, bản thử để trống thêm 162 ca từng điền đúng; các ca xem mẫu đều là hai lượt AI trả lệch nhau ở ô có dấu. Chín ca điền sai còn lại: AI không đọc ra cả tạm tính lẫn thuế, hệ thống lấy tổng; ô mang nhãn _cần kiểm tra_. Có từ trước, **không sửa ở lượt này**.

## 3. Đột biến

- **Đỏ (8):** bỏ đọc nhờ ngôn ngữ kia; luôn lấy tên lượt một; không giữ tên; bỏ chặn `signConflict`; giấy hoàn tiền không thêm lý do; ghi đè lý do; bỏ điều kiện có chữ trong biểu thức số hiệu; bỏ `year_start_seat_holds`.
- **Lọt (2):** bỏ điều kiện lý do `AMBIGUOUS` (tương đương: chữ không có trong văn bản thì không có chỗ in âm); số âm chỉ xét ô tổng (đoạn này sẽ bỏ).

## 4. Phạm vi đã làm

- **Tự chạy:** typecheck; integration ba tệp 30/30; HTTP 46/46; unit `ai-assist`; so ba bản trên 18.000 hóa đơn và 94 hóa đơn đã lưu.
- **Chỉ dựa vào CI:** lint trọn repo, integration còn lại, e2e, năm luồng.
- **Chưa làm:** gọi AI thật. Chưa biết AI thật trả số giảm giá có dấu hay không, nên chưa biết R1 gặp nhiều tới đâu. Đo ở việc D1c sau khi sửa xong.
- 94 hóa đơn mẫu không có mẫu nào như R1, nên điểm số không tự lộ lỗi này.
