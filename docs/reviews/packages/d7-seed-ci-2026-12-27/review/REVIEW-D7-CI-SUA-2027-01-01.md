# Review lượt sửa gói 7B (Neon, 01/01/2027)

**Kết luận: phần mã và cấu hình ĐẠT. Chưa gộp: còn ba lượt CI nghiệm thu, một nightly, và PR nháp**, làm sau khi lượt sửa cuối của Đợt 6 vào `int/d6`.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                      |
| --- | ------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `ci-cd-and-automation`, `verification-before-completion`                             |
| 2   | Nhánh, SHA                      | [x]        | `ci/d7-speed-d6` `45b840227b02c7c7fafd9410f242451d40ab05bb`, tách từ `cd4c4c1b1`, gộp `71216ae7a`, 7 commit sửa |
| 3   | Đọc trọn diff `src/`, `prisma/` | [-]        | Không có. Đã đọc trọn hai workflow, script, README, tệp kiểm                                                    |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Kỳ vọng `timeout-minutes: 8` đổi sang kiểm mức sàn và khớp bảng README, đúng đề bài                             |
| 5   | Đối chiếu đề bài, GAP           | [x]        | B1 → B6 đủ. GAP-1 → GAP-4: duyệt                                                                                |
| 6   | Kiến trúc                       | [x]        | Không đổi                                                                                                       |
| 7   | Migration                       | [-]        | Không có                                                                                                        |
| 8   | Production wiring               | [x]        | Nhánh gọi `select-suites.mjs` chưa từng chạy trên GitHub: kiểm bằng PR nháp                                     |
| 9   | Quyền, bảo mật                  | [x]        | `permissions` không đổi                                                                                         |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 24 đột biến: 20 đỏ, 4 lọt                                                                                       |
| 11  | CI, nightly đúng SHA cuối       | [ ]        | Lượt đo `53079211760` xanh trên `6e15b5379`; SHA cuối chưa chạy. Chờ nghiệm thu                                 |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm, chạy lại các kiểu tắt test mà subagent lượt trước tìm ra                                    |
| 13  | Tra chéo                        | [x]        | `git merge-tree` với `6a3656d59`: không xung đột, `src/` giống hệt Đợt 6                                        |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng subagent ở lượt này                                                                                  |
| 15  | Trung thực                      | [x]        | Dưới                                                                                                            |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                        |

## Kết quả

- **B1:** `.md` dưới `src/cli/seed/fixture/` chạy đủ test; `.md` khác vẫn bỏ qua.
- **B2:** lần trước phần lớn kiểu tắt test lọt, nay bắt 20 trên 24. Bốn kiểu còn lọt, **không bắt buộc**: thêm `PATHS=NONE` sau khi đọc kết quả; `test:integration` thêm `--passWithNoTests`; `_serial` mất `--runInBand`; nới `permissions`.
- **B3:** tự tải artifact của `53068730056` và sinh lại: 795 bộ test, 0 chưa có số đo, **giống từng byte** tệp đã commit. Lượt sửa cuối của Đợt 6 không thêm bộ test tích hợp nào nên không phải đo lại.
- **B4, B5, B6:** đúng. `integration` đặt 29 phút vì có nhóm chạy 1.156 giây.
- Lượt đo mất 26 phút vì ba lượt khác chạy cùng lúc, một nhóm phải chờ máy 7 phút. Nghiệm thu phải chạy lúc không có lượt khác.
