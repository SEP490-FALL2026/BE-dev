# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R4 — coder: Neon

**Bối cảnh:** R3 (`4b75612`) sửa đúng các lỗi đã báo. Review thử bằng app thật thì còn 11 lỗi phải sửa, năm là hồi quy. Nặng nhất: máy chưa từng cài hook mà một tệp cấu hình Antigravity hoặc Claude bị hỏng thì không ghi danh, không gỡ được. Bảng lỗi: `review/REVIEW-5A-T-R3-2026-12-24.md`; cách tái hiện: `review/REVIEW-5A-T-R3-ADVERSARIAL-OPUS-2026-12-24.md` (mã AG-01 → AG-14).

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.12 §10.5** > §10.4 > §10.3 > §10.1 > §3 > `PLAN-5A.md` > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.12**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `4b75612`.

## Skill (đọc `SKILL.md` trước khi làm)

`systematic-debugging`, `test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

Làm **R4a trước**: dữ liệu giả sai cấu trúc là lý do R3 xanh mà vẫn lỗi. Mỗi task một commit. Viết test trước. Test cho lỗi của R4 phải đỏ trên `4b75612` rồi mới sửa. Test của R4f giữ hành vi vốn đã đúng: xanh trên `4b75612`, đỏ trên bản đột biến. Sửa dữ liệu giả ở R4a có thể làm vài test cũ đỏ vì lộ đúng lỗi thật: ghi tên từng test và task sẽ làm nó xanh vào PROGRESS, không nới kỳ vọng. Hết R4f mọi test phải xanh.

| Task | SPEC §10.5 | Lỗi | Tệp chính | Ví dụ |
| --- | --- | --- | --- | --- |
| R4a — nền test | 11, 12, 13 | dữ liệu giả sai cấu trúc, chốt hồ sơ thật còn lỗ | `tests/` | sửa VD-56, 67, 71, 72 (b), MUT-57 (1), (2) |
| R4b — quyền thu | 1, 2, 3 | AG-07, AG-08 | `enrollment.py`, `collection_policy.py`, `be_credential.py`, `be_uploader.py`, `desktop.py`, `desktop_requests.py`, `desktop_uninstall.py` | VD-73, VD-74, sửa VD-63 |
| R4c — gỡ không chặn | 4, 5 | AG-05, AG-06, AG-14 | `enrollment.py`, `scripts/install_agy_invocation_hooks.py`, `claude_otel_setup.py`, `desktop.py`, `desktop_uninstall.py`, `__main__.py`, `setup.ps1` | VD-75, VD-76 |
| R4d — nguồn của lượt lịch | 6 | AG-11, AG-12 | `desktop_worker.py`, `collection_policy.py` (`restrict_config`), `setup.py`, `desktop_requests.py` | VD-77 |
| R4e — màn hình | 7 → 10 | AG-01 → AG-04, AG-09, AG-10, AG-13 | `desktop.py`, `desktop_panel.py`, `desktop_windows.py`, `scripts/install_agy_invocation_hooks.py` | VD-78 → VD-81 |
| R4f — test còn thiếu | MUT-66 | đột biến đã lọt | `tests/`, `PROGRESS-5A-T.md` | mỗi đột biến một test |

**Cách test:**

- **Tuyệt đối không để test hay script nào ghi vào hồ sơ thật.** Trước và sau mỗi lượt chạy trọn bộ, kiểm `C:/Users/Asus/.claude/settings.json` không có khóa `OTEL_*` hay chuỗi `ai_collector`. Tệp này có thể đổi giờ sửa do Claude Code tự lưu, nên đừng chỉ so giờ. Thấy hai dấu hiệu đó ⟹ dừng, báo ngay, không tự sửa.
- Mỗi lỗi có ca **chuỗi thao tác trong cùng một phiên app**, không chỉ app vừa mở.
- Bấm nút thật bằng `WM_COMMAND`. Phím đi qua vòng tin nhắn thật.
- Bốn test từng đỏ một lần không rõ lý do (VD-62, VD-66, MUT-46 (5), MUT-57 (13)): chạy mỗi test 20 lần, tìm nguyên nhân; không tái hiện được thì ghi vào phần chưa kiểm.
- Không chạy bộ cài app, bộ gỡ app, đăng nhập, đăng xuất trên hồ sơ thật. Bộ cài **hook** thật được chạy, và chỉ chạy trên hồ sơ tạm (§10.5 khoản 11).

## Kiểm và báo xong

1. Toàn bộ unittest: số test, số lỗi, mã thoát. `python scripts/build_desktop.py` bằng Python trong `.venv`, rồi 18 test bản EXE với `AI_COLLECTOR_DESKTOP_ZIP` trỏ tới tệp vừa đóng gói.
2. Ảnh cửa sổ sau hai chuỗi: _ghi danh rồi gỡ_, và _gỡ lỗi_. Mở ra xem, chép chữ thấy được vào PROGRESS.
3. Mục **R4** trong `PROGRESS-5A-T.md`: SHA 40 ký tự, bảng VD-73 → VD-81, bảng MUT-58 → MUT-66 (đột biến, lệnh, tên test đỏ **chép từ đầu ra**), chạy lại MUT-48 → MUT-57, bảng GAP, phần chưa kiểm. VD-63 và MUT-48 đổi kỳ vọng theo khoản 1, 2 của §10.5: VD-63 (h) nay chỉ bật cờ khi **đổi tên** cũng lỗi. Ghi lý do trong thân commit.
4. Một dòng ở `D:/FPT/FALL2026/NOTE MD/logs.txt`. Không push, không mở PR, chưa làm T2. Báo Owner.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.12 §10.5. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.5 khoản 1 → 6 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_73_…`, docstring mở đầu bằng `VD-73`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
