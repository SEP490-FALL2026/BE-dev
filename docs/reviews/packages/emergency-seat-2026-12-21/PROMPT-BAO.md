# PROMPT Bảo — tài khoản quản trị khẩn cấp chiếm seat (SPEC 0.9.1)

**Bối cảnh:** workspace của nhà cung cấp có một tài khoản quản trị dự phòng. Khi nó chiếm seat, hệ thống hiện không trừ vào số đã mua, nên có thể cấp vượt. Gói này trừ đúng sức chứa, tính tiền vào kho dùng chung, chuyển theo khi gia hạn, và sửa hai lỗi khóa / gia hạn hồi tố liên quan.

**Thứ tự ưu tiên:** prompt này > `SPEC.md` cùng thư mục (bản trên `origin/dev`) > skill.

## Điều kiện bắt đầu (tự kiểm, thiếu ⟹ dừng, báo)

- Tin giao ghi: SHA `dev` đã chứa **đủ** làn S Đợt 4, số bản SPEC, và mã blob của SPEC. `git merge-base --is-ancestor <SHA> origin/dev` phải đúng; dòng đầu SPEC đúng số bản; `git rev-parse origin/dev:docs/reviews/packages/emergency-seat-2026-12-21/SPEC.md` đúng mã blob.
- `origin/dev` có `docs/reviews/packages/emergency-seat-2026-12-21/SPEC.md`, dòng trạng thái ghi **Sẵn sàng giao**.
- Nhánh `feat/emergency-seat` từ `origin/dev`, worktree riêng `be-emergency-seat` cạnh repo BE trên máy của bạn.

## Skill (đọc `SKILL.md` trước khi làm)

`executing-plans`, `test-driven-development`, `create-migration` của repo (E1), `verification-before-completion`.

## Việc

Tệp được sửa, chữ ký và nơi đặt test theo từng task: `PLAN.md` cùng thư mục, đọc trước khi viết code. SPEC thắng PLAN khi lệch.

Làm **E1 → E7** đúng thứ tự ở §11. Mỗi task: viết test VD trước, chạy đỏ, sửa, chạy xanh, commit. Trước E1, chạy lại mọi `git grep` cho tên hàm / tệp / trigger nêu trong SPEC trên `dev` mới; lệch ⟹ GAP (d).

Đọc kỹ trước khi viết code: §2 (E1), §3.2 và §3.3 (E3), §5.1 và §5.3 (E4), §7 (E6), bảng seed §8 (E7).

## Kiểm và báo xong

1. `pnpm check`; integration liên quan trên Postgres 17 cục bộ sau mỗi task; toàn bộ ở GitHub CI sau commit cuối.
2. Diff `pg_get_functiondef` của S1, S2 trước và sau migration, dán vào PROGRESS.
3. MUT-1 → MUT-48 (gồm các mã có chữ cái): mỗi cái đỏ đúng VD ghi ở §10. Sống ⟹ báo, không tự sửa kỳ vọng.
4. Push, `gh workflow run ci.yml --ref feat/emergency-seat`, rồi nightly; đối chiếu `headSha`.
5. `PROGRESS-EMERGENCY-SEAT.md` cùng thư mục trên nhánh: SHA 40 ký tự, run ID, bảng MUT, bảng GAP, phần chưa kiểm. Một dòng ở `NOTE MD/logs.txt` của workspace trên máy bạn.
6. Không mở PR, không merge. Báo Owner.

## Luật cứng

1. Làm đúng SPEC 0.9.1. Ghi `GAP-n` vào bảng GAP của `PROGRESS-EMERGENCY-SEAT.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. Không `git stash`, không sửa migration đã merge, không sửa CI, không ghi công AI trong commit.
