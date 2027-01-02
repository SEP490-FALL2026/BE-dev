# Review lượt cuối gói gia hạn (7C, Bảo), 02/01/2027, đêm

**Kết luận: ĐẠT, đã gộp `0d0111763`.** Bốn việc của tin sửa đều đúng. Không còn việc bắt buộc.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                  |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                           |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-no-gia-han` `27c1f5580db1c4d6e985e0f540128b4c55bc16de`, đã chứa `dev` `67f46d5ce`. Phần sửa `df6d4f59b..27c1f5580`, 3 tệp, +124 −18 |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Lượt này một tệp mã: `subscription-change.service.ts`. `src/` của cả nhánh đã đọc hết ở lượt ba (`7dc8e8da2`). `prisma/` không đổi          |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | So tên ca với `dev`: mất 0, thêm 38. Không kỳ vọng nào đổi; `VD-N12c` chỉ nâng giờ chờ 4 → 10 giây theo đề bài                              |
| 5   | Đối chiếu SPEC, GAP             | [x]        | `VD-N11r`, `s`, `t`, `VD-N12e`, `VD-N19c`, `d`, `e` có ca thật, đọc từng ca. GAP-15 (lấy số giây của `dev` cho khóa chung) đồng ý           |
| 6   | Kiến trúc, khóa                 | [x]        | Bỏ nhánh riêng, dùng lại `syncDraftUpdate` rồi `activatePeriod`. Không hàm mới, không đổi thứ tự khóa                                       |
| 7   | Migration                       | [-]        | Không có                                                                                                                                    |
| 8   | Production wiring               | [x]        | Chạy qua `PATCH /subscriptions/{id}` thật. Đường `completions` không đổi, vì không nhận số ghế                                              |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới, không đổi quyền                                                                                                            |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 6 cái ngoài danh sách của Bảo: đỏ 5, sống 1. Mục 2                                                                                          |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53266450026` 11/11; nightly `53268301609` 11/11, gồm `mutation` và ba ngày nạp                                                          |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm (`D20-1`): chạy lại chín ca thử của lượt ba. Subagent đã soi gói ở hai lượt đầu                                          |
| 13  | Tra chéo                        | [x]        | `suite-seconds.json`: 810 khóa, không mất khóa nào của hai bên. Gộp thử với `dev`: không xung đột                                           |
| 14  | Báo cáo reviewer phụ            | [-]        | Lượt này không dùng                                                                                                                         |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                                       |
| 16  | Sau merge                       | [x]        | PR #363, `dev` `0d0111763` giống hệt cây đã review (`git diff` rỗng); CI của `dev` `53285922534` 11/11. Không có migration                  |

## 1. Số ghế tối thiểu gửi cùng lúc đưa nháp vào dùng

Dòng đang có tối thiểu 5, chạy trên Postgres thật:

| Việc làm                                 | Trước | Nay       |
| ---------------------------------------- | ----- | --------- |
| Lưu một lần: tối thiểu 7 và ngày bắt đầu | 5     | **7**     |
| Lưu một lần: `null` và ngày bắt đầu      | 5     | **trống** |
| Chỉ gửi ngày bắt đầu                     | 5     | 5         |
| Lưu hai lần                              | 7     | 7         |

Giá gốc 4 USD vẫn đúng ở mọi ca cũ, kể cả mang sang kỳ sau.

## 2. Đột biến

| Đột biến                                                          | Kết quả                                                                                |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Hệ thống tự ghi kỳ mà không lấy người gắn cũ; nhật ký thiếu kỳ cũ | Đỏ `VD-N12a`                                                                           |
| Gửi lại đúng giá cũ của dòng vẫn coi là đổi giá                   | Đỏ unit                                                                                |
| Đổi người rà kho mà không báo người mới                           | Đỏ `VD-N8a`, `b`                                                                       |
| Ghi đè việc đã đổi người trong lúc soát                           | Đỏ `MUT-N8-CAS`                                                                        |
| Đồng bộ cả thuê bao **đang dùng**                                 | **Sống.** Mã đúng SPEC N19; `dev` cũng không có test cho điều kiện này. Không bắt buộc |

## 3. Phạm vi

- **Tự chạy trên đúng SHA:** 38 ca integration (29 của gói, 9 ca thử), 1.477 ca unit của `catalog`, rà kho và gia hạn, kiểm kiểu toàn repo, ESLint và Prettier các tệp đổi, 6 đột biến.
- **Dựa vào CI:** phần còn lại của bộ test; lượt nạp dữ liệu demo hai năm ở ba ngày 02, 08, 31/01 trên bản đã gộp `dev`, nên việc C3b coi như xong.
- **Chưa làm:** không có.
