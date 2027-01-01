# Review gói 7B (CI nhanh hơn), giữa chừng, 31/12/2026

> **Chưa kết luận Đạt.** Neon xong Task 0 bước 1, Task 1, Task 3 trên máy. Task 0 bước 2, Task 2, Task 4 chưa làm nên chưa có lượt CI nào. Dòng 11 còn trống. Khi Neon báo xong hết phải review lại đủ 16 dòng trên SHA cuối, vì rebase sẽ đổi mọi SHA dưới đây.

| # | Bước | Trạng thái | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Skill đã đọc | [x] | `code-review-and-quality`, `ci-cd-and-automation`, `verification-before-completion`. Không chạm tiền, quyền, DB |
| 2 | Nhánh, base, SHA | [x] | `ci/d7-speed` `a8901c6076be5c9247f886feaff15966b486b44a`, chưa đẩy; gốc `698f2c6c0`; bốn commit, 17 tệp, +1692 −185 |
| 3 | Đọc toàn bộ diff `src/`, `prisma/` | [x] | Không tệp nào trong `src/`, `prisma/`. Đọc trọn `ci.yml`, ba script, bốn tệp `test/config` |
| 4 | Diff test, kỳ vọng cũ đổi | [x] | Đọc trọn năm tệp test. Sáu tình huống của `affected-modules.test.mjs` đổi sang `ALL`, đúng `D27-17` và bảng PLAN Task 3 |
| 5 | Đối chiếu SPEC, PLAN, GAP | [x] phần đã làm | SPEC B3 việc 1, B4; PLAN Task 0 bước 1, Task 1, Task 3 đúng. GAP-1 → GAP-4 duyệt |
| 6 | Kiến trúc, quy tắc | [x] | `test/README.md` mục CI; `dependentsOf` bỏ đúng vì không còn nơi gọi. Tài liệu tả CI sửa ở Task 4 (GAP-2) |
| 7 | Migration | [-] | Không có |
| 8 | Nối vào chạy thật | [x] | `testSequencer` khai ở `jest.integration.cjs`; `select-suites.mjs` được `ci.yml` gọi; `flows` nằm trong `deploy.needs` |
| 9 | Bảo mật | [x] | `permissions`, `concurrency`, điều kiện `deploy` không đổi; không secret mới |
| 10 | Đột biến tự chạy | [x] | 16, bảng dưới: 13 đỏ, 3 sống |
| 11 | CI, nightly đúng SHA | [ ] | Chưa đẩy, chưa chạy |
| 12 | Phản biện | [x] | Điều phối tự phản biện: tìm cách làm CI xanh giả, ra ba đột biến sống |
| 13 | Tra mã đúng SHA | [x] | `git grep affected-modules`, `dependentsOf` tại `a8901c607` |
| 14 | Lưu báo cáo phụ | [-] | Không dùng reviewer phụ |
| 15 | Trung thực | [x] | Mục _Chưa làm_ |
| 16 | Sau merge | [-] | Chưa gộp |

## Tự chạy

- 29/29 test của năm tệp gói 7B.
- Sinh lại `suite-seconds.json` từ artifact của lượt `52713289676` (`698f2c6c0`): **trùng** tệp Neon nộp, 786 suite, không tệp nào thiếu số đo.
- Prettier 16 tệp sạch; `test:discovery` đạt.
- `scripts/verify`, 18 tệp: 268/273 trên worktree review. Năm ca đỏ đều ở `score-invoice-eval.test.mjs`, do worktree dùng chung Prisma Client cũ; cùng tệp trong worktree của Neon xanh 5/5, và gói này không sửa tệp đó. Khớp số Neon báo.
- Bốn nhóm trên nền mới lệch nhau dưới 45 giây, dù có 16 tới 25 tệp chưa có số đo.
- Không xung đột với `int/d6-dev` `f93655835`, `int/d6` `53900c9be`. Với `dev` xung đột sáu tệp.

## Đột biến

| Mã | Đổi | Kết quả |
| --- | --- | --- |
| O1 → O3 | Bỏ `testSequencer`; không đặt cờ chia nhóm; sắp xếp cả khi không chia nhóm | đỏ |
| O4 → O6 | Bỏ `--no-renames`; không thấy SHA gốc thì coi là tài liệu; `some` thay `every` | đỏ |
| O7, O8 | `TIMING` đọc sai dòng; `main` không chạy test đo giờ | đỏ |
| O9, O10 | Bỏ `flows` khỏi `deploy.needs`; `flows` checkout `dev` | đỏ |
| O11, O12, O15 | Bỏ kiểm tệp lặp; sai mẫu số nhóm; bỏ nhóm 3 | đỏ |
| **O13** | `continue-on-error` ở bước chạy `flows` | **sống** |
| **O14** | `integration` mất `TEST_SKIP_RELEASE_CLOCK` | **sống** |
| **O16** | `flows` chạy `pnpm test:e2e` | **sống** |

**Required:** thêm phép kiểm cho O13, O14, O16, làm cùng Task 2 bước 1. Đã gửi trong tin cho Neon (`coordinator/2026-12-31/TIN-NEON-7B-TIEP.md`).

## Chưa làm

`VD-7B1`, `VD-7B2`, `MUT-7B5`, đo RAM và kết nối, nightly, so tên từng test: đều cần CI. Chưa chạy `deploy-release.test.mjs` (treo trên Windows, Neon cũng ghi).
