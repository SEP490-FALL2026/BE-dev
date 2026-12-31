# PROMPT Đợt 7, gói 7C phần 1, bản Neon — vá nợ máy chủ

**Mục tiêu:** đóng 12 việc nợ N1 → N7, N9, N13, N15 → N17 trước buổi bảo vệ. N8, N10, N11, N12 Bảo làm; báo cáo tiết kiệm (R1) và việc AI (N14) ở prompt khác.

**Chỉ bắt đầu khi** điều phối báo `dev` đã gộp vào `int/d6`. Kiểm: `git grep -n creditPaper origin/int/d6 -- src` có kết quả.

**Đọc trước**, cùng thư mục với tệp này:

1. `PLAN.md` bản 0.7: _Ràng buộc chung_, _Thứ tự_, các task được giao, _Chỗ dễ sai_.
2. `SPEC.md` bản 0.7: luật, bảng VD và MUT của đúng các việc đó.
3. README của các module sẽ sửa, `docs/rules/README.md` và quy tắc nó dẫn tới.

Bộ tài liệu nằm ở nhánh `docs/d7-seed-plan` tới khi PR #350 vào `dev`: đọc bằng `git show origin/docs/d7-seed-plan:docs/reviews/packages/d7-no-may-chu-2026-12-30/PLAN.md`.

**Skill (đọc `SKILL.md` trước):** `executing-plans`, `test-driven-development`, `security-and-hardening`, `systematic-debugging`, `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Việc

Nhánh `fix/d7-no-may-chu` tách từ `origin/int/d6`. Thứ tự: **Task 1 → 2 → 3 → 11 → 12 → 4 → 5 → 6**. **Không làm Task 7, 8, 9**: Bảo làm ở nhánh khác; thấy cần sửa tệp của ba task đó thì ghi GAP. Tới hết 05/01/2027 chưa xong thì bỏ Task 6 và báo; không bỏ Task 1, 12.

Ba chỗ dễ sai nhất:

- **Task 1 xóa dữ liệu thật.** Sai điều kiện là mất số liệu của người khác hoặc đề nghị thu hồi nhầm. Viết đủ test trước khi viết lệnh xóa đầu tiên, nhất là `VD-N1c`, `VD-N1i`, `VD-N1j`, `VD-N1o`, `VD-N1p`.
- **Xóa ngày dùng thì phải sửa cả chỗ đọc khoảng bao phủ**, nếu không màn hiện _có số liệu, 0 ngày dùng_ cho tháng đã xóa.
- **Task 3 chỉ hạ chữ ở trường mã người**, không hạ cả thân yêu cầu: khóa bản quyền dạng UUID viết hoa sẽ hỏng.

Đẩy lên và chạy CI sau Task 1, và ở cuối, để lỗi đọc số liệu lộ sớm.

## An toàn

Không migration, không đổi route cũ, không thêm biến môi trường. Không mở PR, không gộp vào `int/*`, `dev`, `main`, không deploy, không vào VPS, không gọi AI thật. Không `git stash`. Không đưa dòng ghi công AI vào commit. Trọn bộ integration chạy trên GitHub.

## Báo xong

CI đủ và nightly xanh đúng SHA cuối ⟹ **báo điều phối review, chưa tự gộp**. Một tin gồm: SHA từng nhánh; run ID đúng SHA, đã xong; bảng từng Task, từng mã VD kèm test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi kèm lý do; bảng GAP; phần chưa kiểm. Ghi vào `PROGRESS-D7-NO-NEON.md` cùng thư mục.

## Luật cứng

1. Làm đúng PLAN và SPEC; hai tệp khác nhau thì ghi GAP, SPEC thắng. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D7-NO-NEON.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
