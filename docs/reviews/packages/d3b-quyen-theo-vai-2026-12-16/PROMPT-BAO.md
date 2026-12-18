# PROMPT làn Bảo — Đợt 3b: quyền theo vai (R8) — P1 (T1, T2) rồi P2-Bảo (T3, T4, T6) — SPEC 0.8, PLAN 0.8 + "Sửa 0.9"

**Thứ tự ưu tiên khi tài liệu khác nhau:** SPEC 0.8 > PLAN (mục "Sửa 0.9" về người làm / nhánh / thứ tự thắng mọi mục khác; phần còn lại như cũ) > prompt này > skill > tài liệu repo. Trong SPEC: §15 > §14 > §13 > §12 > §11 > §0–§9.

Prompt gốc của gói là `PROMPT-NEON.md` (viết khi gói còn một làn). **Đọc nó**, và áp các mục sau của nó cho bạn: "Đọc trước", "Cách kiểm một lượt CI", "Migration", "Skill", "Luật cứng" (giữ nguyên, kể cả luật 5–9), "Báo cáo". Prompt này **thay** các mục "Điều kiện bắt đầu" và "Nhánh và thứ tự" của nó; ở mọi chỗ `PROMPT-NEON.md` nói "làn Neon", hiểu là làn của bạn.

## P1 — T1, T2

### Điều kiện bắt đầu

Tin nhắn giao việc của điều phối ghi **SHA bắt đầu** (40 ký tự) và số operation OpenAPI `N`. Sau `git fetch origin`, mọi lệnh dưới phải trả mã 0 / có kết quả:

1. `git merge-base --is-ancestor <SHA bắt đầu> origin/dev`.
2. `git ls-tree <SHA bắt đầu> prisma/migrations/20261231010100_requests_drop_new_software/migration.sql` và `…/20261231010300_budgets_review_explanation_files/migration.sql` có kết quả (Đợt 3 đã merge hết).
3. `git show <SHA bắt đầu>:docs/reviews/packages/d3b-quyen-theo-vai-2026-12-16/PLAN.md` có mục "Sửa 0.9"; `SPEC.md` cùng SHA ghi bản 0.8.
4. Dòng cuối `git show <SHA bắt đầu>:scripts/verify/merged-migrations.txt` < `20261231010400_licensing_role_right_values` < `20261231010500_licensing_role_right_flag`.

Thiếu hoặc lệch ⟹ không tạo nhánh, ghi `<dd/mm hh:mm> feat/d3b-role-right CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng.

### Nhánh và thứ tự

1. `git switch -c feat/d3b-role-right <SHA bắt đầu>`; ghi mục "Bắt đầu" vào đầu `PROGRESS-D3B.md`.
2. T1 (hai commit M1, M2 với **đúng** tên trên) ⟹ T2 ⟹ **mốc CI 1** (push, `ci.yml`) xanh ⟹ nightly `nightly.yml -f ref=<SHA 40>` xanh ⟹ MUT-1 → MUT-5 trên CI (mỗi MUT một nhánh `mut/d3b-mut-<n>` từ SHA xanh, log phải đỏ đúng assertion VD đích, xóa nhánh sau khi ghi link).
3. Ghi `PROGRESS-D3B.md` (mục "Bắt đầu", mỗi task một dòng, bảng MUT, bảng GAP, link CI + nightly) và một dòng `logs.txt`. **Dừng chờ điều phối review và merge P1.** Không làm T3–T6 trên nhánh này.

## P2-Bảo — T3, T4, T6 (sau khi điều phối báo đã merge P1)

1. `git fetch`; `git switch -c feat/d3b-role-right-2 origin/dev` (SHA `origin/dev` ghi vào đầu `PROGRESS-D3B-P2-BAO.md`).
2. T3 ⟹ T4 ⟹ T6, theo PLAN và các mục "Sửa" của từng task. **Không** làm T5 (Neon làm song song trên `feat/d3b-cost`); không sửa tệp của T5 liệt kê ở PLAN "Sửa 0.9" — cần ⟹ GAP, dừng.
3. Cuối: CI + nightly trên SHA cuối; MUT-6, MUT-7, MUT-9 trên CI như trên.
4. Ghi `PROGRESS-D3B-P2-BAO.md` và một dòng `logs.txt` (`… feat/d3b-role-right-2 <SHA7> CI <xanh|đỏ> <số GAP>`). Dừng chờ review.

Push chỉ `feat/d3b-role-right`, `feat/d3b-role-right-2` và `mut/d3b-*`. Không mở PR, không merge.

## Luật cứng (chép nguyên khối, áp cùng luật 5–9 của `PROMPT-NEON.md`)

1. Làm đúng SPEC 0.8. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B.md` / `PROGRESS-D3B-P2-BAO.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
