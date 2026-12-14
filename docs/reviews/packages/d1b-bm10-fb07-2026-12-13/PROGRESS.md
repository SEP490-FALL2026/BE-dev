# Đợt 1b — tiến độ

## Nấc 2

- Đợt 1 đã merge `dev`. Đã kiểm tra `carriedOverRowsOf` trên `origin/dev` tại `c0f2dbaeb` và rebase các commit nấc 1 trên nhánh mới `feat/d1b-bm10-fb07-nac-2`. Bản sửa đọc luồng PDF đã có trên `dev`. Giữ cả route `carried-over` và `form-check`, tổng cộng 506 operation.
- Migration `20261231004000_budgets_proposal_form_lines` đặt `lock_timeout` ở câu lệnh đầu tiên (`d3f92f7f7`). `prisma:validate` và `prisma:generate` đã qua.
- U6 ở `d641ae1cd` và `6d8dcf112`. VD-48b tái hiện trước sửa, qua sau sửa và đỏ lại khi bỏ khoản chờ khỏi sàn (MUT-6). Các bài integration dùng ngày nghiệp vụ 01/06/2026 và giữ chu kỳ ở trạng thái khóa khi kiểm tra gửi, duyệt và ký.
- `typecheck`, ESLint, 66 unit test, `arch:check`, `arch:docs:check`, `rules:check`, `format:check` và bản xuất OpenAPI trên Node 22 đã qua. Gate manifest đỏ khi hai nhánh thêm route đưa tệp lên 401 dòng. Bản sửa `e15cd2f97` giữ danh mục đầy đủ và đã chạy lại qua đủ 375 gate test.
- [Mốc CI 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49266148503) kiểm tra `e15cd2f97`. U7 chờ kết quả Mốc CI 2.

## Nấc 1

Cơ sở dev: `71cbe6e10`. Điều kiện migration dọn cột đã xác nhận trên `origin/dev`.

| Task | Commit      | Kiểm chứng                                                                                                                                                                                                                                 |
| ---- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| U1   | `7e677583b` | Jest đỏ do hai mô-đun mới chưa có. Sau triển khai 4 suite / 21 test xanh (gồm import nhân sự). `prisma:generate`, `typecheck`, ESLint, `arch:check`, `rules:check`, `test:gates` (19 suite / 375 test) và `format:check` xanh.             |
| U2   | `715867b3e` | Jest đỏ trước triển khai, 22 test xanh sau sửa và sau hoàn tác MUT. Typecheck, ESLint, arch:check, rules:check, 375 test gate và format:check xanh.                                                                                        |
| U3   | `a732ef036` | Prisma validate/generate xanh, 25 unit test, typecheck, ESLint, arch/rules, 375 test gate và format xanh. Reviewer migration không có finding tĩnh. OpenAPI tạm xanh bằng Node 22 với TS_NODE_TRANSPILE_ONLY sau lỗi resolve trên Node 24. |
| U4   | `66de2d3ee` | 46 unit test, typecheck, ESLint, arch/rules, 375 test gate, format và OpenAPI xanh cục bộ. HTTP, integration, E2E và drift chờ Mốc CI 1.                                                                                                   |
| U5   | `b3d47390e` | Unit mẫu đỏ trước khi sửa. Sau sửa 40 unit test, typecheck, ESLint, arch/rules, 375 test gate, format, OpenAPI, arch:routes và arch:docs:check xanh cục bộ. HTTP và integration chạy trên CI.                                              |

## Đột biến

| MUT   | Nơi chạy | Kết quả                 |
| ----- | -------- | ----------------------- |
| MUT-1 | Máy      | Chết bởi VD-31 và VD-33 |
| MUT-2 | Máy      | Chết bởi VD-34          |
| MUT-3 | Máy      | Chết bởi VD-33          |
| MUT-4 | Máy      | Chết bởi VD-39a         |
| MUT-5 | CI       | Chết bởi VD-40b (`test/integration/requests/budget-proposals.integration-spec.ts`: expected 404, got 200) — [run 49285803589](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49285803589) |
| MUT-6 | Máy      | Chết bởi VD-48b         |
| MUT-7 | CI       | Chết bởi VD-51 (`test/integration/budgets/budget-carried-over-floor.integration-spec.ts`) — [run 49285874083](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49285874083) |
| MUT-8 | CI       | Chết bởi VD-50 (`test/integration/budgets/budget-carried-over-floor.integration-spec.ts`: expected 200, got 409) — [run 49285940682](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49285940682) |
| MUT-9 | CI       | Chết bởi VD-41b (`test/integration/requests/budget-proposals.integration-spec.ts`: `readPrefix` length 22 thay vì 21) — [run 49286015356](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49286015356) |

