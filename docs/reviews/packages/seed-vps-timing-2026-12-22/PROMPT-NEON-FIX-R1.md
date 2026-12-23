# PROMPT Neon — seed, lượt sửa R1 — 22/12/2026

Nhánh `fix/seed-job-timing`, tiếp trên `3c82b1a44de1df65264cd483256de37de6fdee9a`. Bốn việc của `PROMPT-NEON.md` đã đạt, giữ nguyên. GAP-1, GAP-2 đã duyệt (`D22-61`).

**Lỗi còn lại, do prompt trước viết thiếu.** `rules.first-run` coi _có khuyến nghị G3/G4_ là bằng chứng đã chạy luật. `UsageRulesSweeper` chạy ở phút thứ 5 sau khi API khởi động. Nếu lượt đó rơi vào giữa bước `usage.imports`, nó tạo G3/G4 từ dữ liệu mới nạp một phần, rồi seed bỏ qua lượt chạy trên dữ liệu đủ. Điều phối đã dựng lại trên Postgres 17:

| Job chen trước lần xác nhận nhập usage thứ | Kết quả trên `3c82b1a44`                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 3                                          | mã 4: `ghost.decisions` xung đột (`NV-FIN1 EXEMPT`), `renewals.adjustments` bị chặn          |
| 7, 12                                      | mã 0 nhưng thiếu một khuyến nghị `G3:AWAITING_DECISION`, `seatStates` lệch `EXPECTED_COUNTS` |

**Tệp được sửa:** `src/cli/seed/steps/usage.steps.ts`, `usage.steps.spec.ts`, `test/integration/installation/seed-rerun.integration-spec.ts`, `docs/guides/seed.md`. Cần tệp khác ⟹ GAP.

**Đọc trước khi viết:** `AGENTS.md`, `docs/rules/operational-commands.md`; `src/modules/optimization/rule-run/rule-run.policy.ts` (`manualPeriodKeyOf`), `board/board.controller.ts` (`GET` và `POST /ghost-seat-rule-runs`); `people-admin.steps.ts` (cách seed bắt `DemoApiError` theo mã). Skill: `systematic-debugging`, `test-driven-development`, `verification-before-completion`.

## Việc — một commit

1. `firstRun`: đọc `GET /ghost-seat-rule-runs` (bằng `listAll`). Có lượt `ruleSet = 'G3_G4'`, `status = 'COMPLETED'`, `periodKey` bắt đầu bằng `MANUAL-` ⟹ `present`. Không có ⟹ `plan` trả `planned`, `apply` gọi `POST /ghost-seat-rule-runs`. Bỏ cách nhận theo khuyến nghị G3/G4; sửa JSDoc cho khớp.
2. `POST` trả `GHOST_SEAT.RULE_RUN_BUSY` (job đang chạy cùng bộ luật) ⟹ chờ `ROUTING_POLL_MS` rồi gọi lại, tối đa 8 lần gọi; vẫn bận ⟹ ném lỗi như hiện nay. Mã lỗi khác ⟹ ném ngay.
3. `seed.md`, đoạn "Bước cuối chờ job hàng chờ": `POST /ghost-seat-rule-runs` đã đưa khuyến nghị vào hàng chờ của trưởng phòng ngay (`routeNow`); vòng chờ 9 phút chỉ là dự phòng.

## Ví dụ nghiệp vụ (VD-3, VD-4 thay bản cũ)

| VD    | Cho                                                                                                                     | Khi                    | Thì                                                                               | Mức |
| ----- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------- | --------------------------------------------------------------------------------- | --- |
| VD-2  | như cũ, thêm: ngay trước lần `POST /usage-imports/:id/confirm` thứ 3, test chạy `UsageRulesService.run()` trên app thật | seed chạy tiếp tới hết | mã 0; không bước nào xung đột hay bị chặn; `datasetCounts` đúng `EXPECTED_COUNTS` | I   |
| VD-3  | có lượt `G3_G4` `COMPLETED` của lịch (`periodKey` là ngày `2026-12-22`) và đã có khuyến nghị G3                         | `rules.first-run`      | gọi `POST` một lần, `done`                                                        | U   |
| VD-4  | có lượt `G3_G4` `COMPLETED`, `periodKey` `MANUAL-…`                                                                     | `rules.first-run`      | `present`, không gọi `POST`                                                       | U   |
| VD-4b | chỉ có lượt `MANUAL-…` của `G3_G4` ở `FAILED`                                                                           | `rules.first-run`      | gọi `POST`, `done`                                                                | U   |
| VD-4c | chỉ có lượt `MANUAL-…` của `G1_G2` ở `COMPLETED`                                                                        | `rules.first-run`      | gọi `POST`, `done`                                                                | U   |
| VD-7  | lần `POST` đầu trả 409 `GHOST_SEAT.RULE_RUN_BUSY`, lần hai thành công (đồng hồ giả)                                     | `rules.first-run`      | `done`, đúng hai lần gọi                                                          | U   |
| VD-7b | mọi lần `POST` trả `GHOST_SEAT.RULE_RUN_BUSY`                                                                           | `rules.first-run`      | ném lỗi sau đúng 8 lần gọi                                                        | U   |

VD-2 dùng chung lượt `apply` đầu sẵn có, không thêm lượt seed. Test "runs again twice" sẵn có phải vẫn ra mã 2.

| MUT   | Đột biến                                         | Phải đỏ    |
| ----- | ------------------------------------------------ | ---------- |
| MUT-4 | nhận `present` theo khuyến nghị G3/G4 như bản cũ | VD-2, VD-3 |
| MUT-5 | bỏ điều kiện `MANUAL-`                           | VD-2, VD-3 |
| MUT-6 | bỏ điều kiện `COMPLETED`                         | VD-4b      |
| MUT-7 | bỏ điều kiện `G3_G4`                             | VD-4c      |
| MUT-8 | bỏ gọi lại khi bận                               | VD-7       |

## Kiểm

`pnpm check`; `seed-rerun` trên Postgres 17 cục bộ (container riêng); CI và nightly xanh đúng SHA cuối. Báo SHA 40 ký tự, run ID, bảng MUT, bảng GAP; một dòng `NOTE MD/logs.txt`. Không mở PR, không merge, không chạm VPS.

## Luật cứng

Giữ nguyên khối "Luật cứng" 1–5 của `PROMPT-NEON.md` (GAP a–d, không sửa kỳ vọng VD, không `git stash`, không sửa CI hay migration, không ghi công AI). Thêm mục 6 và 7:

6. **Đọc rồi mới viết (`D22-62`):** trước mỗi task đọc `AGENTS.md`, `ARCHITECTURE.md` và quy tắc liên quan trong `docs/rules/`, cùng ít nhất một chỗ làm tương tự đang có trong repo; theo đúng ranh giới module, cách đặt tên và hàm dùng chung sẵn có. Không tạo lớp / hàm mới khi đã có cái dùng được.
7. **Gặp chỗ chưa rõ thì phân tích trước khi chọn hoặc hỏi (`D22-62`):** nêu 2–3 phương án (chỉ có một cách hợp lý thì nói vì sao), so theo nghiệp vụ, code hiện có và rủi ro, rồi chọn cách giải quyết trọn vấn đề. Ghi phương án, lựa chọn, lý do vào `GAP-n`. Vùng thường ⟹ làm luôn theo lựa chọn. Vùng nhạy cảm ⟹ dừng task đó và hỏi, kèm phương án khuyến nghị; không hỏi trống.
