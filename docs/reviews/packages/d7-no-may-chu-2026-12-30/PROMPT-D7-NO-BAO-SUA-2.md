# PROMPT gửi Bảo: gói gia hạn, lượt sửa hai (02/01/2027)

Nhánh `fix/d7-no-gia-han` (`f3d4248bd`): mọi việc lượt trước đạt, CI và nightly xanh, gộp thử với `dev` không xung đột. Soát sâu thấy thêm **ba chỗ mã** do SPEC thiếu ca, và vài việc nhỏ. Làm một lượt là xong gói.

**Đọc trước** (`git fetch`, rồi `git show origin/docs/d7-dieu-phoi-2:<tệp>`), ở `docs/reviews/packages/d7-no-may-chu-2026-12-30/`:

- `SPEC.md` bản **0.9**: mục N8, N11, N12, **N18**; `VD-N8g`, `h`, `VD-N11i`, `k`, `VD-N12d`, `VD-N18a`, `b`; `MUT-N8c`, `MUT-N11c`, `MUT-N12b`, `MUT-N18`.
- `review/REVIEW-D7-GIA-HAN-SUA-2027-01-02.md` và `review/REVIEW-D7-GIA-HAN-ADVERSARIAL-OPUS-2027-01-02.md`.

**Skill (đọc `SKILL.md` trước):** `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

Bước đầu: `git fetch`, gộp `--no-ff origin/dev` mới nhất (`167b668ad` trở đi, đã có gói việc máy chủ). Xung đột tệp mã thì dừng, ghi GAP. `openapi.json` và `docs/generated/*` thì sinh lại, không gộp tay.

## Bắt buộc

| #   | Sửa gì                                                                                                                                                                                                                                                                                                              | Chỗ sửa                                                                                 | Xong khi                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 1   | **Mất giá USD khi điền nốt bản nháp.** Thuê bao nháp 4 USD chưa có chu kỳ trả; điền _trả tháng_ thì 4 USD bị xóa. `dev` không bị, nhánh này bị. Hai điều kiện cùng gây ra: `cycleChanged` coi _trống_ thành _tháng_ là đổi, và `samePrice` so giá kỳ đang trống với giá vừa tính. Điền lần đầu thì so **giá tháng** | `subscription-change.service.ts`, `originalPriceAfterChange` ở `subscription.policy.ts` | `VD-N11i`, `k`; `VD-N11c`, `d`, `g`, `h` còn xanh |
| 2   | **Giá dòng của bản nháp bị ghi đè** (lỗi có sẵn trên `dev`). Sửa giá dòng thành 130.000 đ rồi điền ngày bắt đầu, giá về 100.000 đ. Dòng đã có giá lớn hơn 0 thì không ghi đè, cả ở `ensureAndSyncActivationLines` và `syncDraftUpdate`                                                                              | `subscription-line/subscription-period-lines.service.ts`                                | `VD-N18a`, `b`; ca `F-2`, `F-3`, `G-3` còn xanh   |
| 3   | **Việc rà kho chỉ tính kỳ `ACTIVE`.** `currentPeriodOwners` chưa xét `status`                                                                                                                                                                                                                                       | `shared-pool-line-alert.service.ts`                                                     | `VD-N8g`; `VD-N8d` → `f` còn xanh                 |

## Việc nhỏ, làm cùng lượt

| #   | Sửa gì                                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4   | `VD-N8h`: chuỗi hai bậc. Mã đang đúng, nhưng sửa cho chỉ đi một bậc thì mọi test vẫn xanh                                                                                                                                                                                                                        |
| 5   | `VD-N12d`: chưa test nào giữ thứ tự khóa của gắn tay. Ca `VD-N12c … link` hiện nay không thể đỏ khi bỏ khóa kỳ                                                                                                                                                                                                   |
| 6   | Mô tả API: trường `originalPrice` và route sửa thuê bao, sửa dòng nói rõ sửa giá VND hoặc đổi chu kỳ trả thì giá ngoại tệ bị xóa nếu không gửi lại; sửa giá dòng làm đổi `updatedAt` của thuê bao. Chạy `pnpm openapi:export`, thêm một dòng vào `FE-HANDOFF.md` của `packages/d6-don-code-tach-api-2026-12-23/` |
| 7   | Bỏ `PERIOD_LOCK.SHARE` và kiểu `'SHARE'`: không còn nơi gọi                                                                                                                                                                                                                                                      |

**Đột biến phải chạy, ghi dòng đỏ thật:** hai ý của `MUT-N8c`, hai ý của `MUT-N11c`, `MUT-N12b`, hai ý của `MUT-N18`. In `git diff --stat` trước khi tin kết quả.

Test cũ nào đang đòi giá dòng bị ghi đè thì đổi theo N18, ghi lý do; gặp ca mà giá chung đúng hơn giá dòng thì dừng việc 2, ghi GAP.

## Trả lời GAP

GAP-6, GAP-7, GAP-8: đồng ý. Việc 3 thay phần _kỳ sau_ của GAP-6: kỳ sau còn nháp thì dừng ở kỳ trước.

## An toàn

Không migration, không đổi đường dẫn hay cấu trúc route, không thêm biến môi trường. Không mở PR, không gộp vào `dev`, `main`. Không deploy, không vào VPS, không gọi AI thật, không `git stash`. Không ghi công AI trong commit. Cần đổi thứ tự khóa thì ghi GAP và dừng.

## Luật cứng

1. Làm đúng bảng trên và SPEC 0.9; khác nhau thì SPEC thắng, ghi GAP. Ghi `GAP-n` vào `PROGRESS-D7-NO-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau; bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa**. Vùng thường (chữ, hiển thị, validation, đọc dữ liệu): tự phân tích, chọn cách hợp lý nhất, làm tiếp, ghi cả hai cách hiểu và lý do. Vùng nhạy cảm (tiền, quyền, thu hồi, khóa, migration, hợp đồng API, mã lỗi): ghi GAP, **dừng task đó**, báo điều phối; làm task khác trong lúc chờ.
   - (c) Test có **kỳ vọng ngoài bảng VD/MUT** ⟹ ghi GAP kèm tên test và kỳ vọng.
   - (d) SPEC lệch mã thật ⟹ ghi GAP; lệch làm đổi hành vi thì dừng, báo.
2. Mỗi `VD-n` có ít nhất một test, tên bắt đầu bằng mã đó, đỏ đúng lý do trước khi sửa (việc 4, 5 mã đã đúng: chứng minh bằng đột biến). Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi `SPEC <mục>: <cũ> ⟹ <mới>` trong thân commit.
4. Vùng nhạy cảm không tự quyết: đi qua GAP.
5. Trước mỗi việc đọc `AGENTS.md`, `ARCHITECTURE.md`, quy tắc liên quan trong `docs/rules/` và một chỗ làm tương tự. Không tạo lớp hay hàm mới khi đã có cái dùng được.
6. Gặp chỗ chưa rõ thì nêu 2–3 phương án, so theo nghiệp vụ và mã, chọn cách giải quyết trọn vấn đề, ghi vào GAP. Vùng nhạy cảm thì dừng và hỏi, kèm phương án khuyến nghị.

## Báo xong

Trước mỗi lần bấm CI, kiểm không có lượt nào khác đang chạy. Có suite mới thì cập nhật `suite-seconds.json` theo `test/README.md`. Cuối cùng một CI đủ và một nightly **xanh đúng SHA cuối** (`--ref fix/d7-no-gia-han -f ref=<SHA>`). Test đo giờ `VD-U1` đỏ thì chạy lại job, không sửa mã: máy GitHub nghẽn, Neon sẽ vá.

Báo một tin: SHA; run ID; bảng việc ⟹ commit ⟹ test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi; bảng GAP; phần chưa kiểm. Không tự gộp.
