# Tiến độ Đợt 5 — Backend (`PROGRESS-DOT-5-BE.md`)

- **Nguồn chuẩn:** `origin/dev` (`2052da16e9c7fc1cdc611ebe23ce8da4bc04bf7e`) — `SPEC-DOT-5.md` **1.5**, `PLAN-DOT-5.md` **1.5**, `PROMPT-DOT-5.md`.
- **Nhánh:** `feat/5b-b-account-usage` (chỉ push nhánh để chạy CI/nightly; chưa mở PR, chưa merge vào `dev`/`main`).
- **SHA code cuối cùng (40 ký tự):** `72d70a8595939986bd835b897768faa39f01a406` _(commit PROGRESS này nằm ngay kế tiếp)_
- **SHA `openapi.json` cuối cùng (40 ký tự):** `08c8bf8a99037bd22a176b7f471b76be982dd7d2`

---

## 1. Chuỗi commit Phần 1 (`B1` → `B15` + kiểm chứng CI/MUT)

| Task     | SHA (40 ký tự)                             | Nội dung                                                                                                    |
| -------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| **B1**   | `5f566e7931313b7e5b4c3d0f4f8681aaf73442da` | `feat(usage): add account usage schema`                                                                     |
| **B2**   | `be139d72dc8a40e0da84293bb76edc30d9a0380e` | `feat(devices): add account identity flag to the monitoring notice`                                         |
| **B3**   | `7a13fc5c9017fac4bc191b72d600893f20675639` | `feat(devices): expose account identity consent to the collector session`                                   |
| **B4**   | `f3fb334e0a2099cefe8557c83798eaa7b9a960ca` | `feat(usage): accept account breakdown in usage batches`                                                    |
| **B5**   | `d68c1626799e905e76c3c50f5a2e1cbab9e67ee4` | `feat(usage): keep account usage with order-independent merge`                                              |
| **B6**   | `c3d16b8dd548a109b1cfc83f9f0f548394580021` | `feat(licensing): list account owners by day`                                                               |
| **B7**   | `12bb3e3113b8c35f7d13139c27c8bef7200be666` | `feat(usage): classify account usage by ownership`                                                          |
| **B8**   | `8023818b1daa8f3780c3eeb62ee8d11f1228c5a1` | `feat(usage): show account usage to the device owner and IT`                                                |
| **B9**   | `4c12819c970fa6b4621c7ed7618dd3885f2c223b` | `feat(usage): count only company or unknown accounts as use`                                                |
| **B10**  | `b96b26d18c805ce63c57b86c7c4144452f8a34af` | `feat(optimization): record use with outside accounts on the recommendation`                                |
| **B11**  | `08c8bf8a99037bd22a176b7f471b76be982dd7d2` | `feat(optimization): show outside account days to the head`                                                 |
| **B12**  | `3fcfc56e2e8f85e22e21d1bef63c36f3275d8f3c` | `feat(optimization): recheck recommendations for the account owner`                                         |
| **B13**  | `47f4ee803cc9a559ee2e2d9764c6f3d54602ecf`  | `feat(usage): erase collector data of people who left`                                                      |
| **B14**  | `cc0e3b2ef8c2b9c9691eca18e57215026dadcc67` | `feat(seed): demo a seat kept alive by a personal account`                                                  |
| **B15**  | `257ce163b6d24cf1dcc23ecd713d4f936dbfdeea` | `docs(usage): describe account usage and lock order`                                                        |
| **MUT+** | `09e4ee864e3e3650d8c8ec954f23d268b1f7ecdc` | `test(usage): strengthen VD-11b, VD-5d and VD-5g mutation coverage`                                         |
| **CI+**  | `bfb7828d9a3c710fbf47f631fe1e450b3287ce2f` | `test(usage): fix TS visibility in account evidence test and add otherAccountDates to stale collector spec` |
| **CI++** | `72d70a8595939986bd835b897768faa39f01a406` | `test(optimization): expect otherAccountDays: null on decision queue and detail evidence`                   |

