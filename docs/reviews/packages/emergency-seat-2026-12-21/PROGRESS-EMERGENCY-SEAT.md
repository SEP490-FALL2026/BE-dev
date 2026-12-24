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

## R1

- Nhánh `feat/emergency-seat`. Đồng bộ `origin/dev` tại `65630bdf165065ee01f6ea3a0845aa8c45900fe5` qua commit `246fdd9e29888b1d7216bfb43c31fabf14c15a91`. SPEC 0.9.3, PLAN 1.3.
- SHA mã R1 đem kiểm tra `89bfe4d97e1a97297447ae4bc3bbbead4df9d136`, gồm đồ thị module đã sinh lại.
- [CI #51487137967](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51487137967) chạy SHA trước `baef82c1a3c889a1a86eab744f6da0d276c6539b`. Mọi job kiểm tra khác qua. Nhóm tích hợp số 1 có một assertion thiếu `emergencySeats: 0` ở ca thuê bao không có ghế khẩn cấp. Bổ sung đúng trường do SPEC §5.4-A quy định trong commit `89bfe4d97`.
- Đã push SHA mới lên `feat/emergency-seat`. [CI #51515711726](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51515711726) kết thúc `success` sau khoảng 34 phút, gồm nhóm tích hợp số 1 từng lỗi. [Nightly #51520671981](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51520671981) kết thúc `success` sau khoảng 44 phút. Log checkout của cả sáu job nightly xác nhận `inputs.ref` được kiểm đúng SHA mã R1.
- PostgreSQL 17.12 cục bộ. VD-40 và hồi quy lựa chọn gia hạn 11/11, gia hạn sau chuyển workspace và baseline qua HTTP 10/10, các ca cấp quyền và nghỉ việc sau khi bổ sung VD-2(a), VD-23(a), VD-21(a) 14/14. Các suite tranh khóa gia hạn, chuỗi kỳ và cấp quyền, nghỉ việc ở lượt trước qua 31/31. Suite `subscription-renewal-seats-needed.integration-spec.ts` qua 7/7 sau khi bổ sung assertion `emergencySeats: 0`.
- Sau khi tách logic theo gate lint, chạy lại ba suite gia hạn liên quan VD-40 đến VD-42 trên PostgreSQL 17.12, kết quả 47/47. Lint các tệp chỉnh sửa, TypeScript và `pnpm arch:capabilities` qua.
- Các bước của `pnpm check` đã được xác minh trên Node 22. Lượt đầy đủ qua 13.004 unit test, 376 ca gate và kiểm tra phụ thuộc rồi dừng ở `arch:docs:check` vì đồ thị chưa cập nhật. Sau khi sinh lại đồ thị, `arch:docs:check`, `test:scripts`, `test:discovery` và `build` đều qua. `test:scripts` có 333 ca qua và 2 ca tự bỏ qua trên Windows do liên quan symlink và quyền POSIX.
- `pnpm test:http --maxWorkers=3` trên Node 22 qua 147/147 suite và 3.008/3.008 ca. Lượt Node 24 trước đó có hai ca lỗi ở suite tiến trình xuất OpenAPI, suite này qua đủ 4 ca trên Node 22. `pnpm openapi:export` trên Node 22 sinh tệp khớp từng byte với `openapi.json` đã commit.
- Rà soát độc lập phát hiện hai lỗi ở luồng ghi gia hạn và một mô tả OpenAPI cũ. Các ca tái hiện cho luồng hủy có yêu cầu mở và cho lựa chọn tăng/giảm khi mọi dòng bằng 0 đã đỏ trước và xanh sau bản sửa.
- Hai suite unit đối chứng cho MUT-64 và MUT-67 qua 15/15. Ca mới tái hiện việc đọc lại kỳ kế trong giao dịch và xác nhận chi phí tháng vẫn có dòng khi chỉ có ghế khẩn cấp.

### Ca theo ví dụ nghiệp vụ

Bảng ghi tên ca trong mã kiểm thử. Dấu `%s` biểu thị tham số của Jest `it.each`. Ca E7 VD-26 dùng kết quả kiểm chứng ở phần E7.

| Ví dụ | Ca kiểm thử |
| --- | --- |
| VD-1 | [VD-1(a) subtracts the emergency seat from the HTTP seat usage and the line view](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L28)<br>[VD-1(b,c) subtracts the emergency seat from the free pool and reports occupied seats](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L50)<br>[VD-1 opens a seat on the selected line](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L88) |
| VD-1b | [VD-8 and VD-1b select the line after PUT, retain the seat on later PUTs, and release it on omission](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L222)<br>[VD-1b opens a seat on the selected line](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L88) |
| VD-2 | [VD-2(b) rejects a SQL assignment once an emergency seat fills the line](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L25)<br>[VD-2(a) refuses an HTTP grant when the one remaining seat is reserved](../../../../test/integration/licensing/emergency-seat-grant-lock.integration-spec.ts#L136) |
| VD-3 | [VD-3(b) rejects an interval on a full line](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L35)<br>[VD-3 refuses when any day would exceed capacity](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L103) |
| VD-3b | [VD-3b permits an emergency seat when the line has exactly one seat left](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L43) |
| VD-4 | [VD-4(d) rejects a K4 line even when the repository returns it](../../../../src/modules/catalog/workspace/emergency-seat/emergency-seat-writer.service.spec.ts#L43)<br>[VD-4(a) refuses a line from another workspace at the workspace API](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L66)<br>[VD-4(%s) rejects an invalid line selection](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L77) |
| VD-4b | [VD-4b rejects a K4 line independently of the existing line guard](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L47) |
| VD-4c | [VD-4c rejects a workspace different from the selected line workspace](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L70) |
| VD-5 | [VD-5 replaces the chosen line and leaves an empty interval on the old line](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L127) |
| VD-6 | [VD-6(%s) ends the reservation on the business date](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L164) |
| VD-6b | [VD-6b preserves the original end reason and timestamp when switching off](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L191) |
| VD-7 | [VD-7 keeps the reservation when only the account identity changes](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L179) |
| VD-8 | [VD-8 and VD-1b select the line after PUT, retain the seat on later PUTs, and release it on omission](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L222) |
| VD-9 | [VD-9(%s) checks the final workspace flag at commit](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L79) |
| VD-10 | [VD-10 reserves 22 seat-days and moves their cost from idle seats to emergency seats](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.spec.ts#L14)<br>[VD-10 and VD-10d preserve both the monthly and annual unallocated cost](../../../../test/integration/budgets/emergency-seat-cost.integration-spec.ts#L13) |
| VD-10b | [VD-10b preserves total idle and emergency cost across rounding](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.spec.ts#L23) |
| VD-10c | [VD-10c uses the month snapshot when the current unit price differs](../../../../src/modules/budgets/shared-pool-line/line-month-price.policy.spec.ts#L6) |
| VD-11 | [VD-11 counts the start day and excludes the end day](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.spec.ts#L45) |
| VD-12 | [VD-12 releases the seat immediately when it is selected and switched off the same day](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L265) |
| VD-13 | [VD-13 carries the seat within the same transaction](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L318) |
| VD-13b | [VD-13b preserves the end of a finite interval when recording a retroactive renewal](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L332) |
| VD-14 | [VD-14 reports emergency occupancy when recording a smaller next period without line inputs](../../../../test/integration/licensing/emergency-seat-renewal-http.integration-spec.ts#L216)<br>[VD-14 rejects insufficient capacity and rolls back every next-period row](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L350) |
| VD-14b | [VD-14b refuses a line proposal that counts only the personal rights](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L143) |
| VD-15 | [VD-15 ends the reservation if no matching line is created](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L421) |
| VD-15b | [VD-15b ends an open reservation without checking capacity or carrying to a DRAFT period](../../../../src/modules/catalog/workspace/emergency-seat/emergency-seat-renewal.service.spec.ts#L3) |
| VD-15c | [VD-15c carries an emergency seat onto the implicitly created destination line](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L368) |
| VD-15d | [VD-15d ends the reservation if no matching line is created](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L421) |
| VD-15e | [VD-15e runs the actual renewal expiry job and updates the reservation](../../../../test/integration/licensing/emergency-seat-renewal-http.integration-spec.ts#L163) |
| VD-16 | [VD-16 ends the reservation at the day after the effective close and sends one notice](../../../../test/integration/catalog/emergency-seat-close.integration-spec.ts#L17)<br>[VD-40(a) and VD-16(a) allow one-step cancellation when only the emergency seat remains](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L71)<br>[VD-16(b) without a responsible IT Admin](../../../../test/integration/licensing/emergency-seat-renewal-http.integration-spec.ts#L161)<br>[VD-16(a) records a decided cancellation while only the emergency account holds a seat](../../../../test/integration/licensing/subscription-renewal-legacy-outcome.integration-spec.ts#L172)<br>[VD-16 runs the actual renewal expiry job and updates the reservation](../../../../test/integration/licensing/emergency-seat-renewal-http.integration-spec.ts#L163) |
| VD-17 | [VD-17 ends the seat on the move date and flags the original workspace](../../../../test/integration/catalog/emergency-seat-close.integration-spec.ts#L43) |
| VD-18 | [VD-18(%s) refuses a ledger reduction below occupancy including emergency seats](../../../../test/integration/catalog/emergency-seat-db-capacity.integration-spec.ts#L34)<br>[VD-18(b) accepts a reduction that still leaves room for the emergency seat](../../../../test/integration/catalog/emergency-seat-db-capacity.integration-spec.ts#L45)<br>[VD-18(d) tests the start of a future emergency seat inside an assignment interval](../../../../test/integration/catalog/emergency-seat-db-capacity.integration-spec.ts#L52) |
| VD-19 | [VD-19(%s) distinguishes a reservation today from one starting tomorrow](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L66) |
| VD-19b | [VD-19b(%s) counts only open emergency intervals for the next period](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L92) |
| VD-20 | [VD-20(a) lets the emergency holder submit a personal request for the plan](../../../../test/integration/licensing/emergency-seat-not-a-right.integration-spec.ts#L28)<br>[VD-20(b) excludes the reservation from the holder’s software rights](../../../../test/integration/licensing/emergency-seat-not-a-right.integration-spec.ts#L33)<br>[VD-20(c) excludes the reservation from the departing holder’s revocation list](../../../../test/integration/licensing/emergency-seat-not-a-right.integration-spec.ts#L40)<br>[VD-20(d) recommends the departed employee’s personal right for review](../../../../test/integration/licensing/emergency-seat-not-a-right.integration-spec.ts#L47)<br>[VD-20(f) refuses renewal and return requests for a reservation ID](../../../../test/integration/licensing/emergency-seat-not-a-right.integration-spec.ts#L67) |
| VD-21 | [VD-21(%s) flags an emergency holder who can no longer act as IT Admin](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L189)<br>[VD-21(a2) refreshes the holder role after reassignment and a last-day change](../../../../test/integration/personnel/emergency-seat-offboarding.integration-spec.ts#L44)<br>[VD-21(a) and VD-21(a3) notify and retain the emergency-holder role at departure with normal priority](../../../../test/integration/personnel/emergency-seat-offboarding.integration-spec.ts#L68) |
| VD-22 | [VD-22 migration preserves the existing flag without backfilling an interval](../../../../test/integration/catalog/emergency-seat-db-capacity.integration-spec.ts#L129)<br>[VD-22 reads the pre-existing flag as a missing line and keeps ordinary availability](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L302) |
| VD-22b | [VD-22b(a,c) returns zero before the table and enum value exist](../../../../test/integration/installation/recovery-target-facts.integration-spec.ts#L213)<br>[VD-22b(a) detects an emergency seat interval and compares the image label](../../../../test/integration/installation/recovery-target-facts.integration-spec.ts#L225)<br>[VD-22b(b) detects the offboarding flag independently of emergency seat intervals](../../../../test/integration/installation/recovery-target-facts.integration-spec.ts#L243) |
| VD-23 | [VD-23(b) serializes selection and a reduction of the last available seat](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L283)<br>[VD-23(a) lets only one writer take the last seat with %s first](../../../../test/integration/licensing/emergency-seat-grant-lock.integration-spec.ts#L148) |
| VD-24 | [VD-24 only permits shortening and idempotent updates](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L105) |
| VD-25 | [VD-25 reports the existing baseline seat limit before confirming a new row](../../../../test/integration/data-import/emergency-seat-baseline.integration-spec.ts#L12) |
| VD-26 | [reserves one seat on Google Workspace, records an unselected Canva account and adds nothing on continue](../../../../test/integration/installation/seed-emergency-seat.integration-spec.ts#L88) |
| VD-27 | [VD-27 edits the reservation while recording the next period, with renewal/workspace first](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L180) |
| VD-28 | [VD-28(a) computes peak occupancy on the same day](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L77)<br>[VD-28(b) includes a line whose only occupancy is the emergency seat](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L108) |
| VD-28b | [VD-28b refuses from the shared capacity check before issuing an insert](../../../../src/modules/catalog/workspace/emergency-seat/emergency-seat-writer.service.spec.ts#L50)<br>[VD-28b refuses when any day would exceed capacity](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L103) |
| VD-29 | [VD-29 removes the emergency seat days of the same line from missed adjustment cost](../../../../src/modules/licensing/subscription-renewal/kpi/kpi-missed-adjustment.service.spec.ts#L88) |
| VD-10d | [VD-10d leaves emergency cost unknown when price is absent](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.spec.ts#L39)<br>[VD-10d and VD-46(b) retain unknown emergency cost when one line has unknown capacity](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.spec.ts#L50)<br>[VD-10 and VD-10d preserve both the monthly and annual unallocated cost](../../../../test/integration/budgets/emergency-seat-cost.integration-spec.ts#L13) |
| VD-27b | [VD-27b edits the reservation while recording the next period, with renewal/workspace first](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L180) |
| VD-27c | [VD-27c ends an interval inserted before a concurrent subscription move](../../../../test/integration/catalog/emergency-seat-close.integration-spec.ts#L103)<br>[VD-27c rejects an interval belonging to the previous workspace after a concurrent move](../../../../test/integration/catalog/emergency-seat-close.integration-spec.ts#L136) |
| VD-27d | [VD-27d edits the reservation while recording the next period, with renewal/workspace first](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L180) |
| VD-30 | [VD-30 serializes both writers when %s goes first](../../../../test/integration/catalog/emergency-seat-db-capacity.integration-spec.ts#L65) |
| VD-30b | [VD-30b takes the line lock before reporting a workspace mismatch](../../../../test/integration/catalog/emergency-seat-db-capacity.integration-spec.ts#L106) |
| VD-31 | [VD-31 enforces READ COMMITTED](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L129) |
| VD-32 | [VD-32(%s) applies the fallback before ledger opening](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L146) |
| VD-33 | [VD-33(b) maps exactly the emergency interval exclusion constraint](../../../../src/modules/catalog/workspace/emergency-seat/emergency-seat-writer.service.spec.ts#L57)<br>[VD-33(a) reports the overlap constraint before capacity](../../../../test/integration/catalog/emergency-seat-db.integration-spec.ts#L154) |
| VD-34 | [VD-34(a) reserves the current and recorded next line](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L90)<br>[VD-34(b) refuses both intervals if the next line is full](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L100)<br>[VD-34(c) ends the reservation at a successor without a matching plan](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L109)<br>[VD-34(e) reserves three contiguous segments through two recorded successors](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L136)<br>[VD-34(d) closes the reservation at the last serving day without a successor](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L179)<br>[VD-34(k) uses the renewal boundary across a gap between periods](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L210)<br>[VD-34(k) choosing first gives the same continuous segments when a later renewal fills the boundary](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L224)<br>[VD-34(h) keeps a gap when the line closes before the successor starts](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L254)<br>[VD-34(g) stops the reservation when the next period belongs to another workspace](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L263)<br>[VD-34(l) refuses the old line once the successor starts on %s](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L280)<br>[VD-34(i) does not carry to a next line that has not opened at the next period start](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L290) |
| VD-34b | [VD-34b ends both segments when another serving line is selected](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L299) |
| VD-34c | [VD-34c retries when a successor appears between reading and locking the chain](../../../../test/integration/catalog/emergency-seat-chain.integration-spec.ts#L159) |
| VD-34d | [VD-34d(%s) serializes %s first with the successor sorting first by id set to %s](../../../../test/integration/licensing/emergency-seat-grant-lock.integration-spec.ts#L196)<br>[VD-34d retries the grant when a successor is recorded between probing and locking the source period](../../../../test/integration/licensing/emergency-seat-grant-lock.integration-spec.ts#L288)<br>[VD-34d reads the successor again after locking the source period](../../../../src/modules/licensing/assignment/assignment-tx.spec.ts#L65) |
| VD-34e | [VD-34e commits both operations with %s first](../../../../test/integration/licensing/emergency-seat-revocation-race.integration-spec.ts#L131) |
| VD-35 | [VD-35(%s) checks the combined peak of rights and emergency seats on the same day](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L388) |
| VD-36 | [VD-36 splits the two rights on the period start and the actual switch date](../../../../test/integration/licensing/in-place-switch-retro-renewal.integration-spec.ts#L108) |
| VD-36b | [VD-36b(%s) compares peak occupancy on the destination line](../../../../test/integration/licensing/in-place-switch-retro-renewal.integration-spec.ts#L125) |
| VD-36c | [VD-36c carries an ordinary assignment from period start even if it was granted afterward](../../../../src/modules/licensing/assignment/assignment.policy.spec.ts#L225) |
| VD-36d | [VD-36d compares the expected end with the actual carry date of an in-place switch](../../../../src/modules/licensing/assignment/assignment.policy.spec.ts#L237)<br>[VD-36d(f) counts a pending in-place switch and the emergency seat on the destination line](../../../../test/integration/licensing/emergency-seat-occupancy.integration-spec.ts#L120)<br>[VD-36d(%s) handles an in-place change that is still waiting for grant](../../../../test/integration/licensing/in-place-switch-retro-renewal.integration-spec.ts#L168) |
| VD-36e | [VD-36e keeps the two seat days from the actual grant to the next period](../../../../test/integration/licensing/in-place-switch-retro-renewal.integration-spec.ts#L144) |
| VD-39 | [VD-39 returns all five workspace flags and applies both new filters before pagination](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L310) |
| VD-37 | [VD-37 retries the %s after the responsible employee changes between reads](../../../../test/integration/licensing/emergency-seat-renewal-lock-retry.integration-spec.ts#L48)<br>[VD-37 job rechecks the period when another write will %s before the lock](../../../../test/integration/licensing/emergency-seat-renewal-lock-retry.integration-spec.ts#L104)<br>[VD-37 automatic renewal and handover, %s first](../../../../test/integration/licensing/emergency-seat-renewal-people.integration-spec.ts#L173)<br>[VD-37 manual renewal and handover, %s first](../../../../test/integration/licensing/emergency-seat-renewal-people.integration-spec.ts#L195)<br>[VD-37 retries the one-step record/automatic renewal after the responsible employee changes between reads](../../../../test/integration/licensing/emergency-seat-renewal-lock-retry.integration-spec.ts#L48)<br>[VD-37 job rechecks the period when another write will disable auto-renewal/enable auto-renewal/postpone renewal before the lock](../../../../test/integration/licensing/emergency-seat-renewal-lock-retry.integration-spec.ts#L104) |
| VD-37b | [VD-37b retries the transaction when the locked period has a different owner and uses the retroactive cutoff](../../../../src/modules/licensing/subscription-renewal/people-lock/renewal-people-lock.service.spec.ts#L35)<br>[VD-37b refuses the period when the locked owner differs in all four attempts](../../../../src/modules/licensing/subscription-renewal/people-lock/renewal-people-lock.service.spec.ts#L59) |
| VD-37c | [VD-37c allows key-share lock while the workspace is reassigned in another transaction](../../../../test/integration/licensing/emergency-seat-renewal.integration-spec.ts#L303) |
| VD-38 | [VD-38 transfer revocation and renewal, %s first](../../../../test/integration/licensing/emergency-seat-renewal-people.integration-spec.ts#L215) |
| VD-40 | [VD-40(h–j) validates a zero quantity against both locked and live need](../../../../src/modules/licensing/subscription-renewal/lines/subscription-renewal-lines.policy.spec.ts#L293)<br>[VD-40(a) and VD-16(a) allow one-step cancellation when only the emergency seat remains](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L71)<br>[VD-40(b) can renew one seat solely for the emergency account](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L82)<br>[VD-40(f) refuses cancellation while a personal right remains](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L96)<br>[VD-40(c, d, e, g) validates and records the emergency line quantity](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L173) |
| VD-41 | [VD-41(a, h, l) resumes the seat from the start of the new period](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L113)<br>[VD-41(b1–b4) does not restore a released seat](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L140)<br>[VD-41(f) refuses a renewal below resumed occupancy before touching the database trigger](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L155)<br>[VD-41(g) reads the resumable seat until the account releases it](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L170)<br>[VD-41(c, d) treats a newer selection as the release of the old seat](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L192)<br>[VD-41(e, n) excludes history outside the expiry and workspace conditions](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L228)<br>[VD-41(m) includes the expired reservation in the monthly renewal target](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L246)<br>[VD-41(o) retains the release mark when an expired subscription moves away and back](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L255)<br>[VD-41(p) disregards an older empty interval even if its business date is later](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L269)<br>[VD-41(q) leaves a dropped, resumable interval out of the old period need after recording](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L288) |
| VD-41b | [VD-41b(i–v) serializes the source period with renewal/competing operation first](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L398) |
| VD-42 | [VD-42 records a late renewal after a workspace move through %s with %i seats](../../../../test/integration/licensing/emergency-seat-renewal-http.integration-spec.ts#L55)<br>[VD-42(c) trims the old workspace interval silently when the legacy renewal drops its line](../../../../test/integration/licensing/emergency-seat-renewal-http.integration-spec.ts#L117) |
| VD-43 | [VD-43(a–d) reads the state of the right across its renewal chain](../../../../test/integration/licensing/emergency-seat-renewal-people.integration-spec.ts#L277)<br>[VD-43(e) neither shows nor revokes a new Request right as a renewal of a snapshot right](../../../../test/integration/licensing/emergency-seat-renewal-people.integration-spec.ts#L339) |
| VD-44 | [VD-44(a) exposes reserve and emergency occupancy to %s](../../../../test/http/budgets/budget-baseline-basis.http-spec.ts#L53)<br>[VD-44(a) reports emergency occupancy and keeps the same finance reserve through the baseline API](../../../../test/integration/budgets/emergency-seat-budget-baseline.integration-spec.ts#L12) |
| VD-45 | [VD-45 keeps the same open interval when an overdue line is selected again](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L113) |
| VD-46 | [VD-10d and VD-46(b) retain unknown emergency cost when one line has unknown capacity](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-cost.policy.spec.ts#L50)<br>[VD-46(e) maps the database capacity constraint from an interval insert](../../../../src/modules/catalog/workspace/emergency-seat/emergency-seat-writer.service.spec.ts#L65)<br>[VD-46(d) stops occupiedThrough at the last day before an interval gap](../../../../src/modules/catalog/workspace/emergency-seat/workspace-emergency-seat.service.spec.ts#L3)<br>[VD-46(a) includes a subscription with only emergency occupancy in monthly costs](../../../../test/integration/budgets/emergency-seat-cost.integration-spec.ts#L54)<br>[VD-46(f) records the previous and new emergency lines in the workspace audit](../../../../test/integration/catalog/emergency-seat-writer.integration-spec.ts#L142)<br>[VD-46(c) imports the last free seat of the target plan while another plan has an emergency seat](../../../../test/integration/data-import/emergency-seat-baseline.integration-spec.ts#L36)<br>[VD-46(a) includes a subscription whose only activity is an emergency seat](../../../../src/modules/budgets/shared-pool-line/shared-pool-line-facts-ledger.service.spec.ts#L113) |

### Đột biến

48 biến thể có ca đối chứng xanh và thất bại ở assertion nghiệp vụ khi áp đột biến. Bảng gồm MUT-51 đến MUT-67 và các MUT cũ được yêu cầu chạy lại. Với biến thể `67-only`, ca tích hợp trả mảng rỗng đúng như dự kiến khi áp đột biến, nhưng Jest gặp `BigInt` khi ghi báo cáo JSON. Ca unit cùng VD-46(a) cho kết quả phân loại trong bảng.

| Mã | Ví dụ đối chiếu | Kết quả R1 |
| --- | --- | --- |
| MUT-51 | VD-40(a) | 51: Đỏ đúng ca ở `VD-40(a) and VD-16(a) allow one-step cancellation when only the emergency seat remains` |
| MUT-52 | VD-40(h), (j) / VD-40(i) | 52-live: Đỏ đúng ca ở `VD-40(h) validates a zero quantity against both locked and live need`<br>52-locked: Đỏ đúng ca ở `VD-40(i) validates a zero quantity against both locked and live need`<br>52-other: Đỏ đúng ca ở `VD-40(h) validates a zero quantity against both locked and live need` |
| MUT-53 | VD-40(g) | 53: Đỏ đúng ca ở `VD-40(g) validates and records the emergency line quantity` |
| MUT-54 | VD-41(n) / (e) / (b4) / (c), (d) / (b2), (b3); bỏ so `created_at`: (p); `changeIn` không ghi dấu: (o); T6 không xét kỳ kế: (q) | 54-1: Đỏ đúng ca ở `VD-41(n) excludes history outside the expiry and workspace conditions`<br>54-2: Đỏ đúng ca ở `VD-41(e) excludes history outside the expiry and workspace conditions`<br>54-3: Đỏ đúng ca ở `VD-41(b4) does not restore a released seat`<br>54-4: Đỏ đúng ca ở `VD-41(c) treats a newer selection as the release of the old seat, VD-41(d) treats a newer selection as the release of the old seat`<br>54-created: Đỏ đúng ca ở `VD-41(p) disregards an older empty interval even if its business date is later`<br>54-mark: Đỏ đúng ca ở `VD-41(b2) does not restore a released seat, VD-41(b3) does not restore a released seat`<br>54-move: Đỏ đúng ca ở `VD-41(o) retains the release mark when an expired subscription moves away and back`<br>54-successor: Đỏ đúng ca ở `VD-41(q) leaves a dropped, resumable interval out of the old period need after recording` |
| MUT-55 | VD-41(g), (m) | 55: Đỏ đúng ca ở `VD-41(g) reads the resumable seat until the account releases it, VD-41(m) includes the expired reservation in the monthly renewal target` |
| MUT-56 | VD-41(f): nhận `23514` từ trigger thay 409 | 56: Đỏ đúng ca ở `VD-41(f) refuses a renewal below resumed occupancy before touching the database trigger` |
| MUT-57 | VD-41b(i) chiều PATCH trước | 57: Đỏ đúng ca ở `VD-41b(i) serializes the source period with competing operation first` |
| MUT-58 | VD-42(a) / VD-42(b); khi tách sau nhánh bỏ dòng: VD-42(c) | 58-drop: Đỏ đúng ca ở `VD-42(c) trims the old workspace interval silently when the legacy renewal drops its line`<br>58-fits: Đỏ đúng ca ở `VD-42 records a late renewal after a workspace move through one-step with 2 seats, VD-42 records a late renewal after a workspace move through legacy outcome with 2 seats`<br>58-insert: Đỏ đúng ca ở `VD-42 records a late renewal after a workspace move through one-step with 3 seats, VD-42 records a late renewal after a workspace move through legacy outcome with 3 seats` |
| MUT-59 | VD-43(a), (b) | 59: Đỏ đúng ca ở `VD-43(a) reads the state of the right across its renewal chain, VD-43(b) reads the state of the right across its renewal chain` |
| MUT-60 | VD-43(e) | 60: Đỏ đúng ca ở `VD-43(e) neither shows nor revokes a new Request right as a renewal of a snapshot right` |
| MUT-61 | VD-44(a) | 61-cost: Đỏ đúng ca ở `VD-44(a) splits emergency occupancy from idle while keeping the annual reserve`<br>61-idle: Đỏ đúng ca ở `VD-44(a) splits emergency occupancy from idle while keeping the annual reserve`<br>61-row: Đỏ đúng ca ở `VD-44(a) splits emergency occupancy from idle while keeping the annual reserve` |
| MUT-62 | VD-45 | 62: Đỏ đúng ca ở `VD-45 keeps the same open interval when an overdue line is selected again` |
| MUT-63 | VD-37: chặn ngay sau khi lấy tập người, đổi người phụ trách rồi thả; kiểm lượt hai chạy lại và tập người đã khóa có người mới, ở **từng** service. Ca dời ngày: đổi ngày gia hạn sang tương lai giữa hai lần đọc ⟹ job không ghi gì | 63-auto: Đỏ đúng ca ở `VD-37 retries the automatic renewal after the responsible employee changes between reads`<br>63-date: Đỏ đúng ca ở `VD-37 job rechecks the period when another write will postpone renewal before the lock`<br>63-record: Đỏ đúng ca ở `VD-37 retries the one-step record after the responsible employee changes between reads` |
| MUT-64 | VD-34d, biến thể **chưa** có kỳ kế lúc bắt đầu, kỳ kế được ghi giữa lần đọc và câu khóa; kiểm rollback, chạy lại, lượt hai khóa cả `S`, `S'` | 64-read: Đỏ đúng ca ở `VD-34d retries the grant when a successor is recorded between probing and locking the source period`<br>64-retry: Đỏ đúng ca ở `VD-34d retries the grant when a successor is recorded between probing and locking the source period` |
| MUT-65 | VD-38: còn bản mang sang chưa thu hồi ⟹ điều chuyển chưa đóng | 65: Đỏ đúng ca ở `VD-38 transfer revocation and renewal, renewal first` |
| MUT-66 | VD-13: đếm thông báo `WORKSPACE_EMERGENCY_SEAT_ENDED` bằng 0 | 66: Đỏ đúng ca ở `VD-13 carries the seat within the same transaction` |
| MUT-67 | VD-46 (a) / (b) / (c) / (d) / (e) / (f) | 67-audit: Đỏ đúng ca ở `VD-46(f) records the previous and new emergency lines in the workspace audit`<br>67-capacity: Đỏ đúng ca ở `VD-46(e) maps the database capacity constraint from an interval insert`<br>67-import: Đỏ đúng ca ở `VD-46(c) imports the last free seat of the target plan while another plan has an emergency seat`<br>67-null: Đỏ đúng ca ở `VD-10d and VD-46(b) retain unknown emergency cost when one line has unknown capacity`<br>67-only: Đỏ đúng ca ở `VD-46(a) includes a subscription whose only activity is an emergency seat`<br>67-through: Đỏ đúng ca ở `VD-46(d) stops occupiedThrough at the last day before an interval gap` |
| MUT-7 | VD-14 (assert 409 + `details.emergencySeats`) | 7: Đỏ đúng ca ở `VD-14 reports emergency occupancy when recording a smaller next period without line inputs` |
| MUT-8 | VD-19b(a) / VD-19b(b) | 8-finite: Đỏ đúng ca ở `VD-19b(b) counts only open emergency intervals for the next period`<br>8-omit: Đỏ đúng ca ở `VD-19b(a) counts only open emergency intervals for the next period` |
| MUT-12 | VD-13 | 12: Đỏ đúng ca ở `VD-13 carries the seat within the same transaction` |
| MUT-13 | VD-16(a) | 13: Đỏ đúng ca ở `VD-16(a) records a decided cancellation while only the emergency account holds a seat` |
| MUT-17 | VD-4(d) (như trên) | 17: Đỏ đúng ca ở `VD-4(d) rejects a K4 line even when the repository returns it` |
| MUT-18 | VD-16(b) | 18: Đỏ đúng ca ở `VD-16(b) runs the actual renewal expiry job and updates the reservation` |
| MUT-24 | VD-6b | 24: Đỏ đúng ca ở `VD-6b preserves the original end reason and timestamp when switching off` |
| MUT-35 | VD-37, VD-38 | 35: Đỏ đúng ca ở `VD-37 retries the one-step record after the responsible employee changes between reads` |
| MUT-36 | VD-37b | 36: Đỏ đúng ca ở `VD-37b retries the transaction when the locked period has a different owner and uses the retroactive cutoff` |

### GAP

| Mã | Mục và tệp | Việc thấy | Xử lý |
| --- | --- | --- | --- |
| GAP-1 | §2.2, hàm kiểm sức chứa | Cần xét ngày mở sổ. | Duyệt và đã đưa vào SPEC 0.9.3. |
| GAP-2 | §4 T3, luồng nhập baseline | Cần xét khoảng mở trong tương lai. | Duyệt theo xử lý ở lượt trước. |
| GAP-3 | §3.2 L1/L4, workspace và provisioning | Vị trí khóa thực tế ở các facade và writer theo luồng. | Duyệt theo xử lý ở lượt trước. |
| GAP-4 | §5.4-D, `transfer-old-rights.service.ts` | Chi tiết điều chuyển cần đọc chuỗi quyền như job thu hồi và đóng hồ sơ. | Đã áp dụng cho chi tiết. VD-43(a–e) qua trên PostgreSQL 17. |
| GAP-5 | §8, VD-26 | Cần đối chiếu lựa chọn hết năm trên request và quyền sinh ra. | Duyệt theo kết quả của E7. |
| GAP-6 | §9, VD-41(q), `emergency-seat-late-renewal.integration-spec.ts` | Mô tả chung của VD-41 dùng header một bước. Ca (q) cần gửi dòng số lượng 0, dạng header chỉ nhận tổng số seat. | Dựng hồ sơ DECIDED và dùng API kết quả với hai dòng, rồi kiểm trực tiếp T6 trước và sau khi ghi. Giữ nguyên hợp đồng ghi một bước sau hạn. |
| GAP-7 | §5.4-A, `renewal-record.service.ts` và `emergency-seat-cancel.integration-spec.ts` | Luồng header sau hạn từng chỉ kiểm sàn tại hạn; ca sàn bằng 0 với yêu cầu còn mở trả 201 dù phản hồi đọc có `canCancel = false`. Tên test `VD-40 checks open requests after the annual deadline when the seat floor allows cancellation`. | Giữ kiểm sàn và thứ tự trả lỗi, sau đó áp cùng điều kiện hủy với luồng khai từng dòng. Kỳ vọng 409 `CANCEL_NOT_ALLOWED`. |
| GAP-8 | §5.4-A, `renewal-record.service.ts` và `emergency-seat-cancel.integration-spec.ts` | Lựa chọn tăng hoặc giảm đi kèm mọi số lượng dòng bằng 0 tạo quyết định có số lượng `null`. Tên test `VD-40 rejects REDUCE/INCREASE when every proposed line quantity is zero`. | Kiểm lựa chọn hủy khớp tổng số bằng 0 trước khi lưu, dùng mã 422 `QUANTITY_INVALID` hiện có. |
| GAP-9 | §5.4-A, `subscription-renewal-seats-needed.integration-spec.ts` | Ca tích hợp cũ so sánh toàn bộ kết quả nhưng thiếu trường `emergencySeats`, dù SPEC quy định số nguyên từ 0 trở lên. | Bổ sung `emergencySeats: 0` cho fixture không có ghế khẩn cấp. Giữ kiểm tra bằng nhau trên toàn bộ kết quả và các trị số hiện có. |

### Phần chưa làm

R1a–R1f và các lượt CI, nightly đã hoàn tất. Đối chiếu với commit đồng bộ `origin/dev` cho thấy diff thư mục migration rỗng. VD-26 dùng kết quả E7 đã được ghi ở trên.

## R2 — SPEC 0.9.4

- Gộp `origin/dev` tại `f78db6925` vào `feat/emergency-seat` bằng commit `b9fd03251`. SHA mã R2 là `38faa5dc64cb8504f98e4a37a05872e4df5d6d53`.
- R2a `d1e17831f`, R2b `949eee6e0`, R2c `e0b79956b`, R2d `aba9b1239`. Commit `38faa5dc6` chỉnh kiểu dữ liệu của assertion VD-47 và dùng lại fixture baseline để giữ unit spec dưới 400 dòng.
- Hai lượt tái hiện chạy sau merge với mã thực thi trùng `89bfe4d97` ở phần liên quan. VD-47(a,b) nhận `HELD`. VD-48(a,e) nhận 422 và VD-48(d) lưu 1 / 1. Các ca này qua sau khi sửa.
- PostgreSQL 17.12 cục bộ. R2a qua 29 ca tích hợp. R2b qua 38 ca tích hợp và 41 ca unit. R2c qua 28 ca tích hợp và 17 ca unit. R2d qua 65 ca tích hợp, 5 ca unit và `pnpm typecheck`. Bốn suite HTTP liên quan qua 128 ca.
- `pnpm check` trên Node 22 qua 13.005 ca unit, 376 ca gate và 333 ca script, với 2 ca script được runner đánh dấu skip. Kiểm tra kiến trúc, khám phá test và build đều qua. OpenAPI xuất bằng Node 22 trùng từng byte với tệp trong nhánh.
- Đã push SHA mã. [CI #51599278707](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51599278707) qua 8/8 job kiểm tra sau khoảng 34 phút. `headSha` trùng SHA mã.
- [Nightly #51605060712](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/51605060712) qua 6/6 job sau khoảng 42 phút. Log checkout của cả sáu job xác nhận đúng SHA mã từ `inputs.ref`.

### Ví dụ nghiệp vụ

| VD | Test |
| --- | --- |
| VD-47(a), (b), (c) | `VD-47(a) reads a completed revocation in the transfer snapshot`<br>`VD-47(b) reads a completed revocation in the transfer snapshot`<br>`VD-47(c) reads a completed revocation in the transfer snapshot`<br>[Suite điều chuyển và gia hạn](../../../../test/integration/licensing/emergency-seat-renewal-people.integration-spec.ts#L402) |
| VD-47(d) | `VD-47(d) selects the open revocation of the latest renewal link` trong cùng suite |
| VD-48(a), (c), (d) | `VD-48(a) records zero quantities for cancellation`<br>`VD-48(c) records zero quantities for cancellation`<br>`VD-48(d) records zero quantities for cancellation`<br>[Suite hủy thuê bao](../../../../test/integration/licensing/emergency-seat-cancel.integration-spec.ts#L251) |
| VD-48(b) | `VD-48(b) refuses dropping only the line whose need is locked` trong cùng suite |
| VD-48(e) | `VD-48(e) refuses whole-subscription cancellation while a request is open` trong cùng suite |
| VD-49 | [VD-49 keeps the release when turning off a seat waits for period expiry](../../../../test/integration/licensing/emergency-seat-late-renewal.integration-spec.ts#L395) |
| VD-50 | [VD-50 excludes emergency seats on a period with a recorded successor from the total](../../../../src/modules/budgets/cycle/baseline.service.spec.ts#L255) |

### Kiểm đột biến

Đối chứng chạy xanh trên mã R2. Mỗi biến thể chạy trong bản sao tạm với PostgreSQL 17.12.

| MUT | Ca thất bại khi áp đột biến |
| --- | --- |
| MUT-51 | VD-40(a) |
| MUT-52 | VD-40(h) với biến thể lấy nhu cầu khác từ `need` đã khóa hoặc bỏ điều kiện nhu cầu khác. VD-40(i) với biến thể bỏ điều kiện `need` ≤ số khoảng |
| MUT-53 | VD-40(g) |
| MUT-57 | VD-41b(i), PATCH chạy trước. Test phát hiện thiếu lượt chờ khóa kỳ |
| MUT-59 | VD-43(a), (b) |
| MUT-60 | VD-43(e) |
| MUT-68 | VD-47(a), (b) khi bỏ tác vụ hoàn tất. VD-47(d) khi đảo thứ tự chọn mắt xích |
| MUT-69 | VD-48(a) khi giữ điều kiện `need` đã khóa. VD-48(b) khi mở rộng ngoại lệ sang bỏ một dòng. VD-48(e) khi bỏ kiểm tra Request mở. Unit `refuses while a seat in effect today is left, even one that ends before the renewal day` khi bỏ kiểm tra quyền hôm nay |
| MUT-70 | VD-48(d) |
| MUT-71 | VD-49 |
| MUT-72 | VD-50 |

### GAP

| Mã | Mục và tệp | Việc thấy | Xử lý |
| --- | --- | --- | --- |
| GAP-7, GAP-8 | SPEC §5.5-D, `renewal-record.service.ts` | Owner đã duyệt ở `D24-53`. | Giữ hành vi đã duyệt. |
| R2 | SPEC §5.5, VD-47 → VD-50 | Không phát hiện GAP mới. | Đã đối chiếu mã và test. |

### Phần chưa làm

R2a–R2d, các lượt kiểm tra cục bộ, CI và nightly đã hoàn tất. Bàn giao Owner trên `feat/emergency-seat`.
