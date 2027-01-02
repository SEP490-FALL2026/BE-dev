# PROMPT gửi Bảo: gói gia hạn, lượt cuối (02/01/2027)

Nhánh `fix/d7-no-gia-han` (`7dc8e8da2`): hai việc lượt ba **đạt**, CI và nightly xanh. Còn một lượt ngắn: gộp `dev` mới, một chỗ số ghế có sẵn từ trước, và vài ca test. Xong lượt này là mở PR.

**Đọc trước** (`git fetch`, rồi `git show origin/docs/d7-dieu-phoi-2:<tệp>`), ở `docs/reviews/packages/d7-no-may-chu-2026-12-30/`:

- `SPEC.md` bản **0.13**: mục N11, N12, **N19**; `VD-N11r` → `t`, `VD-N12e`, `VD-N19c` → `e`; `MUT-N11e`, `MUT-N12c`, `MUT-N19b`.
- `review/REVIEW-D7-GIA-HAN-SUA-3-2027-01-02.md`, mục 2 và 3.

**Skill (đọc `SKILL.md` trước):** `test-driven-development`, `verification-before-completion`.

## Việc phải làm

| #   | Việc                                                                                                                                                                                                                                                                                                                                                                                                                         | Xong khi                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 1   | `git merge --no-ff origin/dev`. Chỉ `test/config/suite-seconds.json` xung đột: giữ **đủ** dòng của cả hai bên. Xung đột tệp mã thì dừng, ghi GAP                                                                                                                                                                                                                                                                             | Không mất dòng nào của hai bên                  |
| 2   | **Số ghế tối thiểu gửi cùng lúc đưa nháp vào dùng.** Dòng đang 5, lưu một lần `vendorMinimumSeats` 7 và ngày bắt đầu: dòng vẫn 5. Chỗ sửa: `syncLinesAfterChange` ở `subscription-change.service.ts`. Bản nháp thì **luôn** gọi `syncDraftUpdate` như nay, rồi mới gọi `activatePeriod` nếu thuê bao vừa thành `ACTIVE`. Không cần hàm hay tham số mới. Điều phối đã thử: 22 ca gia hạn và 461 ca unit của thuê bao vẫn xanh | `VD-N19c`, `d`, `e`                             |
| 3   | Bốn ca test cho luật đang đúng mà chưa có test giữ. Không đổi mã                                                                                                                                                                                                                                                                                                                                                             | `VD-N11r`, `s`, `t`, `VD-N12e` xanh ngay từ đầu |
| 4   | Ca `VD-N12c` đọc lại liên kết còn chờ 4 giây (`waitForLockWaiters(…, 4_000, …)`): nâng lên 10 giây như `VD-N12d`                                                                                                                                                                                                                                                                                                             | —                                               |

**Gợi ý `VD-N12e`:** mở một kết nối `Client` như `VD-N12d`; khóa hợp đồng A bằng `FOR UPDATE`, đổi `contract_subscriptions.contract_id` của kỳ cũ sang B; cho ghi kỳ kế chạy và đợi nó chờ khóa; rồi `COMMIT`.

**Đột biến phải chạy, ghi dòng đỏ thật:** ba ý của `MUT-N11e`, `MUT-N12c`, hai ý của `MUT-N19b`. In `git diff --stat` trước khi tin kết quả. Bốn đột biến đầu hiện **sống** vì thiếu test.

**Trả lời GAP:** GAP-12, 13, 14 đồng ý.

## An toàn

Không migration, không đổi API, không đổi thứ tự khóa, không thêm biến môi trường. Không mở PR, không gộp vào `dev`, `main`. Không deploy, không vào VPS, không gọi AI thật, không `git stash`. Không ghi công AI trong commit.

## Luật cứng

1. Làm đúng bảng trên và SPEC 0.13; khác nhau thì SPEC thắng, ghi GAP. Ghi `GAP-n` vào `PROGRESS-D7-NO-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau; bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa**. Vùng thường (chữ, hiển thị, validation, đọc dữ liệu): tự phân tích, chọn cách hợp lý nhất, làm tiếp, ghi cả hai cách hiểu và lý do. Vùng nhạy cảm (tiền, quyền, thu hồi, khóa, migration, hợp đồng API, mã lỗi): ghi GAP, **dừng task đó**, báo điều phối; làm task khác trong lúc chờ.
   - (c) Test có **kỳ vọng ngoài bảng VD/MUT** ⟹ ghi GAP kèm tên test và kỳ vọng.
   - (d) SPEC lệch mã thật ⟹ ghi GAP; lệch làm đổi hành vi thì dừng, báo.
2. Mỗi `VD-n` có ít nhất một test, tên bắt đầu bằng mã đó. `VD-N19c`, `d` phải đỏ đúng lý do trước khi sửa. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi `SPEC <mục>: <cũ> ⟹ <mới>` trong thân commit.
4. Vùng nhạy cảm không tự quyết: đi qua GAP.
5. Trước mỗi việc đọc `AGENTS.md`, `ARCHITECTURE.md`, quy tắc liên quan trong `docs/rules/` và một chỗ làm tương tự. Không tạo lớp hay hàm mới khi đã có cái dùng được.
6. Gặp chỗ chưa rõ thì nêu 2–3 phương án, so theo nghiệp vụ và mã, chọn cách giải quyết trọn vấn đề, ghi vào GAP. Vùng nhạy cảm thì dừng và hỏi, kèm phương án khuyến nghị.

## Báo xong

GitHub chạy được **hai lượt CI hoặc nightly cùng lúc**; đã có hai lượt đang chạy thì chờ. Một CI đủ và một nightly **xanh đúng SHA cuối** (`--ref fix/d7-no-gia-han -f ref=<SHA>`).

Báo một tin: SHA; run ID; bảng việc ⟹ commit ⟹ test; đột biến kèm dòng đỏ thật; bảng GAP; phần chưa kiểm. Không tự gộp.
