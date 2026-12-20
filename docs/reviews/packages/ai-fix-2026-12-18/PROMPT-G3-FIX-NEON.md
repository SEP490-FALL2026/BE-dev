# PROMPT Gói 3 — sửa sau bộ chấm `tune/` đầu (Neon) — SPEC 0.6 §13.13 — 20/12/2026

**Thứ tự ưu tiên:** SPEC 0.6 (§13.13 thắng mọi mục trên) > prompt này > `PROMPT-G3-NEON.md` (nhánh, worktree, quy trình Modal dev, quét rò rỉ) > skill. Đọc SPEC §13.13 trên `origin/dev` mới nhất (tài liệu đã merge). Code Gói 3 **chưa** vào `dev`: làm tiếp trên nhánh `fix/ai-fix-g3`.

## Việc

1. BE `fix/ai-fix-g3` (tiếp từ `b7218cac8`): `git fetch`, merge `origin/dev` (không rebase). Không sửa test `revocation-sla`.
2. TDD theo §13.13 mục 1, 2: VD-49, VD-49b, VD-49c, VD-50, VD-50b, VD-50c, VD-50d; đổi fixture VD-40 đúng như SPEC.
   - Được sửa: `ceiling-span.policy.ts`, `analysis-postcheck.policy.ts` và các spec của hai tệp này trong `ai-assist/`. Giữ mỗi spec ≤ 400 dòng.
   - AI-module: **không sửa** (khóa `c4c93804c`). Không sửa nhãn nào.
3. MUT-47 → MUT-50 chạy máy, ghi assertion đỏ, hoàn tác.
4. `be-quick-check`, `pnpm test:gates`, `pnpm arch:check`; push; BE CI xanh 8/8.
5. Deploy `saas-sentry-ai-dev` từ `c4c93804c`, smoke, chạy **một bộ 3 lượt** `tune/`, dừng Modal.
6. Cả 3 lượt đạt ⟹ chạy nightly BE trên SHA cuối, ghi bốn SHA + bảng cổng + MUT + GAP vào `PROGRESS-AI-FIX-G3.md` (mục "Sửa 0.6"). Đỏ ⟹ dừng, ghi ca sai, báo.

Một dòng cuối `D:/FPT/FALL2026/NOTE MD/logs.txt`: `<dd/mm hh:mm> ai-fix G3 sửa 0.6 <SHA7 BE>/c4c9380 tune <đạt|đỏ> <số GAP>`. Không mở PR, không merge, không deploy `saas-sentry-ai`, không đụng `holdout/`, không `git stash`, commit không attribution AI. Dừng chờ review.

## Luật cứng

1. Làm đúng SPEC 0.6. Ghi `GAP-n` vào bảng GAP của `PROGRESS-AI-FIX-G3.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
