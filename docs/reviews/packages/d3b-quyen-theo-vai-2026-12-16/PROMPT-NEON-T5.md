# PROMPT làn Neon — Đợt 3b P2-Neon: T5 chi phí ghế quyền theo vai vào dòng kho — SPEC 0.8, PLAN 0.8 + "Sửa 0.9"

**Thứ tự ưu tiên:** SPEC 0.8 > PLAN ("Sửa 0.9" thắng về người làm / nhánh / thứ tự) > prompt này > skill > tài liệu repo. Trong SPEC: §15 > §14 > §13 > §12 > §11 > §0–§9.

Gói 3b chia hai làn (`D18-AA`): Bảo làm T1–T4, T6; **bạn chỉ làm T5**. Prompt gốc `PROMPT-NEON.md` (viết khi còn một làn): **đọc nó** và áp các mục "Đọc trước", "Cách kiểm một lượt CI", "Skill" (trừ phần T1), "Luật cứng" (giữ nguyên, kể cả luật 5–9), "Báo cáo" — với tệp báo cáo là `PROGRESS-D3B-P2-NEON.md`. Prompt này **thay** "Điều kiện bắt đầu" và "Nhánh và thứ tự".

Việc này chèn vào lúc bạn chờ điều phối review Gói 1 sửa AI; Gói sửa AI vẫn ưu tiên hơn. Dùng worktree riêng (vd. `D:/FPT/FALL2026/Code/be-d3b-cost`), không dùng chung thư mục với Gói sửa AI.

## Điều kiện bắt đầu

- Điều phối báo **đã merge P1** (T1 + T2 của Bảo, PR + `merged-migrations` M1, M2) và gửi SHA `origin/dev`.
- `git fetch`; `git ls-tree <SHA> prisma/migrations/20261231010500_licensing_role_right_flag/migration.sql` có kết quả; `git grep -n "roleRight" <SHA> -- src/modules/licensing/public/licensing-seat-month.types.ts` cho biết trạng thái kiểu hiện có (ghi PROGRESS).
- Thiếu ⟹ ghi `<dd/mm hh:mm> feat/d3b-cost CHƯA-BẮT-ĐẦU <lý do>` vào dòng cuối `"D:/FPT/FALL2026/NOTE MD/logs.txt"`, dừng.

## Nhánh và việc

1. `git switch -c feat/d3b-cost <SHA>`; ghi mục "Bắt đầu" vào đầu `PROGRESS-D3B-P2-NEON.md`.
2. **T5** theo PLAN (task T5 + "Sửa 0.4" T5 + "Sửa 0.5" T5) và SPEC §3.6, §11.2, §11.3, §12.3, §12.7: VD-24 (a), (b). Chỉ sửa tệp T5 liệt kê ở PLAN "Sửa 0.9"; cần tệp của làn Bảo ⟹ GAP, dừng.
3. `pnpm openapi:export` cùng commit khi đổi DTO (`sharedPoolLines.roleRight`, `SeatInForce.roleRight`).
4. Cuối: CI `gh workflow run ci.yml --ref feat/d3b-cost` + nightly `gh workflow run nightly.yml --ref feat/d3b-cost -f ref=<SHA 40>` xanh; **MUT-8, MUT-10, MUT-11** trên CI (mỗi MUT một nhánh `mut/d3b-cost-mut-<n>` từ SHA xanh, log đỏ đúng assertion VD-24 đích, xóa nhánh sau khi ghi link).
5. Ghi `PROGRESS-D3B-P2-NEON.md` (Bắt đầu, commit, lệnh, kết quả, bảng MUT, bảng GAP, link CI + nightly) và một dòng `logs.txt` (`… feat/d3b-cost <SHA7> CI <xanh|đỏ> <số GAP>`). Dừng chờ review.

Push chỉ `feat/d3b-cost` và `mut/d3b-cost-*`. Không mở PR, không merge.

## Luật cứng (chép nguyên khối, áp cùng luật 5–9 của `PROMPT-NEON.md`)

1. Làm đúng SPEC 0.8. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D3B-P2-NEON.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
