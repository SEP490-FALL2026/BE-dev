# PROMPT Đợt 7, gói 7D — 16 việc máy chủ

**Mục tiêu:** đóng 16 việc S1 → S16 trước buổi bảo vệ. Gửi cùng gói vá nợ 7C; hai gói ở hai nhánh khác nhau.

**Đọc trước**, cùng thư mục với tệp này:

1. `PLAN.md` bản 0.6: _Ràng buộc chung_, _Thứ tự_, các task được giao, _Chỗ dễ sai_.
2. `SPEC.md` bản 0.6: luật, bảng VD và MUT của đúng các việc đó.
3. README của các module sẽ sửa, `docs/rules/README.md` và quy tắc nó dẫn tới.

Bộ tài liệu nằm ở nhánh `docs/d7-seed-plan` tới khi PR #350 vào `dev`: đọc bằng `git show origin/docs/d7-seed-plan:docs/reviews/packages/d7-viec-may-chu-2026-12-31/PLAN.md`.

**Skill (đọc `SKILL.md` trước):** `executing-plans`, `test-driven-development`, `security-and-hardening`, `systematic-debugging`, `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Việc

| Nhánh                 | Task                                                   | Tách từ         | Bắt đầu khi                                                  |
| --------------------- | ------------------------------------------------------ | --------------- | ------------------------------------------------------------ |
| `fix/d7-ai-tan-suat`  | 1, cùng Task 13 của gói 7C                             | `origin/int/d6` | Ngay                                                         |
| `fix/d7-viec-may-chu` | 2 → 3 → 4 → 14 → 5 → 12 → 6 → 11 → 13 → 7 → 10 → 8 → 9 | `origin/int/d6` | Điều phối báo R2 đạt review **và** `dev` đã gộp vào `int/d6` |

Năm chỗ dễ sai nhất:

- **Task 2 sửa trigger bảo vệ hóa đơn.** Chép nguyên bản mới nhất rồi chỉ nới đúng một việc; dán `diff` hai bản vào PROGRESS.
- **Task 5 đổi một thỏa thuận cũ** (ca _j_). Chỉ phép xét trần đổi; số _còn lại_ của phòng không được đổi một đồng nào.
- **Task 1 phải sửa cả hai đường:** đường máy chủ tự dò và đường kiểm câu trả lời của AI.
- **Task 10 không mở khóa** `PATCH /employees/:id`.
- **Task 7 (S7) giữ luật thuế âm mới** (`D01-4`, 01/01/2027): thiếu tạm tính mà thuế âm thì `netAmount` để trống, `AMBIGUOUS`; `VD-C3a` → `c` phải còn xanh. `invoice-prefill.policy.ts` đã gần trần 500 dòng, nên tách phần thuế sang tệp riêng ngay từ đầu.

Đẩy lên và chạy CI sau Task 2, sau Task 6, và ở cuối.

## An toàn

Chỉ một migration, ở Task 2. Không đổi route cũ, không thêm biến môi trường. Không mở PR, không gộp vào `int/*`, `dev`, `main`, không deploy, không vào VPS, không gọi AI thật, không mở `.dev/ai-check-1/` và `.dev/ai-fix-holdout-3/`. Không `git stash`. Không đưa dòng ghi công AI vào commit. Trọn bộ integration chạy trên GitHub.

## Báo xong

CI đủ và nightly xanh đúng SHA cuối ⟹ **báo điều phối review, chưa tự gộp**. Một tin gồm: SHA từng nhánh; run ID đúng SHA, đã xong; bảng từng Task, từng mã VD kèm test; đột biến kèm dòng đỏ thật; kỳ vọng cũ đã đổi kèm lý do; bảng GAP; phần chưa kiểm. Ghi vào `PROGRESS-D7-VIEC.md` cùng thư mục.

## Luật cứng

1. Làm đúng PLAN và SPEC; hai tệp khác nhau thì ghi GAP, SPEC thắng. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D7-VIEC.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
