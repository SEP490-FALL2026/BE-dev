# Review Đợt 6: tin dọn cuối và bản gộp `dev` (B4)

**Kết luận: CHƯA ĐẠT, chưa gộp `merge/d7-dev-vao-d6` vào `int/d6`.**

- **Tin dọn cuối** (`2f17869ad`, đã nằm trong `int/d6` `65c3a20f7`): đúng đề bài, thiếu hai test giữ.
- **Bản gộp** (`a6f36a5e6`): phép gộp đúng, không sửa lén. Phải sửa trước khi gộp: ba lỗi phần mềm (R1 → R3) và hai test đỏ ngày 01/01 (R4, R5).

| #   | Bước                            | Trạng thái | Bằng chứng                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc                    | [x]        | `code-review-and-quality`, `verification-before-completion`, `security-and-hardening`, `doubt-driven-development`                                                                                                                                                                                                                     |
| 2   | Nhánh, SHA                      | [x]        | `fix/d6-bao-don-cuoi` `2f17869ad9a1229d6af514a17817ffd73856c8dc`, gốc `53900c9be`, 9 tệp, +83 −10. `merge/d7-dev-vao-d6` `a6f36a5e6d890a151dd1fda5db5bb73c5404968b`, cha `65c3a20f7` và `c0765cf00`; so với `int/d6`: 66 tệp                                                                                                          |
| 3   | Đọc trọn diff `src/`, `prisma/` | [x]        | Mọi tệp `src` không phải test của cả hai diff. Bốn tệp chính sách so bằng script. Không có thay đổi `prisma/`                                                                                                                                                                                                                         |
| 4   | Diff test, kỳ vọng bị sửa       | [x]        | `git show --remerge-diff c916009cc`: sáu tệp xung đột giải đúng đề bài, không kỳ vọng nào bị nới. Mười tệp test hai bên cùng sửa giống hệt bên `int/d6`. Test riêng của AI hóa đơn: subagent đọc 14 tệp, 11 tệp luật dấu và `vd.json` chỉ chạy; đã review ở các lượt R2 → R7 của PR #351, `src` của `c0765cf00` giống hệt `fd46f4d20` |
| 5   | Đối chiếu đề bài, GAP           | [x]        | Mục 1. GAP-B4 → B8, GAP-B4-1, GAP-B4-2: duyệt                                                                                                                                                                                                                                                                                         |
| 6   | Kiến trúc                       | [x]        | Không thêm phụ thuộc giữa module. CI `quality` xanh                                                                                                                                                                                                                                                                                   |
| 7   | Migration                       | [-]        | Không có                                                                                                                                                                                                                                                                                                                              |
| 8   | Production wiring               | [x]        | `creditPaper`: lưu, đọc lại, đổi mục tiêu, điền sẵn đều nối. `year_start_seat_holds`: bước cấp quyền đọc cùng danh sách                                                                                                                                                                                                               |
| 9   | Quyền, bảo mật                  | [x]        | Không route mới, không đổi quyền. `year_start_seat_holds` chỉ có `createMany`, `findMany` trong `src`. **R1** là lỗi chặn máy chủ bằng nội dung PDF                                                                                                                                                                                   |
| 10  | ≥ 5 đột biến tự chạy            | [x]        | 11 đột biến: 9 đỏ, 2 lọt (mục 3)                                                                                                                                                                                                                                                                                                      |
| 11  | CI, nightly đúng SHA            | [x]        | Của coder, đều xanh và **xong trước 00:00 ngày 01/01**: `52982773305`, `52989584222`, `52989588795`, `52997170838`, `52997175825`. Tôi chạy lại ngày 01/01 trên `a6f36a5e6`: CI `53008108245` **đỏ hai test**, nightly `53009783485` đỏ đúng hai test đó, sáu job còn lại xanh. `dev` `53008117938` đỏ cùng hai test                  |
| 12  | Phản biện                       | [x]        | Một subagent Opus `high`; tôi tự dựng lại F1 → F3. Không chạy chéo hãng: Codex hết hạn mức                                                                                                                                                                                                                                            |
| 13  | Tra chéo module                 | [x]        | `git show`, `git grep` đúng SHA                                                                                                                                                                                                                                                                                                       |
| 14  | Báo cáo reviewer phụ            | [x]        | `REVIEW-D6-DON-CUOI-B4-ADVERSARIAL-OPUS-2027-01-01.md`, nguyên văn                                                                                                                                                                                                                                                                    |
| 15  | Trung thực                      | [x]        | Mục 4                                                                                                                                                                                                                                                                                                                                 |
| 16  | Sau merge                       | [-]        | Chưa gộp                                                                                                                                                                                                                                                                                                                              |

## 1. Từng việc

| Việc                                 | Kết quả                                                                                                                           |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Hồ sơ R2                             | Đủ ba bảng, có hai GAP bắt buộc                                                                                                   |
| Chính sách 1.11                      | So **hai chiều** với `Docs` `61777e72`: 184 đoạn của mã đều có trong nguồn, 91 quy định đánh số của nguồn đều có trong mã, 0 lệch |
| Tên phần mềm quá 200 ký tự           | Đúng, chặn hết lỗi 500 của cột này. Các bảng danh mục khác lưu khóa dạng `TEXT` nên không gặp                                     |
| Chú thích `QĐ-114w`                  | Đúng cho ca chính. Đầu tệp `year-start-commitments.policy.ts:14-15` vẫn ghi ngược lại                                             |
| `year_start_seat_holds` chỉ ghi thêm | Đúng, nhưng không test nào giữ dòng này                                                                                           |
| B4: sáu tệp xung đột                 | Đúng cả sáu                                                                                                                       |
| B4: ba tệp `src` tự gộp              | Đúng: tên hãng, `creditPaper`, `unitPriceBlank` đều còn                                                                           |
| B4: `openapi.json`                   | Sinh lại, giống từng byte                                                                                                         |
| B4: phần còn lại                     | 7.956 tệp giống hệt một trong hai cha hoặc cả hai                                                                                 |

