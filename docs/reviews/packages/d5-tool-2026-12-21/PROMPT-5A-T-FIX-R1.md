# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R1 sau review T1c — coder: Neon

**Bối cảnh:** lõi cổng thu dữ liệu ở `e0f63ea` chắc. Lỗi nằm ở phần nối vào app thật. Nặng nhất: màn hình **không có chỗ nào** để nhân viên trả lời năm câu xin phép, nên hook và telemetry không bao giờ chạy; và ghi danh gặp lúc máy chủ lỗi thì máy đó ngừng thu mãi. Cách tái hiện từng lỗi: `review/REVIEW-5A-T-2026-12-23.md` và `review/REVIEW-5A-T-ADVERSARIAL-OPUS-2026-12-23.md`.

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.9 §10.1** > §3 > `PLAN-5A.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.9**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `41bc95d`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. Viết test trước, thấy đỏ trên mã hiện tại rồi mới sửa.

| Task                                | SPEC §10.1                 | Lỗi                                              | Ví dụ                                               |
| ----------------------------------- | -------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| R1a — cổng và ghi danh | 2, 3, 4, 5, 6, 16 | F-02, F-04, F-05, F-08, F-15, O-1, O-2 | VD-33 → VD-37, VD-45 (a), (b) |
| R1b — gỡ cài đặt | 7, 8, 9, 16 | F-03, F-06, F-07 | VD-38, VD-39, VD-45 (c) |
| R1c — lọc công cụ, đường ngoài cổng | 10, 11, 12, 14, 15, 17, 19 | F-09, F-10, F-11, F-13, F-14, O-3, O-5, O-6, O-8 | VD-40, VD-41, VD-43, VD-44, VD-47, VD-48 |
| R1d — màn hình                      | 1, 13, 18                  | F-01, F-12, O-4                                  | VD-30 → VD-32, VD-42, VD-46                         |
| R1e — bằng chứng                    | bảng MUT                   | F-16                                             | MUT-30 → MUT-37 và chạy lại **toàn bộ** bảng MUT cũ |

- Test của R1d đi từ `panel_action`, không gọi thẳng `answer_consent` hay `respond_codex_logout`.
- Mọi hàm mới phải có nơi gọi trong sản phẩm. Trước khi báo xong, tìm hàm chỉ test gọi (`git grep`) và ghi kết quả vào PROGRESS.
- Bù lại độ phủ đã mất: `Write-CliTable`; `setup.ps1` chạy lần hai vẫn giữ hook; VD-1 không thay hẳn `ensure_clis` bằng hàm giả; VD-8m(a) chạy cả báo cáo thật; VD-9(d) tiêm lỗi ở từng bước.
- Mọi test dùng thư mục hồ sơ tạm. **Không** đọc lịch sử AI, credential hay cấu hình `~/.claude`, `~/.gemini`, `~/.codex` thật của máy Owner. Không chạy bộ cài, bộ gỡ, đăng nhập thật.

## Kiểm và báo xong

1. Toàn bộ unittest: số test, số lỗi, mã thoát. `python scripts/build_desktop.py` bằng Python trong `.venv`.
2. Thêm mục **R1** vào `PROGRESS-5A-T.md`: SHA 40 ký tự, bảng VD-30 → VD-48, bảng MUT theo mẫu ở SPEC §10.1, bảng GAP, phần chưa kiểm, và sửa hai câu sai ở bản cũ (`provider-status` _chỉ dò provider được phép_, `doctor` _giữ `.Refresh`_).
3. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A §10.1. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở khoản 3, 4, 5, 7, 18 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_30_…`, docstring mở đầu bằng `VD-30`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
