# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R3 — coder: Neon

**Bối cảnh:** R2 (`49111f1`) sửa đúng phần lớn lỗi: cửa sổ cuộn được, hộp hỏi thật, vé chỉ mang công cụ người dùng chọn. Còn bốn lỗi phải sửa, đã tái hiện bằng nút thật. Nặng nhất: bấm _Gỡ ghi danh_ lúc đĩa đầy thì vài phút sau máy tự thu lại, và người sau nhập mã của mình vẫn dùng lần ghi danh của người trước. Cách tái hiện: `review/REVIEW-5A-T-R2-2026-12-23.md` và `review/REVIEW-5A-T-R2-ADVERSARIAL-OPUS-2026-12-23.md` (mã B-01 → B-19).

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.11 §10.4** > §10.3 > §10.1 > §3 > `PLAN-5A.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.11**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `49111f1`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Làm **R3a trước mọi việc khác**. Mỗi task một commit. Viết test trước, thấy đỏ trên mã hiện tại rồi mới sửa.

| Task | SPEC §10.4 | Lỗi | Tệp chính | Ví dụ |
| --- | --- | --- | --- | --- |
| R3a — chốt test | 17, 18 | bộ test chạm được hồ sơ thật | `tests/` (tệp dùng chung), ba test nêu ở khoản 17 | — |
| R3b — quyền thu | 1 → 5 | B-01, B-02, B-07, B-08, B-11 | `enrollment.py` (`close_enrollment`, `enroll_device`, `forget_device`), `collection_policy.py` (`apply_session`), `be_uploader.py`, `desktop.py` (nhịp kiểm), `desktop_worker.py` (`_ensure_setup_config`) | VD-63, 64, 65, 72 |
| R3c — màn hình | 6 → 13 | B-03 → B-06, B-09, B-12, B-13, B-17 → B-19 | `desktop.py`, `desktop_panel.py`, `desktop_windows.py`, `desktop_errors.py` | VD-66 → VD-70 |
| R3d — bộ gỡ, lệnh | 14 → 16 | B-10, B-15, B-16 | `install_agy_invocation_hooks.py`, `claude_otel_setup.py`, `setup.ps1`, `__main__.py` | VD-71 |
| R3e — test còn thiếu | MUT-57 | B-14 | `tests/`, `PROGRESS-5A-T.md` | mỗi đột biến một test |

**Cách test:**

- **Tuyệt đối không để test hay script nào ghi vào hồ sơ thật.** App tìm hồ sơ bằng API Windows, nên đổi `USERPROFILE` là chưa đủ: đặt thêm `CLAUDE_CONFIG_DIR` và thay `context.windows_profile_dir`. Trước và sau mỗi lượt chạy trọn bộ, so ngày sửa của `C:/Users/Asus/.claude/settings.json`; đổi ⟹ dừng, báo ngay, không tự sửa tệp đó.
- Bấm nút thật bằng `WM_COMMAND`; menu khay gọi `command(<mã mục>)`. Dùng hàm gỡ thật trên hồ sơ tạm.
- Test có luồng nền phải đợi luồng xong rồi mới kết luận _không gọi_.
- Mọi hàm mới phải có nơi gọi trong sản phẩm. Không chạy bộ cài, bộ gỡ, đăng nhập, đăng xuất thật.

## Kiểm và báo xong

1. Toàn bộ unittest: số test, số lỗi, mã thoát. `python scripts/build_desktop.py` bằng Python trong `.venv`.
2. Ảnh cửa sổ ở đầu và cuối thanh cuộn, và **hai** hộp hỏi. **Mở từng ảnh ra xem** trước khi ghi _đã kiểm_: ảnh hộp hỏi của R2 đen hoàn toàn mà báo cáo vẫn ghi đã kiểm trực quan. Đọc nội dung chữ và tên nút thấy trong ảnh, ghi vào PROGRESS.
3. Mục **R3** trong `PROGRESS-5A-T.md`: SHA 40 ký tự, bảng VD-63 → VD-72, bảng MUT-48 → MUT-57 (đột biến, lệnh, tên test đỏ **chép từ đầu ra**), chạy lại MUT-38 → MUT-47, bảng GAP, phần chưa kiểm.
4. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.11 §10.4. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.4 khoản 1 → 5, 14 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_63_…`, docstring mở đầu bằng `VD-63`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
