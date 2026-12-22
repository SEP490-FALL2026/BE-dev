# PROMPT nối tiếp chat Neon 1 — thêm test bịt lỗ hổng mutation gói hóa đơn (05/12/2026)

Dán vào **cùng chat Neon 1** sau khi CI `47472301861` (sha `6badfc37c`) xong. Giữ nguyên LUẬT CỨNG 1–8 của
`PROMPT-NEON-INVOICE-FINISH.md`, log tiếp `D:/FPT/FALL2026/NOTE MD/logs-invoice-finish.txt`.

## Việc

Đọc `D:/FPT/FALL2026/Code/coord-1204/docs/reviews/packages/invoice-period-2026-12-04/MUTATION-REVIEW-opus.md` (mục lỗ hổng +
test đề xuất). Mutation 60 đột biến trên `31267a3ca`: 11 sống. Code sản phẩm **đúng** — chỉ **thêm test** để nếu ai sửa
sai thì CI đỏ. **Không sửa code sản phẩm**; nếu test mới đỏ trên code hiện tại ⟹ dừng, ghi `WAITING mutation <Mx>` +
output, báo điều phối (không "sửa" code cho khớp test).

Thêm unit test (spec cạnh file), mỗi ca có tên chứa mã đột biến, đầu vào/kỳ vọng theo báo cáo:

| Mã  | Ưu tiên | Ca cần ghim                                                                                                                                |
| --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| M24 | 1       | cửa sổ `since` của `runningGrants` = `K1_TERM_LIMIT_MONTHS` (12) tháng: Request cấp 11 tháng trước vẫn được tính, 13 tháng trước thì không |
| M21 | 1       | thuê bao không `ACTIVE` (đã hủy) ⟹ tác vụ đóng `ENDED`                                                                                     |
| M57 | 1       | D-7 với **đúng 1** quyền đang chạy (`total: 1`) ⟹ 409 `PLAN.K1_ANNUAL_HAS_RUNNING_GRANTS`                                                  |
| M17 | 2       | dòng mở đúng ngày thanh toán (`ledgerOpenedOn == paymentDate`) — kỳ vọng theo báo cáo                                                      |
| M14 | 2       | kỳ thanh toán rơi đúng `endsOn` của thuê bao (biên `>` vs `>=`)                                                                            |
| M22 | 2       | kỳ thanh toán rơi đúng `lastDay` của K1 (biên `>` vs `>=`)                                                                                 |
| M32 | 3       | `subjectsOf` "not usable" với mock **có** dữ liệu ⟹ bị loại                                                                                |
| M46 | 3       | lọc quá hạn: `dueOn` = hôm nay **không** quá hạn, hôm qua thì quá hạn                                                                      |
| M56 | 3       | D-7: gói K1 + 12 có quyền đang chạy đổi **loại** sang K2 ⟹ **được** (hành vi hiện tại, D-9 nợ sau demo)                                    |
| M45 | 3       | unit rẻ cho lọc quyền `page()` theo `subjects` (đã có integration, thêm unit cho nhanh)                                                    |

Kiểm: mỗi test mới phải **đỏ** khi áp tạm đột biến tương ứng (sửa tay đúng chỗ báo cáo ghi, chạy spec, rồi
`git checkout -- <file>`), xanh trên code thật. Ghi kết quả từng mã vào log.

Quick check ⟹ commit `test(invoice-period): pin boundaries found by mutation review` ⟹ push ⟹ CI ⟹
`PACKAGE READY sha=<sha> ci=<run> decisions=D-1..D-n`.
