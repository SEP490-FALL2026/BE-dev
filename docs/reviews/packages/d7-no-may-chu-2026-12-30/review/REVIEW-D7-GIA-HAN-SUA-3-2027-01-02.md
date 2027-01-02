# Review lượt sửa ba gói gia hạn (7C, Bảo), 02/01/2027

**Kết luận: mã của hai việc được giao ĐẠT. Chưa gộp được:** nhánh xung đột với `dev` mới ở `suite-seconds.json`, bốn luật đúng nhưng chưa có test giữ, và một ca số ghế tối thiểu Owner chọn sửa luôn (`D02-19`, mục 2). Tất cả nằm ở `PROMPT-D7-NO-BAO-SUA-4.md`.

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                        |
| --- | ------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`, `systematic-debugging`                         |
| 2   | Nhánh, SHA                      | [x]        | `fix/d7-no-gia-han` `7dc8e8da20ec572a33622256b926b729a060c421`; gốc `167b668ad`; phần sửa `b6428dec2..7dc8e8da2`, 12 tệp, +185 −23; cả nhánh 35 tệp               |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Phiên chính đọc hết diff `src/` của **cả nhánh**, không chỉ lượt ba. `prisma/` không đổi                                                                          |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | So tên ca với gốc: mất 0, thêm 34. Lượt ba chỉ đổi giờ chờ khóa của `VD-N12d` từ 4 lên 10 giây, theo đề bài                                                       |
| 5   | Đối chiếu SPEC, GAP             | [x]        | Sáu việc của tin sửa đều đã làm. `VD-N11m` → `q`, `VD-N19a`, `b` có ca thật, đọc từng ca. GAP-12, 13, 14 đồng ý. Ca hai nghĩa coder không ghi: mục 2              |
| 6   | Kiến trúc, khóa                 | [x]        | Lượt ba không đổi khóa, không thêm phụ thuộc. Tầng 7c đã ghi ở `database-business.md`                                                                             |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                          |
| 8   | Production wiring               | [x]        | `originalPriceAfterChange`, `syncDraftUpdate` được gọi từ `PATCH /subscriptions/{id}`; đã chạy qua API                                                            |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới, không đổi quyền. `openapi.json`: 8 chỗ khác, đều là chữ mô tả                                                                                    |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 10 cái, khác tám cái của coder: đỏ 5, sống 5. Mục 3                                                                                                               |
| 11  | CI, nightly đúng SHA cuối       | [x]        | CI `53253360767` 11/11; nightly `53253395657` 11/11, gồm `mutation` và ba ngày nạp                                                                                |
| 12  | Phản biện                       | [x]        | Phiên chính tự làm (`D20-1`), phần sửa nhỏ nên không dùng subagent: bảng 5.356 trạng thái giá, chín ca thử qua API thật, chạy cả trên `dev`. Không chạy chéo hãng |
| 13  | Tra chéo                        | [x]        | `git grep` đúng SHA cho mọi nơi gọi hai hàm và mọi nơi đọc số ghế tối thiểu. Gộp thử: `dev` xung đột một tệp; ba nhánh của Neon không xung đột                    |
| 14  | Báo cáo reviewer phụ            | [-]        | Không dùng reviewer phụ                                                                                                                                           |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                                                             |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                          |

## 1. Hai việc được giao

**Giá gốc 4 USD.** Dò 5.356 tổ hợp giá cũ, giá mới, chu kỳ cũ, chu kỳ mới, so mã với lời giải viết riêng theo SPEC N11. Theo luật của tin sửa (giữ khi **cả** giá kỳ và giá tháng không đổi), chỉ 12 tổ hợp khác, tất cả ở ca điền chu kỳ _Khác_ lần đầu cùng giá kỳ mới. API không nhận chu kỳ này (`declarableBillingCycle`), GAP-11 đã duyệt.

Qua API thật: điền giá trước rồi chu kỳ sau vẫn còn 4 USD, và kỳ kế cũng còn 4 USD (`dev` mất ở kỳ kế).

**Số ghế tối thiểu của dòng nháp.** Sửa ô khác thì số 5 còn nguyên; gửi 7 thì dòng ra 7; gửi `null` thì trống.

## 2. Ca Owner chọn sửa luôn: đổi số ghế tối thiểu đúng lúc đưa nháp vào dùng

Bản nháp, dòng đang có tối thiểu 5. Chạy trên Postgres thật, nhánh và `dev` ra giống nhau:

| Việc làm                                                 | Số chung | Số của dòng |
| -------------------------------------------------------- | -------- | ----------- |
| Lưu một lần: tối thiểu 7 và ngày bắt đầu                 | 7        | **5**       |
| Lưu một lần: bỏ trống tối thiểu (`null`) và ngày bắt đầu | trống    | **5**       |
| Lưu hai lần: tối thiểu 7, rồi ngày bắt đầu               | 7        | 7           |

- **Nguyên nhân:** lần lưu làm bản nháp thành đang dùng đi qua `activatePeriod`, hàm này không nhận số ghế vừa gửi.
- **Ảnh hưởng:** tính số ghế cần khi gia hạn lấy số của dòng trước số chung (`renewal-seats-needed.service.ts`). Cần 4 ghế, hãng đòi 7, hệ thống đề nghị 5.
- SPEC N19 ghi _gửi số thì dòng theo giá trị đó, như nay_; `dev` không làm vậy ở ca này. Đây là chỗ SPEC chưa nói rõ, không phải lỗi do Bảo sinh ra.
- **Đã thử cách sửa** rồi trả worktree về sạch: luôn đồng bộ dòng trước, rồi mới đưa vào dùng. 22 ca gia hạn, 7 ca thử mới và 461 ca unit đều xanh, ESLint sạch.

## 3. Đột biến

| Đột biến                                                | Kết quả                         |
| ------------------------------------------------------- | ------------------------------- |
| Chỉ cần một trong hai giá trống là coi như điền lần đầu | Đỏ `VD-N11k`, `VD-N11q`         |
| Không so giá tháng                                      | Đỏ `VD-N11q`                    |
| Đưa vào dùng thì ghi đè giá dòng                        | Đỏ `VD-N18a`                    |
| Sửa giá dòng mà không xóa giá gốc                       | Đỏ `VD-N11c`, `VD-N18a`         |
| Gửi `null` cho số ghế tối thiểu thì bỏ qua              | Đỏ `VD-N19b`                    |
| Bỏ luật _đổi chu kỳ đã có thì xóa_                      | **Sống**                        |
| Xét _chưa có giá_ trước _đổi chu kỳ_                    | **Sống**, cùng ca với dòng trên |
| Không so giá kỳ                                         | **Sống**                        |
| Gửi `originalPrice: null` mà không xóa                  | **Sống**                        |
| Hợp đồng của kỳ cũ bị đổi trong lúc chờ khóa mà vẫn gắn | **Sống**                        |

Năm cái sống ứng với bốn ca thiếu test. Mã đang đúng ở cả bốn: điều phối đã dựng từng ca trên Postgres thật, và mỗi đột biến trên đều đỏ khi có ca tương ứng (dòng hai cùng ca với dòng một, chỉ chạy lại dòng một):

1. Nháp có trả tháng, chưa có giá, đổi sang trả năm và điền giá: phải xóa 4 USD.
2. Nháp chưa có chu kỳ, giá kỳ 100.000 đ sửa thành 130.000 đ: phải xóa.
3. Gửi `originalPrice: null`: phải xóa.
4. Kỳ cũ chuyển sang hợp đồng khác trong lúc ghi kỳ kế: kỳ mới không gắn vào hợp đồng cũ.

## 4. Phạm vi

- **Tự chạy:** 461 ca unit thuê bao và 22 ca gia hạn trên từng đột biến; chín ca thử qua API trên hai bản; bảng trạng thái giá; bản thử cách sửa và bốn ca test còn thiếu.
- **Dựa vào CI:** phần còn lại của bộ test, ba ngày nạp dữ liệu.
- **Chưa làm:** chạy bộ test trên bản đã gộp `dev` `fcf9ea7bf`; `seed-dates` sau khi gộp (C3b).
