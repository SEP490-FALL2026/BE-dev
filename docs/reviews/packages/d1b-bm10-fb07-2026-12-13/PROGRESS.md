# Đợt 1b nấc 1 — tiến độ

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
| MUT-5 | CI       | Chờ U7                  |
| MUT-6 | Máy      | Chờ U6                  |
| MUT-7 | CI       | Chờ U7                  |
| MUT-8 | CI       | Chờ U7                  |
| MUT-9 | CI       | Chờ U7                  |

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
