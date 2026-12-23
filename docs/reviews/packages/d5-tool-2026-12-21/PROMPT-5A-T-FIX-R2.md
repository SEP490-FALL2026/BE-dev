# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R2 — coder: Neon

**Bối cảnh:** R1 (`68adb17`) sửa đúng phần lớn lỗi trước, nhưng chưa phát hành được. Nặng nhất: cửa sổ cao 1114 px, không cuộn, nên trên laptop không ai thấy bốn dòng xin quyền. Thêm hai chỗ thu dữ liệu quá quyền: người dùng chỉ chọn Codex mà bản nguồn vẫn đọc Claude; máy đã bị dừng thu có thể mở lại khi mất mạng. Cách tái hiện từng lỗi: `review/REVIEW-5A-T-R1-2026-12-23.md` và `review/REVIEW-5A-T-R1-ADVERSARIAL-OPUS-2026-12-23.md` (mã A-01 → A-22).

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.10 §10.3** > §10.1 > §3 > `PLAN-5A.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.10**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `68adb17`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Mỗi task một commit. Viết test trước, thấy đỏ trên mã hiện tại rồi mới sửa.

| Task | SPEC §10.3 | Lỗi trong review | Tệp chính | Ví dụ |
| --- | --- | --- | --- | --- |
| R2a — quyền thu | 1 → 5 | A-02, A-03, A-06, A-08 (lựa chọn), A-11 | `collection_policy.py` (`read_state`, `verify_now`, `_make_ticket`, `check_cached`, `apply_session`), `desktop_agents.py`, `be_uploader.py`, `enrollment.py` (`enroll_device`, `KEEP_IN_RUNTIME`) | VD-49 → VD-54 |
| R2b — cửa sổ | 6 → 9, 12 | A-01, A-05, A-08 (hỏi lại), A-13, A-14, A-16, A-19 | `desktop_panel.py`, `desktop.py` | VD-55 → VD-58 |
| R2c — lý do, lỗi tệp | 10, 11, 13 | A-07, A-09, A-10, A-17 | `desktop_errors.py`, `desktop.py`, `__main__.py` | VD-59, VD-60 |
| R2d — bộ gỡ, lệnh | 14 → 18 | A-04, A-12, A-15, A-18, A-20 | `desktop_cli.py`, `report.py`, `scripts/install_agy_invocation_hooks.py`, `claude_otel_setup.py`, `desktop_uninstall.py`, `setup.ps1`, `claude_otel.py` | VD-61, VD-62 |
| R2e — test và bảng | MUT-38 → MUT-47 | A-21, A-22 | `tests/`, `PROGRESS-5A-T.md` | — |

**Cách test, vì R1 xanh giả ở đúng các chỗ này:**

- Test màn hình phải bấm **nút thật** (`WM_COMMAND` tới cửa sổ) và kiểm nút đang bật trước khi bấm. Không gọi thẳng `panel_action`, `enroll` hay `forget`.
- Test gỡ cài đặt dùng **hàm gỡ hook và telemetry thật** trên hồ sơ giả; không thay bằng hàm rỗng.
- Test có luồng nền phải **đợi luồng xong** rồi mới kết luận _không gọi_ (VD-34 hiện kiểm quá sớm).
- `test_coverage_write_cli_table…` phụ thuộc bảng mã của máy ⟹ đặt UTF-8 trong script của test.
- Mọi test dùng thư mục hồ sơ tạm. **Không** đọc lịch sử AI, credential hay cấu hình thật của máy Owner; không chạy bộ cài, bộ gỡ, đăng nhập, đăng xuất thật.
- Mọi hàm mới phải có nơi gọi trong sản phẩm.

## Kiểm và báo xong

1. Toàn bộ unittest: số test, số lỗi, mã thoát. `python scripts/build_desktop.py` bằng Python trong `.venv`.
2. Chụp màn hình cửa sổ thật ở đầu và cuối thanh cuộn, và một hộp hỏi (hồ sơ tạm, không có dữ liệu thật); ghi đường dẫn ảnh vào PROGRESS.
3. Mục **R2** trong `PROGRESS-5A-T.md`: SHA 40 ký tự, bảng VD-49 → VD-62, bảng MUT-38 → MUT-47 (đột biến, lệnh, tên test đỏ **chép từ đầu ra**), chạy lại MUT-30 → MUT-37, bảng GAP, phần chưa kiểm. Bảng đột biến cũ ở mục 4 còn 10 tên test không tồn tại ⟹ ghi rõ _đã thay bằng §7.4_.
4. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A §10.3. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.3 khoản 1 → 5, 14, 15 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_49_…`, docstring mở đầu bằng `VD-49`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
