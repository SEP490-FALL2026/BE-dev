# Tiến độ gói budget-lite

| Lane | Nhánh                 | HEAD ghép   | CI của lane (trước khi ghép)                                                                   | Vào `feat/budget-lite` |
| ---- | --------------------- | ----------- | ---------------------------------------------------------------------------------------------- | ---------------------- |
| B1   | `feat/budget-lite-b`  | `0b9f6095d` | run 47070644218: xanh mọi job (sau 1 lần chạy lại `seed-rerun`)                                | có (`b700e939c`)       |
| A    | `feat/budget-lite-a`  | `b14a15c64` | run 47095394693: chỉ đỏ `integration (2)` (`seed-rerun`, một ca `request-timings` lệch 1 giây) | có (`8fce1584e`)       |
| C    | `feat/budget-lite-c`  | `fc7a3def5` | run 47079779898: chỉ đỏ `integration (2)` (`seed-rerun`)                                       | có (`af53a1281`)       |
| B2   | `feat/budget-lite-b2` | không ghép  | Owner 03/12 tối: làm lại trong gói budget-review-v2                                            | không                  |

`origin/dev` lúc ghép: `2f4e4f99d` (đã gồm #145 sửa `seed-rerun`). CI của nhánh tích hợp: xem báo cáo của J.

## Quyết định của J

- **D-J1** Bước seed đăng ký ở `src/cli/seed/seed-steps.ts` (PLAN ghi `shared-demo-v5/index.ts`, file đó là dữ liệu, không phải danh sách bước). Ba Request trần đặt ngay sau các Request của
  fixture, trước hoàn trả, nghỉ việc và điều chỉnh (khoản chuyển ENG → DES sẽ nới trần); việc kho đặt cuối. B2 không đăng ký.
- **D-J2** Mọi bên gọi `runSeed` trong test truyền `stockTasks` (`LocalDemoStockIdleTaskApi`) như lệnh `ops:seed`; thiếu thì bước việc kho báo `conflict`.
- **D-J3** `seed-rerun` tắt thêm `BudgetReviewSweeper` (lượt giờ mở việc kho giữa hai lần seed), cùng cách #145 tắt `UsageRulesSweeper`.
- **D-J4** `seed-rerun` thêm số đếm `blockedByTheReserveCap: 2` (chỉ lý do `RESERVE_DRAW_OVER_CAP`) và `stockIdleTasks: { OPEN: 2, DONE: 2 }`; sửa `singleRequests`, `tickets`, `spendQueue` theo RC1–RC3.
- **D-J5** Lỗi của lane C sau khi gặp `dev` (#148 thêm `previousRequestId`, `renewedEnd` vào `SeatOfMonth`): spec `shared-pool-line-facts-vacancy` thiếu hai trường, typecheck đỏ; thêm `null`.
- **D-J6** CI nhánh tích hợp (run 47118103083): `peopleOverTheWeeklyCap` = 1 vì NV-DES3 có 9 Request (7 của fixture + RC2, RC3), luật dataset ≤ 8. Không đổi `EXPECTED_COUNTS`: người gửi phiếu T04 (RC2, RC3) đổi từ NV-DES3 sang NV-DES2 (6 + 2 = 8); gói, mục đích, phiếu, đích giữ nguyên; RC1 giữ NV-DES1 (8). Hệ quả: NV-DES2 xin Jira lần nữa sau `R45` đã `FAILED` (Request đã kết thúc, API cho phép); luật "mỗi người một Request mỗi gói" của README dataset lỏng ở đúng ca này. — Cách khác nếu cần giữ chặt: chuyển `R45` sang NV-DES3.
