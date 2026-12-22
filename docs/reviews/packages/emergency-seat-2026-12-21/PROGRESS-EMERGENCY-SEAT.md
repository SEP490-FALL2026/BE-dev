# Tiến độ tài khoản quản trị khẩn cấp chiếm seat

- Nhánh `feat/emergency-seat`, worktree `be-emergency-seat`.
- Nền `origin/dev` sau fetch là `e291f71262869688ea016f2ea95ccc28fce97b1d`, có làn S tại `657c21167884de49c31ec08663d165c5287da033`.
- SPEC 0.9.2, blob `3ad9cdf01123f4e0394050e3cd6dbdaac393986b`, trạng thái Sẵn sàng giao. PLAN 1.2.

## Tiến độ và kiểm chứng

| Task | Kết quả                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------- |
| E1   | PostgreSQL 17.12 áp 376 migration nền và 3 migration mới. 28 integration qua và Prisma không có drift.                |
| E2   | 7 integration và 46 unit liên quan qua.                                                                               |
| E3   | 11 ca writer, 6 ca chuỗi kỳ, các suite hồi quy khóa và 106 ca HTTP đã qua.                                            |
| E4   | VD-13, VD-13b, VD-14 và các ca unit khóa người, VD-36c đã qua.                                                        |
| E5   | Đã thêm luồng kết thúc seat, thông báo và vai hồ sơ nghỉ việc.                                                        |
| E6   | VD-10, VD-10b, VD-10d và VD-11 ở tầng chính sách đã qua.                                                              |
| E7   | Ba commit của `origin/fix/seed-job-timing` vẫn nằm ngoài `origin/dev` tại `b55e7ab45c0b14538322e90895aad02b22834064`. |

`prisma migrate deploy` áp thành công 376 migration của nền vào PostgreSQL 17.12 riêng trên loopback. Sau đó, SQL dựng một kỳ `ACTIVE` / `TERM` có `purchased_quantity = 3`, dòng K2 mở sổ 15/01/2027 và bút toán đầu `+3` ngày 20/01/2027. Schema nền chấp nhận dữ liệu này. Với khoảng thử `[10/01/2027, 18/01/2027)`, không có quyền hay khoảng khác, hai cách xét cùng một CASE sức chứa cho kết quả sau.

| Ngày được xét                            | Sức chứa nhỏ nhất | Đủ cho một seat |
| ---------------------------------------- | ----------------- | --------------- |
| Tập ngày liệt kê ở SPEC §2.2 (chỉ 10/01) | 3                 | Có              |
| Từng ngày trong khoảng (bao gồm 15/01)   | 0                 | Không           |

## GAP

| Mã    | Mục và tệp                                                                                                       | Việc thấy                                                                                                                                                                                                                         | Đề xuất                                                                                                                                                                                                                       |
| ----- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | E1, SPEC §1 H2 và §2.2, `emergency_seat_line_fits`, migration `20261203000100_w3_subscription_lines_seat_ledger` | Danh sách mốc của §2.2 bỏ `ledger_opened_on` khi ngày đó chưa có bút toán. Theo danh sách, khoảng thử được chấp nhận. Theo H2 và yêu cầu đủ ở mọi ngày của §2.2, khoảng phải bị từ chối vì sức chứa giảm từ 3 xuống 0 ngày 15/01. | Thêm `ledger_opened_on` khi nó nằm trong `(p_from, p_until)` cho hàm dùng chung của S3/H2, giữ phạm vi sửa S1/S2 được chỉ định và dùng ca trên để kiểm thử quyết định. Đã bổ sung mốc `ledger_opened_on` vào phép kiểm H2/S3. |
| GAP-2 | E2, T3 ở chế độ BASELINE                                                                                         | Preview dùng đỉnh từ ngày cấp về sau nên phải đọc cả khoảng bắt đầu trong tương lai.                                                                                                                                              | Dùng giới hạn cuối `null` khi đọc khoảng để tính đỉnh theo đúng cặp kỳ và gói.                                                                                                                                                |
| GAP-3 | E3/E4, vị trí code khóa                                                                                          | `lockBoth` thực hiện qua repo workspace. Bên gọi trực tiếp của phép carry hiện ở `AssignmentService.createFromRequest`.                                                                                                           | Áp thứ tự khóa L1/L4 tại các điểm vào hiện có.                                                                                                                                                                                |