## 2. Phải sửa

| Mã     | Chỗ                                                                     | Chuyện gì                                                                                                                                                                            | Bằng chứng tự chạy                                                                                                            |
| ------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **R1** | `ceiling-document/ceiling-span.policy.ts:76-77`                         | Biểu thức dò số hiệu văn bản chạy theo bình phương. PDF có `1/` rồi một chuỗi chữ liền làm tiến trình đứng, mọi request khác phải chờ. Mới vào `dev` ở PR #351                       | 3.000 chữ `đ`: 167 ms; 6.000: 660 ms; 11.900: 2.585 ms. Biểu thức thay thế: 1 ms, khớp 200.000 / 200.000 chuỗi ngẫu nhiên     |
| **R2** | `invoice-reading-run.service.ts:72-86, 355-359`                         | Hóa đơn tiếng Anh đọc hai lượt. Chọn lượt hai thì mất tên hãng mà lượt một đã đọc đúng ⟹ không có cờ `SELLER_NAME_DIFFERS`, trái `VD-H2`. Có từ trước, lượt review H2 không bắt được | Lượt một `Figma, Inc.`, lượt hai bỏ trống ⟹ lưu `NOT_FOUND`; lượt hai trả tên không có trong văn bản ⟹ `NOT_VERBATIM`, `null` |
| **R3** | cùng chỗ                                                                | Lượt một có `signConflict`, lượt hai thiếu ô đó ⟹ mất cờ, biểu mẫu **tự điền tiền**, trái SPEC-INV-90 luật 5. Có từ trước                                                            | `Subtotal 2,000.00`, `Total (2,200.00)`, lượt hai thiếu tổng: điền 52.000.000 đồng. Hai lượt giống nhau thì để trống, đúng    |
| **R4** | `transfer-grace-sweep-ledger.integration-spec.ts`, ca `D-87 end to end` | Test đỏ đúng ngày 01/01: chuyển phòng ngày đó trả hết cam kết cả năm, trạng thái thành `RELEASED`, bước dựng dữ liệu không đưa về được                                               | Ghim 01/01 đỏ; 02/01 và 15/06 xanh                                                                                            |
| **R5** | `budget-cycle-baseline.integration-spec.ts:502`                         | Test đỏ đúng ngày 01/01: đặt hạn nộp `01/01` để giả đã quá hạn                                                                                                                       | Đổi thành `31/12` năm trước: xanh. Sửa cả R4, R5: 24/24                                                                       |

R4, R5 là lỗi test, phần mềm không sai.

**Nhỏ, làm cùng lượt:** test giữ `year_start_seat_holds`; ca biên đúng 200 ký tự; chú thích đầu `year-start-commitments.policy.ts`; giấy hoàn tiền có nhiều giá thiếu lý do `CREDIT_NOTE` ở ô đơn giá; test tốc độ `invoice-sign-r3-speed` đo một lần nên dễ đỏ khi máy chậm; README của `ai-assist` và `FE-HANDOFF.md` chưa nói `CREDIT_NOTE` có ở ba ô nữa.

**Không làm:** F6 của subagent (bản đọc hóa đơn lưu từ trước không có cờ giấy hoàn tiền): cơ sở dữ liệu sẽ xóa và nạp lại từ đầu nên không còn bản cũ.

## 3. Đột biến

| Đột biến                                                                    | Kết quả                    |
| --------------------------------------------------------------------------- | -------------------------- |
| Bỏ chặn tên dài; nới thành 202                                              | Đỏ, đỏ                     |
| Siết thành 199                                                              | **Lọt**: thiếu ca biên 200 |
| Bỏ `year_start_seat_holds` khỏi danh sách                                   | **Lọt**: thiếu test        |
| Không điền tên hãng sau `mapInvoice`                                        | Đỏ                         |
| Điền sẵn quên `creditPaper`; đổi mục tiêu làm mất cờ; đọc lại không gỡ khóa | Đỏ cả ba                   |
| Giấy hoàn tiền vẫn điền tiền; vẫn điền đơn giá                              | Đỏ cả hai                  |
| Đơn giá cố ý để trống bị báo thiếu                                          | Đỏ                         |

Mỗi đột biến in `git diff --shortstat` trước khi chạy, xong khôi phục và kiểm cây sạch.

## 4. Phạm vi đã làm

- **Tự chạy trên máy:** typecheck; unit của AI hóa đơn và hóa đơn mua 2.224; unit cơ sở dữ liệu, chính sách 331; HTTP đề xuất phần mềm 45; integration của các tệp xung đột và tên hãng.
- **Chỉ dựa vào CI:** lint, build, các bộ integration còn lại, e2e, năm luồng.
- **Subagent:** chạy trọn unit ở năm ngày giả (01/01, 31/01, 31/12/2027, 29/02/2028 và 00:00 giờ Việt Nam): xanh.
- **Chưa làm:** đo lại độ đúng của AI (việc D1c, sau khi sửa R2, R3); chưa có lượt CI nào ở 02 → 08/01.
- **Ghi lại:** coder báo CI _vượt mốc giao thừa, không đỏ ca nào_. Job cuối xong 23:59:23 ngày 31/12, nên câu đó không có bằng chứng.
- Lượt nightly `53008113299` tôi bấm bằng tệp nightly của `main` (chưa có bước đặt đồng hồ) nên đỏ ở `flows`; đã hủy, không tính.
