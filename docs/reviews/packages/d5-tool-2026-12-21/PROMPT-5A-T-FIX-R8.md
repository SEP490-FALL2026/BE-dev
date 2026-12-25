# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R8 — coder: Neon

**Bối cảnh:** R7 (`db6d883a`) sửa đúng gốc: mọi ca máy thu lại sau khi bấm _Gỡ_ đã hết. Còn năm lỗi ở ca hiếm: hai bản cài dùng chung thư mục trạng thái, hoặc binding hỏng. Phần lớn do SPEC và bản sửa thử của điều phối, không phải do bạn. Bản sửa đã viết và thử sẵn, việc của bạn là áp, viết test và kiểm lại. Bảng lỗi: `review/REVIEW-5A-T-R7-2026-12-25.md`. GAP-28 → GAP-31: duyệt.

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.16 §10.9** > §10.8 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.16**.
- Làm tiếp trên `feat/5a-t1-gate`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `db6d883a`.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `security-and-hardening`, `verification-before-completion`.

## Việc

| Task | Việc |
| --- | --- |
| R8a — test đỏ | VD-100 → VD-104, test cho MUT-82, MUT-83. Trong `test_r7_forget_matrix.py` bỏ dòng `doc["runtimes"] = []` ở `_write_old_marker`. Chạy trên `db6d883a`: VD-100 → VD-104 và bộ quét phải **đỏ** |
| R8b — sửa | Áp `docs/reviews/packages/d5-tool-2026-12-21/PATCH-R8.diff` (chỉ `ai_collector/enrollment.py`). Đọc hiểu từng đoạn trước khi áp; thấy sai thì ghi GAP, đừng áp mù. Hàm nào hết nơi gọi thì xóa |
| R8c — dọn | Test nào của R7 tạo dấu cũ với `runtimes` rỗng thì đổi sang có `R` |

Tham khảo kịch bản: `D:/FPT/FALL2026/coordinator/2026-12-25/tools/5a-t-r8/n8.py`.

**Cách test:** như R7. Tuyệt đối không để test ghi vào `C:/Users/Asus/.claude`; tệp bị giữ thì giữ thật; bấm nút thật.

## Kiểm và báo xong

1. Bộ quét đủ 5760 tổ hợp: 0 vi phạm.
2. Toàn bộ unittest; đóng gói EXE rồi chạy đủ test bản EXE.
3. MUT-81 → MUT-83, chạy lại MUT-76 → MUT-80.
4. Mục **R8** trong `PROGRESS-5A-T.md`: SHA 40 ký tự, bảng VD ghi tên hàm test, bảng MUT, GAP, phần chưa kiểm.
5. Không push, không mở PR. Báo Owner SHA của R8, rồi **làm tiếp T2 ngay, không chờ review** (`D25-5`).

## Sau R8: gói T2

- Nhánh mới `feat/5a-t2-delivery`, rẽ từ commit cuối của R8 trên `feat/5a-t1-gate`. Từ lúc đó không thêm commit vào `feat/5a-t1-gate`, trừ khi điều phối gửi lỗi R8; khi ấy sửa ở nhánh đó rồi gộp sang nhánh T2.
- Làm theo `PROMPT-5A-T.md` và `PLAN-5A.md` (dòng **T2**, bảng _Chốt thêm cho từng gói_), SPEC §3.4, §4.3, VD và MUT của T2. **Thay** điều kiện _SPEC 0.9.8_ trong prompt đó bằng **0.9.16**.
- `PLAN-5A.md` viết trước các lượt R1 → R8 nên tên hàm, dòng có thể đã đổi: đối chiếu mã trước khi sửa, lệch thì ghi GAP (d).
- Phần BE của §4.3 đã có trên `dev` và `main`: `acceptFromAt` bắt buộc, 409 `DEVICE.ACCEPT_WINDOW_CHANGED`. `FakeBe` làm đúng theo đó. Chỉ thử với BE cục bộ hoặc `FakeBe`, **không** gọi máy chủ thật.
- Cổng quyền thu và cờ dừng của R7, R8 giữ nguyên: mọi đường gửi bù phải hỏi lại cổng trước từng lô.
- Xong T2: dừng, báo Owner, chờ review rồi mới làm T3.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.16 §10.9. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.9 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_100_…`, docstring mở đầu bằng `VD-100`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
