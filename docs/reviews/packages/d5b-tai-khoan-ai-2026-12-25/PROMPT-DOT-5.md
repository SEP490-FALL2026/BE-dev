# PROMPT — trọn phần còn lại của Đợt 5 — coder: Neon

**Bối cảnh:** Tool trên máy nhân viên đếm số lượt dùng Codex, Claude, Antigravity rồi gửi về máy chủ, để tìm seat công ty trả tiền mà không ai dùng. Còn ba việc, làm **liền một mạch**:

1. **Máy chủ 5B:** Lan dùng Codex bằng Gmail riêng thì seat ChatGPT công ty cấp cho Lan không còn được coi là đang dùng. Dùng tài khoản được cấp hoặc không rõ tài khoản thì vẫn giữ seat. Dùng tài khoản của đồng nghiệp thì tính cho đồng nghiệp đó.
2. **Tool tự gửi:** nhân viên chọn một lần, từ đó Tool tự gửi hằng ngày theo lịch.
3. **Tool gửi kèm tài khoản AI:** chỉ sau khi nhân viên xác nhận thông báo có nói gửi email. Không chắc lượt nào của ai thì để chưa gắn: gắn sai có thể làm nhân viên bị thu hồi seat oan, để trống thì không.

**Thứ tự ưu tiên:** luật nghiệp vụ theo `SPEC-DOT-5.md` **1.1**; cách làm theo prompt này rồi `PLAN-DOT-5.md` **1.1**; sau cùng là skill. Ba tệp cùng thư mục `docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/` trên `origin/dev` của repo BE.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- Hai tệp trên ở `origin/dev` ghi đúng bản **1.1**.
- R9 của Tool đã commit xong trên `feat/5a-t2-delivery`, cây làm việc sạch.
- Phần 1: nhánh mới `feat/5b-b-account-usage` từ `origin/dev`, worktree `D:/FPT/FALL2026/worktrees/be-5b-b`. Phần 2 và 3: worktree `D:/FPT/FALL2026/worktrees/tool-5a`. Không làm trong thư mục BE chính.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `create-migration` (Phần 1), `security-and-hardening`, `verification-before-completion`.

## Việc

Làm **T1 → T15**, rồi **L1 → L4**, rồi **U1 → U9** theo PLAN. Mỗi task một commit, test đỏ trước, đánh dấu ô đã xong. Tới mỗi **Điểm dừng** thì chạy đủ lệnh ở đó; đỏ thì tìm nguyên nhân gốc và sửa xong mới đi tiếp.

**Không dừng chờ review giữa các phần.** Xong một phần thì ghi SHA cuối vào PROGRESS, báo Owner một dòng, làm phần kế. Điều phối review song song; Owner chuyển tin sửa thì làm tin đó **trước** khi sang phần kế.

Chỗ dễ sai nhất:

1. **Cờ thông báo khi nhận lô phải đọc bằng câu riêng sau khi đã khóa đăng ký** (T3). Ghép vào câu `FOR SHARE` thì test thường vẫn xanh, chỉ VD-11e đỏ.
2. **Không sửa điều kiện của câu gộp ngày.** Phần chưa gắn tăng bằng câu riêng (VD-8e), cột lưu là phần **đã gắn** (VD-8h).
3. **Luật xếp nhóm chỉ viết một lần** (`accountGroupOf`), và mọi nơi dùng danh sách _người được tính_, không dùng riêng _chủ tài khoản_ (VD-14f).
4. **Email chỉ có ở hai GET số liệu và báo cáo HTML trên máy.** Không ở log, audit, bằng chứng đề nghị, thông báo lỗi, checkpoint, tệp trạng thái.
5. **Lời đồng ý gắn với đúng lượt** (VD-53b, 53d): kiểm lại lúc worker nhận quyền chạy và trước mỗi lô. Nhân viên bỏ tự gửi hay tạm dừng thì phải dừng thật, kể cả khi mất mạng (VD-52b).
6. **Mỗi lần đọc tài khoản Codex đều phải ghi lại, kể cả khi lượt thăm dò bị bỏ hay thiếu email** (VD-33c, 33h).
7. **Chưa có cờ xác nhận thì không mở sổ tài khoản, không tra email** (VD-30, 30b).
8. **Test của Tool đi đường thật** qua `desktop_worker.upload_main` và `scheduled-run`. Ở T2, test gọi tắt `upload()` nên không thấy lỗi: nhân viên xác nhận lại giữa lượt thì cả lượt hỏng.

## An toàn

Test không được ghi vào `C:/Users/Asus/.claude`. Không gọi máy chủ thật, không dùng tài khoản thật. Không mở PR, không merge, không deploy. Tool: không push. Máy chủ: được push nhánh của mình để chạy CI. Máy ít RAM: không chạy hai bộ test nặng cùng lúc.

## Kiểm và báo xong

1. Mọi Điểm dừng của PLAN xanh.
2. Đột biến của SPEC §8.3 và §12.3, **đúng chữ**, từng vế một. Vế nào không test nào đỏ thì bổ sung test, không đổi nội dung đột biến.
3. Máy chủ: `ci.yml` rồi `nightly.yml` đúng SHA cuối 40 ký tự. Tool: toàn bộ test và test bản EXE, ghi số test bị bỏ qua.
4. Hai tệp tiến độ: `docs/reviews/packages/d5b-tai-khoan-ai-2026-12-25/PROGRESS-DOT-5-BE.md` và `be-integration/PROGRESS-DOT-5-TOOL.md`. Mỗi tệp có SHA cuối từng phần, run ID, bảng VD ghi tên test và mức thật, bảng MUT kèm dòng đỏ nguyên văn, bảng GAP, phần chưa kiểm. Bản máy chủ thêm bằng chứng đề nghị của `NV-FIN1`.
5. Viết các bước VD-56, VD-40, VD-41 cho Owner chạy, ghi _chờ Owner_, không ghi đạt.
6. Xong cả ba phần thì dừng, báo Owner.

## Luật cứng

1. Làm đúng SPEC-DOT-5 1.1. Ghi `GAP-n` vào bảng GAP của tệp PROGRESS của phần đang làm (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên test ở máy chủ bắt đầu bằng mã VD, ở Tool bắt đầu `test_5B_VD_…`. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md` của repo đang làm (BE thêm `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`; Tool thêm `README.md`), cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. **Vùng nhạy cảm riêng của gói này:** ai xem được email, kết luận thu hồi seat, migration, thứ tự khóa, mã lỗi mới; ở Tool là khi nào được đọc và gửi, gắn lượt cho tài khoản nào, lời đồng ý của nhân viên. Hai nghĩa ⟹ dừng task đó, hỏi.
8. Không sửa migration đã merge, `openapi.json` chỉ sinh bằng lệnh. Không ghi token, URL máy chủ, email thật, mã tài khoản thật vào tệp, test, log hay dữ liệu mẫu. Không `git stash`, không ghi công AI trong commit.
