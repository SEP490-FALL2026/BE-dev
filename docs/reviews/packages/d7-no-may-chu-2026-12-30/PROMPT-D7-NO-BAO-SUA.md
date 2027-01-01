# PROMPT gửi Bảo: gói gia hạn, lượt sửa một (01/01/2027)

Nhánh `fix/d7-no-gia-han` (`7fbad4411`): ba task làm đúng đề bài, không thấy lỗi sai tiền hay sai khóa. Còn **một việc mã** do SPEC thiếu ca (không phải lỗi của bạn) và **vài ca test**. Làm một lượt.

**Đọc trước** (`git fetch`, rồi `git show origin/docs/d7-dieu-phoi-2:<tệp>`), ở `docs/reviews/packages/d7-no-may-chu-2026-12-30/`:

- `SPEC.md` bản **0.8**: mục N8, N11; `VD-N8d` → `f`, `VD-N11f` → `h`; `MUT-N8b`, `MUT-N11b`.
- `review/REVIEW-D7-GIA-HAN-2027-01-01.md`.

**Skill (đọc `SKILL.md` trước):** `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

Bước đầu: `git fetch`, gộp `--no-ff origin/dev` mới nhất.

## Bắt buộc

| #   | Sửa gì                                                                                                                                                                                                                                                                                                                                                                                                                          | Chỗ sửa                                                                                                                | Xong khi                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 1   | **Việc rà kho theo kỳ đang chạy.** Việc tháng 12 gắn với kỳ tháng 12. Đổi người trên kỳ tháng 1 thì việc vẫn ở người cũ. Lấy người phụ trách của **kỳ mới nhất đã bắt đầu** trong chuỗi, cho cả lúc mở việc và lúc soát lại. `getPeriods` đã trả `renewedById` và `startDate`: đi tiếp theo từng đợt, mỗi bậc **một** lượt đọc cho mọi thuê bao, không đọc từng cái. Không đổi `subject_id`, không thêm phụ thuộc (lớp đã đủ 8) | `shared-pool-line-alert.service.ts`: một hàm dùng chung cho `candidatesOf` và `reassignOpenTasks`                      | `VD-N8d`, `e`, `f`; các ca N8 cũ còn xanh |
| 2   | **Test cho hai luật giá chưa ai giữ.** Bỏ điều kiện đủ số dòng, hoặc sửa giá VND mà vẫn giữ giá USD, thì mọi test vẫn xanh. Mã đang đúng, chỉ thêm test                                                                                                                                                                                                                                                                         | `subscription-period-record-next.service.spec.ts`, và spec của `subscription-change` hoặc `renewal-price-and-contract` | `VD-N11f`, `VD-N11g`                      |
| 3   | Đổi tên ca `GAP-1 clears the foreign price…` thành `VD-N11h …`, giữ nguyên kỳ vọng                                                                                                                                                                                                                                                                                                                                              | `renewal-price-and-contract.integration-spec.ts`                                                                       | Tên ca mang mã VD                         |

## Việc nhỏ, làm cùng lượt

| #   | Sửa gì                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 4   | Một ca cho `StockIdleTaskRepo.reassign`: việc đã sang người khác trước khi ghi thì trả `false`, không nhật ký, không thông báo. Bỏ điều kiện người cũ thì ca này phải đỏ |
| 5   | README của `budgets`: câu về soát việc thêm _kỳ mới nhất đã bắt đầu_                                                                                                     |

**Đột biến phải chạy, ghi dòng đỏ thật:** ba ý của `MUT-N8b`, ba ý của `MUT-N11b`, và ý ở việc 4. In `git diff --stat` trước khi tin kết quả.

## Trả lời GAP

| GAP | Trả lời                                                         |
| --- | --------------------------------------------------------------- |
| 1   | Đồng ý, đã thành luật: `D01-19`, `VD-N11h`                      |
| 2   | Chín ca `it.skip` là việc của Neon (Task 4). Bạn không phải làm |
| 3   | Đồng ý: số trả về không cộng việc đổi người                     |
| 4   | Chấp nhận, giữ khóa như PLAN: `D01-20`                          |
| 5   | Đồng ý, đã ghi vào SPEC                                         |

## An toàn

Không migration, không đổi route, không thêm biến môi trường. Không mở PR, không gộp vào `dev`, `main`. Không deploy, không vào VPS, không gọi AI thật, không `git stash`. Không ghi công AI trong commit. Cần đổi thứ tự khóa thì ghi GAP và dừng.

## Luật cứng

1. Làm đúng bảng trên và SPEC 0.8; khác nhau thì SPEC thắng, ghi GAP. Ghi `GAP-n` vào `PROGRESS-D7-NO-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau; bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa**. Vùng thường (chữ, hiển thị, validation, đọc dữ liệu): tự phân tích, chọn cách hợp lý nhất, làm tiếp, ghi cả hai cách hiểu và lý do. Vùng nhạy cảm (tiền, quyền, thu hồi, khóa, migration, hợp đồng API, mã lỗi): ghi GAP, **dừng task đó**, báo điều phối; làm task khác trong lúc chờ.
   - (c) Test có **kỳ vọng ngoài bảng VD/MUT** ⟹ ghi GAP kèm tên test và kỳ vọng.
   - (d) SPEC lệch mã thật ⟹ ghi GAP; lệch làm đổi hành vi thì dừng, báo.
2. Mỗi `VD-n` có ít nhất một test, tên bắt đầu bằng mã đó, đỏ đúng lý do trước khi sửa (việc 2 mã đã đúng: chứng minh bằng đột biến). Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi `SPEC <mục>: <cũ> ⟹ <mới>` trong thân commit.
4. Vùng nhạy cảm không tự quyết: đi qua GAP.
5. Trước mỗi việc đọc `AGENTS.md`, `ARCHITECTURE.md`, quy tắc liên quan trong `docs/rules/` và một chỗ làm tương tự. Không tạo lớp hay hàm mới khi đã có cái dùng được.
6. Gặp chỗ chưa rõ thì nêu 2–3 phương án, so theo nghiệp vụ và mã, chọn cách giải quyết trọn vấn đề, ghi vào GAP. Vùng nhạy cảm thì dừng và hỏi, kèm phương án khuyến nghị.

## Báo xong

Gói CI nhanh đã vào `dev`, nên **được chạy CI**. Trước mỗi lần bấm, kiểm không có lượt nào khác đang chạy. Lượt CI đầu xong thì cập nhật `test/config/suite-seconds.json` cho hai suite mới bằng `pnpm ci:suite-seconds` theo `test/README.md` rồi commit. Sau đó một CI đủ và một nightly **xanh đúng SHA cuối**; nightly bấm tay phải có `--ref fix/d7-no-gia-han -f ref=<SHA>`.

Báo một tin: SHA; run ID; bảng việc ⟹ commit ⟹ test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi; bảng GAP; phần chưa kiểm. Không tự gộp.