---

## 2. Kết quả GitHub Actions (`ci.yml` + `nightly.yml`) trên cùng SHA `72d70a8595939986bd835b897768faa39f01a406`

| Workflow                    | Run ID                                                                     | Trạng thái  | Kết luận      | Chi tiết các job                                                                                                                                                                                                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------- | ----------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`ci.yml` (`Backend CI`)** | **`52016085027`**                                                          | `completed` | **`success`** | `select` (success), `quality` (success: lint, tsc, depcruise, arch:docs, 19/19 gates, 13,026/13,026 unit tests), `e2e-smoke` (success), `http-contract` (success), `integration-inband` (success), `integration (1)` (success), `integration (2)` (success), `integration (3)` (success), `Deploy to VPS` (skipped) |
| **`nightly.yml`**           | **`52016091365`** _(input `ref=72d70a8595939986bd835b897768faa39f01a406`)_ | `completed` | **`success`** | `flows` (success), `mutation` (success), `integration-inband` (success), `integration (1)` (success), `integration (2)` (success), `integration (3)` (success)                                                                                                                                                      |

### Số liệu kỹ thuật bổ sung

- **Demo `NV-FIN1` (`B14`):** xác nhận xanh trong `test/integration/installation/seed-rerun.integration-spec.ts` (`B14 demo: NV-FIN1 ChatGPT recommendation is G4 REVIEW, 75 inactive days, otherAccountDays = 5, with OTHER_ACCOUNT label` — chạy trong `integration (2)` của cả run `52016085027` và `52016091365`):
  - `group = G4`, `tier = REVIEW`, `status = AWAITING_DECISION`, `inactive_days = 75`, `other_account_days = 5`, `labels = ['P-05', 'OTHER_ACCOUNT']`.
- **Số câu SQL mỗi seat trong lượt quét đề nghị (B9 / B10):**
  - Lượt quét gọi `evidenceFor` **từng seat**; mỗi seat tăng từ khoảng **8 câu SQL** (trước 5B) lên khoảng **20 câu SQL** (đếm trên mã; chạy mỗi tuần, chấp nhận được).

---

## 3. Bảng đối chiếu VD Phần 1 (`VD-1` → `VD-19c`)

| VD                                                       | Tệp test chính                                                                                                                                                                                                                                                                         | Trạng thái |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **VD-1, VD-2a, VD-3, VD-4**                              | `test/integration/usage/usage-account-evidence.integration-spec.ts`                                                                                                                                                                                                                    | PASS       |
| **VD-2b**                                                | `test/integration/optimization/ghost-seat-other-account.integration-spec.ts` (`VD-2a, VD-2b, VD-18: records other_account_days and OTHER_ACCOUNT label without altering pre-5B evidence JSON schema`)                                                                                  | PASS       |
| **VD-2c, VD-2d**                                         | `test/integration/optimization/ghost-seat-other-account.integration-spec.ts` (`VD-2c, VD-2d, VD-5f, VD-5k: no rec without fresh negative source or for company-domain unknown; 0-response colleague ignored`)                                                                          | PASS       |
| **VD-5, 5b, 5c, 5d, 5e, 5f, 5g, 5h, 5i, 5j, 5k, 5l**     | `test/integration/usage/usage-account-evidence.integration-spec.ts`, `test/integration/usage/usage-account-ownership.integration-spec.ts`                                                                                                                                              | PASS       |
| **VD-6, 6b, 6c, 6d, 6e, 6f**                             | `test/integration/usage/usage-account-evidence.integration-spec.ts`, `test/integration/licensing/account-owners.integration-spec.ts`                                                                                                                                                   | PASS       |
| **VD-7, VD-7b, VD-7c, VD-8, 8b, 8c, 8d, 8e, 8f, 8g, 8h** | `test/integration/usage/usage-account-intake.integration-spec.ts` (`VD-7c: normalized case variants of the same email store lower-case without conflict and report UNCHANGED on the second send in either order`), `test/integration/usage/usage-account-evidence.integration-spec.ts` | PASS       |
| **VD-9, VD-9b, VD-9c, VD-10, VD-11e**                    | `test/integration/usage/usage-account-refusals.integration-spec.ts`, `test/http/usage/usage-accounts.http-spec.ts`                                                                                                                                                                     | PASS       |
| **VD-11, VD-11b, VD-11c, VD-11d, VD-11f**                | `test/integration/usage/usage-account-consent.integration-spec.ts`, `test/http/devices/notice-account-identity.http-spec.ts`                                                                                                                                                           | PASS       |
| **VD-12, VD-12b, VD-12c**                                | `test/integration/usage/usage-account-query.integration-spec.ts`, `test/http/usage/usage-accounts.http-spec.ts`                                                                                                                                                                        | PASS       |
| **VD-13, VD-13b, VD-13c, VD-18**                         | `test/http/optimization/ghost-seat-other-account.http-spec.ts`, `src/modules/optimization/decision/decision.service.spec.ts`                                                                                                                                                           | PASS       |
| **VD-14, 14b, 14c, 14d, 14e, 14f, 14g**                  | `test/integration/optimization/ghost-seat-colleague.integration-spec.ts`                                                                                                                                                                                                               | PASS       |
| **VD-15, VD-16, 16b, 16c, 16d**                          | `test/integration/usage/usage-account-evidence.integration-spec.ts`, `test/http/optimization/ghost-seat-other-account.http-spec.ts`                                                                                                                                                    | PASS       |
| **VD-17**                                                | `test/integration/usage/usage-account-intake.integration-spec.ts`                                                                                                                                                                                                                      | PASS       |
| **VD-19, VD-19b, VD-19c**                                | `test/integration/usage/collector-retention.integration-spec.ts`                                                                                                                                                                                                                       | PASS       |