## U7 (Neon thay Bảo)

- **Cơ sở kiểm chứng:** `75d413f7c7b8383d6f6fd4283f58ace55ef53238` (`origin/feat/d1b-bm10-fb07-nac-2`), không sửa `src/`, `test/`, `prisma/`, `openapi.json`.
- **Đột biến CI:** **4/4 chết đúng test** (`MUT-5` → `VD-40b`, `MUT-7` → `VD-51`, `MUT-8` → `VD-50`, `MUT-9` → `VD-41b`; tổng Đợt 1b **9/9 MUT chết**). Cả 4 nhánh tạm `mut/d1b-MUT-{5,7,8,9}` đã xóa trên remote và local.
- **[Nightly](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49286022100) (`75d413f7c7b8383d6f6fd4283f58ace55ef53238`):** **Xanh 6/6** (`success`):
  - `flows`: `success`
  - `mutation`: `success`
  - `integration-inband`: `success`
  - `integration (1)`: `success`
  - `integration (2)`: `success`
  - `integration (3)`: `success`

## Mục bỏ

| Mã  | Mục | Tệp | Việc thấy | Đề xuất |
| --- | --- | --- | --------- | ------- |

## Điều chỉnh đã xác nhận

- U3 nối codec từ điểm vào nhóm `proposal/form` qua Nest DI trong `budgets.module.ts` để `ProposalRepo` giữ đúng quy tắc `group-is-private` và không tạo vòng phụ thuộc.
- U4 đồng bộ hợp đồng HTTP của nộp, nộp lại và chi tiết đề xuất trước Mốc CI 1. U5 thêm route `form-check` và các ca integration vào spec đề xuất hiện có.
- Đã xác nhận cherry-pick đúng bản sửa đọc luồng PDF của `ci-do-1.2` (`1cc66d043` → `c1ee95426`) để gỡ lỗi `seed-rerun` VD-4/VD-5 đã có trên `dev`. Bản riêng đã qua [CI](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49180910292) và [nightly](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49180913703).

## CI và api-collection

- [Mốc CI 1, lượt 1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49193351504) đỏ ở HTTP OpenAPI presentation vì một pattern mới. Commit `4f6f22190` giữ kiểm tra số nguyên đồng ở runtime và dùng mô tả cho schema công khai. 33 unit test, ESLint và bản xuất OpenAPI cục bộ đã qua sau sửa.
- Mốc CI 1, lượt 1 cũng đỏ ở fixture tên tệp và kho giả của ticket. Commit `47469ed81` đồng bộ tên tệp trong fixture và ghi đè kho, giữ các kỳ vọng nghiệp vụ. Typecheck và ESLint qua.
- [Mốc CI 1, lượt 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49197780118) xanh đủ 8 job trên `c1ee95426`. 16 unit test PDF và BM-10 qua trước khi push.
- [CI U5, lượt 1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49202775936) đỏ ở bài kiểm tra ghim số route. Hai bài HTTP của `form-check` đã qua. Theo xác nhận, commit `724add3cf` cập nhật tổng từ 504 lên 505. ESLint, Prettier và kiểm tra OpenAPI có đúng 505 route đều khai báo 429 đã qua.
- [CI U5, lượt 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/49206963649) xanh đủ 8 job trên `724add3cf`. Lượt 1 đã qua quality, E2E và toàn bộ integration.
- Nightly thực hiện ở U7.
- Registry: item `openapi-response-examples`, finding `LD-80`, khóa `budgetProposalGet#proposal.formLines.lines`, giới hạn 200.

## Dòng logs.txt

Ghi tại đây theo hướng dẫn vì đường dẫn logs.txt của gói không có trên máy.

```
14/12 11:16 feat/d1b-bm10-fb07 724add3 NẤC-1-XONG CI xanh 0
```
