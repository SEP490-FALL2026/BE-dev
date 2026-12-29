# PROMPT — Đợt 5A làn T (Tool-SEP), lượt sửa R9 sau T2 — coder: Neon

**Bối cảnh:** R8 (`02791cf`) đạt, không phải sửa gì. T2 (`52abe45`) đúng phần lớn §3.4: cửa sổ, chia lô, biên nhận, checkpoint, gộp kho đều chạy đúng. Còn một lỗi nặng: dựng lại sau 409 chỉ chạy khi test gọi thẳng `upload()`; qua worker thật thì cả lượt hỏng. Kèm chín lỗi nhỏ hơn, phần lớn ở đoạn đưa kết quả ra app khay và lịch, nơi chưa có test nào. Bảng lỗi: `review/REVIEW-5A-T-T2-2026-12-25.md` (T-01 → T-10). GAP-32 → GAP-37: duyệt.

**Thứ tự ưu tiên:** prompt này > `SPEC-5A.md` **0.9.17 §10.10** > §3.4 > các mục khác.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- `SPEC-5A.md` trên `origin/dev` của BE ghi bản **0.9.17**.
- Làm tiếp trên `feat/5a-t2-delivery`, worktree `D:/FPT/FALL2026/worktrees/tool-5a`, từ `52abe45`. Không đụng `feat/5a-t1-gate`.

## Skill (đọc `SKILL.md` trước khi làm)

`test-driven-development`, `systematic-debugging`, `verification-before-completion`.

## Việc

Mỗi task một commit, test đỏ trước.

| Task | Việc | VD | MUT |
| --- | --- | --- | --- |
| R9a — test đỏ | Viết test cho VD-105 → VD-114. Từ VD-105 tới VD-109 và VD-113 gọi `desktop_worker.upload_main` với `FakeBe`, đọc JSON in ra; không giả `upload()`. Chạy trên `52abe45`, dán danh sách ca đỏ vào `PROGRESS` | 105 → 114 | — |
| R9b — gửi và worker | `be_uploader.py`, `desktop_worker.py`, `__main__.py`: §10.10 khoản 1 → 4, 9, 10 | 105 → 108, 113, 114 | 84, 85, 86, 91 |
| R9c — phần thiếu | `be_batch.py`, `validation.py`: khoản 5, 6 | 109, 110, 110b | 87, 88 |
| R9d — hiển thị và lịch | `desktop.py`, `desktop_cli.py`: khoản 7, 8 | 111, 112, 112b | 89, 90 |
| R9e — bù test T2 | Sửa cho đúng mức C của SPEC: VD-3 (T2) qua `upload_main`, kiểm không có HTML mới và lượt sau không thu; VD-14 tới trạng thái app khay; VD-16c(a) kiểm số gửi sau khi phục hồi log; VD-12(b) dùng checkpoint do lượt đầu để lại; `test_sending_the_same_window_again…` kiểm đúng 2 ngày `UNCHANGED` | 3, 12, 14, 16c | 9 → 13b |

Bản sửa đã viết và thử: `PATCH-R9.diff` cùng thư mục với prompt (chỉ `ai_collector/`, tạo từ `52abe45`; áp bằng `git apply --ignore-whitespace`). Đọc hiểu từng đoạn trước khi dùng; thấy sai thì ghi GAP, đừng áp mù. Phần lớn dòng đổi trong `be_uploader.py` là thụt lề vì bọc thêm một `try`.

Test cũ có thể đỏ do khoản 5: phiên giả cho cả Codex và Claude nhưng kho giả chỉ có Codex. Sửa phiên giả cho khớp ca đang thử, không nới kỳ vọng `missing`.

Tham khảo kịch bản: `D:/FPT/FALL2026/coordinator/2026-12-25/tools/5a-t-t2/`.

## Kiểm và báo xong

1. Toàn bộ unittest, `compileall`, `demo`.
2. MUT-84 → MUT-91. Chạy lại MUT-9 → MUT-13b **đúng chữ** ở SPEC §6: bảng cũ của T2 ghi khác ở mã 9, 10, 10g, 10h, 10i và thiếu 10c.
3. Đóng gói EXE rồi chạy đủ test bản EXE, vì R9d sửa `desktop_cli.py`.
4. Mục **R9** trong `PROGRESS-5A-T.md`: SHA 40 ký tự, bảng VD ghi tên hàm test và **mức thật** (U hay C), bảng MUT, GAP, phần chưa kiểm.
5. Tuyệt đối không để test ghi vào `C:/Users/Asus/.claude`. Không gọi máy chủ thật.
6. Không push, không mở PR. Xong thì dừng, báo Owner, chờ review rồi mới làm T3.

## Luật cứng

1. Làm đúng SPEC-5A 0.9.17 §10.10. Ghi `GAP-n` vào bảng GAP của `PROGRESS-5A-T.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
7. **Vùng nhạy cảm riêng của gói này:** quyền thu dữ liệu, credential, xóa dữ liệu. Hai nghĩa ở §10.10 ⟹ dừng task đó, hỏi.
8. Tên hàm test dạng `test_VD_105_…`, docstring mở đầu bằng `VD-105`. Không ghi token, URL máy chủ, email thật vào tệp, test hay log. Không `git stash`, không ghi công AI trong commit.