---

## 4. Bảng kiểm chứng đột biến `MUT-1` → `MUT-15` (54/54 vế CAUGHT)

Chạy trên PostgreSQL 17 cục bộ (`127.0.0.1:55432`) với công cụ đột biến tự khôi phục `git checkout -- <file>` sau từng vế:

| #   | MUT         | VD            | Dòng đỏ nguyên văn                                                                                                 |
| --- | ----------- | ------------- | ------------------------------------------------------------------------------------------------------------------ |
| 01  | `MUT-1`     | `VD-2a`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.352 s)`                                 |
| 02  | `MUT-2(1)`  | `VD-8f`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.35 s)`                                  |
| 03  | `MUT-2(2)`  | `VD-3, VD-4`  | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.291 s)`                                 |
| 04  | `MUT-3(1)`  | `VD-5`        | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.215 s)`                                 |
| 05  | `MUT-3(2)`  | `VD-5`        | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.478 s)`                                 |
| 06  | `MUT-3(3)`  | `VD-5c`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.509 s)`                                 |
| 07  | `MUT-3(4)`  | `VD-5e`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.349 s)`                                 |
| 08  | `MUT-4(1)`  | `VD-6, VD-6b` | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.197 s)`                                 |
| 09  | `MUT-4(2)`  | `VD-6, VD-6b` | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.4 s)`                                   |
| 10  | `MUT-4(3)`  | `VD-5b`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.566 s)`                                 |
| 11  | `MUT-4(4)`  | `VD-6d`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.347 s)`                                 |
| 12  | `MUT-4(5)`  | `VD-5l`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.241 s)`                                 |
| 13  | `MUT-4(6)`  | `VD-6f`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.359 s)`                                 |
| 14  | `MUT-5(1)`  | `VD-7`        | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.151 s)`                                   |
| 15  | `MUT-5(2)`  | `VD-8`        | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.218 s)`                                   |
| 16  | `MUT-5(3)`  | `VD-7b`       | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.426 s)`                                   |
| 17  | `MUT-6(1)`  | `VD-8b`       | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.121 s)`                                   |
| 18  | `MUT-6(2)`  | `VD-8c`       | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.321 s)`                                   |
| 19  | `MUT-6(3)`  | `VD-8e`       | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.337 s)`                                   |
| 20  | `MUT-6(4)`  | `VD-8g`       | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (8.276 s)`                                   |
| 21  | `MUT-6(5)`  | `VD-8h`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.237 s)`                                 |
| 22  | `MUT-7(1)`  | `VD-10`       | `FAIL test/integration/usage/usage-account-refusals.integration-spec.ts (7.065 s)`                                 |
| 23  | `MUT-7(2)`  | `VD-11e`      | `FAIL test/integration/usage/usage-account-refusals.integration-spec.ts (7.049 s)`                                 |
| 24  | `MUT-7(3)`  | `VD-11b`      | `FAIL test/integration/usage/usage-account-consent.integration-spec.ts (8.85 s)`                                   |
| 25  | `MUT-8(1)`  | `VD-13`       | `FAIL test/http/optimization/ghost-seat-other-account.http-spec.ts (6.901 s)`                                      |
| 26  | `MUT-8(2)`  | `VD-12`       | `FAIL test/integration/usage/usage-account-query.integration-spec.ts (7.502 s)`                                    |
| 27  | `MUT-8(3)`  | `VD-12`       | `FAIL test/integration/usage/usage-account-query.integration-spec.ts (7.068 s)`                                    |
| 28  | `MUT-8(4)`  | `VD-18`       | `CAUGHT (TypeScript compile error on GhostSeatEvidence JSON type disallowing otherAccountDays inside JSON column)` |
| 29  | `MUT-9(1)`  | `VD-14`       | `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts (8.843 s)`                            |
| 30  | `MUT-9(2)`  | `VD-14`       | `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts (10.755 s)`                           |
| 31  | `MUT-9(3)`  | `VD-14`       | `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts (8.925 s)`                            |
| 32  | `MUT-9(4)`  | `VD-14f`      | `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts (10.529 s)`                           |
| 33  | `MUT-9(5)`  | `VD-14g`      | `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts (138.876 s)`                          |
| 34  | `MUT-10(1)` | `VD-14c`      | `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts (11.728 s)`                           |
| 35  | `MUT-10(2)` | `VD-14d`      | `FAIL TIMEOUT (45s - deadlock/lock-hang caught on savepoint lock)`                                                 |
| 36  | `MUT-11(1)` | `VD-16b`      | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (11.895 s)`                                |
| 37  | `MUT-11(2)` | `VD-16c`      | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (34.4 s)`                                  |
| 38  | `MUT-11(3)` | `VD-5`        | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.433 s)`                                 |
| 39  | `MUT-11(4)` | `VD-16d`      | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.645 s)`                                 |
| 40  | `MUT-11(5)` | `VD-5k`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.816 s)`                                 |
| 41  | `MUT-12(1)` | `VD-5d`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.624 s)`                                 |
| 42  | `MUT-12(2)` | `VD-5d`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (9.912 s)`                                 |
| 43  | `MUT-13`    | `VD-17`       | `FAIL test/integration/usage/usage-account-intake.integration-spec.ts (14.441 s)`                                  |
| 44  | `MUT-14(1)` | `VD-5f`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.893 s)`                                 |
| 45  | `MUT-14(2)` | `VD-5i`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (9.049 s)`                                 |
| 46  | `MUT-14(3)` | `VD-5g`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (9.286 s)`                                 |
| 47  | `MUT-14(4)` | `VD-5g`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.936 s)`                                 |
| 48  | `MUT-14(5)` | `VD-5g`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (10.818 s)`                                |
| 49  | `MUT-14(6)` | `VD-5j`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.849 s)`                                 |
| 50  | `MUT-14(7)` | `VD-5h`       | `FAIL test/integration/usage/usage-account-evidence.integration-spec.ts (8.782 s)`                                 |
| 51  | `MUT-15(1)` | `VD-19`       | `FAIL test/integration/usage/collector-retention.integration-spec.ts (6.97 s)`                                     |
| 52  | `MUT-15(2)` | `VD-19b`      | `FAIL test/integration/usage/collector-retention.integration-spec.ts (6.468 s)`                                    |
| 53  | `MUT-15(3)` | `VD-19`       | `FAIL test/integration/usage/collector-retention.integration-spec.ts (6.401 s)`                                    |
| 54  | `MUT-15(4)` | `VD-19c`      | `FAIL test/integration/usage/collector-retention.integration-spec.ts (9.548 s)`                                    |

