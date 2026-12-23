# PROMPT — Đợt 5A làn B (BE), lượt sửa R1 — coder: Neon

**Bối cảnh:** review mã `d7275d66c` không thấy lỗi hành vi. Còn ba nhánh liên quan tới thu hồi seat chưa có test giữ: sau này ai đó sửa nhầm thì CI vẫn xanh.

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.9 §10.2** > §4 > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` ghi bản **0.9.9**.
- Làm tiếp trên `feat/5a-b-collector-evidence`, worktree `D:/FPT/FALL2026/worktrees/be-5a-b`. Gộp `origin/dev` vào nhánh trước; không rebase, không force-push. Điều phối đã thử gộp `d8efbccec`: không xung đột.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `verification-before-completion`.

## Việc

1. Thêm test VD-B1, VD-B2, VD-B3. Test phải **xanh** trên mã hiện tại và **đỏ** khi áp MUT-B1, MUT-B2, MUT-B3. Test xanh cả khi có đột biến ⟹ test chưa đúng.
2. Bỏ giá trị mặc định của `acceptFromAt` trong `usageBatchBody`.
3. Không đổi mã sản phẩm nào khác. VD-B nào đỏ trên mã hiện tại ⟹ dừng, ghi GAP, báo.

## Kiểm và báo xong

`pnpm check`; integration `usage`, `optimization`, `devices` trên Postgres 17; push. Đẩy nhánh không tự chạy CI: `gh workflow run ci.yml --ref feat/5a-b-collector-evidence`, xong thì `gh workflow run nightly.yml -f ref=<SHA mã cuối 40 ký tự>`; đối chiếu SHA thật sự được kiểm. Commit PROGRESS riêng sau đó. Thêm mục **R1** vào `PROGRESS-5A-B.md`: SHA 40 ký tự, run ID, bảng MUT-B1 → B3 kèm tên test đỏ chép từ đầu ra, bảng GAP. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A §10.2. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. Không `git stash`, không ghi công AI trong commit.
