# Review lượt sửa gói 7B (Neon, 01/01/2027)

**Kết luận: ĐẠT, đã vào `dev`** (PR #355, `645413adf`). Nghiệm thu trên SHA cuối `8e0676914` và bằng sự kiện `pull_request`.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                       |
| --- | ------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `ci-cd-and-automation`, `verification-before-completion`                                                                              |
| 2   | Nhánh, SHA                      | [x]        | `ci/d7-speed-d6` `45b840227b02c7c7fafd9410f242451d40ab05bb`, tách từ `cd4c4c1b1`, gộp `71216ae7a`, 7 commit sửa                                                  |
| 3   | Đọc trọn diff `src/`, `prisma/` | [-]        | Không có. Đã đọc trọn hai workflow, script, README, tệp kiểm                                                                                                     |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Kỳ vọng `timeout-minutes: 8` đổi sang kiểm mức sàn và khớp bảng README, đúng đề bài                                                                              |
| 5   | Đối chiếu đề bài, GAP           | [x]        | B1 → B6 đủ. GAP-1 → GAP-4: duyệt                                                                                                                                 |
| 6   | Kiến trúc                       | [x]        | Không đổi                                                                                                                                                        |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                         |
| 8   | Production wiring               | [x]        | PR #355, CI `53109749357` chạy bằng sự kiện `pull_request`: `select-suites.mjs` ra `ALL`, `SERIAL`, `TIMING`; 11/11 job xanh, cùng 10.827 ca với lượt bấm tay    |
| 9   | Quyền, bảo mật                  | [x]        | `permissions` không đổi                                                                                                                                          |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 24 đột biến: 20 đỏ, 4 lọt                                                                                                                                        |
| 11  | CI, nightly đúng SHA cuối       | [x]        | SHA `8e0676914c7f14990550ae3250440434a9de1c9a`. CI `53097087881`, `53099035103`, `53101066179`; nightly `53103234728`; đều `success`. Chi tiết: mục _Nghiệm thu_ |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm, chạy lại các kiểu tắt test mà subagent lượt trước tìm ra                                                                                     |
| 13  | Tra chéo                        | [x]        | `git merge-tree` với `6a3656d59`: không xung đột, `src/` giống hệt Đợt 6                                                                                         |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng subagent ở lượt này                                                                                                                                   |
| 15  | Trung thực                      | [x]        | Dưới                                                                                                                                                             |
| 16  | Sau merge                       | [x]        | PR #355 gộp squash `645413adf`; `git diff 8e0676914 origin/dev` trống. Không có migration                                                                        |

## Kết quả

- **B1:** `.md` dưới `src/cli/seed/fixture/` chạy đủ test; `.md` khác vẫn bỏ qua.
- **B2:** lần trước phần lớn kiểu tắt test lọt, nay bắt 20 trên 24. Bốn kiểu còn lọt, **không bắt buộc**: thêm `PATHS=NONE` sau khi đọc kết quả; `test:integration` thêm `--passWithNoTests`; `_serial` mất `--runInBand`; nới `permissions`.
- **B3:** tự tải artifact của `53068730056` và sinh lại: 795 bộ test, 0 chưa có số đo, **giống từng byte** tệp đã commit. Lượt sửa cuối của Đợt 6 không thêm bộ test tích hợp nào nên không phải đo lại.
- **B4, B5, B6:** đúng. `integration` đặt 29 phút vì có nhóm chạy 1.156 giây.
- Lượt đo mất 26 phút vì ba lượt khác chạy cùng lúc, một nhóm phải chờ máy 7 phút. Nghiệm thu phải chạy lúc không có lượt khác.

## Nghiệm thu (chat 52, 01/01/2027)

Tự kiểm bằng `gh` và artifact tải về, không dựa vào báo cáo của coder.

| Lượt                  | Thời gian       | Kết quả                                   |
| --------------------- | --------------- | ----------------------------------------- |
| CI `53097087881`      | 18 phút 43 giây | 11/11 job xanh                            |
| CI `53099035103`      | 18 phút 13 giây | 11/11 job xanh                            |
| CI `53101066179`      | 20 phút 16 giây | 11/11 job xanh                            |
| Nightly `53103234728` | 18 phút 21 giây | 8/8 job xanh, cả 8 job lấy đúng `8e06769` |

- **Không mất test:** ba lượt CI có cùng 1.028 tệp, 10.827 ca (bỏ mã ngẫu nhiên trong tên), 0 ca đỏ, không lượt nào thiếu hay thừa ca. Mọi ca của nightly đều có trong CI.
- **Nội dung:** phần gộp `int/d6` không đổi tệp nào của gói 7B so với `45b840227` đã review; `src/` và `prisma/` giống hệt `dev` `f2b594163`.
- **Test Redis** từng đỏ một lần ở `53090662814`: xanh cả bốn lượt. Nguyên nhân lần đỏ đó vẫn **chưa chứng minh**.
- **Gộp thử** với hai gói Đợt 7 đang review (`fix/d7-seed`, `fix/d7-viec-may-chu`): không xung đột.
- **GAP-5** (`integration-inband` từng chạy 330 giây, giới hạn 8 phút): duyệt giữ nguyên, còn dư 150 giây. **GAP-6** (`unit.json` bị ghi đè trong `pnpm check`): duyệt, không ảnh hưởng kết quả test.
- Hai job chờ nhau không quá 19 giây, nên số đo dùng được.