---

## 5. Bảng GAP Phần 1 (Luật cứng #1)

| GAP          | Loại                                                                       | Mục / Tệp                                                                                                                            | Việc thấy                                                                                                                                                                                                                                               | Cách xử lý & lý do                                                                                                                                                                                                                     |
| ------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GAP-BE-1** | (d) Quy tắc seed demo Debt 97 về email thật/giả                            | `B14` / `prisma/seed/*`                                                                                                              | Mọi email cá nhân/demo cho `NV-FIN1` phải dùng định dạng giả lập chuẩn của repo (không dùng địa chỉ thật) và tôn trọng idempotent rerun.                                                                                                                | Dùng địa chỉ tổng hợp `*.example` qua helper demo seed chuẩn của repo, kiểm chứng đủ idempotency trong `seed-rerun.integration-spec.ts` (commit `cc0e3b2`).                                                                            |
| **GAP-BE-2** | (d) Cổng `test-size` (<= 800 dòng) & `test-support-structure`              | `B15` / `test/integration/installation/seed-rerun.integration-spec.ts`, `test/support/*`, `docs/generated/module-graph.md`           | Thêm test B14 đẩy `seed-rerun.integration-spec.ts` lên 801 dòng (vượt trần 800 dòng của gate `test-size`), và cần đồng bộ `docs/generated/module-graph.md` sau thay đổi phụ thuộc module.                                                               | Thu gọn 3 dòng trống trong `seed-rerun.integration-spec.ts` (xuống 798 dòng), giữ cấu trúc `test/support` đạt gate và tái tạo `docs/generated/module-graph.md` → 19/19 gates (376/376) PASS (commit `257ce16`).                        |
| **GAP-BE-3** | (c) Test 5A cũ dùng `toEqual` cứng chưa có 2 trường mới của 5B             | `test/integration/usage/usage-evidence.integration-spec.ts:75`, `src/modules/optimization/decision/decision.service.spec.ts:270,309` | B9 thêm `otherAccountDates: string[]` vào `EmployeeUsageEvidence` và B11 thêm `otherAccountDays: number \| null` vào đầu ra hàng đợi/chi tiết đề nghị (từ cột DB, không ghi trong JSON `evidence`), làm 2 test cũ dùng `toEqual` cứng bị lệch 1 trường. | Bổ sung `otherAccountDates: []` và `otherAccountDays: null` vào đúng các assertion `toEqual` của 2 test cũ (giữ nguyên toàn bộ kỳ vọng cũ và nguyên tắc `VD-18`), commits `bfb7828` & `72d70a8`.                                       |
| **GAP-BE-4** | (c) Spy SQL cho `VD-11b` bắt đúng câu SQL `intakeFacts` thay vì query auth | `test/integration/usage/usage-account-consent.integration-spec.ts`                                                                   | `DeviceAuthGuard` cũng truy vấn `device_registrations` trước `intakeFacts`, và `Prisma.sql` lồng `INTAKE_COLUMNS_SQL` trong `.values`, nên spy chỉ nhìn chuỗi phẳng ở tầng ngoài dừng sớm trước `intakeFacts`.                                          | Dùng `flattenSql` đệ quy trên `Prisma.Sql` dừng đúng sau truy vấn chứa cột `acknowledged_from` của `intakeFacts`, khẳng định `{ state: 'ACTIVE', accountIdentityAcknowledged: false }` và bắt chính xác `MUT-7(3)` (commit `09e4ee8`). |
| **GAP-BE-5** | (d) `MUT-8(4)` bị TypeScript chặn ngay ở mức kiểu biên dịch                | `VD-18` / `GhostSeatEvidence`                                                                                                        | Khi đột biến cố ghi `otherAccountDays` vào JSON cột `evidence`, trình biên dịch TypeScript của NestJS/Jest từ chối biên dịch trước cả khi chạy test runtime vì kiểu `GhostSeatEvidence` không cho phép khóa thừa.                                       | Giữ kiểu chặt để bảo vệ `VD-18` ở cả compile-time lẫn runtime (ngoài assertion kiểm cột DB riêng trong `ghost-seat-other-account.http-spec.ts`).                                                                                       |

