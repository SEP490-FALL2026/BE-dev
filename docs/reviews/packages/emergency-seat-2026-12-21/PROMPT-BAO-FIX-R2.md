# PROMPT Bảo — tài khoản quản trị khẩn cấp chiếm seat, lượt sửa R2

**Bối cảnh:** review mã `89bfe4d97`. Tám lỗi của lượt trước đã sửa đúng, phần nối lại khi gia hạn trễ đúng. Còn ba chỗ hành vi và bốn test. GAP-7, GAP-8: Owner duyệt (`D24-53`); lần sau gặp ca đổi mã lỗi API thì dừng và hỏi trước.

**Thứ tự ưu tiên:** prompt này > `SPEC.md` **0.9.4 §5.5** > §5.4 > phần còn lại của SPEC > `PLAN.md` 1.4 mục 8 > skill.

| Task | Lỗi đang có | Luật | Test |
| --- | --- | --- | --- |
| R2a | IT đã thu hồi xong `K1` nhưng còn dùng tới hết kỳ đã trả tiền ⟹ chi tiết điều chuyển ghi `HELD`, không tác vụ; FE hiện lại nút mở thu hồi | §5.5-A | VD-47, MUT-68 |
| R2b | Thuê bao nhiều dòng, mục tiêu đã khóa, không còn ai dùng ⟹ API báo hủy được nhưng không ghi hủy được. Hủy bằng header lưu 1 / 1 thay vì 0 / 0 | §5.5-B, C | VD-48, MUT-69, MUT-70; sửa ca VD-40(i) |
| R2c | Đột biến lọt: writer dùng tập khoảng đọc trước khóa; tổng `seatsEmergency` cộng cả kỳ đã có kỳ kế | Mã đúng, chỉ thêm test | VD-49, VD-50, MUT-71, MUT-72 |
| R2d | Nhánh `{ subscriptionIds }` của `resumableSeats` không nơi nào gọi | §5.5-E | test sẵn có |

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `origin/dev` có `SPEC.md` ghi bản **0.9.4** và `PLAN.md` ghi bản **1.4**.
- Làm tiếp trên `feat/emergency-seat` từ `6bf570de0`. Gộp `origin/dev` vào nhánh trước; không rebase, không force-push.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `verification-before-completion`.

## Việc

Làm R2a → R2d, mỗi task một commit. R2a, R2b: viết test trước, chạy **đỏ** trên `89bfe4d97`, rồi sửa. R2c: test xanh ngay, đỏ trên bản đột biến. Tệp và hàm: `PLAN.md` mục 8.

- **R2a:** ca `K1` phải có thêm một quyền chưa thu hồi, nếu không hồ sơ tự đóng và không thấy lỗi. Bốn bước xét theo đúng thứ tự ở §5.5-A.
- **R2b:** chỉ áp khi **mọi** dòng gửi 0 và nhu cầu khác của **mọi** dòng = 0. VD-48(b) giữ hành vi cũ khi chỉ bỏ một dòng. Bản mục tiêu đã khóa không được sửa.
- Không migration mới, không đổi DTO, không đổi `openapi.json`. Thấy cần ⟹ GAP vùng nhạy cảm, dừng.

## Kiểm và báo xong

1. `pnpm check`; integration liên quan trên Postgres 17 cục bộ sau mỗi task.
2. MUT-68 → MUT-72: mỗi biến thể đỏ đúng VD. Chạy lại MUT-51, 52, 53, 57, 59, 60 vì mã quanh đó đổi.
3. Push; CI rồi nightly với SHA mã cuối 40 ký tự; đối chiếu SHA thật sự được kiểm.
4. Mục **R2** trong `PROGRESS-EMERGENCY-SEAT.md`: SHA, run ID, bảng VD-47 → VD-50 ⟹ tên test từng ca, bảng MUT, bảng GAP, phần chưa làm.
5. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC 0.9.4. Ghi `GAP-n` vào bảng GAP của `PROGRESS-EMERGENCY-SEAT.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. Không `git stash`, không sửa migration đã có trên nhánh, không sửa CI, không ghi công AI trong commit.
