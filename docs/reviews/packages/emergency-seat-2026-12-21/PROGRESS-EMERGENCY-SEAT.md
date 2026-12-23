# Tiến độ tài khoản quản trị khẩn cấp chiếm seat

- Nhánh `feat/emergency-seat`, worktree `be-emergency-seat`.
- Nền `origin/dev` sau fetch là `e291f71262869688ea016f2ea95ccc28fce97b1d`, có làn S tại `657c21167884de49c31ec08663d165c5287da033`.
- SPEC 0.9.2, blob `3ad9cdf01123f4e0394050e3cd6dbdaac393986b`, trạng thái Sẵn sàng giao. PLAN 1.2.

## Tiến độ và kiểm chứng

| Task | Kết quả                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------------------------------------ |
| E1   | PostgreSQL 17.12 áp 376 migration nền và 3 migration mới. 28 integration qua và Prisma không có drift.                   |
| E2   | 7 integration và 46 unit liên quan qua.                                                                                  |
| E3   | 15 ca writer, 12 ca chuỗi kỳ, các suite hồi quy khóa và 106 ca HTTP liên quan đã qua.                                    |
| E4   | VD-13, VD-13b, VD-14 và các ca unit khóa người, VD-36c đã qua. VD-13b kiểm chính xác cả phần microsecond của `ended_at`. |
| E5   | Các ca đóng dòng và chuyển workspace qua, gồm kiểm lý do, ngày kết thúc và thông báo. Unit kiểm vai người giữ đã qua.    |
| E6   | Test chính sách, KPI-4 VD-29 và PostgreSQL kiểm số tháng/năm, seat trống và hợp đồng seat-tháng đều qua.                 |
| E7   | Bắt đầu sau khi `origin/dev` tại `d8efbccecbc020140864c0e34fb441dc4415ec04` nhận bản sửa seed VPS #309.                  |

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
| GAP-4 | E4, VD-38, `transfer-revocation.service.ts` và `transfer-closure.service.ts`                                     | Snapshot chứa ID quyền ở kỳ cũ. Khi gia hạn commit trước, quyền đó đã khép lại và quyền đang dùng có ID mới.                                                                                                                      | Dùng chuỗi `RENEWAL_CARRY` nối ngày của cùng người và kiểm thử hai thứ tự.                                                                                                                                                    |
| GAP-5 | E7, VD-26, `seed-emergency-seat.integration-spec.ts`                                                             | R58/R59 lưu lựa chọn hết năm qua `term_until_year_end`. Ngày kết thúc dự kiến được ghi trên quyền sau khi cấp.                                                                                                                    | Tra request theo khóa fixture, kiểm trạng thái hoàn tất và lựa chọn hết năm, rồi đối chiếu `expected_end_date` trên quyền do request cấp.                                                                                     |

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

- Checkpoint E1 `cb125b4701a5b8a3b822065ff3ebac1ddec74389` có [CI 51065817906 xanh](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51065817906).
- Checkpoint E3–E6 `3257711c9de653e9aa5c82dcf28b6512639b805d` có [CI 51072187147](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51072187147) và [nightly 51072190929](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51072190929). Các lỗi lint và hợp đồng ngày phản hồi được sửa sau checkpoint này.

