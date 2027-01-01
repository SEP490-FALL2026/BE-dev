# Review gói 7A chặng 1, dữ liệu demo (Neon, 01/01/2027)

**Kết luận: CHƯA ĐẠT. Mã nạp dữ liệu chạy đúng; còn 9 chỗ sửa nhỏ và phần workflow chưa làm.** Không có lỗi Critical. Nạp thử ở đồng hồ 02/01, **08/01 (ngày bảo vệ)** và 31/01/2027 đều xanh.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                                  |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                           |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-seed` `496054151577e6e80be4251f0060791725b328d2`, gốc `f2b594163`, 11 commit, 38 tệp, +1.478 −479                                                                                   |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc mã các bước nạp, bộ dữ liệu, hướng dẫn, cấu hình; subagent đọc đủ 38 tệp                                                                                                    |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | Đổi theo `SPEC A8`, `A11`, `A12`, `A13`: có lý do. Dựa vào subagent cho phần tệp test. Hai chỗ lỏng hơn trước: việc A8, A9                                                                  |
| 5   | Đối chiếu SPEC, PLAN, GAP       | [x]        | A1, A2, A5 → A13 đúng ở mã; A14 lệch (việc A1, A2). GAP-1 → 4 duyệt; GAP-5 thiếu hai việc: giới hạn giờ của `integration-inband` và bộ kiểm workflow của gói 7B                             |
| 6   | Kiến trúc                       | [x]        | Không tệp nào trong `src/modules/`. `pool-reserve.policy.ts` là hàm thuần                                                                                                                   |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                                                    |
| 8   | Production wiring               | [x]        | `poolReserveFor`, `activityDayOf`, `invoiceSeller` được bước nạp gọi; `W9-INV-17` có trong hàng chờ ký                                                                                      |
| 9   | Quyền, bảo mật                  | [x]        | Không có route mới; không có email hay mã số thuế thật                                                                                                                                      |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | Phiên chính 6: đỏ 3 (`VD-7A12`, `VD-7A1-0101`, `VD-7A2c`), sống 3 (người bán của `W9-INV-17`; Dự phòng kho năm nay, năm sau ở `finance.steps.ts`) ⟹ việc A4, A6. Subagent 16: đỏ 10, sống 6 |
| 11  | CI, nightly đúng SHA cuối       | [ ]        | Chưa chạy; làm sau khi sửa                                                                                                                                                                  |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`. Phiên chính tự kiểm năm lỗi bắt buộc và lỗi PDF trên mã. Không chạy chéo hãng                                                                                     |
| 13  | Tra chéo                        | [x]        | `git merge-tree` với `dev` và gói 7D: không xung đột; `AI_PROVIDER_MODE` và `SEED_DEMO_*` dò tới nơi đọc                                                                                    |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D7-SEED-CHANG-1-OPUS-2027-01-01.md`, nguyên văn                                                                                                                                     |
| 15  | Trung thực                      | [x]        | Mục 3                                                                                                                                                                                       |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                                                    |

## 1. Phải sửa

| #       | Chuyện gì                                                                                                                                                   | Tự kiểm                                                                                                                  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A1      | Hướng dẫn bật AI thật sai: bảo đổi `AI_PROVIDER_MODE` trên dịch vụ rồi khởi động lại. Đây là tham số trong database. Làm theo thì hôm bảo vệ AI vẫn giả lập | `docs/guides/ai-features-usage.md` §3; không có biến môi trường nào tên này                                              |
| A2      | Không nói đặt bốn hộp thư thật ở tệp nào. Đặt vào `.env.seed` thì `seed.sh` từ chối                                                                         | `seed.sh` dòng 56; `docker-compose.prod.yml:83` chỉ nạp `.env.app`                                                       |
| A3      | Bảng dữ liệu demo ghi lô Office có hai khóa đã cấp; hai khóa đó thuộc lô Visio                                                                              | Bảng dòng 15 → 17, `index.ts:54`                                                                                         |
| A4      | Chỗ nối tên người bán của hóa đơn không có test giữ                                                                                                         | `git grep`: không ca nào đọc người bán trên tệp đã nạp                                                                   |
| A5      | PDF `W9-INV-12` in `4.00 VND` cho hóa đơn USD. Có từ trước gói này                                                                                          | `invoiceDocument` không truyền `currency`                                                                                |
| A6 → A9 | Bốn chỗ mã đúng nhưng test không bắt được khi sai                                                                                                           | Báo cáo subagent, O2 → O5                                                                                                |
| B       | Job `seed-dates`, bỏ đồng hồ giả của `flows`, giới hạn giờ, số đo                                                                                           | Bộ kiểm của gói 7B (`check-script-order.test.mjs:488`, `:513`) đang cấm đúng các thay đổi này, phải đổi kỳ vọng cùng lúc |

Tin sửa: `coordinator/2027-01-01/PROMPT-NEON-7A-SUA.md`.

## 2. Đã biết, không sửa

**Nạp từ tháng 2/2027** thì ca `VD-7A8 / VD-3` đỏ: chênh 2.194.000 đ, ngưỡng 1.200.800 đ. Dữ liệu vẫn nạp đủ. Bốn hóa đơn cố ý lệch ghế ghi chênh vào tháng ký, còn SPEC A8 giả định không có chênh. Buổi bảo vệ là 08/01 nên không ảnh hưởng, và `D30-25` chỉ yêu cầu tháng 1.

## 3. Phạm vi

- **Dựa vào subagent:** mọi lượt nạp thử ở ngày khác (tôi đọc log: `seed-rerun` 23/23 ở ba ngày, `seed` 10/10 và `seed-demo-people` 7/7 ở 08/01); 1.462 phép so Dự phòng kho với mã sản phẩm; mở PDF bằng mắt.
- **Dựa vào coder:** `seed-real-mailboxes`, typecheck, cổng, `arch:check`.
- **Chưa ai làm:** CI, nightly, `seed-dates` trên GitHub; `seed-check-runtime` ở giờ thật; AI thật.
