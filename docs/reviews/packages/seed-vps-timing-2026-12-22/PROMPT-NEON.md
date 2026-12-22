# PROMPT Neon — seed demo không phụ thuộc giờ chạy của job nền — 22/12/2026

**Đã kiểm.** Điều phối cho job chạy sớm trong test: mã hiện tại ra đúng xung đột R17, R18, R20, R19 như VPS; có sửa #1 và #2 thì hết xung đột.

**Bối cảnh.** Seed trên VPS 22/12 thoát mã 4: 5 bước xung đột, 7 bước bị chặn. Cùng ngày, cùng mã, chạy trong test thì đạt. API trên VPS đã chạy khoảng 4 phút trước khi seed bắt đầu, nên các job nền (lượt đầu 5 phút sau khi API khởi động, rồi mỗi giờ) chen vào giữa lượt seed:

1. `SeatMonthSweeper` chốt chi phí tháng 11. Seed lại giả định tháng cuối đã chốt là tháng 10 (`budget-targets.ts`, `LAST_MONTH = 10`), kể cả trong tháng 12. Chi phí đang chạy còn 1 tháng thay vì 2 ⟹ phòng DES dư thêm 1.876.000, FIN dư thêm 3.446.000 ⟹ R17, R18, R20, R19 không ra trạng thái dùng dự phòng / bị chặn.
2. `InternalRulesSweeper` tạo sẵn 9 khuyến nghị G1. Bước `rules.first-run` thấy có khuyến nghị thì coi như đã chạy ⟹ luật G3/G4 không chạy ⟹ `ghost.decisions` không có gì để quyết.
3. Job đưa khuyến nghị tới trưởng phòng chạy lần đầu sau 6 phút rồi mỗi giờ; seed chỉ chờ 9 phút. API khởi động trước đó lâu ⟹ hết giờ chờ.

Nhánh `fix/seed-job-timing` từ `origin/dev`, worktree riêng. Skill đọc trước: `systematic-debugging`, `test-driven-development`, `verification-before-completion`.

**Tệp được sửa:** `src/cli/seed/steps/budget-targets.ts`, `usage.steps.ts` và spec của chúng; `budget.steps.spec.ts`; `scripts/ops/seed.sh`, `scripts/verify/seed.test.mjs`; `test/integration/installation/seed-rerun.integration-spec.ts`; `docs/guides/seed.md`; fixture `finance.ts`, `shared-demo-v5-finance.spec.ts` (kỳ vọng trần năm) và README của fixture. Cần tệp khác ⟹ GAP.

## Việc — mỗi dòng một commit

| #   | Sửa                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `lastClosedMonth(today)` = tháng trước của `today` (0 trong tháng 1), bỏ `LAST_MONTH`. Nhờ vậy `markClosedSeatMonths` đánh dấu đủ các tháng đã kết thúc, job chạy lúc nào cũng không đổi số. Ngân sách phòng nhỏ đi theo, nên hạ `cycle.annualCeiling` ở `finance.ts` từ `192000000` xuống `150000000` (chỉ là mức sàn, seed tự lấy số lớn hơn), nếu không VD-12 của `seed-rerun` đỏ |
| 2   | `rules.first-run`: chỉ coi là đã chạy khi có khuyến nghị nhóm `G3` hoặc `G4`                                                                                                                                                                                                                                                                                                         |
| 3   | `seed.sh`, nhánh `0:EMPTY`: `compose up -d --force-recreate api worker`, chờ ready, đặt `PHASE=ready`, như nhánh `NOT_MIGRATED`. Hết giờ chờ ready ⟹ dừng, chưa ghi gì                                                                                                                                                                                                               |
| 4   | Commit riêng, `pnpm-workspace.yaml` + lockfile: override `"semver@7": 7.8.6` (thay `"bullmq>semver"`), `"semver@6": 6.3.2`. Chỉ làm sau khi `fix/deps-dependabot` đã merge `dev`                                                                                                                                                                                                     |

## Ví dụ nghiệp vụ

| VD   | Cho                                                                                                                                                                                                           | Khi                    | Thì                                                                                          | Mức                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------- | ------------------- |
| VD-1 | ngày 31/12/2026, 22/12/2026, 17/11/2026, 05/01/2027                                                                                                                                                           | `lastClosedMonth`      | 11, 11, 10, 0                                                                                | U                   |
| VD-2 | seed v5; ngay trước Request đầu tiên của lượt seed, test chạy `SeatMonthService.chargeEndedMonths` và lượt quét của `InternalRulesService` trên app thật (chèn qua tham số `fetch` của `run('apply', fetch)`) | seed chạy tiếp tới hết | mã thoát 0; không bước nào xung đột hay bị chặn; `datasetCounts` đúng `EXPECTED_COUNTS`      | I                   |
| VD-3 | đã có khuyến nghị G1, chưa có G3/G4                                                                                                                                                                           | `rules.first-run`      | gọi `POST /ghost-seat-rule-runs`, kết quả `done`                                             | U                   |
| VD-4 | đã có G3                                                                                                                                                                                                      | `rules.first-run`      | `present`, không gọi                                                                         | U                   |
| VD-5 | `seed.sh` với DB `EMPTY`                                                                                                                                                                                      | chạy                   | `up -d --force-recreate api worker`, rồi ready, rồi mới `seed apply`; không dump, không DROP | U (`seed.test.mjs`) |
| VD-6 | như VD-5, API không ready                                                                                                                                                                                     | chạy                   | thoát 1, không gọi `seed apply`                                                              | U                   |

VD-2 chèn vào lượt `apply` đầu tiên sẵn có của `seed-rerun`, không thêm lượt seed mới.

| MUT   | Đột biến                           | Phải đỏ                                  |
| ----- | ---------------------------------- | ---------------------------------------- |
| MUT-1 | trả `LAST_MONTH = 10`              | VD-1, VD-2 (chỉ khi chạy trong tháng 12) |
| MUT-2 | `rules.first-run` nhận mọi nhóm    | VD-2, VD-3                               |
| MUT-3 | `seed.sh` bỏ tạo lại API ở `EMPTY` | VD-5                                     |

## Kiểm

`pnpm check`; `seed`, `seed-rerun`, `seed-calendar` trên Postgres 17 cục bộ (container riêng); CI và nightly xanh đúng SHA cuối. Báo SHA 40 ký tự, run ID, bảng MUT, bảng GAP; một dòng `NOTE MD/logs.txt`. Không mở PR, không merge, không chạm VPS.

## Luật cứng

1. Làm đúng prompt này. Ghi `GAP-n` vào bảng GAP của báo cáo cuối (mục, tệp, việc thấy, đề xuất) trong **mọi** ca sau — bảng GAP ghi "Không có" mà gặp một trong các ca này là vi phạm:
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
5. Không `git stash`, không sửa CI, không sửa migration, không ghi công AI trong commit.
