# PROMPT gửi Bảo: gói gia hạn, lượt sửa ba (02/01/2027, chiều)

Nhánh `fix/d7-no-gia-han` (`b6428dec2`): bảy việc lượt trước đạt hết, CI và nightly xanh, gộp thử với dữ liệu demo cũng xanh. Còn **hai chỗ mã nhỏ** ở ca SPEC chưa nói. Làm xong là gộp được.

**Đọc trước** (`git fetch`, rồi `git show origin/docs/d7-dieu-phoi-2:<tệp>`), ở `docs/reviews/packages/d7-no-may-chu-2026-12-30/`:

- `SPEC.md` bản **0.11**: mục N11, **N19**; `VD-N11m` → `q`, `VD-N19a`, `b`; `MUT-N11d`, `MUT-N19`.
- `review/REVIEW-D7-GIA-HAN-SUA-2-2027-01-02.md` và báo cáo Opus cùng lượt (R-1, S-1, Nit 1 → 6).

**Skill (đọc `SKILL.md` trước):** `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

Bước đầu: `git fetch`, gộp `--no-ff origin/dev` mới nhất. Xung đột tệp mã thì dừng, ghi GAP. `openapi.json`, `docs/generated/*`, `suite-seconds.json` thì sinh lại, không gộp tay.

## Bắt buộc

| #   | Sửa gì                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Chỗ sửa                                                                                                               | Xong khi                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | **Điền giá VND lần đầu không phải đổi giá.** Bản nháp 4 USD chưa có giá VND; điền 100.000 đ thì 4 USD bị xóa, vì mã so giá tháng đang trống với 100.000. Luật, xét theo thứ tự: có gửi giá gốc thì lấy giá gửi; đổi chu kỳ **đã có** thì xóa; trước đó chưa có giá kỳ lẫn giá tháng thì giữ; điền chu kỳ lần đầu thì so giá tháng cũ (đang trống thì quy từ giá kỳ theo chu kỳ mới, đã có `derivedMonthlyUnitPriceMinor`) với giá tháng mới; còn lại giữ khi **cả** giá kỳ và giá tháng không đổi | `originalPriceAfterChange` ở `subscription.policy.ts`                                                                 | `VD-N11m` → `q`; `VD-N11c`, `d`, `g`, `h`, `i`, `k` còn xanh |
| 2   | **Số ghế tối thiểu của dòng nháp bị xóa.** Chỉ ghi vào dòng đang có khi lần sửa đó thật sự gửi `vendorMinimumSeats`. Nhánh **tạo dòng mới** vẫn lấy số chung, đừng bỏ                                                                                                                                                                                                                                                                                                                             | `syncLinesAfterChange` ở `subscription-change.service.ts`, `syncDraftUpdate` ở `subscription-period-lines.service.ts` | `VD-N19a`, `b`                                               |

Giữ giới hạn độ phức tạp 12 của ESLint: tách hàm, không tắt luật.

## Việc nhỏ, làm cùng lượt

| #   | Sửa gì                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3   | Hai ca unit: dòng giá 0 được điền giá chung khi sửa nháp, và khi đưa vào dùng. Hiện bỏ hai đoạn đó test vẫn xanh                                                                                                                                                                                                                                  |
| 4   | `VD-N12d` chờ 4 giây, máy GitHub nghẽn có thể đỏ oan: nâng lên 10 giây                                                                                                                                                                                                                                                                            |
| 5   | Mô tả API và `FE-HANDOFF.md`: điền giá VND lần đầu thì giữ giá gốc; đổi giá VND mà giá gốc vẫn như cũ thì **vẫn phải gửi lại** giá gốc; điền chu kỳ **năm** lần đầu thì kiểm lại giá gốc, vì giá gốc tính theo chu kỳ trả. Route ghi kỳ kế: nói rõ kỳ mới mang giá gốc và hợp đồng của kỳ cũ theo điều kiện của N11, N12. Sinh lại `openapi.json` |
| 6   | `src/modules/catalog/README.md` dòng 126 còn ghi hệ thống đồng bộ giá dòng khi kích hoạt nháp; chú thích của `SubscriptionChangeService` còn ghi giá gốc được giữ nguyên. Sửa cho đúng mã                                                                                                                                                         |

**Đột biến phải chạy, ghi dòng đỏ thật:** ba ý của `MUT-N11d`, ba ý của `MUT-N19`, hai ý của việc 3. In `git diff --stat` trước khi tin kết quả.

## Trả lời GAP

GAP-9, GAP-10: đồng ý. GAP-11: đồng ý phần chu kỳ _Khác_; phần _giới hạn vào ca điền chu kỳ đầu tiên_ thay bằng việc 1. **Lượt trước thiếu một GAP:** _giá tháng không đổi_ hiểu thế nào khi giá tháng đang trống là ca đọc hai nghĩa ở vùng tiền, phải ghi và hỏi.

## An toàn

Không migration, không đổi đường dẫn hay cấu trúc route, không thêm biến môi trường. Không mở PR, không gộp vào `dev`, `main`. Không deploy, không vào VPS, không gọi AI thật, không `git stash`. Không ghi công AI trong commit. Cần đổi thứ tự khóa thì ghi GAP và dừng.

## Luật cứng

1. Làm đúng bảng trên và SPEC 0.11; khác nhau thì SPEC thắng, ghi GAP. Ghi `GAP-n` vào `PROGRESS-D7-NO-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau; bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa**. Vùng thường (chữ, hiển thị, validation, đọc dữ liệu): tự phân tích, chọn cách hợp lý nhất, làm tiếp, ghi cả hai cách hiểu và lý do. Vùng nhạy cảm (tiền, quyền, thu hồi, khóa, migration, hợp đồng API, mã lỗi): ghi GAP, **dừng task đó**, báo điều phối; làm task khác trong lúc chờ.
   - (c) Test có **kỳ vọng ngoài bảng VD/MUT** ⟹ ghi GAP kèm tên test và kỳ vọng.
   - (d) SPEC lệch mã thật ⟹ ghi GAP; lệch làm đổi hành vi thì dừng, báo.
2. Mỗi `VD-n` có ít nhất một test, tên bắt đầu bằng mã đó, đỏ đúng lý do trước khi sửa. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi `SPEC <mục>: <cũ> ⟹ <mới>` trong thân commit.
4. Vùng nhạy cảm không tự quyết: đi qua GAP.
5. Trước mỗi việc đọc `AGENTS.md`, `ARCHITECTURE.md`, quy tắc liên quan trong `docs/rules/` và một chỗ làm tương tự. Không tạo lớp hay hàm mới khi đã có cái dùng được.
6. Gặp chỗ chưa rõ thì nêu 2–3 phương án, so theo nghiệp vụ và mã, chọn cách giải quyết trọn vấn đề, ghi vào GAP. Vùng nhạy cảm thì dừng và hỏi, kèm phương án khuyến nghị.

## Báo xong

GitHub chạy được **hai lượt CI hoặc nightly cùng lúc**; đã có hai lượt đang chạy thì chờ. Một CI đủ và một nightly **xanh đúng SHA cuối** (`--ref fix/d7-no-gia-han -f ref=<SHA>`). Test đo giờ `VD-U1` đỏ thì chạy lại job, không sửa mã.

Báo một tin: SHA; run ID; bảng việc ⟹ commit ⟹ test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi; bảng GAP; phần chưa kiểm. Không tự gộp.
