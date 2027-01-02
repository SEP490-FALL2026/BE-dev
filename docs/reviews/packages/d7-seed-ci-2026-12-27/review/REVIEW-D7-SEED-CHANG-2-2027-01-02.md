# Review gói 7A chặng 2, dữ liệu demo hai năm (Neon, 02/01/2027)

**Kết luận: CHƯA ĐẠT, cần một lượt sửa nhỏ.** Phần lớn đúng đề bài: số liệu, hóa đơn, ngân sách của 2025 và 2026 khớp SPEC; CI và nightly xanh đúng SHA cuối. Còn hai số sai nhìn thấy được khi diễn.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                           |
| --- | ------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`    |
| 2   | Nhánh, SHA                      | [x]        | `feat/d7-seed-history` `c5dabf64b530bd02e534089f89d34685b0847787`, gốc `9965a9fdf`; 10 commit, 55 tệp, +3.917/−1.145 |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc hết mã `src/modules` và các bước seed mới; subagent đọc trọn, kèm sổ tệp. Không đổi `prisma/`        |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Kỳ vọng cũ chỉ đổi theo SPEC A3 và năm việc 0a → 0e. `VD-7H8` chỉ đếm trạng thái nên không bắt được lỗi 1            |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Mục 1, 2. GAP-8 → GAP-15 duyệt; GAP-12 đổi cả lượt nạp không có lịch sử, chấp nhận                                   |
| 6   | Kiến trúc                       | [x]        | Các lớp `LocalDemo…` chỉ nạp trong lệnh seed, có gate giữ; `docs/generated/module-graph.md` đã sinh lại              |
| 7   | Migration                       | [-]        | Không có                                                                                                             |
| 8   | Production wiring               | [x]        | Ba bước `history.*` đăng ký trong `seed-steps.ts`; cờ `history` mặc định bật ở `seed.command.ts`                     |
| 9   | Quyền, bảo mật                  | [x]        | Mã ký lấy im lặng chỉ gọi được từ lệnh seed; hạn 20 mã của API sản phẩm giữ nguyên                                   |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 11 cái, mục 3: 9 đỏ, 2 tương đương. Bản gốc 34/34                                                                    |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53188882064` (lần 2; lần 1 đỏ vì `VD-U1` đo giờ), nightly `53193378477` 11/11, gồm ba ngày nạp                   |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; phiên chính tính lại lỗi 1 trên ba ngày nạp. Không chạy chéo hãng                          |
| 13  | Tra chéo                        | [x]        | Gộp thử với `dev` `167b668ad`: xung đột đúng một tệp sinh tự động; kiểu đúng; `seed-history` 4/4                     |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-SEED-CHANG-2-ADVERSARIAL-OPUS-2027-01-02.md`, nguyên văn                                                  |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                             |

## 1. Phải sửa

| #   | Chuyện gì                                                                                                                                         | Tự kiểm                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Việc rà kho quá hạn ghi _ChatGPT, 11/2026, trống 40 %_; màn rà kho tháng 11 ghi trống 0. Bước seed chép tỷ lệ của tháng 12 sang việc của tháng 11 | Tính lại ở 02, 08, 31/01: ChatGPT tháng 11 mua 3, giữ 3; tháng 12 mua 5, giữ 3 |
| 2   | Hợp đồng `W8-HD-…` hiệu lực khoảng 22/06/2026 mà thuê bao và hóa đơn có từ 2025                                                                   | `demo-documents.steps.ts:42`, D0 − 200                                         |
| 3   | Chưa gộp `dev` mới nhất                                                                                                                           | `dev` nay có gói việc máy chủ, `167b668ad`                                     |

**Lỗi 1: hướng sửa của reviewer không dùng được.** Reviewer đề xuất chọn Figma. Nạp ngày 31/01 thì tháng 11 không thuê bao nào dư quá 10 %, kể cả Figma. Owner chọn cho riêng ChatGPT đủ 5 ghế từ tháng −2 (`D02-8`). Đã thử: đúng 40 % ở cả 31 ngày của tháng 1; 109 ca unit liên quan xanh sau khi đổi ba số ghế trống.

Việc nhỏ làm cùng lượt: `coordinator/2027-01-02/PROMPT-NEON-7A-CHANG-2-SUA.md`, việc 4 → 11.

## 2. Owner đã chốt

`D02-7`: kéo ngày hợp đồng theo thuê bao. `D02-8`: như trên; tiền ghế trống năm 2026 thành 16.249.763 đ, Dự phòng kho năm 2026 thành 20 triệu.

## 3. Đột biến tự chạy

| Đột biến                             | Kết quả                                        |
| ------------------------------------ | ---------------------------------------------- |
| Ghế tăng từ tháng sau                | Đỏ                                             |
| Đếm cả người đã trả ghế              | Sống: dữ liệu demo không có ca nào đổi kết quả |
| Làm tròn xuống tiền ghế tháng        | Đỏ                                             |
| Không chừa kỳ trống của GitHub, Jira | Đỏ                                             |
| Ghi được ngân sách của năm nay       | Đỏ                                             |
| Ghi được ghế ngày hôm nay            | Đỏ                                             |
| Chạy lại thì ghi trùng số ghế        | Đỏ                                             |
| Mã ký tính vào hạn mức tài khoản     | Sống: đổi nhãn, không đổi hành vi              |
| Chạy lại thì ghi trùng năm ngân sách | Đỏ                                             |
| Kỳ AI giả lập đọc theo tháng nạp     | Đỏ                                             |
| Tổng ngoại tệ cộng số chưa làm tròn  | Đỏ                                             |

Đột biến của coder: đủ năm `MUT-7H1` → `MUT-7H5`, có dòng đỏ thật. `MUT-7H2` bị bắt ở ca nạp lại, không phải ở `VD-7H2` như SPEC ghi; chấp nhận.

**So từng mã ví dụ với test (kiểm lại 02/01 trưa), hai ca yếu hơn SPEC:**

- `VD-7H2` chỉ kiểm tiền ghế trống _nhỏ hơn_ dự phòng, không so đúng số.
- `VD-7H3` đếm tổng hóa đơn theo năm, không kiểm _mỗi thuê bao mỗi tháng đúng một_.

Gửi bổ sung ở `coordinator/2027-01-02/BO-SUNG-HAI-GOI.md`.

## 4. Phạm vi

- **Dựa vào CI:** lượt nạp thật ở ba ngày. Trên máy chỉ chạy `seed-history` ở bản gộp, đồng hồ thật 02/01; các ca chỉ dành cho 08/01 tự thoát sớm nên báo xanh mà không kiểm gì (việc 9 của tin sửa).
- **Dựa vào subagent:** đường nạp lại khi lượt trước đứt giữa chừng, đọc trên mã.
- **Chưa làm:** mở từng màn bằng mắt trên dữ liệu hai năm. Làm ở bước nạp cuối, F3.
