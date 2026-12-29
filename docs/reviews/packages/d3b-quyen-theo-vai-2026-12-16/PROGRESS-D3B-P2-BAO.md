# Tiến độ Đợt 3b – P2-Bảo

## Bắt đầu

- Đọc SPEC 0.9 (§16 thuộc P1), PLAN Sửa 1.0 và Sửa 1.1 cùng mục P2-Bảo của PROMPT-BAO từ SHA tài liệu `19d976094abd526325d87fb98d788ca4c6d5139e`.
- Nhánh `feat/d3b-role-right-2` từ `61860dbd39326eebcc0f1d7b1b51981bc4c96729`. Sau `git fetch origin`, SHA nền trùng `origin/dev`.
- Điều kiện 1 đạt. `git merge-base --is-ancestor` của SHA squash P1 `40584f2590513889304855093e3c5f79bcc308c5` đối với SHA nền trả 0.
- Điều kiện 2 đạt. Cả hai `migration.sql` và hai dòng trong `scripts/verify/merged-migrations.txt` có mặt cho `20261231010400_licensing_role_right_values`, `20261231010500_licensing_role_right_flag`.
- Điều kiện 3 đạt. `SeatInForceSource` tại SHA nền có `ROLE_RIGHT`.
- Điều kiện 4 đạt. Đếm operation HTTP dưới `paths` trong OpenAPI được 511. PROGRESS P1 ghi `N = 509`, khớp số đếm trên cha của squash P1. Kết quả `N + 2`.

## Triển khai và kiểm trên máy

| Task         | Commit                   | Phạm vi và bằng chứng                                                                                                                                                                   |
| ------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T3           | `06d474d3b`              | Listener route bằng chứng chung kiểm tra hàng gốc và IT phụ trách hàng hiện tại. VD-18 kiểm tra list và link cho IT mới, IT cũ và Super Admin.                                          |
| T4           | `10646e281`, `f5da6d1d1` | Carry giữ ba cột quyền theo vai, `granted_on` hàng mới rỗng. Job và truy vấn ứng viên theo SPEC §3.5, §11.5 và PLAN Sửa 1.0 §7. Integration gồm VD-16 hai lịch khóa, VD-19–23 và VD-25. |
| T6           | `7c1842d7a`              | Ghi tầng `app_users` giữa `employees` và `departments`.                                                                                                                                 |
| Module graph | `e20a19a95`              | Sinh lại bằng `pnpm arch:graph` theo phê duyệt, commit riêng. `pnpm arch:docs:check` đạt.                                                                                               |

- `pnpm test:integration --runInBand test/integration/licensing/role-right.integration-spec.ts test/integration/licensing/role-right-concurrency.integration-spec.ts test/integration/licensing/role-right-migration.integration-spec.ts`: 37/37 trên PostgreSQL 17.12 cô lập.
- `pnpm exec jest --runInBand` trên bốn unit spec của listener, carry, end service và revocation deadline: 18/18.
- `pnpm typecheck`, `pnpm arch:check` và `pnpm rules:check` đạt. `pnpm openapi:export` với Node 22 xuất ra tệp tạm khớp từng byte với `openapi.json`.
- Gate kích thước test báo 808 dòng ở lượt đầu. Sau khi gom fixture dùng chung, test còn 798 dòng và gate riêng đạt.
- `pnpm lint` và `pnpm rules:format` đạt. `pnpm test:gates --runInBand` đạt 376/376. `pnpm check` chạy trên CI. T5, OpenAPI, migration và sổ migration nằm ngoài diff.

## Mutation trên PostgreSQL 17.12

Các ca gốc xanh trong lượt integration. Bản sao tạm lấy từ `e20a19a95`. Commit kế tiếp `f5da6d1d1` chỉ gộp dòng `SELECT 1 FROM` để đạt lint. Mỗi lượt chạy Jest integration với `--runInBand` và `-t VD-xx`. Cả ba lượt mutation trả mã 1 vì đúng một assertion đích thất bại.

| MUT   | Test đích | Assertion đỏ                                                                                                               | Log cục bộ  |
| ----- | --------- | -------------------------------------------------------------------------------------------------------------------------- | ----------- |
| MUT-6 | VD-20     | Ghế sau khi được cấp lại vai phải có 0 tác vụ. Biến thể bỏ kết quả kiểm vai tạo một tác vụ `ROLE_ENDED`.                   | `MUT-6.log` |
| MUT-7 | VD-21     | Hàng kế tiếp phải có `role_right = true` và ID gốc. Biến thể bỏ ba cột carry trả cờ `false` và ID gốc `null`.              | `MUT-7.log` |
| MUT-9 | VD-18     | List bằng chứng của IT ngoài phạm vi phải trả 404. Biến thể listener trong fixture chỉ chạy trong tiến trình Jest trả 200. | `MUT-9.log` |

Log và JSON Jest lưu tại `%TEMP%/d3b-p2-bao-e20a19a-mutation/`. Biến thể được hoàn tác sau từng lượt. Bản sao nguồn và script tạm đã được dọn.

## GAP

