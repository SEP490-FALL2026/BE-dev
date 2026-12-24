# REVIEW — `fix/seed-job-timing`, lượt sửa R1 — 23/12/2026

**Kết luận: Đạt, merge được** ở SHA cuối `a9f38de2f4d556da84e5cdad76a9fa9a7006279b` (PR #309; phần của Neon là `c645ebc987619ceeec71c31986ee589f068ef98b`). Không có Required. Vòng 1: [REVIEW-SEED-JOB-TIMING-2026-12-22](REVIEW-SEED-JOB-TIMING-2026-12-22.md).

| #   | Bước                    | Trạng thái | Bằng chứng                                                                                                                                                                                                                                                     |
| --- | ----------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Skill đã đọc            | [x]        | `code-review-and-quality`, `verification-before-completion`. `security-and-hardening`, `doubt-driven-development` không đọc: phần sửa chỉ ở công cụ seed demo, không chạm tiền / quyền / DB sản phẩm                                                           |
| 2   | Nhánh, base, SHA        | [x]        | `c645ebc987619ceeec71c31986ee589f068ef98b`; phần mới `3c82b1a44..c645ebc98` 4 tệp, +135 −19; cả nhánh so với `dev` `e0697122b`: 13 tệp, +278 −87. `git merge-tree` với `dev` không xung đột                                                                    |
| 3   | Đọc toàn bộ diff `src/` | [x]        | `usage.steps.ts`; đọc kèm `demo-step-kit.ts` (`listAll`), `demo-api-client.ts`                                                                                                                                                                                 |
| 4   | Diff test, README       | [x]        | VD-3, VD-4 đổi kỳ vọng đúng bảng R1; thêm VD-4b, VD-4c, VD-7, VD-7b; VD-2 chỉ thêm điểm chèn, không bớt phép kiểm nào; `seed.md` đúng Việc 3                                                                                                                   |
| 5   | Đối chiếu prompt, GAP   | [x]        | Bảng dưới. GAP-3, GAP-4 hợp lý, thuộc vùng thường; GAP-5 đã đóng                                                                                                                                                                                               |
| 6   | Kiến trúc               | [x]        | Không thêm ranh giới; dùng lại `listAll`, `sleep`, `DemoApiError`, `ROUTING_POLL_MS`. `quality` ở CI xanh                                                                                                                                                      |
| 7   | Migration               | [-]        | Không có                                                                                                                                                                                                                                                       |
| 8   | Production wiring       | [x]        | `firstRun` nằm trong `USAGE_STEPS`, chạy sau `usage.imports` nhờ `needs`; log hai lượt chạy thật có `rules.first-run` = `done`                                                                                                                                 |
| 9   | Bảo mật / quyền         | [x]        | Không route mới. `GET`, `POST /ghost-seat-rule-runs` cho IT Admin sẵn có; seed gọi bằng IT Admin                                                                                                                                                               |
| 10  | ≥ 5 đột biến tự chạy    | [x]        | 12 đột biến unit, 2 đột biến trên Postgres 17; bảng dưới                                                                                                                                                                                                       |
| 11  | CI, nightly đúng SHA    | [x]        | SHA cuối `a9f38de2f`: CI `51202201338`, nightly `51202199610` `success`, có `PASS seed-rerun` (406 s). SHA `c645ebc98`: CI `51109245681`, nightly `51109256373`: `success`, `headSha` khớp. Log `integration (2)` cả hai có `PASS seed-rerun` (437 s và 391 s) |
| 12  | Phản biện               | [x]        | Tự phản biện (`D20-1`), không dùng Opus: chèn cả bộ job ở lần nạp 7 và 12, giữ khóa thật để máy chủ trả 409                                                                                                                                                    |
| 13  | Tra chéo module         | [x]        | `git grep` trên SHA: nơi dùng `ghost-seat-rule-runs`, `RULE_RUN_BUSY`, `rules.first-run`; đọc `RuleRunService`, `BoardRuleRunService`, `UsageRulesService`                                                                                                     |
| 14  | Báo cáo reviewer phụ    | [-]        | Không có reviewer phụ                                                                                                                                                                                                                                          |
| 15  | Trung thực              | [x]        | Mục "Phần chưa kiểm"                                                                                                                                                                                                                                           |
| 16  | Sau merge               | [-]        | Chưa merge                                                                                                                                                                                                                                                     |

## Đối chiếu R1

| Việc                                 | Kết quả | Chỗ kiểm                                                                                                                                                                                  |
| ------------------------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Nhận `present` theo lượt chạy tay | Đúng    | Ba điều kiện `G3_G4`, `COMPLETED`, `MANUAL-`; khóa `MANUAL-` chỉ do `manualPeriodKeyOf` sinh, tức chỉ từ `POST`                                                                           |
| 2. Gọi lại khi bận                   | Đúng    | 8 lần gọi, cách 15 giây, mã khác ném ngay. Máy chủ chạy G1/G2 trước rồi mới báo bận G3/G4; gọi lại chạy G1/G2 thêm lần nữa, không tạo khuyến nghị trùng (khuyến nghị đang mở là duy nhất) |
| 3. `seed.md`                         | Đúng    | `BoardRuleRunService.runNow` gọi `routeNow`                                                                                                                                               |

## Chạy thật trên Postgres 17 riêng

| Ca                                                                              | Vòng 1 (`3c82b1a44`)              | `c645ebc98`                                                |
| ------------------------------------------------------------------------------- | --------------------------------- | ---------------------------------------------------------- |
| Cả bộ job chen trước lần nạp 7                                                  | mã 0 nhưng thiếu 1 khuyến nghị G3 | mã 0, số đếm đúng; chạy lại mã 2, không đổi gì             |
| Cả bộ job chen trước lần nạp 12, rồi giữ khóa `G3_G4` 20 giây khi seed gọi luật | thiếu 1 khuyến nghị               | `POST` trả 409, 409, 201; mã 0, số đếm đúng; chạy lại mã 2 |
| `seed-rerun` nguyên bản của Neon                                                | —                                 | 20/20 đạt khi máy không nghẽn (mục 10b)                    |

### Dòng 10b — `seed-rerun` nguyên bản trên máy điều phối

| Lần | Máy lúc chạy                                                                                 | Kết quả                                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Cùng lúc hai ca chen job và test của chat khác; RAM trống có lúc 0,5 GB                      | Đỏ 2: `GET /budget-versions` quá 46 giây ở bước `budget.next-year` của lượt chạy lại; test khóa đứt giữa chừng quá 300 giây                                                           |
| 2   | Chạy một mình, nhưng chat khác chạy 8 đến 16 tiến trình test; RAM trống có lúc 0,27 GB       | Đỏ 2: PostgreSQL ngắt giao dịch bị treo (`idle-in-transaction timeout`) ở bước nhân sự nên các bước sau chưa chạy; lượt kế tiếp ghi nốt. 18 ca còn lại đạt, gồm mọi phép kiểm dữ liệu |
| 3   | Bắt đầu lúc RAM trống 6,4 GB; từ 01:32 `eslint` của chat khác chiếm 6 GB, RAM trống còn 6 MB | Đỏ 1: `Query read timeout` ở bước nhân viên của lượt chạy lại **thứ ba**. `VD-2` và lượt chạy lại thứ hai đạt; 19/20 ca đạt                                                           |
| 4   | RAM trống thấp nhất 351 MB ⟹ không hợp lệ theo luật dưới                                     | 20/20 đạt                                                                                                                                                                             |
| 5   | RAM trống thấp nhất 4.239 MB ⟹ **hợp lệ**                                                    | **20/20 đạt** (504 giây)                                                                                                                                                              |

Luật đặt trước lần 4: chỉ tính lần chạy có RAM trống luôn từ 1 GB, và nhận kết quả của lần hợp lệ đầu tiên, xanh hay đỏ.

Ba lần đỏ đầu ở ba bước khác nhau, đều do quá giờ khi RAM gần cạn, không bước nào nằm trong phần R1 sửa. Test này nhạy với máy nghẽn: chạy trên máy cá nhân cần để riêng.

## Đột biến

| Đột biến                          | Test chạy           | Kết quả                                                                                   |
| --------------------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| MUT-4 nhận theo khuyến nghị G3/G4 | unit; Postgres VD-2 | Đỏ: VD-3; VD-2 xung đột `ghost.decisions` (`NV-FIN1 EXEMPT`), chặn `renewals.adjustments` |
| MUT-5 bỏ `MANUAL-`                | unit; Postgres VD-2 | Đỏ: VD-3; VD-2 như trên                                                                   |
| MUT-6 bỏ `COMPLETED`              | unit                | Đỏ: VD-4b                                                                                 |
| MUT-7 bỏ `G3_G4`                  | unit                | Đỏ: VD-4c                                                                                 |
| MUT-8 bỏ gọi lại                  | unit                | Đỏ: VD-7, VD-7b                                                                           |
| Tối đa 9 lần; tối đa 7 lần        | unit                | Đỏ: VD-7b                                                                                 |
| Không chờ giữa hai lần gọi        | unit                | **Lọt**                                                                                   |
| Gọi lại với mọi lỗi               | unit                | **Lọt**                                                                                   |
| Mọi 409 đều coi là bận            | unit                | Lọt; route này chỉ có một mã 409                                                          |
| `some` ⟹ `every`; bỏ nhánh `plan` | unit                | Lọt ở unit; nhánh `plan` có từ trước R1                                                   |

Hai đột biến lọt đáng kể không nằm trong bảng VD vì prompt R1 không yêu cầu. Hậu quả nếu sau này hỏng: seed báo lỗi chậm hoặc sớm hơn, không làm sai dữ liệu.

## Commit bổ sung của điều phối `a9f38de2f4d556da84e5cdad76a9fa9a7006279b`

Owner giao điều phối xử lý luôn các góp ý (23/12). Chỉ thêm test và sửa chú thích trong `usage.steps.ts`, `usage.steps.spec.ts`; mã chạy không đổi.

| Góp ý                                          | Xử lý                                                        |
| ---------------------------------------------- | ------------------------------------------------------------ |
| Không chờ giữa hai lần gọi                     | VD-7 kiểm thêm: ở 14.999 ms mới có một lần gọi               |
| Gọi lại với mọi lỗi; mọi 409 đều coi là bận    | Test mới: 409 mã khác và 500 ⟹ ném ngay, một lần gọi         |
| `some` ⟹ `every`                               | Test mới: lượt chạy tay nằm lẫn lượt theo lịch và lượt G1/G2 |
| Bỏ nhánh `plan`                                | Test mới: chế độ `plan` không ghi gì                         |
| Chú thích cũ ở `standingOf`, `ROUTING_WAIT_MS` | Viết lại theo `routeNow`                                     |

Chạy lại chín đột biến trên bản sao tệp: cả chín đều đỏ, bản không đột biến xanh. Bốn phép kiểm mới nằm ngoài bảng VD của prompt R1.

Còn để nguyên (FYI): `POST` trả 201 cả khi lượt chạy kết thúc `FAILED`; có từ trước, lần chạy lại tự chạy luật lần nữa.

## `seed.sh` thật với compose production, trên máy điều phối

Ảnh dựng từ `Dockerfile` ở `a9f38de2f`, `docker-compose.prod.yml` và `seed.sh` nguyên bản, dự án Compose riêng, kho tệp MinIO qua HTTPS tự ký, không AI, máy chủ mail không tồn tại.

| Lượt                                               | Kết quả                                                             | Thời gian |
| -------------------------------------------------- | ------------------------------------------------------------------- | --------- |
| Database trống, API đang chạy                      | mã 0, ghi 115 bước; API được tạo lại trước khi seed (nhánh `EMPTY`) | 273 giây  |
| `--continue`                                       | mã 2, 121 bước đã có, không ghi gì                                  | 103 giây  |
| `--continue` sau khi job định kỳ chạy (chờ 7 phút) | mã 2, không ghi gì                                                  | 74 giây   |
| Xóa làm lại, `--confirm-reset`                     | mã 0, ghi 115 bước, có bản sao lưu trước khi xóa                    | 296 giây  |

Sau lượt cuối, 10 nhóm khuyến nghị khớp `EXPECTED_COUNTS`. Seed mất khoảng 4,5 đến 5 phút, sát mốc phút thứ 5 của `UsageRulesSweeper`, nên trên VPS chậm hơn thì job chen giữa chừng là ca sẽ gặp thật.

Lượt thử đầu không tính: cấu hình kho tệp bằng HTTP nên API từ chối khởi động; `seed.sh` dừng ở `API ready timeout` sau 3 phút, chưa seed gì.

## Kiểm đầy đủ trên máy ở `a9f38de2f`

15 bước đều mã 0: `rules:check`, `rules:test`, `rules:format`, `format:check`, `prisma:validate`, `typecheck`, `lint`, unit 12.951, gate 376, `arch:check`, `arch:docs:check`, `test:discovery`, `build`, http 3.006, `test:scripts`.

## Phần chưa kiểm

- Seed trên VPS thật: VPS chạy bản cũ cho tới khi phát hành và deploy; seed lại xóa dữ liệu demo nên cần Owner duyệt riêng.
- Toàn bộ integration không chạy trên máy; dựa vào CI và nightly đúng SHA cuối.
