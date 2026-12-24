# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R7 — coder: Neon

**Bối cảnh:** R6 (`a72b91d3`) làm đúng mọi ca SPEC nêu tên, 1777 test xanh, bản EXE 19/19. Nhưng tệp trạng thái bị giữ hoặc hỏng thì vẫn có cách bấm _Gỡ_ mà máy thu lại. Lỗi ở thiết kế của SPEC, không phải ở bạn. R7 **đổi chỗ đóng cổng**: ghi cờ dừng `uninstalling` có sẵn trong binding trước tiên. Điều phối đã thử trên bản sao: 450 tổ hợp tệp, từ 34 ca cổng mở lại còn 0. Bảng lỗi: `review/REVIEW-5A-T-R6-2026-12-25.md`.

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.15 §10.8** > §10.7 > §10.6 > §10.5 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.15**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `a72b91d3`.
- Tham khảo, không chép nguyên: `D:/FPT/FALL2026/coordinator/2026-12-25/tools/5a-t-r7/SUA-THU-R7.patch` (bản sửa thử) và `matrix.py` (bộ quét). Bản thử còn sót tám tổ hợp, bạn phải xử lý hết.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit.

| Task | §10.8 | Tệp chính | Kiểm bằng |
| --- | --- | --- | --- |
| R7a — bộ quét | 5 | `tests/test_r7_forget_matrix.py` (mới) | chạy trên `a72b91d3` phải **đỏ** ở BB-1 → BB-4, chép số ca đỏ vào PROGRESS |
| R7b — gỡ | 1, 2, 4 | `enrollment.py` (`forget_device`, `close_enrollment`), `collection_policy.py` (`_write_state`, `_close_state_on_disk_full`) | VD-95, 96(a), 98; MUT-76, 77 |
| R7c — ghi danh | 1, 4 | `enrollment.py` (`enroll_device`) | VD-97, 99; MUT-80 |
| R7d — câu và cờ | 1, 3 | `desktop.py` (`_state_error_status_and_halt`, `_default_enrollment_status`, `forget`) | VD-95, 98; MUT-78 |
| R7e — bộ gỡ cài đặt | 2 | `desktop_uninstall.py` (`_classify_credential`) | VD-96(b) |
| R7f — test yếu | — | test VD-73(b), VD-94 | xem dưới |

- **R7f:** VD-73(b) phần `scheduled-run` phải kiểm **mã lỗi** của cổng và có ca đối chứng khi chưa đóng. Hai ca âm VD-94 phải kiểm lý do lỗi là không nối được, và có ca đối chứng `be-session` thành công cùng cách dựng. Thêm test cho bốn đột biến lọt ở bảng review.
- Gộp phần trùng: chỉ **một** hàm trả lời "thư mục thuộc lần ghi danh khác", chỉ **một** hàm quyết định câu và cờ. Nhánh cũ không còn dùng thì xóa.

**Cách test:**

- **Tuyệt đối không để test hay script nào ghi vào hồ sơ thật.** Trước và sau mỗi lượt chạy trọn bộ, kiểm `C:/Users/Asus/.claude/settings.json` không có khóa `OTEL_*` hay chuỗi `ai_collector`. Thấy ⟹ dừng, báo ngay, không tự sửa.
- Tệp bị giữ thì giữ **thật** (`open`; `CreateFileW` với share = 0), chỉ đọc thì đặt thuộc tính thật. Chỉ đĩa đầy được giả bằng `_write_atomic`.
- Bấm nút thật bằng `WM_COMMAND`.
- Không chạy bộ cài, bộ gỡ app, đăng nhập, đăng xuất trên hồ sơ thật.

## Kiểm và báo xong

1. Bộ quét **đủ mọi tổ hợp**: 0 vi phạm BB-1 → BB-4. Còn ca nào ⟹ GAP kèm tổ hợp, không nới điều kiện.
2. Toàn bộ unittest: số test, số lỗi, mã thoát. Đóng gói EXE rồi chạy đủ test bản EXE.
3. Mục **R7** trong `PROGRESS-5A-T.md`: SHA 40 ký tự; bảng VD ghi tên hàm test; bảng MUT-76 → MUT-80 với tên test đỏ chép từ đầu ra; chạy lại MUT-67, MUT-70 → MUT-75; bảng GAP; phần chưa kiểm.
4. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.15 §10.8. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.8 khoản 1 → 4 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_95_…`, docstring mở đầu bằng `VD-95`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
