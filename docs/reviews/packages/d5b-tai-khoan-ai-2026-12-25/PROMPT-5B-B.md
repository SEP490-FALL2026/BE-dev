# PROMPT — Đợt 5B làn B (BE): số liệu dùng theo tài khoản AI — coder: Neon

**Bối cảnh:** hôm nay Lan dùng Codex trên máy công ty bằng Gmail riêng thì hệ thống vẫn coi seat ChatGPT công ty cấp cho Lan là đang dùng, nên không đề nghị thu hồi. Đợt này Tool gửi thêm số liệu theo từng tài khoản kèm email, máy chủ chia nhóm: tài khoản được cấp, của đồng nghiệp, ngoài công ty, không rõ. Dùng tài khoản được cấp hoặc không rõ tài khoản thì giữ seat của người giữ máy. Dùng tài khoản của đồng nghiệp thì tính cho đồng nghiệp đó, không tính cho người giữ máy. Dùng tài khoản ngoài công ty thì không tính cho ai. Đây là phần máy chủ, làm **ngay sau R9** của Tool 5A, không chờ review R9 (`D25-20`). Phần Tool của 5B làm sau T3, có prompt riêng.

**Thứ tự ưu tiên:** luật nghiệp vụ, hợp đồng API, lưu trữ theo `SPEC-5B.md` **0.11**; cách làm và quy trình theo prompt này rồi `PLAN-5B.md` 3.3; sau cùng là skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/SPEC-5B.md` trên `origin/dev` ghi bản **0.11**, `PLAN-5B.md` cùng thư mục ghi bản **3.3**.
- R9 của Tool 5A đã commit xong trên máy.
- Nhánh mới `feat/5b-b-account-usage` rẽ từ `origin/dev`. Dùng worktree `D:/FPT/FALL2026/worktrees/be-5b-b`, không làm trong thư mục BE chính.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `create-migration`, `security-and-hardening`, `verification-before-completion`.

## Việc

Làm T1 → T15 theo PLAN §3, mỗi task một commit, test đỏ trước, đánh dấu ô đã xong. Tới mỗi **Điểm dừng** thì chạy đủ lệnh ở đó; đỏ thì sửa xong mới đi tiếp. Năm chỗ dễ sai nhất:

1. **Cờ thông báo khi nhận lô phải đọc bằng câu riêng sau khi đã khóa đăng ký** (PLAN, T3). Ghép vào câu `FOR SHARE` thì test thường vẫn xanh, chỉ VD-11e đỏ.
2. **Không sửa điều kiện của câu gộp ngày.** Phần chưa gắn tài khoản tăng bằng câu riêng (VD-8e), và cột lưu là phần **đã gắn** (VD-8h).
3. **Luật xếp nhóm chỉ viết một lần** (`accountGroupOf`). GET, bằng chứng thu hồi và sự kiện cùng gọi.
4. **Mọi nơi dùng danh sách _người được tính_**, không dùng riêng _chủ tài khoản_: người nhận ra nhờ ánh xạ hay email công việc cũng phải có ngày dùng và được xét lại ngay (VD-14f).
5. **Email không được lọt ra ngoài hai GET.** Không ở log, audit, bằng chứng đề nghị, thông báo lỗi 422.

## Kiểm và báo xong

1. Bộ nhanh trên máy; mọi test mới xanh trên Postgres 17.
2. Push nhánh, chạy `ci.yml` rồi `nightly.yml` đúng SHA mã cuối 40 ký tự. Đối chiếu SHA thật sự được kiểm.
3. MUT-1 → MUT-15 của SPEC §8.3, **đúng chữ**, từng vế một. Vế nào không test nào đỏ thì bổ sung test, không đổi nội dung đột biến.
4. `docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/PROGRESS-5B-B.md`: SHA, run ID, bảng VD ghi tên test và mức thật, bảng MUT kèm dòng đỏ nguyên văn, bảng GAP, `evidence` của `NV-FIN1`, kết quả từng điểm dừng, phần chưa kiểm.
5. Không mở PR, không merge, không deploy. Xong thì dừng, báo Owner.

## Luật cứng

1. Làm đúng SPEC-5B 0.11. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5B-B.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** ai xem được email, kết luận thu hồi seat, migration, thứ tự khóa, mã lỗi mới. Hai nghĩa ⟹ dừng task đó, hỏi.
8. Không sửa migration đã merge, `openapi.json` chỉ sinh bằng lệnh. Không dùng email thật trong test hay dữ liệu mẫu. Không `git stash`, không ghi công AI trong commit.
