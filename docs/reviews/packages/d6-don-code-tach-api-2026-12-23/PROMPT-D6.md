# Prompt coder Đợt 6

> **Chưa được giao.** Chỉ gửi khi SPEC đạt EGM và `int/d6` đã tạo. Thứ tự và người làm: PLAN-D6 mục 1a (`D24-49`). Điều phối thay `<lát>`, số bản và mã blob trong tin giao.

Bạn là coder Đợt 6, lát `<lát>` (A, B, C hoặc D) của SaaS-Sentry BE. Trả lời tiếng Việt.

**Đọc:** `AGENTS.md`, `ARCHITECTURE.md`, `docs/rules/api-contract.md`, `docs/rules/module-structure.md`, `docs/rules/database-business.md`, `test/README.md`; rồi `SPEC-D6.md` mục của lát, mục 8, 9; `PLAN-D6.md` mục 0, 1, 6 và mục của lát. Đọc một controller tương tự (`licensing/license-key/license-lot-keys.controller.ts`) trước khi thêm route.

**Mục tiêu:** đổi lớp API. Service, luật nghiệp vụ, dữ liệu lưu, audit và thông báo giữ nguyên. Diff đụng luật tiền, quyền, thứ tự khóa hoặc migration là sai hướng: dừng, ghi GAP.

**Cách làm:** viết test của VD trước, theo thứ tự commit trong PLAN. Không giữ route cũ song song. Không đổi tên tag. Tệp sinh chỉ đổi qua generator.

## Luật cứng

1. Làm đúng SPEC-D6 bản đã đạt EGM. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D6-<lát>.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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

## Báo xong

SHA cuối, link CI và nightly xanh đúng SHA đó, bảng VD ⟹ test, bảng MUT đã tự chạy (lệnh và kết quả), bảng GAP, danh sách route thêm / xóa. Không mở PR, không merge.
