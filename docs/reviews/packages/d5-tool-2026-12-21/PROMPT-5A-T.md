# PROMPT — Đợt 5A làn T (Tool-SEP), coder: Neon

**Bối cảnh:** Tool thu số lần dùng AI trên máy công ty và gửi về BE để MF-5 phát hiện seat không dùng. Gói này làm Tool dừng thật khi bị dừng, xin phép trước khi đổi máy, gửi bù đúng, và không lẫn dữ liệu giữa hai người giữ máy.

**Thứ tự ưu tiên:** prompt này > `docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md` (repo BE, `origin/dev`, **đúng** phiên bản và mã blob ghi ở tin giao: `git rev-parse origin/dev:docs/reviews/packages/d5-tool-2026-12-21/SPEC-5A.md`) > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- SPEC-5A trên `origin/dev` của BE ghi bản **0.9.8**.
- Tool-SEP: worktree riêng `D:/FPT/FALL2026/worktrees/tool-5a` từ `origin/main` `8d6283879917bfb5762a82c20b37335b99b05891` (`main` mới hơn ⟹ đối chiếu lại các tệp SPEC nêu, lệch ⟹ GAP (d)). Chạy `python -m unittest discover -s tests` trên nhánh sạch và ghi số test / lỗi làm mốc.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `security-and-hardening` (T1a → T1c), `verification-before-completion`.

## Việc

Tệp được sửa, chữ ký và nơi đặt test theo từng task: `PLAN-5A.md` cùng thư mục, đọc trước khi viết code. SPEC thắng PLAN khi lệch.

**T0 → T1a → T1b → T1c** trên nhánh `feat/5a-t1-gate`; báo Owner, chờ review. Rồi **T2 → T3** trên `feat/5a-t2-delivery`, rẽ từ nhánh trước. T2 dựng `FakeBe` theo SPEC §4.3 nên không phải chờ làn B; ghép thử với BE cục bộ (VD-25) cần làn B đã có §4.3. Mỗi gói là một mốc: toàn bộ test xanh, commit, ghi PROGRESS, rồi mới sang gói sau.

- "Không đọc" phải chứng minh bằng spy trên hàm mở tệp / gọi tiến trình.
- Mọi test dùng thư mục hồ sơ tạm. **Không** chạy test hay lệnh nào đọc lịch sử AI thật, credential thật hay cấu hình `~/.claude`, `~/.gemini`, `~/.codex` của máy Owner.
- Ca mức W (lịch Windows, EXE): viết sẵn các bước, Owner chạy.

## Kiểm và báo xong

1. Toàn bộ unittest; dán số test, số lỗi, mã thoát. T1c và T3 thêm `python scripts/build_desktop.py`.
   Tên hàm test dạng `test_VD_5b_…` (Python không cho dấu `-`), docstring mở đầu bằng `VD-5b`. `tests/test_desktop_frozen.py` có hai ca kỳ vọng hành vi cũ (tự bật telemetry, tự logout): sửa ở T1b; ghi số test bị bỏ qua vì thiếu ZIP và lệnh để Owner chạy.
2. MUT của gói (SPEC §6) đỏ đúng VD.
3. `PROGRESS-5A-T.md` ở gốc `be-integration/`: SHA 40 ký tự, bảng mọi lệnh con của `__main__.py`, `desktop_cli.py` và tệp chạy được trong `scripts/`, với nhãn "qua cổng / tắt / không đọc dữ liệu thật", bảng MUT, bảng GAP, phần chưa kiểm. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`.
4. Không mở PR, không merge. Báo Owner sau T1c và sau T3.

## Luật cứng

1. Làm đúng SPEC-5A. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
   - (a) SPEC **chưa nói** ⟹ giữ hành vi hiện có, ghi GAP, làm tiếp.
   - (b) SPEC **đọc được hai nghĩa** (hai câu / hai bước cho kết quả khác nhau ở cùng một ca), theo mức rủi ro (D16-AF):
     - **Vùng thường** (chữ, hiển thị, validation, đọc / lọc dữ liệu): tự phân tích code + nghiệp vụ, chọn cách hiểu hợp lý nhất, làm tiếp; ghi GAP gồm cả hai cách hiểu, cách đã chọn và lý do. Điều phối duyệt khi review.
     - **Vùng nhạy cảm** (tiền, quyền, thu hồi, khóa DB / thứ tự khóa, migration, hợp đồng API / mã lỗi): ghi GAP nêu cả hai cách hiểu, **dừng task đó**, báo điều phối; làm task khác không phụ thuộc trong lúc chờ.
   - (c) Viết test có **kỳ vọng không nằm trong bảng VD/MUT** (ca lai, ca biên tự nghĩ ra) ⟹ ghi GAP kèm tên test và kỳ vọng để điều phối duyệt; không tự coi đó là luật.
   - (d) SPEC lệch code thật (tên hàm, tệp, dòng không đúng) ⟹ ghi GAP; lệch làm đổi hành vi ⟹ dừng task, báo.
   - GAP chặn task thì dừng và báo.
2. Mỗi `VD-n` có ít nhất 1 test; tên hàm `test_VD_<n>_…`, docstring mở đầu bằng mã VD. Không sửa kỳ vọng VD.
3. Test cũ chỉ đổi kỳ vọng khi SPEC đổi đúng hành vi đó; ghi lý do trong thân commit `SPEC <mục>: <cũ> ⟹ <mới>`.
4. Lựa chọn chưa có trong SPEC: vùng thường được tự chọn sau khi phân tích (ghi GAP, lý do); vùng nhạy cảm không tự quyết — đi qua GAP và dừng task đó (D16-AF).
5. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §3.1, §3.3, §3.4 ⟹ dừng task đó, hỏi.
6. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
7. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `README.md` và `spec.md` của Tool-SEP, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
8. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