## Diff `pg_get_functiondef` của S1 và S2

PostgreSQL 17.12. Bỏ dòng trống khi so sánh để nhìn phần thay đổi của thân hàm.

```diff
@@ -59,7 +59,7 @@ BEGIN
                  WHERE b."subscription_id" = NEW."subscription_id" AND b."plan_id" = NEW."plan_id"
                    AND b."valid_from" <= d."day"
                    AND (b."valid_until" IS NULL OR d."day" < b."valid_until")
-               ) AS "occupied",
+               ) + "emergency_seats_on"(NEW."subscription_id", NEW."plan_id", d."day") AS "occupied",
                CASE WHEN line."ledger_opened_on" IS NOT NULL AND line."ledger_opened_on" <= d."day"
                     THEN (SELECT COALESCE(sum(c."delta"), 0) FROM "seat_changes" c
                            WHERE c."subscription_line_id" = line."id" AND c."effective_on" <= d."day")
@@ -73,6 +73,11 @@ BEGIN
                AND a."valid_from" > NEW."valid_from"
                AND (NEW."valid_until" IS NULL OR a."valid_from" < NEW."valid_until")
             UNION
+            SELECT e."valid_from" FROM "workspace_emergency_seats" e
+             WHERE e."subscription_id" = NEW."subscription_id" AND e."plan_id" = NEW."plan_id"
+               AND e."valid_from" > NEW."valid_from"
+               AND (NEW."valid_until" IS NULL OR e."valid_from" < NEW."valid_until")
+            UNION
             SELECT c."effective_on" FROM "seat_changes" c
              WHERE c."subscription_line_id" = line."id" AND c."effective_on" > NEW."valid_from"
                AND (NEW."valid_until" IS NULL OR c."effective_on" < NEW."valid_until")
@@ -113,13 +118,17 @@ BEGIN
             SELECT a."valid_from" FROM "license_assignments" a
              WHERE a."subscription_id" = line."subscription_id" AND a."plan_id" = line."plan_id"
                AND a."valid_from" > NEW."effective_on" AND (line."closed_on" IS NULL OR a."valid_from" <= line."closed_on")
+            UNION
+            SELECT e."valid_from" FROM "workspace_emergency_seats" e
+             WHERE e."subscription_line_id" = line."id" AND e."valid_from" > NEW."effective_on"
+               AND (line."closed_on" IS NULL OR e."valid_from" <= line."closed_on")
            ) d
      CROSS JOIN LATERAL (
             SELECT COALESCE(sum(c."delta"), 0) AS "seats" FROM "seat_changes" c
              WHERE c."subscription_line_id" = line."id" AND c."effective_on" <= d."day"
            ) s
      CROSS JOIN LATERAL (
-            SELECT count(*) AS "taken" FROM "license_assignments" b
+            SELECT count(*) + "emergency_seats_on"(line."subscription_id", line."plan_id", d."day") AS "taken" FROM "license_assignments" b
              WHERE b."subscription_id" = line."subscription_id" AND b."plan_id" = line."plan_id"
                AND b."valid_from" <= d."day" AND (b."valid_until" IS NULL OR d."day" < b."valid_until")
            ) o
```

## CI

- Checkpoint E1 `cb125b4701a5b8a3b822065ff3ebac1ddec74389` có [CI 51065817906](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51065817906).

## Mutation tests và phần chưa kiểm

Chưa có kết quả chạy từng biến thể để xác nhận MUT-1 đến MUT-50.
