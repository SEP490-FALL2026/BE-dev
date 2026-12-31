# PROMPT Đợt 7, dữ liệu demo — chặng 2 (dữ liệu hai năm 2025, 2026)

**Mục tiêu:** nạp dữ liệu demo xong thì có thêm ngân sách từng phòng, thực chi từng tháng và hóa đơn đã ký cho 138 kỳ của hai năm 2025, 2026 (117 hóa đơn thêm mới), để màn so sánh theo năm không trống. Không có Request hay nghỉ việc của năm cũ.

**Chỉ bắt đầu khi** điều phối báo chặng 1 (`fix/d7-seed`, kể cả Task 1) đã gộp vào `int/d6-dev`. **Tới hết 05/01/2027 chưa đạt thì dừng và báo**, Owner quyết có đưa vào bản bảo vệ không.

**Đọc trước**, cùng thư mục với tệp này:

1. `PLAN-SEED.md` bản 0.9: _Thứ tự_, _Ràng buộc chung_, _Điểm dễ sai_, Task 7 → 10.
2. `SPEC.md` bản 1.1: mục A3, A15, bảng VD-7H và MUT-7H.
3. `docs/guides/seed.md`, `src/cli/seed/fixture/shared-demo-v5/DEMO-DATA-MAP.md`, README của `installation`, `budgets`, `catalog`.

Bộ tài liệu nằm ở nhánh `docs/d7-seed-plan` tới khi PR #350 vào `dev`: đọc bằng `git show origin/docs/d7-seed-plan:<đường dẫn>`.

**Skill (đọc `SKILL.md` trước):** `executing-plans`, `test-driven-development`, `security-and-hardening`, `systematic-debugging`, `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Việc

Nhánh `feat/d7-seed-history` tách từ `origin/int/d6-dev`. Làm **Task 7 → 8 → 9 → 10**.

- Task 8 mở đường ghi số ghế và ngân sách năm cũ. Đường này **chỉ** lệnh seed dùng được: API và worker không được nạp các lớp đó. Cổng `module-graph` và `pnpm arch:check` đỏ là lỗi thiết kế, không nới cổng.
- Không có lịch sử (bộ dữ liệu không có `history`) thì mọi bước chạy đúng như chặng 1. Test của chặng 1 đỏ thì sửa mã, không sửa test.
- Hóa đơn cũ đi đủ đường nộp và ký thật. Không chèn thẳng vào bảng hóa đơn.
- Số giữa các màn lệch nhau là **lỗi sản phẩm**: ghi GAP kèm hai số và route, báo ngay.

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
