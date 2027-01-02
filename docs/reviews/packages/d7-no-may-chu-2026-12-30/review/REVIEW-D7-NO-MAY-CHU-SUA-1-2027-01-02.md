# Review gói vá nợ máy chủ, lượt sửa một (02/01/2027, đêm)

**Kết luận: CHƯA ĐẠT, còn một lượt ngắn.** Mười ba việc của tin sửa đều làm đúng. Còn bốn lỗi nhỏ (một do đề bài chưa nói, `D02-23`), năm luật đúng nhưng chưa có test giữ, và tài liệu cho FE ghi sai route.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                         |
| --- | ------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                  |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-no-may-chu` `0f9b70fc6cab636146de2650a096cd47cefdb3ee`, gốc `dev` `67f46d5ce`; cả nhánh 160 tệp, +5327 −544                |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc hết mã của chín commit lượt này và trọn tệp xóa dữ liệu. Phần lượt trước đã đọc ở `72ec01aa5`. `prisma/` không đổi |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | So tên ca với `dev`: mất 0, thêm 78. Năm kỳ vọng đổi đều có lý do theo SPEC N1, N20                                                |
| 5   | Đối chiếu SPEC, GAP             | [x]        | A1 → A13 đủ. GAP-10 đồng ý. Ba ca đọc được hai nghĩa đã hỏi Owner: `D02-23` → `D02-25`                                             |
| 6   | Kiến trúc, khóa                 | [x]        | Đọc chéo module qua API công khai; `module-graph` sinh lại; thứ tự khóa không đổi                                                  |
| 7   | Migration                       | [-]        | Không có                                                                                                                           |
| 8   | Production wiring               | [x]        | `isPurgedLeaver`, `activeMappingMethods`, `grantStatusOfSeats` đều có nơi gọi ngoài test                                           |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới. Email người khác: còn lọt bảy ký tự ẩn, mục 1                                                                     |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 10 cái khác 19 cái của Neon: đỏ 9, sống 1. Subagent thêm 18 cái. Mục 3                                                             |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53275501559` 11/11, nightly `53275505375` 11/11, gồm `mutation` và ba ngày nạp                                                 |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`, chạy trên DB thật. Phiên chính tái hiện lại mọi lỗi hành vi ở mục 1. Không chạy chéo hãng                |
| 13  | Tra chéo                        | [x]        | Gộp thử với `dev`: không xung đột. Mọi nơi gọi `hasInvalidCharacters` đã quét                                                      |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-NO-MAY-CHU-SUA-1-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                            |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                              |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                           |

## 1. Lỗi, đã tái hiện trên Postgres thật

| #   | Việc thấy                                                                                                       | Kết quả thật                         | Sau khi thử sửa |
| --- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --------------- |
| 1   | Dùng 10/02, đăng nhập 20/02; quét 15/09 trước và sau khi dọn. Ca hai: tài khoản lạ đã bỏ qua có ngày dùng 20/02 | `MEDIUM` ⟹ `HIGH`                    | `HIGH` ⟹ `HIGH` |
| 2   | Cấp `K1` bằng email của Bình chen ký tự ẩn: U+00AD, 2060, 034F, FE0F, 202C, 180E, 3164                          | Cả bảy: 201                          | Cả bảy: 422     |
| 3   | Email công ty của người đang làm từng gán nhầm cho người nghỉ, IT đã gỡ; chạy dọn                               | Mất ngày dùng của **người đang làm** | Còn             |
| 4   | Bản xem trước nhân viên mất một phần ba dòng, bấm kiểm lại                                                      | 200, tổng 3 thành 2 (subagent chạy)  | Chưa thử        |

Mức ảnh hưởng: không lỗi nào làm sai tiền hay quyền. Lỗi 3 làm mất dữ liệu không lấy lại được, nhưng cần đủ ba điều kiện hiếm.

**Tài liệu:** `FE-HANDOFF.md` mục 9 ghi route `personal-completion`; đúng là `POST /api/v1/provisioning-tasks`. Mục 10, 11 sai `operationId`. `security-jobs.md` dòng 188 còn nhắc `TransferGraceSweeper`.

## 2. Điều đã cân nhắc và giữ

- Người chỉ có số liệu Tool đã xóa vẫn bị ghi _chưa từng dùng_: không làm (`D02-24`).
- Còn tài khoản lạ thì ghế đã dọn số liệu tạm không được đề nghị: giữ (`D02-25`).
- Người có bí danh không dùng tới bị hạ một bậc tin cậy, kể cả khi chưa xóa gì: đúng SPEC (_lấy từ ánh xạ của người đó_). Nhóm, bậc, tiền không đổi.
- Chữ nhìn giống (Kirin) ở N2: SPEC không nói, không thêm.

## 3. Đột biến

| Đột biến                                                                                                    | Kết quả                              |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Dòng dạng khoảng xét theo ngày cuối; dòng tệp nhập bỏ giới hạn ngày nghỉ; không ưu tiên ánh xạ còn hiệu lực | Đỏ `VD-N1w`; `VD-N1p`, `w`; `VD-N1c` |
| Khoảng của người mới không cắt theo chủ cũ; tính cả ngày chủ cũ kết thúc                                    | Đỏ `VD-N17c`                         |
| Màn tổng quan vẫn đọc khoảng phủ                                                                            | Đỏ `VD-N1r`                          |
| Kiểm dòng chỉ ở ngoài khóa; chỉ cắt tên không cắt gói; luật ngày cũ áp cả cho `G3`                          | Đỏ unit                              |
| Mốc phủ định tính theo hôm nay thay vì ngày lập                                                             | **Sống** ⟹ `VD-N1ae`                 |
| (Subagent) bỏ _từ ngày ghế dùng được_; dòng người nghỉ bỏ _đã đóng_; lấy ánh xạ kết thúc đầu tiên           | **Sống** ⟹ `VD-N1ab`, `ac`, `ad`     |
| (Subagent) nhận ngày đã bị thay; nhận báo cáo chưa xác nhận ở tệp cá nhân                                   | **Sống** ⟹ `VD-N17e`                 |

Điều phối đã dựng `VD-N1ab` → `ae`: xanh trên mã hiện tại, và mỗi ca làm đỏ đúng đột biến của nó.

## 4. Phạm vi

- **Tự chạy:** 10 đột biến; ba lỗi đầu ở mục 1 trước và sau khi sửa thử; bốn ca test mới; với bản sửa thử: 1.327 ca unit và 49 ca integration liên quan.
- **Dựa vào subagent:** lỗi 4; dọn song song ba bản trên 12.000 dòng không khóa chết; 18 đột biến; đọc các tệp ngoài lượt sửa.
- **Dựa vào CI:** hai tệp flow `MF-2`, `MF-3`, phần còn lại của bộ test.
- **Chưa làm:** `VD-N1aa`, `VD-N17e` chưa dựng thử; cách sửa việc 3 qua `OrganizationReadApi` chưa chạy, mới chạy bản nối thẳng bảng.