- Bản sửa `4de5b1eee7dcb8a61a95228c3d0d6712068c3d80` chạy [CI 51076725514](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51076725514) và [nightly 51076734392](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51076734392). HTTP contract, E2E smoke và integration in-band đã xanh lúc ghi nhận.
- Checkpoint `3023977bdc63a76b9d603cb5dd3bab43d6083077` chạy [CI 51079946125](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51079946125) và [nightly 51079955717](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51079955717). Cả hai phát hiện fixture hồ sơ nghỉ việc cần kỳ vọng thêm `EMERGENCY_ACCOUNT_HOLDER`. Hai assertion đã được cập nhật và suite qua trên PostgreSQL 17.
- Nhánh lấy hai commit #303 và #309 từ `dev` bằng cherry-pick. #303 cung cấp phiên bản phụ thuộc mà bản sửa seed #309 sử dụng.
- Checkpoint E7 `6dc3439e88091260afae5af82c89642de63e27d9` chạy [CI 51222459683](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51222459683) và [nightly 51222465127](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51222465127). Kết quả của commit mới nhất có trong [Actions của nhánh](https://github.com/SEP490-FALL2026/BE-dev/actions?query=branch%3Afeat%2Femergency-seat).
- Checkpoint `710e5e1a35be80a6e5aac189fd12b23c06842e2a` chạy [CI 51223472101](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51223472101) và [nightly 51223476837](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51223476837). Lượt seed cục bộ sau checkpoint phát hiện URL trong test VD-26 thiếu tiền tố `/api/v1`. Test qua sau khi sửa trong `b0979d1f6f94d8656bd1d0a836fe702037c4d1bd`.
- Checkpoint `22a16a23e0d86d6f1f486a7317cfa9627f7e3779` chạy [CI 51224997830](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51224997830) và [nightly 51225003295](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51225003295). Nightly vượt giới hạn 300 giây tại VD-26, ca chạy seed đầy đủ hai lượt. Dùng giới hạn 600 giây cho ca này, cùng mức với các ca chạy lại seed hiện có.

## Hồi quy bổ sung

- VD-8, VD-12, VD-16(a), VD-21(c), VD-23(b) qua trên PostgreSQL 17.
- VD-27 qua cả hai thứ tự. Test giữ giao dịch ở khóa kỳ, đợi PostgreSQL xác nhận giao dịch còn lại đang chờ rồi thả khóa. Cả hai giao dịch thành công và kỳ kế có đủ hai quyền.
- VD-14 qua API trả `409 SUBSCRIPTION_RENEWAL.EXCESS_NOT_REVOKED` với ba seat đang dùng, hai seat mua và một seat khẩn cấp. VD-19b phân biệt khoảng mở, khoảng hữu hạn và gói chỉ có khoảng giữ seat.
- VD-36, VD-36b, VD-36d(c–f) và VD-36e qua. VD-36d(f) kiểm quyền đang chờ cùng khoảng khẩn cấp tranh chỗ. VD-36d(e) giữ nguyên hành vi khi ngày bắt đầu quyền đang chờ trùng ngày bắt đầu kỳ kế.
- VD-34d qua 8 lịch PostgreSQL, gồm cả hai thứ tự UUID và hai thứ tự xử lý. Kiểm quyền nguồn, quyền mang sang, khoảng giữ và bút toán `TOP_UP` trên kỳ kế.
- VD-34e qua cả hai thứ tự. Sau commit có hai tác vụ thu hồi và bản quyền mang sang kỳ kế; ca cấp quyền dùng fixture cổng Request có sẵn.
- VD-37/38 qua 6 lịch PostgreSQL. Hồi quy thu hồi điều chuyển qua 8 ca, đóng hồ sơ điều chuyển qua 6 ca, unit liên quan qua 17 ca.
- E7 có 695 unit xanh. Lượt seed có job xen kẽ đã kiểm được 6 quyền cá nhân của Google Workspace, 1 khoảng giữ seat, Canva chưa chọn dòng, R58/R59 hoàn tất và hai quyền hết năm theo ngày nghiệp vụ. Hai ca VD-3 và VD-12 của `seed-rerun` đã qua trên DB sau lượt khôi phục.
- Seed PostgreSQL chế độ chuẩn qua ca khôi phục sau lỗi và chạy tiếp seed sạch. `--continue` trả mã 2, số bản ghi nghiệp vụ giữ nguyên. Có 20 hóa đơn, gồm 9 `CONFIRMED`, 9 `SUBMITTED` và 2 `RETURNED`, cùng 15 lượt ghi đè đối chiếu.
- VD-26 qua trong 203,8 giây trên PostgreSQL 17. API xác nhận Google Workspace có 6 quyền, 1 seat khẩn cấp và 3 seat trống. Canva trả `LINE_NOT_CHOSEN`. R07–R09 chờ kiểm soát ở HCN, R58–R59 hoàn tất, NV-ITOH có vai `MANAGER`. Lượt chạy tiếp trả mã 2 và giữ nguyên số bản ghi đã kiểm. Suite seed theo lịch cũng qua, gồm chạy tiếp qua nửa đêm.
- Hồi quy VD-27b/c/d và VD-37c qua trên PostgreSQL. Các ca VD-20(b/e/f) và VD-21(b/c) kiểm tra quyền cá nhân, nhập thành viên, mất vai và khóa tài khoản.

## Kiểm chứng sau khi gộp dev

- Merge `0c78bce0a077e52aee4147d466ea1915dcd2750d` đưa `origin/dev` tại `f157091a749d4ec68db8e8ade10173777aa3246c` và PR #309 vào lịch sử `feat/emergency-seat`.
- Hai xung đột của fixture ngân sách được giải bằng mức sàn `annualCeiling` 150 triệu của #309 và dự phòng kho 34 triệu theo SPEC E7. Mã ứng dụng, migration và manifest phụ thuộc trước và sau merge giống nhau.
- `seed-rerun.integration-spec.ts` có 797 dòng. Ca đầu vẫn chèn `SeatMonthService`, `InternalRulesService` và `UsageRulesService` trong lượt `apply` đầu tiên. VD-26 tiếp tục ở `seed-emergency-seat.integration-spec.ts`.
- Chạy riêng `seed-rerun` bằng Jest `--runInBand --runTestsByPath` trên PostgreSQL 17: 20/20 ca trong 547,3 giây. Lượt `apply` có job xen kẽ qua, hai lượt chạy tiếp qua, các oracle VD-3, VD-12 và `NO_ASSIGNMENT` đều qua.
- VD-20(a–d, f) qua trong `emergency-seat-not-a-right.integration-spec.ts`. VD-20(e) qua trong suite nhập Members, có một tài khoản thông thường làm đối chứng.
- Ca tranh sức chứa trên dòng đích tính cả quyền đổi gói đang chờ cấp và seat khẩn cấp, rồi từ chối quyền vượt sức chứa. Ca VD-36d(e) xác nhận chỉ quyền E3 chuyển sang kỳ kế khi `N.valid_from` trùng `startDate`.

## Mutation tests và phần chưa kiểm

Các nhóm MUT-1 đến MUT-50 và biến thể bắt buộc đã được kiểm trên bản sao riêng. Mỗi lượt chạy mã gốc trước khi đổi một hành vi. Khi runner trả `SETUP_ERROR` do ngoại lệ trực tiếp, đối chiếu tên ca và lỗi PostgreSQL hoặc lỗi nghiệp vụ trong log.

| Biến thể                                             | Ca phát hiện                                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| MUT-1, MUT-2, MUT-3a, MUT-42 (S1 và S2)              | VD-2(b), VD-18(a), VD-3(b), VD-18(d) và VD-18(c) tương ứng.                              |
| MUT-5, MUT-6, MUT-6b                                 | VD-1(a), VD-19(a) và VD-19(b).                                                           |
| MUT-9, MUT-10, MUT-10b                               | VD-10, VD-11 và ca làm tròn VD-10b.                                                      |
| MUT-11, MUT-12, MUT-12b, MUT-14                      | VD-6(a), VD-13, VD-13b và VD-7.                                                          |
| MUT-16, MUT-17, MUT-18, MUT-19 (hai chiều)           | VD-4(a), VD-4(d), VD-16 và hai ca VD-9(a/b).                                             |
| MUT-20, MUT-21, MUT-24, MUT-27, MUT-29               | VD-25, VD-29, VD-6b, VD-10d và VD-31.                                                    |
| MUT-31, MUT-33, MUT-36, MUT-39                       | VD-34(a), VD-34c, VD-37b và VD-36c.                                                      |
| MUT-44 (dòng kế chưa mở), MUT-49                     | VD-34(i) và VD-22b với vai người giữ.                                                    |
| MUT-3b                                               | VD-3b bị từ chối khi sức chứa đúng bằng số seat cần.                                     |
| MUT-4, MUT-4b                                        | VD-1(b), VD-28(a).                                                                       |
| MUT-7, MUT-8 (hai biến thể)                          | VD-14, VD-19b(a/b).                                                                      |
| MUT-13, MUT-15                                       | VD-16(a) và hợp đồng seat-tháng VD-10.                                                   |
| MUT-22 (writer), MUT-25                              | Ca gia hạn trước VD-27 và API VD-14 không gửi `lines`.                                   |
| MUT-22 (`resolveAndLock`, `reassignResponsible`)     | VD-27b qua PUT hồ sơ. VD-37c đỏ khi truy vấn `FOR KEY SHARE NOWAIT` không lấy được khóa. |
| MUT-23                                               | VD-13b đỏ tại lệnh INSERT với `23P01 workspace_emergency_seats_no_overlap`.              |
| MUT-26, MUT-28, MUT-30                               | VD-28b, VD-30b và hai ca VD-32.                                                          |
| MUT-32, MUT-34                                       | VD-34(b), VD-35(a).                                                                      |
| MUT-35                                               | VD-37 (bàn giao trước), VD-38 (thu hồi trước).                                           |
| MUT-37, MUT-38, MUT-40, MUT-41, MUT-43               | VD-36, VD-36b(a), VD-21(c), VD-21(a), VD-34d(a) cấp quyền trước và UUID kỳ kế nhỏ hơn.   |
| MUT-44 (ba biến thể còn lại), MUT-47, MUT-48, MUT-50 | VD-34(g/k/l), chính sách VD-36d về ngày hết hạn dự kiến, VD-36e, VD-28(b).               |
| MUT-45                                               | VD-35(a/b) phát hiện `E1` vắng trong tập khóa hồi tố.                                    |
| MUT-46                                               | VD-34e phát hiện lỗi khi thu hồi đi trước và cấp quyền khóa theo ngày bắt đầu.           |
