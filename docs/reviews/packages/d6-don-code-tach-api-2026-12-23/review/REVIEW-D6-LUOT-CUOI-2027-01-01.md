# Review lượt sửa cuối của Đợt 6 (Neon, 01/01/2027)

**Kết luận: ĐẠT, gộp được vào `int/d6`.** Không còn lỗi phải sửa. Năm ca test bổ sung đưa vào gói AI đầu tiên của Đợt 7.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                    |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                             |
| 2   | Nhánh, SHA                      | [x]        | `merge/d7-dev-vao-d6` `6a3656d59333747aba720e7cae8a78936ac2175a`, gốc `cd4c4c1b1`, 5 commit, 11 tệp, +639 −36                                                 |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Bốn tệp `src` không phải test. `invoice-span.policy.ts` giống hệt `a6f36a5e6`. Không có `prisma/`                                                             |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Một dòng kiểm ở VD-A3a, VD-A3b đổi `'vi'` thành `'en'`, đúng đề bài. Còn lại là ca mới                                                                        |
| 5   | Đối chiếu đề bài, GAP           | [x]        | C1 → C5 đủ, 13 `VD` có test. GAP-C1-NEG-CELLS: duyệt, **tốt hơn bản thử của điều phối** (quét đủ dòng của lượt hai). GAP-C1-TEST, C4-TEST, C5-PROGRESS: duyệt |
| 6   | Kiến trúc                       | [x]        | Hàm tách nhỏ trong cùng tệp, không đổi ranh giới module. CI `quality` xanh                                                                                    |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                      |
| 8   | Production wiring               | [x]        | `trySecondPass` gọi `chooseSecondPassResult`; integration VD-A2e đi trọn từ xếp việc đọc tới nộp hóa đơn                                                      |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới. Hai đường chậm: 7.267 ms và 3.051 ms còn 328 ms và 4 ms                                                                                      |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 13 đột biến: 7 đỏ, 6 lọt (mục 2)                                                                                                                              |
| 11  | CI, nightly đúng SHA            | [x]        | CI `53079072606` lần chạy 2 (xong 11:19 ngày 01/01), nightly `53079076527` (10:38). Xanh. Lần chạy 1 đỏ một ca 503: mục 3                                     |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm (`D20-1`). Cách sửa đã được so trên 18.000 hóa đơn ở lượt trước; bản này cho kết quả giống hệt bản thử                                     |
| 13  | Tra chéo                        | [x]        | `git show`, `git grep` đúng SHA                                                                                                                               |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng subagent ở lượt này                                                                                                                                |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                                                         |
| 16  | Sau merge                       | [x]        | `int/d6` `84b58fa2ae99ff4b1716c3816a5c77ef46550c9a`, 0 tệp khác `6a3656d59`, đã có `dev` `c0765cf00`. Không có migration mới                                  |

## 1. Kết quả đo

| 18.000 hóa đơn sinh tự động      | Điền đúng | Trống      | Điền sai |
| -------------------------------- | --------- | ---------- | -------- |
| Trước các lượt sửa (`a6f36a5e6`) | 6.337     | 11.630     | 33       |
| Lượt trước (`cd4c4c1b1`)         | 5.910     | 12.057     | 33       |
| **Bản này**                      | **6.175** | **11.816** | **9**    |

- So từng hóa đơn với bản thử của điều phối: **0 khác biệt trên 18.000**.
- 94 hóa đơn đã lưu: `holdout-2` 990/1057 (93,7 %), `tune-2` 894/949 (94,2 %), không đổi.
- 60.000 văn bản giao Trần ngẫu nhiên: kết quả giống hệt bản trước khi tối ưu.

## 2. Đột biến

- **Đỏ (7):** bỏ nhánh giữ nghi ngờ; trả lượt một kiểu `vi`; số âm không tính dòng hàng; không lấy tên lượt một; không xét `taxTotal` âm; mất lý do ở ô tiền; bỏ qua cả chỗ khớp ngoài cửa sổ.
- **Lọt (6), đã chạy thử bốn đường, mã chạy đúng, chỉ thiếu test:**

| Đột biến lọt                                                | Ca cần thêm                                                                          |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Giữ lượt một vì lệch số hóa đơn, không lấy tên của lượt hai | Hai lượt khác số hóa đơn, tên chỉ có ở lượt hai ⟹ giữ số lượt một, tên `Figma, Inc.` |
| Thuế âm chỉ xét ô tổng thuế                                 | Thuế âm chỉ có ở dòng thuế, thiếu tạm tính ⟹ để trống, `AMBIGUOUS`                   |
| Số âm không tính dòng thuế                                  | Lượt hai chỉ có dòng thuế là số âm ⟹ được chọn                                       |
| Ô trống không cần lý do `AMBIGUOUS`                         | Ô lượt một không có, lượt hai cũng không có ⟹ vẫn chọn lượt hai                      |
| Bỏ điều kiện lượt hai cũng nghi ngờ                         | Cả hai lượt nghi ngờ ⟹ để trống tiền, các ô khác theo lượt hai                       |
| Tìm `ngay` ở cả phần trước `so`                             | Không thêm: 60.000 văn bản cho kết quả giống hệt bản cũ                              |

## 3. Lỗi 503 ở lần chạy CI đầu

- Ca `US-04-01 AC-14` của `application-retirement-http` nhận 503 khi tạo phần mềm. Nhật ký PostgreSQL: lệnh ghi một dòng vào `audit_events` bị hủy vì quá 5 giây, lúc 03:04:39 UTC.
- Từ 03:04:28 tới 03:04:39 cơ sở dữ liệu không ghi hoạt động nào: máy chạy của GitHub đứng khoảng 11 giây. Không có chờ khóa (giới hạn khóa là 3 giây, sẽ báo lỗi khác).
- Hệ thống trả 503 _thử lại được_ là đúng thiết kế. Ca này xanh ở nightly cùng SHA, ở lần chạy 2 và trên máy điều phối. **Không phải lỗi phần mềm, không sửa.** Gặp lại lần nữa thì phải xem lại.

## 4. Phạm vi đã làm

- **Tự chạy:** typecheck; unit `ai-assist`; integration `purchase-invoice-h2-r2` và `application-retirement-http` 20/20; so 18.000 và 94 hóa đơn; 60.000 văn bản.
- **Chỉ dựa vào CI:** lint, gate, integration còn lại, e2e, năm luồng.
- **Chưa làm:** gọi AI thật (việc D1c). Chưa có lượt CI ở 02 → 08/01.
- 12 dòng Đợt 6 _chưa kiểm được_ ở `SOAT-DU-VIEC-D6-OPUS-2026-12-31.md`: không dòng nào là mã, đều đã có chỗ ở nhóm D, F, G, H của danh sách việc.
