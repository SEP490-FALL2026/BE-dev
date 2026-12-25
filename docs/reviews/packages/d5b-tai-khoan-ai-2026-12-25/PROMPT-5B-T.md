# PROMPT — Đợt 5B làn T (Tool-SEP): gửi số liệu theo tài khoản AI — coder: Neon

**Bối cảnh:** máy chủ (làn B) đã nhận được số liệu theo từng tài khoản. Phần này để Tool gắn mỗi lượt dùng Codex, Claude, Antigravity với tài khoản đã dùng, rồi gửi kèm email, **chỉ sau khi** nhân viên xác nhận thông báo mới. Không chắc lượt nào của ai thì để chưa gắn: gắn sai có thể làm nhân viên bị thu hồi seat oan, để trống thì không.

**Thứ tự ưu tiên:** luật nghiệp vụ và hợp đồng theo `SPEC-5B.md` **0.11** (§3, §6, §7, §8.2); cách làm theo prompt này rồi `PLAN-5B-T.md` 1.3; sau cùng là skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5B.md` trên `origin/dev` của BE ghi bản **0.11**, `PLAN-5B-T.md` cùng thư mục ghi bản **1.3** (điều phối có thể đã nâng bản sau khi T3 xong: theo bản mới nhất trên `dev`).
- 5A xong R9 và T3, Owner báo điều phối đã review đạt. Nhánh mới `feat/5b-t-account-usage` rẽ từ commit cuối của T3, worktree riêng trong `D:/FPT/FALL2026/worktrees/`.
- Làn B đã xong hết và Owner báo điều phối đã review đạt. Tin giao việc có SHA cuối của làn B và của T3; thiếu một trong hai thì hỏi.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Làm U1 → U9 theo PLAN §4, mỗi task một commit, test đỏ trước. PLAN viết trước khi T3 xong nên tên hàm có thể lệch: đối chiếu mã, lệch thì ghi GAP loại (d) và áp đúng hành vi. Bốn chỗ dễ sai nhất:

1. **Mỗi lần đọc tài khoản Codex đều phải ghi lại, kể cả khi lượt thăm dò bị bỏ** hay thiếu email, ở cả ba đường đọc (VD-33c, 33h). Bỏ sót là gắn nhầm lượt của tài khoản công ty cho Gmail riêng.
2. **Số lượt và token lấy từ tập đã đếm cho tổng**, không lấy từ sổ (VD-32).
3. **Chưa có cờ xác nhận thì không mở sổ, không tra email**, không phải đọc xong rồi mới bỏ trường (VD-30, 30b).
4. **Test đi đường thật** qua `desktop_worker.upload_main`. Ở T2, test gọi tắt `upload()` nên không thấy lỗi: nhân viên xác nhận lại giữa lượt thì cả lượt hỏng.

## Kiểm và báo xong

1. Ba Điểm dừng của PLAN.
2. MUT-20 → MUT-25 của SPEC §8.3, **đúng chữ**, từng vế một. Vế nào không test nào đỏ thì bổ sung test, không đổi nội dung đột biến.
3. Bản EXE và toàn bộ test bản EXE. Ghép thử với BE cục bộ.
4. `be-integration/PROGRESS-5B-T.md`: SHA 40 ký tự, bảng VD ghi tên test và mức thật, bảng MUT kèm dòng đỏ nguyên văn, bảng GAP, các bước VD-40 và VD-41 cho Owner (ghi _chờ Owner_, không ghi đạt), phần chưa kiểm.
5. Tuyệt đối không để test ghi vào `C:/Users/Asus/.claude`. Không gọi máy chủ thật. Không push, không mở PR. Xong thì dừng, báo Owner.

## Luật cứng

1. Làm đúng SPEC-5B 0.11. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5B-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test bắt đầu `test_5B_VD_…`. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `README.md` của Tool-SEP, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. **Vùng nhạy cảm riêng của gói này:** khi nào được đọc và gửi email, gắn lượt cho tài khoản nào, hợp đồng API. Hai nghĩa ⟹ dừng task đó, hỏi.
8. Không ghi token, URL máy chủ, email thật, mã tài khoản thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
