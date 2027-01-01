# Review lượt sửa gói 7A chặng 1, dữ liệu demo (Neon, 01/01/2027, tối)

**Kết luận: ĐẠT, đã vào `dev`** (PR #356, `9965a9fdf`). Chín chỗ sửa và phần workflow đều đúng. Hai lỗi chữ trong hướng dẫn nạp do điều phối tự sửa ở `684d71ad6` (Owner đồng ý, `D01-17`).

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                                                      |
| --- | ------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                               |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-seed`; Neon `cdf4b89c22bc6c9304320d329d748537da16fb3a`; cộng `684d71ad6`, chỉ đổi `docs/guides/seed.md`                                                                                                 |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phần sửa `058d1b0e4..cdf4b89c2`: đọc hết mã, hướng dẫn, hai workflow, bộ kiểm                                                                                                                                   |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | `if` của nightly, đồng hồ của `flows`, tiền nguyên tệ trên PDF, `F1-05`: có lý do `SPEC`. Các tệp test đều đọc hết; phép kiểm chặt hơn trước, không nới chỗ nào                                                 |
| 5   | Đối chiếu SPEC, GAP             | [x]        | A1 → A9, B1 → B4 đủ. GAP-6, GAP-7 duyệt. Thiếu một GAP: dòng kho làm khác đề bài. **Coder đúng, đề bài A3 của điều phối sai**: hai khóa Visio thuộc hai lô mua cho `R56`, `R57`, không thuộc `m365-visio-stock` |
| 6   | Kiến trúc                       | [x]        | Không tệp nào trong `src/modules/`                                                                                                                                                                              |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                                                                        |
| 8   | Production wiring               | [x]        | `buildInvoicePdf` được bước nạp gọi; `poolReserveFor` đi vào `POST /budget-cycles`                                                                                                                              |
| 9   | Quyền, bảo mật                  | [x]        | Không có email thật, không có bí mật                                                                                                                                                                            |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | Phiên chính 9: đỏ 8 (gồm ba cái từng sống ở lượt trước), sống 1 (`needs` ở `seed-dates`). Subagent 26: đỏ 14, sống 12                                                                                           |
| 11  | CI, nightly đúng SHA            | [x]        | `cdf4b89c2`: CI `53134576740`, nightly `53136773290`, đủ ba ngày `seed-dates`. So tên ca với `dev`: thiếu 4 (đổi tên), thêm 13. `684d71ad6`: CI của PR, dòng 16                                                 |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; phiên chính tự kiểm hai lỗi bắt buộc. Không chạy chéo hãng                                                                                                                            |
| 13  | Tra chéo                        | [x]        | Hướng dẫn đối chiếu `seed.sh:79`, `docker-compose.prod.yml:74`, `seed.command.ts:34`, nơi gọi `enqueueEmail`                                                                                                    |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-SEED-CHANG-1-SUA-OPUS-2027-01-01.md`, nguyên văn                                                                                                                                                     |
| 15  | Trung thực                      | [x]        | Mục 2                                                                                                                                                                                                           |
| 16  | Sau merge                       | [x]        | PR #356, CI `53144126750` xanh 11/11, 10.836 ca; gộp squash `9965a9fdf`; cây `dev` giống hệt `684d71ad6`. Không có migration                                                                                    |

## 1. Hai lỗi đã sửa ở `684d71ad6`

- **Lệnh tạo lại container `api` thiếu `API_IMAGE`**: Compose sẽ chạy bản `latest` thay vì bản đang phát hành. Bước này cũng thừa, vì `seed.sh` mở container mới mỗi lượt. Yêu cầu đến từ đề bài A2 của điều phối.
- **Bảng thư nhận** ghi CEO, Super Admin nhận email duyệt chi và nhân sự. Hệ thống chỉ gửi email mã xác nhận, biên nhận ký hóa đơn và thư tài khoản.
- Thêm: đặt hộp thư trước khi nạp; chờ hơn một giờ rồi mới diễn bước ký; trả AI về giả lập trước khi nạp tiếp.

## 2. Phạm vi

- **Dựa vào subagent:** dựng thật 17 PDF (16 hóa đơn VND giống từng byte bản cũ); đếm email sau một lượt nạp; chạy `R06`, `R14`, `R21`, `R22` trên dữ liệu demo.
- **Chưa ai làm:** nạp trên máy chủ thật, AI thật, bấm nightly bằng tệp của `main`.

## 3. Chuyển sang chặng 2

Bộ kiểm cấm `needs` ở `seed-dates`; `W8-INV-01` có kỳ trên tệp và kỳ AI giả lập khác nhau; làm tròn xu của hóa đơn ngoại tệ; phép so bảng kho theo tên lô; giới hạn giờ của `integration-release-clock`.
