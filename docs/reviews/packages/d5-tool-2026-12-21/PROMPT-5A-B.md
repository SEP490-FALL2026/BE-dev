# PROMPT — Đợt 5A làn B (BE), coder: Neon

**Bối cảnh:** ba sửa ở BE cho MF-5: mỗi ngày giữ số dùng lớn nhất từng nhận và từ chối lô dựng theo mốc thu cũ; ngày có dữ liệu nhưng 0 lần dùng không được tính là "đã xuất hiện", và khuyến nghị thu hồi phải được xét lại ngay khi máy của nhân viên gửi dữ liệu dùng mới.

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` §4–§7 cùng thư mục (`origin/dev`, **đúng** phiên bản và mã blob ghi ở tin giao: `git rev-parse origin/dev:docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md`) > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- SPEC-5A trên `origin/dev` ghi bản **0.9.7** trở lên (từ 0.9.8 chỉ sửa §3, làn T). Làn S Đợt 4 đã merge `dev`.
- Nhánh `feat/5a-b-collector-evidence` từ `origin/dev`, worktree riêng `D:/FPT/FALL2026/worktrees/be-5a-b` (`git worktree add -b feat/5a-b-collector-evidence D:/FPT/FALL2026/worktrees/be-5a-b origin/dev`). **Không** làm trong thư mục BE chính.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `verification-before-completion`.

## Việc

Tệp được sửa, chữ ký và nơi đặt test theo từng task: `PLAN-5A.md` cùng thư mục, đọc trước khi viết code. SPEC thắng PLAN khi lệch.

0. **Làm trước, commit riêng, báo Owner khi xong** (làn T cần để ghép thử): §4.3: VD-26, VD-26b, VD-26c, VD-27e; MUT-19, MUT-20. Đổi hợp đồng API đúng phần §4.3 nêu, không thêm gì khác. VD-26c cần sự kiện của §4.2 nên chạy sau việc 2.
1. §4.1: VD-20, VD-20b, VD-20c, VD-21; MUT-14, MUT-14b, MUT-14c.
2. §4.2: VD-22 → VD-22d, VD-23, VD-24; MUT-15 → MUT-15f, MUT-16, MUT-17. Khai provider, export, bind và sửa constructor giả trong spec cùng một commit. Ghi khóa `usage-evidence:…` vào `docs/rules/database-business.md` theo thứ tự ở SPEC §4.2 (**không** thuộc tầng 0: batch lấy sau `recordAccepted`, trước savepoint; lượt tuần lấy trước `judge`). Listener phải được bind thật trong module (gate `extension-wiring`) và có trong README của `usage`, `optimization`.

VD-22 kiểm "không bị khóa" bằng connection thứ hai giữ khuyến nghị của `F` trong lúc batch chạy: batch vẫn xong. VD-22d theo đúng thứ tự ở cột _Khi_ của SPEC; (c) đặt barrier sau khi hoàn tác savepoint và trước COMMIT, rồi kiểm lượt tuần đang chờ khóa và chưa vào `judge`.

## Kiểm và báo xong

`pnpm check`; integration `usage`, `optimization`, `devices` trên Postgres 17; push, `gh workflow run ci.yml --ref feat/5a-b-collector-evidence`, đối chiếu `headSha`; `PROGRESS-5A-B.md` cùng thư mục trên nhánh: SHA 40 ký tự, run ID, bảng MUT, bảng GAP. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A §4. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. Không `git stash`, không migration trong làn này, không ghi công AI trong commit.
6. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
7. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
