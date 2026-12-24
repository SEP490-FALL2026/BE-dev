# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R6 — coder: Neon

**Bối cảnh:** R5 (`f7ed757f`) sửa đúng các ca đã báo, 1760 test xanh. Review bấm nút thật còn thấy bảy ca _Gỡ ghi danh_ sai khi tệp bị giữ hoặc chỉ đọc; nặng nhất là báo _Đã gỡ_ mà token còn trên máy, hoặc máy thu lại. Hai ca do luật §10.6 viết thiếu, không phải lỗi của bạn. Lượt này **không vá từng ca**: đặt ba luật kiểm cuối, đúng với mọi tổ hợp tệp. Bảng lỗi: `review/REVIEW-5A-T-R5-2026-12-24.md` (T-01 → T-09).

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.14 §10.7** > §10.6 > §10.5 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.14**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `f7ed757f`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. Test của R6a, R6b, R6c phải **đỏ** trên `f7ed757f` rồi mới sửa.

| Task | §10.7 | Lỗi | Tệp chính | Ví dụ |
| --- | --- | --- | --- | --- |
| R6a — gỡ | 1, 4 | T-01, T-02, T-04, T-05 | `enrollment.py` (`forget_device`, `close_enrollment`), `desktop_uninstall.py` (`_classify_credential`) | VD-86, 87, 89, 90, 93; MUT-70, 71, 73 |
| R6b — ghi danh | 2 | T-03 | `enrollment.py` (`enroll_device`, bước 3) | VD-88; MUT-72 |
| R6c — câu và cờ | 3 | T-06, T-07 | `desktop.py` (`enroll`, `forget`, `_enrollment_io_error_message`) | VD-91, 92; MUT-74 |
| R6d — test | 5 | T-08, đột biến lọt | `tests/` | VD-73(b) làm lại; MUT-75 |
| R6e — bản EXE | 6 | T-09 | `tests/test_desktop_frozen.py` | VD-94 |

**Cách làm:**

- R6a: viết phần kiểm cuối thành **một** hàm, đọc lại thư mục sau khi xóa, thay cho việc suy từ từng lỗi `unlink`.
- R6c: một hàm trả về cả câu lẫn cờ; `enroll()` và `forget()` cùng gọi. Không để hai bảng chữ.
- R6d: tiến trình con chạy từ bản chép trong thư mục tạm. **Không test nào được chạm `.runtime` của repo**; kiểm danh sách tệp ở đó trước và sau lượt chạy.
- R6e: làm **một** ca trước. EXE không nhận `SSL_CERT_FILE` ⟹ GAP kèm đầu ra, dừng task. Không cài CA vào Windows, không sửa `be_client.py`, không commit khóa.

**Cách test:**

- **Tuyệt đối không để test hay script nào ghi vào hồ sơ thật.** Trước và sau mỗi lượt chạy trọn bộ, kiểm `C:/Users/Asus/.claude/settings.json` không có khóa `OTEL_*` hay chuỗi `ai_collector`. Thấy ⟹ dừng, báo ngay, không tự sửa.
- Tệp bị giữ thì giữ **thật** (`open`; mở độc quyền bằng `CreateFileW` với share = 0). Tệp chỉ đọc thì đặt thuộc tính thật. Không thay `unlink` bằng hàm giả.
- Bấm nút thật bằng `WM_COMMAND`. Mỗi ca một hàm test riêng.
- Test khẳng định điều gì thì phải có phép kiểm **chắc chắn chạy**: không đặt `assert` sau `if` mà điều kiện có thể sai.
- Không chạy bộ cài, bộ gỡ app, đăng nhập, đăng xuất trên hồ sơ thật.

## Kiểm và báo xong

1. Toàn bộ unittest: số test, số lỗi, mã thoát. Đóng gói EXE rồi chạy đủ test bản EXE.
2. Mục **R6** trong `PROGRESS-5A-T.md`: SHA 40 ký tự; bảng VD ghi **tên hàm test của từng ca**, ca nào chưa có ghi _chưa có_; bảng MUT-70 → MUT-75 với tên test đỏ **chép từ đầu ra**; chạy lại MUT-58, MUT-67, MUT-68; bảng GAP; phần chưa kiểm.
3. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.14 §10.7. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.7 khoản 1 → 4 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_86_a_…`, docstring mở đầu bằng `VD-86`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