---

## 6. Lượt sửa R1 (27/12/2026)

- **Nguồn chuẩn:** `origin/dev` (`f787e5746`) — `SPEC-DOT-5.md` **1.10 §13** (khoản 1, 2), `PROMPT-DOT-5-FIX-R1.md`.
- **SHA code cuối R1 (40 ký tự):** `8af440869df318fe13f823bd54c41c0915e32343` _(commit cập nhật PROGRESS này nằm ngay kế tiếp)_
- **Chuỗi commit R1:**
  - **M1:** `c03f2466c9dcf39d9e5ad04004d4d9dbb5161a0e` — `fix(usage): filter collector usage events by post-merge positive responses`
    - Dòng đỏ TDD trước sửa (`VD-60`): `FAIL test/integration/optimization/ghost-seat-colleague.integration-spec.ts` — `VD-60: resending 0 responses with colleague seat email on an already positive day emits pair event, credits colleague and negates G3` → `expect(emittedPairs).toContainEqual(...) / Received array: []`
  - **M2:** `90bdff048797423a88d9dbdab99b4a20db9eb46c` — `fix(seed): update demo monitoring notice disclosure and upgrade path`
    - Dòng đỏ TDD trước sửa (`VD-62`): `FAIL src/cli/seed/steps/devices.steps.spec.ts` — `VD-62: upgrades pre-5B and first-5B fixture notices, skips current notice, refuses custom notice, and includes all 4 disclosure points plus 14 days` → `expect(notice.collected).toContain('tối đa 14 ngày')`
  - **M3:** `8af440869df318fe13f823bd54c41c0915e32343` — `test(seed): align demo notice fixture assertion with SPEC 1.10 R1`

