# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R5 — coder: Neon

**Bối cảnh:** R4 (`fdceac02`) sửa hết 14 lỗi đã báo, 1737 test xanh. Review thử bằng app thật còn hai lỗi về quyền thu, một là hồi quy: máy bình thường, credential bị chương trình khác giữ đúng lúc bấm _Gỡ_ thì mất dấu đã gỡ. Hậu quả: người kế tiếp nhập mã mới bị từ chối, và với token đời cũ thì mở lại app là **thu lại**. Ngoài ra báo cáo R4 ghi VD-73 _đủ ca a–s_ và MUT-58 _14/14_, nhưng năm ca chưa có và hai đột biến còn lọt. Bảng lỗi: `review/REVIEW-5A-T-R4-2026-12-24.md` (BG-01 → BG-08).

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.13 §10.6** > §10.5 > §10.4 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.13**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `fdceac028`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. Test của R5b phải đỏ trên `fdceac028` rồi mới sửa. Test của R5c giữ hành vi vốn đúng: xanh ngay, đỏ trên bản đột biến.

| Task | §10.6 | Lỗi | Tệp chính | Ví dụ |
| --- | --- | --- | --- | --- |
| R5a — kết thúc dòng | 5 | BG-06 | 108 tệp `tests/` | `git diff --ignore-cr-at-eol` của commit này phải trống |
| R5b — gỡ | 1 → 4 | BG-01 → BG-05 | `enrollment.py` (`forget_device`, `enroll_device`), `desktop_uninstall.py`, `desktop.py` | VD-82 → VD-85, MUT-67 |
| R5c — test thiếu | 6 | BG-07 | `tests/` | sáu ca VD-73, MUT-68, MUT-69 |
| R5d — bản EXE | 7 | BG-08 | `tests/test_desktop_frozen.py`, `test_desktop_uninstall_frozen.py` | mọi ca trên tệp vừa đóng gói |

**Cách test:**

- **Tuyệt đối không để test hay script nào ghi vào hồ sơ thật.** Trước và sau mỗi lượt chạy trọn bộ, kiểm `C:/Users/Asus/.claude/settings.json` không có khóa `OTEL_*` hay chuỗi `ai_collector`. Thấy ⟹ dừng, báo ngay, không tự sửa.
- Tệp bị giữ thì giữ **thật** (`open` ở tiến trình khác hoặc luồng khác), không thay `unlink` bằng hàm giả: lỗi BG-01 không lộ vì test giả lập đĩa đầy cùng lúc.
- Bấm nút thật bằng `WM_COMMAND`. Mỗi ca một hàm test riêng, không gộp cả bảng vào một hàm.
- Không chạy bộ cài, bộ gỡ app, đăng nhập, đăng xuất trên hồ sơ thật.

## Kiểm và báo xong

1. Toàn bộ unittest: số test, số lỗi, mã thoát. Đóng gói EXE rồi chạy test bản EXE.
2. Mục **R5** trong `PROGRESS-5A-T.md`: SHA 40 ký tự; bảng VD ghi **tên hàm test của từng ca**, ca nào chưa có ghi _chưa có_; bảng MUT-67 → MUT-69 với tên test đỏ **chép từ đầu ra**; chạy lại MUT-58 đủ 13 đột biến ghi trong SPEC; bảng GAP; phần chưa kiểm.
3. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.13 §10.6. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `README.md` của Tool-SEP, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.6 khoản 1 → 3 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_82_a_…`, docstring mở đầu bằng `VD-82`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
