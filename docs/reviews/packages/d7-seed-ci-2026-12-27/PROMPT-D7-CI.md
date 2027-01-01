# PROMPT Đợt 7, phần CI nhanh hơn (7B) — giao Neon

**Mục tiêu:** một lượt CI đầy đủ dưới 25 phút (nay nhóm lâu nhất 43 phút), không bỏ test nào, và mọi PR có sửa mã đều chạy trọn bộ test cùng năm luồng nghiệp vụ.

**Bắt đầu được ngay**, không chung tệp với phần Bảo đang sửa. Riêng các lượt chạy trên GitHub (Task 0 bước 2 trở đi) chỉ bấm **từ 00:05 ngày 01/01/2027** (giờ Việt Nam): ngày 31/12 có bốn suite đỏ vì ngày, không phải do bạn (tên ở _Ràng buộc chung_). Trong lúc chờ, làm trước mã và test Node của Task 0, 1, 3; mỗi task vẫn một commit, và SHA của **mốc trước** là commit Task 0, không phải commit mới nhất.

**Đọc trước**, cùng thư mục với tệp này:

1. `PLAN-CI.md` bản 0.5, toàn bộ. Đây là việc phải làm, theo từng bước.
2. `SPEC.md` mục 3 (B1 → B5), bảng `VD-7B1` → `VD-7B3`, `MUT-7B1` → `MUT-7B7`.
3. `test/README.md`, `docs/rules/README.md`, và các quy tắc về test, CI mà nó dẫn tới.

Bộ tài liệu nằm ở nhánh `docs/d7-seed-plan` tới khi PR #350 vào `dev`: đọc bằng `git show origin/docs/d7-seed-plan:docs/reviews/packages/d7-seed-ci-2026-12-27/PLAN-CI.md`.

**Skill (đọc `SKILL.md` trước):** `executing-plans`, `test-driven-development`, `ci-cd-and-automation`, `systematic-debugging`, `verification-before-completion`. Không có đúng tên thì dùng skill tương đương.

## Việc

Nhánh `ci/d7-speed` tách từ `origin/int/d6-dev`, worktree riêng trong `D:/FPT/FALL2026/worktrees/`. Làm **Task 0 → 1 → 2 → 3 → 4**.

Bốn chỗ dễ sai nhất, đã kiểm trên mã:

- **Nightly chạy tay phải truyền `ref`.** Thiếu thì nó test `dev`, dù trang GitHub ghi tên nhánh của bạn.
- **`ci.yml:107–115` đang gán biến `TIMING`.** Thay cả đoạn; xóa mà không thay thì test đo giờ bị bỏ qua trong khi job vẫn xanh.
- **Job `flows` chép từ nightly phải bỏ `with: ref`** ở bước checkout, nếu không mọi PR đều test mã của `dev`.
- **Quên khai `testSequencer`** thì test gọi thẳng `shard()` vẫn xanh. Phải có ca chạy Jest thật.

Hai việc chỉ báo, không tự quyết:

- Chạy bốn tiến trình mà chạm trần hoặc chập chờn: **dừng**, báo số đo (`D31-9`). Không hạ xuống ba, không tăng giờ chờ, không thêm chạy lại.
- Test đỏ không do gói này: ghi tên, log, báo điều phối. Không sửa `src/` hay tệp test nghiệp vụ.

Task 4 bước 5 (PR nháp để lấy bằng chứng) là việc của **điều phối**, bạn bỏ qua phần mở PR; phần chạy `select-suites.mjs` trên nhánh tạm thì bạn làm.

## An toàn

Được đẩy đúng nhánh `ci/d7-speed` và nhánh tạm `mut/…` để chạy CI, ghi rõ tên nhánh khi đẩy. Không mở PR, không gộp vào `int/*`, `dev`, `main`, không deploy, không sửa luật nhánh hay secret trên GitHub, không vào VPS, không gọi AI thật. Không `git stash`. Không đưa dòng ghi công AI vào commit. Trọn bộ integration chạy trên GitHub, không chạy trên máy.

## Báo xong

Một tin gồm: SHA nghiệm thu; run ID ba lượt CI liền nhau và nightly, **đúng SHA đó**, đã xong; bảng số phút từng job trước và sau, tách thời gian chờ máy; kết quả so tên từng test trước và sau; từng mã VD kèm test; bảy đột biến kèm dòng đỏ thật; số đo RAM và kết nối DB; bảng GAP; phần chưa kiểm. Ghi vào `PROGRESS-D7-CI.md` cùng thư mục. Xong thì **báo điều phối review, chưa tự gộp**.

## Luật cứng

1. Làm đúng PLAN và SPEC; hai tệp khác nhau thì ghi GAP, SPEC thắng. Ghi `GAP-n` vào bảng GAP của `PROGRESS-D7-CI.md` (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
6. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