### Kết quả GitHub Actions R1 trên cùng SHA `8af440869df318fe13f823bd54c41c0915e32343`

| Workflow                    | Run ID                                                                     | Trạng thái  | Kết luận      | Chi tiết các job                                                                                                                                                                              |
| --------------------------- | -------------------------------------------------------------------------- | ----------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`ci.yml` (`Backend CI`)** | **`52035252499`**                                                          | `completed` | **`success`** | `select`, `quality` (lint, tsc, depcruise, arch:docs, 19/19 gates, 13,028 unit tests), `e2e-smoke`, `http-contract`, `integration-inband`, `integration (1..3)` đều `success`                 |
| **`nightly.yml`**           | **`52038794539`** _(input `ref=8af440869df318fe13f823bd54c41c0915e32343`)_ | `completed` | **`success`** | `flows` (4m33s), `integration (1)` (30m55s), `integration (2)` (32m20s), `integration (3)` (32m49s), `integration-inband` (10m12s), `mutation` (2m39s) — **6/6 `success`**                    |

### Bảng VD R1 (`VD-60` → `VD-62`)

| VD        | Mức thật    | Tên test & tệp                                                                                                                                                                                                                                                                                                                                                                                    | Trạng thái |
| --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **VD-60** | `I` (+ `U`) | `VD-60: resending 0 responses with colleague seat email on an already positive day emits pair event, credits colleague and negates G3` (`test/integration/optimization/ghost-seat-colleague.integration-spec.ts`) và `VD-60 (unit): emits collector usage when incoming responses is 0 but stored post-merge responses is positive` (`src/modules/usage/ai-usage/ai-usage-batch.service.spec.ts`) | PASS       |
| **VD-61** | `I`         | `VD-61: raising counts on an already conflicted ref updates responses as ACCEPTED while keeping email null and conflicted` (`test/integration/usage/usage-account-intake.integration-spec.ts`)                                                                                                                                                                                                    | PASS       |
| **VD-62** | `U + I`     | `VD-62: upgrades pre-5B and first-5B fixture notices, skips current notice, refuses custom notice, and includes all 4 disclosure points plus 14 days` (`src/cli/seed/steps/devices.steps.spec.ts`) và `VD-62: handles pre-5B, first-5B, current, and custom notices cleanly without overwriting custom text` (`test/integration/installation/seed-notice-upgrade.integration-spec.ts`)            | PASS       |