| Mục   | Tệp hoặc ca                      | Phát hiện và xử lý                                                                                                                                                                                                                                                                              |
| ----- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | `docs/generated/module-graph.md` | Thêm import T3/T4 làm lệch module graph mà CI kiểm tra. User duyệt sinh lại tệp này, commit riêng `e20a19a95`.                                                                                                                                                                                  |
| GAP-2 | SPEC §3.4, VD-23                 | Gia hạn trước hạn báo trước loại ghế đang có tác vụ thu hồi khỏi số ghế cần. Vì vậy bước đếm có thể trả `QUANTITY_NOT_SEATS_NEEDED` trước khi đối chiếu tập carry. Fixture VD-23 đặt ngày sau hạn báo trước của kỳ năm để đi qua nhánh có thật và giữ nguyên assertion `SEATS_HAVE_OPEN_TASKS`. |
| GAP-3 | SPEC §3.3, §3.5                  | Unit spec thêm assertion cho owner là hàng carry và cho candidate đã đóng giữa lúc đọc và xử lý. Hai kết quả lần lượt là từ chối đọc và tiếp tục xử lý candidate sau theo SPEC.                                                                                                                 |

Đường dẫn log trong PLAN không tồn tại trên máy. Dòng handoff dùng log hiện có `D:/Đồ án/NOTE MD/logs.txt`.

## GitHub Actions

- SHA mã kiểm thử `f5da6d1d1a4abc05d1c0d7e420347ecf49a6067b`.
- Lượt CI đầu `50493988238` trên `e20a19a95` đã dừng sau khi lint cục bộ phát hiện truy vấn làm tệp repo vượt một dòng. Commit `f5da6d1d1` gộp hai thành phần của câu SQL trên một dòng. [CI vòng đầu](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50493988238)
- `ci.yml` qua 8/8 job trên SHA mã kiểm thử. [CI #50494166784](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50494166784)
- `nightly.yml` qua 6/6 job trên cùng SHA, gồm cả bước `Run targeted mutation tests` của repo. [Nightly #50497262057](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50497262057) · [Job mutation](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50497262057/job/155812589479)

## Sửa sau review

- Nhánh `fix/d3b-role-right-end` từ `origin/dev` tại `4fc6f0cdcfb51dc011299778df23e8a7132f2076`, theo `PROMPT-BAO-P2-FIX.md` và SPEC 1.0 §17.
- Trên mã nền, VD-29 đỏ ở assertion có T2. VD-29e đỏ khi mốc thôi vai bằng hoặc sau `closed_at`. VD-29f xanh và xác nhận tác vụ sống được ưu tiên.
- Cổng thu hồi so mốc trong transaction sau khóa. VD-25 chuyển nguyên sang `role-right-end-again.integration-spec.ts` để giữ giới hạn 800 dòng. Ca (a) trả ứng viên và vẫn giữ tác vụ đóng lỗi. Ca (b) kiểm tra lý do đang đứng có `reference_id` của hàng khác trước khi quét.
- Fixture dùng ngày nghiệp vụ cố định để kiểm tra hạn và kỳ gia hạn theo VD-23. Các request HTTP đổi vai và đóng lỗi ghi `revoked_at` và `closed_at` theo đồng hồ thật.
- Đăng ký `RoleRightEndSweeper` trong fixture đồng hồ giả và bổ sung tài liệu cho job cùng listener bằng chứng `LICENSE_ASSIGNMENT`.
- Unit cho cổng, job và `RevocationService.open`: 23/23. Integration `role-right*`: 45/45 qua 5 tệp trên PostgreSQL 17.11 cô lập. Lượt integration có cảnh báo deprecation từ `pg` về truy vấn còn đang chạy.
- `pnpm typecheck` và `pnpm arch:docs:check` đạt. `pnpm openapi:export` dưới Node 22 ghi tệp tạm khớp từng byte với `openapi.json`.
- `pnpm arch:check`, `pnpm rules:check` và `pnpm rules:format` đạt. `pnpm test:gates --runInBand` đạt 376/376.
- `pnpm lint` đạt với `NODE_OPTIONS=--max-old-space-size=6144` như CI. Lượt đầu chạm giới hạn heap mặc định. Kiểm cục bộ theo `be-quick-check` và các suite đích của prompt. Bộ toàn repo thuộc CI.
- Mutation chạy trên mã sản phẩm cục bộ và hoàn tác sau từng phép thử. Log lưu tại `%TEMP%/d3b-role-right-end-mutations/`.

| MUT    | Assertion đỏ                                                                |
| ------ | --------------------------------------------------------------------------- |
| MUT-17 | VD-25 (b) thiếu ứng viên khi lý do trên tác vụ đang sống trỏ đến hàng khác. |
| MUT-18 | VD-29 thiếu tác vụ T2.                                                      |
| MUT-19 | VD-29b mở thêm tác vụ và VD-29e trả `pending` ở mốc trước khi đóng 1 ms.    |
| MUT-20 | VD-29e trả `existing` khi hai mốc bằng nhau.                                |

- GitHub Actions dùng SHA cuối của nhánh. Kết quả và mã lượt chạy được ghi trong log bàn giao. [CI](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/ci.yml?query=branch%3Afix%2Fd3b-role-right-end) · [Nightly](https://github.com/SEP490-FALL2026/BE-dev/actions/workflows/nightly.yml?query=branch%3Afix%2Fd3b-role-right-end)
