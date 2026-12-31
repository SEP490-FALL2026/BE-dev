# PROMPT Đợt 7, dữ liệu demo — chặng 1 (cần cho buổi bảo vệ)

**Mục tiêu:** nạp dữ liệu demo ở 02/01, 08/01 (ngày bảo vệ) và 31/01/2027 đều ra mã 0, nạp lại ra mã 2; bảng dữ liệu demo đúng với DB; số khớp giữa các màn.

**Chỉ bắt đầu khi** điều phối báo `fix/d6-bao-r2` đã gộp vào `int/d6-dev`.

**Đọc trước**, cùng thư mục với tệp này:

1. `PLAN-SEED.md` bản 0.9: mục _Thứ tự_, _Ràng buộc chung_, Task 0 → 6 (có Task 4b) và Task 1.
2. `SPEC.md` bản 1.1: phần A trừ A3 và A15, bảng VD-7A và MUT-7A.
3. `docs/guides/seed.md`, `src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md`.

Bộ tài liệu nằm ở nhánh `docs/d7-seed-plan` tới khi PR #350 vào `dev`: đọc bằng `git show origin/docs/d7-seed-plan:<đường dẫn>`.

**Skill (đọc `SKILL.md` trước):** `executing-plans`, `test-driven-development`, `systematic-debugging`, `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Việc

Nhánh `fix/d7-seed` tách từ `origin/int/d6-dev`. Làm theo thứ tự **Task 0 → 2 → 3 → 4 → 4b → 5 → 6 → 1**. Không làm Task 7 → 10: chặng 2 có prompt riêng, làm sau khi chặng 1 đã gộp.

- **Task 0 làm trước mọi thứ** và đẩy lên GitHub ngay. Chỗ đỏ ngoài bốn phép đo đã biết của Task 2 thì báo điều phối cùng ngày, không đợi cuối gói.
- Task 5 so số giữa các màn. Đỏ là **lỗi sản phẩm**: ghi GAP kèm hai số và route, báo ngay; không sửa kỳ vọng, không sửa dữ liệu cho khớp.
- **Task 4b** có hai đoạn chữ của thông báo quyền riêng tư: dán đúng nguyên văn SPEC A12, không tự viết lại. Bước 4 của task này chờ điều phối báo.
- Task 1 chỉ có tác dụng khi nạp từ tháng 2. Tới 04/01/2027 chưa xong thì bỏ Task 1 và ghi vào PROGRESS.

## An toàn

Không mở PR, không gộp vào `dev`, `main`, không deploy, không vào VPS, không nạp seed vào VPS, không gọi AI thật (`AI_PROVIDER_MODE=SIMULATED`). Không `git stash`. Trọn bộ integration và nightly chạy trên GitHub.

## Báo xong

CI đủ, nightly và ba ngày của `seed-dates` xanh đúng SHA ⟹ **báo điều phối review, chưa tự gộp**. Một tin gồm: SHA; run ID đúng SHA, đã xong; bảng từng Task, từng mã VD kèm test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi kèm lý do; bảng GAP; phần chưa kiểm. Ghi vào `PROGRESS-D7-SEED.md` cùng thư mục.

## Luật cứng

1. Làm đúng PLAN và SPEC; hai tệp khác nhau thì ghi GAP, SPEC thắng. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D7-SEED.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