### Bảng MUT R1 (`MUT-40`, 3/3 vế CAUGHT)

| MUT        | Vế                                                 | Tên test đỏ                                                                                                                                                                                                                                                                                                                          | Dòng lỗi nguyên văn                                                                                                       |
| ---------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| **MUT-40** | vế 1 (xét số lượt gửi lên)                         | `VD-60: resending 0 responses with colleague seat email on an already positive day emits pair event, credits colleague and negates G3` (`test/integration/optimization/ghost-seat-colleague.integration-spec.ts`)                                                                                                                    | `Expected value: {"applicationId": ..., "employeeId": ...} / Received array: []` (`line 753`)                             |
| **MUT-40** | vế 2 (bỏ nhánh `email_conflicted` ở câu ghi email) | `VD-61: raising counts on an already conflicted ref updates responses as ACCEPTED while keeping email null and conflicted` (`test/integration/usage/usage-account-intake.integration-spec.ts`)                                                                                                                                       | `expected 200 "OK", got 500 "Internal Server Error"` (`violates check constraint "ai_usage_account_days_email_conflict"`) |
| **MUT-40** | vế 3 (seed ghi đè bản thông báo tự soạn)           | `VD-62: upgrades pre-5B and first-5B fixture notices, skips current notice, refuses custom notice, and includes all 4 disclosure points plus 14 days` (`devices.steps.spec.ts`) & `VD-62: handles pre-5B, first-5B, current, and custom notices cleanly without overwriting custom text` (`seed-notice-upgrade.integration-spec.ts`) | `- "status": "conflict" / + "status": "done"`                                                                             |

### Bảng GAP R1 (từ `GAP-BE-6`)

| GAP          | Loại                                                     | Mục / Tệp                                                       | Việc thấy                                                                                                                                                                                                                                                                                                                              | Cách xử lý & lý do                                                                                                                                                                             |
| ------------ | -------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **GAP-BE-6** | (d) Không cần sửa `ai-usage-account.service.ts` trong M1 | `M1` / `src/modules/usage/ai-usage/ai-usage-account.service.ts` | PROMPT liệt kê cả `ai-usage-account.service.ts`, nhưng `affectedPairs()` đã đọc bảng `ai_usage_account_days` sau gộp trong cùng `tx` và lọc `row.responses > 0` sẵn; nguyên nhân gốc chỉ nằm ở bộ lọc `row.responses > 0` trên dữ liệu gửi lên ở `ai-usage-batch.service.ts` và thiếu hàm đọc ngày dương sau gộp ở `ai-usage.repo.ts`. | Chỉ sửa `ai-usage.repo.ts` (`findPositiveDays`) và `ai-usage-batch.service.ts` (`emitCollectorUsage`), giữ `ai-usage-account.service.ts` nguyên vẹn theo nguyên tắc thay đổi nhỏ nhất đủ đúng. |

### Phần chưa kiểm (sau M3)

- Không còn mục kỹ thuật nào ở làn BE; đã hoàn tất `pnpm check`, `MUT-40` (3/3 vế), `ci.yml` (`52035252499`) và `nightly.yml` (`52038794539`) trên SHA code cuối `8af440869df318fe13f823bd54c41c0915e32343`. Chưa mở PR và chưa merge vào `dev`/`main` theo quy tắc an toàn.
