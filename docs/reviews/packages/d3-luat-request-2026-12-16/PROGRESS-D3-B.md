# Tiến độ Đợt 3 — làn B

Nhánh `feat/d3-b` được tạo từ `origin/dev` tại `3263bdb5a`. `git merge-base --is-ancestor` xác nhận nhánh gốc chứa A-cat tại `9ee0ed600`.

| Task     | Commit                   | Thay đổi và xác minh                                                                                                                                                                                                                 |
| -------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1 — R9  | `6f7f29b8f`, `9202cf553` | Danh sách kỳ ngân sách theo phòng và Cost Center lịch sử. Kiểm quyền trước khi đọc phòng, chỉ trả trạng thái người gọi được xem và phân trang trên cặp năm–Cost Center. Unit test phạm vi và fixture PostgreSQL cho các ca VD-44–46. |
| B2 — R11 | `4497301e4`              | Hai cửa xin mã và tạo giao dịch nhận mã yêu cầu ASK của bên nhận từ quỹ chung. Giữ kiểm số dư ở cả hai bước và kiểm trạng thái yêu cầu khi ghi. Unit DTO, policy và fixture PostgreSQL VD-53–57.                                     |
| B3 — R10 | `3d409a40e`, `1c2139d87` | M5/M6 mở đích tệp giải trình. BM-10 được đọc ngoài giao dịch. Ghi theo khóa kỳ, dòng và tệp, rồi trả BM-10 và minh chứng. Unit BM-10, fixture PostgreSQL VD-47–52 và kiểm quyền tải tệp.                                             |

Kiểm trên máy gồm 51 unit test trong 8 suite, Prisma validate/generate, lint theo tệp, typecheck, kiểm tra kiến trúc, 376 gate trong 19 bộ, rules và OpenAPI 519 operation. Reviewer Prisma rà soát tĩnh M5/M6. Đã bổ sung metadata riêng cho codec cột giải trình và guard chặn sửa tệp sau khi kỳ đã ký.

| GAP   | Mục                       | Tệp                                                                                       | Việc thấy và cách xử lý                                                                                                                                                                                                                                                                                    |
| ----- | ------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | Bản B trên máy            | Worktree, nhánh local, reflog, bản vá khả dụng                                            | Đường dẫn trong bàn giao cũ thuộc máy khác và không tìm thấy thay đổi B để chuyển. Dựng B1–B3 từ SPEC trên nền `origin/dev` mới.                                                                                                                                                                           |
| GAP-2 | B1, SPEC §12.6 và §12.9.3 | `department-cycles.repo.ts`, `department-cycles.service.ts`                               | Dùng `getHeadedDepartment`, `getUnitCostCenterHistory`, `getUnitCostCenterIds` và `costCentersByIds` qua `OrganizationReadApi`. Đặt phép tìm đề xuất và phiên bản mới nhất trong cùng truy vấn tính cặp, đếm và phân trang. Bộ lọc trạng thái và điều kiện chưa tách áp trước khi chọn phiên bản mới nhất. |
| GAP-3 | B2, VD-57                 | `pool-transfer-answers-ask.integration-spec.ts`                                           | API hiện có chỉ có Finance từ chối yêu cầu đã gửi. VD-57 dùng luồng này để đưa yêu cầu ra khỏi trạng thái `SUBMITTED` sau khi cấp mã, rồi kiểm `NOT_OPEN` và giữ trạng thái `DECLINED`.                                                                                                                    |
| GAP-4 | B3, SPEC R10.3 và §11.7   | `budget-review-explanation.dto.ts`, `review-explanation-form.service.ts`                  | Ví dụ R10.3 ban đầu ghi `code` cho vấn đề BM-10. Áp quy tắc §11.7 công bố sau và dùng `kind`. Giá trị `needsForm.total` dùng chuỗi số nguyên đồng như codec BM-10.                                                                                                                                         |
| GAP-5 | B3, tệp của kỳ đã ký      | M6, `review-explanation-needs-form.integration-spec.ts`                                   | Bổ sung nhánh guard tệp mới theo mẫu guard D1c và kiểm bằng SQL sau khi ký. Thêm ca CHECK chặn nối tệp khác đích vào dòng giải trình.                                                                                                                                                                      |
| GAP-6 | B3, gate repo             | `review/explanation/`, `api-collection-registry-nested-brv2.ts`                           | Hai gate phát hiện thư mục review vượt số tệp và hai mảng mới thiếu bản ghi giới hạn. Commit `1c2139d87` gom nhóm ghi giải trình và dẫn nguồn giới hạn theo LD-83.                                                                                                                                         |
| GAP-7 | B1/B3, HTTP inventory     | `api-coverage-manifest-brv2.ts`                                                           | CI đầu tiên phát hiện hai route mới chưa có trong danh mục bao phủ. Commit `f6bf5f871` bổ sung hai route và đối chiếu tập 519 operation với OpenAPI.                                                                                                                                                       |
| GAP-8 | B3, fixture PostgreSQL    | `budget-review-table.integration-spec.ts`, `budget-attachment-expiry.integration-spec.ts` | M6 thêm quan hệ tệp với dòng giải trình. Commit `672f9e50e` bổ sung trường mới vào kiểm đầy đủ trường và xác nhận PostgreSQL từ chối TRUNCATE riêng bảng dòng tại khóa ngoại. Vẫn kiểm nguyên vẹn việc chặn DELETE và sửa số liệu.                                                                         |

## CI, nightly và kiểm thử đột biến

- Commit `672f9e50e51a1b8aba7e5d2cd8d804a4453a9ce3` qua toàn bộ 8 job CI và 6 job nightly. CI áp M5/M6 trên PostgreSQL sạch và Prisma xác nhận schema khớp. [CI 50238740066](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50238740066) · [Nightly 50238745714](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50238745714).
- B1, giải trình quý cũ và hai fixture cập nhật qua trên nightly shard 1. B2/B3 qua trên CI shard 3. [Nightly shard 1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50238745714/job/154945950200) · [CI shard 3](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50238740066/job/154946225633).
- Lượt đầu phát hiện lỗi danh mục API, hai gate cục bộ, fixture gắn chéo và hai fixture cũ nêu ở bảng GAP. [CI 50233670192](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50233670192) · [Nightly 50233673601](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50233673601).

| MUT    | Nơi chạy  | Kết quả                                                                                                                                                                                                                                                                   |
| ------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MUT-11 | GitHub CI | Đỏ VD-45 qua HTTP (nhận 200 thay cho 403) và unit VD-45b. [Shard 1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243317584/job/154961054468). [50243317584](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243317584)                               |
| MUT-12 | Máy       | Bỏ so Tổng làm VD-49 đỏ. Khôi phục code và chạy lại xanh.                                                                                                                                                                                                                 |
| MUT-13 | GitHub CI | Đỏ VD-52 khi người ngoài Cost Center nhận 200 thay cho 404. [Shard 3](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243322124/job/154961116228). [50243322124](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243322124)                             |
| MUT-14 | GitHub CI | Đỏ VD-54 khi bỏ kiểm số dư. VD-57 đỏ dây chuyền vì fixture VD-54 chưa đóng ASK đang mở. [Shard 3](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243326553/job/154961083595). [50243326553](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243326553) |
| MUT-15 | Máy       | Cho phép mã yêu cầu khi nộp vào quỹ làm VD-56 đỏ. Khôi phục code và chạy lại xanh.                                                                                                                                                                                        |
| MUT-19 | GitHub CI | Đỏ VD-51b khi bỏ kiểm lại kỳ sau lúc đọc tệp. [Shard 3](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243331832/job/154961041378). [50243331832](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50243331832)                                           |

Bốn nhánh mutation tạm đã được dọn sau khi các lượt CI hoàn tất. Commit báo cáo chỉ ghi bằng chứng của lượt kiểm trên commit 672f9e50e.

## Sửa sau review (18/12)

Nhánh `feat/d3-b` bắt đầu ở `79c0df8d1`. Sau `git fetch origin`, `origin/feat/d3-b` vẫn cùng SHA và `git status --short --branch` chỉ có dòng tên nhánh.

| Mục | Commit | Kết quả |
| --- | --- | --- |
| Z1 | `436f9405c` | Kiểm VND trước khi tìm BM-10 giải trình. Z1-a xác nhận cùng `BudgetCurrencyError` và HTTP 422 `BUDGET.CURRENCY_NOT_REPORTING` như ASK. |
| Z2 | `e97e39785` | Audit theo từng tệp trong giao dịch giải trình. Tên sự kiện là `BUDGET_ATTACHMENT.ATTACHED` và `BUDGET_ATTACHMENT.REMOVED`. Z2-a kiểm cả id gắn lẫn id gỡ. |
| Z3 | `93918f4cb` | Z3-a và Z3-b trả 422 `BUDGET_ATTACHMENT.NOT_ATTACHABLE`. Z3-b còn kiểm dừng trước khi đọc BM-10 của dòng khác. |
| Z4 | `71bc0008a` | VD-45c kiểm phòng chưa từng có Cost Center. Z4-a kiểm hai trang của cùng năm theo thứ tự mã, tổng 2. |
| Z5 | `328222da1` | Giữ ca FK và thêm Z5-a để `TRUNCATE budget_review_lines CASCADE` chạm trigger, trả `keeps its picture` rồi rollback. |
| Z6 | `e615d80fa` | Ca chuyển quỹ dùng kỳ riêng. VD-54b giảm dự phòng qua API, dùng bàn giao vai Finance để giữ mã đầu. VD-53, VD-54, VD-54b và VD-57 đều xanh khi chạy riêng. |
| Z7 | `e4eab9e69` | Chuyển JSDoc, cập nhật README và thứ tự khóa, kiểm cả hai cột BM-10 của dòng đã ký. Guard số tiền 0 ở service chờ duyệt phạm vi mapper (GAP-13). |

### Kiểm tra cục bộ

- Kiểm nhanh theo `docs/guides/quy-trinh-code-ai.md`: `pnpm typecheck`, `pnpm exec eslint <tệp TS đã sửa>`, `pnpm exec prettier --check <tệp TS đã sửa>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm rules:format` đều xanh. `pnpm test:gates --maxWorkers=2` xanh 19 suite, 376/376 test.
- `pnpm openapi:export` trên Node 24 gặp lỗi phân giải module. Chạy lại cùng script bằng Node 22.15.0 với `--no-experimental-strip-types -r ts-node/register/transpile-only` rồi đối chiếu `git diff --no-index` cho kết quả khớp `openapi.json`.
- `pnpm test --runInBand src/modules/budgets/proposal/ask-form.service.spec.ts src/modules/budgets/review/explanation/review-explanation-form.service.spec.ts`: 6/6.
- `pnpm test:integration --maxWorkers=2` với `pool-transfer-answers-ask`, `review-explanation-needs-form`, `budget-review-table` và `department-budget-cycles`: 34/34 trên cụm PostgreSQL 18 cục bộ dành riêng cho test. Chạy riêng `pool-transfer-answers-ask.integration-spec.ts` với `--runInBand -t` lần lượt cho VD-53, VD-54, VD-54b và VD-57: mỗi lượt qua đúng một test.

### Kiểm thử đột biến

| Mã | Lệnh (qua pnpm) | Kết quả |
| --- | --- | --- |
| MUT-Z1 | `test --runInBand src/modules/budgets/proposal/ask-form.service.spec.ts -t Z1-a` | Bỏ `requireVnd` làm test đỏ vì BM-10 được chấp nhận. |
| MUT-Z3 | `test:integration --runInBand test/integration/budgets/review-explanation-needs-form.integration-spec.ts -t Z3-a` | Bỏ kiểm người tải làm test đỏ vì API trả 200. |
| MUT-Z3b | `test:integration --runInBand test/integration/budgets/review-explanation-needs-form.integration-spec.ts -t Z3-b` | Bỏ so `reviewLineId` làm test đỏ vì ứng dụng đọc tệp một lần. |

Hoàn tác từng đột biến ngay sau khi chạy. `git status --short --branch` sau khi hoàn tác chỉ có `## feat/d3-b...origin/feat/d3-b [ahead 7]`. Chạy lại 6 unit test và 34 integration test đều xanh. Các lượt đột biến chạy cục bộ nên không có link GitHub Actions.

### GAP

| Mã | Mục | Tệp | Việc thấy và hướng xử lý |
| --- | --- | --- | --- |
| GAP-9 | Z2 | `review-explanation-attachment.service.ts` | SPEC §11.7.3 mô tả gắn/gỡ tệp. Prompt sau review yêu cầu audit từng tệp. Dùng `BUDGET_ATTACHMENT.ATTACHED` và `BUDGET_ATTACHMENT.REMOVED` đã có trong module. |
| GAP-10 | Z3-b | `review-explanation-needs-form.integration-spec.ts` | Bổ sung kỳ vọng không đọc bytes của BM-10 ở dòng khác. SPEC §12.7 yêu cầu nhận diện đúng dòng trước khi đọc. Chỉ kiểm 422 sẽ bỏ lọt MUT-Z3b vì lớp gắn tệp cũng trả cùng mã. |
| GAP-11 | Z6 / VD-54b | `pool-transfer-answers-ask.integration-spec.ts` | §11.6 không nêu cách giữ mã đầu. Mỗi tổ chức có một Finance và mã mới cùng mục đích hủy mã trước của cùng nhân viên. Fixture bàn giao rồi khôi phục vai Finance qua API, nhờ đó lần chuyển thứ hai không hủy mã đầu. |
| GAP-12 | Z6 / VD-57 | `budget-adjustment-request.controller.ts`, `pool-transfer-answers-ask.integration-spec.ts` | VD-57 viết ENG rút đề nghị. API hiện có Finance từ chối qua `/decline`. Ca chạy riêng giữ fixture đóng đề nghị bằng đường hiện có và kỳ vọng 409 `NOT_OPEN`. Cần điều phối chốt cách dựng đúng hành động ENG rút. |
| GAP-13 | Z7 | `review-explanation-form.service.ts`, `budget-review.http-errors.ts` | Gate `module-layout` yêu cầu ánh xạ HTTP ngoài service. Muốn trả 422 `VALIDATION_ERROR` sau kiểm ở service cần cập nhật mapper ngoài danh sách tệp cho phép. Tạm dừng phần guard ở service, giữ kiểm tra 422 ở DTO và chờ duyệt phạm vi tệp. |

### Bàn giao và GitHub Actions

- Đã push bảy commit code lên `origin/feat/d3-b`. SHA cuối của code là `e4eab9e69eddfc19f6bf27c58a7cc93931019cca`. `git status --short --branch` ngay sau push chỉ có `## feat/d3-b...origin/feat/d3-b`.
- `gh workflow run ci.yml --ref feat/d3-b` và `gh workflow run nightly.yml --ref feat/d3-b -f ref=e4eab9e69eddfc19f6bf27c58a7cc93931019cca` đều trả exit 4 do GitHub CLI chưa đăng nhập. Chưa có run ID để chạy `gh run watch` hoặc dẫn link.
- `D:/FPT/FALL2026/NOTE MD/logs.txt` không tồn tại trên máy này. Nhật ký bàn giao dùng bản đang có trong workspace tại `D:/Đồ án/NOTE MD/logs.txt`.

## Merge dev (18/12)

Sau `git fetch origin`, cả `HEAD` và `origin/feat/d3-b` ở `5eed8bc0b828e5890e648c3000d4dbf7dee22a43`. `git status --short --branch` chỉ có `## feat/d3-b...origin/feat/d3-b`. `origin/dev` ở `bf65821725505f24d37f5e242b74175a2403fb86`, chứa `1dd6bc908`. Merge commit là `70254117c27fc5d83608d3da4ce99add4930caa5`, có hai parent theo thứ tự là SHA trước merge và SHA của `origin/dev`.

| Tệp xung đột | Cách giải |
| --- | --- |
| `test/http/platform/openapi-presentation.http-spec.ts` | Giữ hai chú thích. A-req bỏ 10 operation, còn 507. B thêm hai operation. Đặt kỳ vọng 509 theo OpenAPI đã sinh lại. |
| `docs/generated/routes.md` | Chạy `pnpm arch:routes`, cho ra 509 operation. |

`pnpm prisma generate`, `pnpm arch:graph` và `pnpm arch:routes` đều thành công. `pnpm openapi:export` trên Node 24 gặp lỗi phân giải module. Chạy lại script bằng `node --no-experimental-strip-types -r ts-node/register/transpile-only scripts/dev/export-openapi.ts` trên Node 22.15.0 thành công. Xuất lần nữa vào tệp tạm cho cùng SHA-256. So với `origin/dev`, đúng bốn path có thay đổi như ở làn B trước merge.

- `/api/v1/budget-adjustments`
- `/api/v1/budget-review-explanations/attachments`
- `/api/v1/budget-review-periods/{id}/lines/{costCenterId}/explanation`
- `/api/v1/departments/{id}/budget-cycles`

M1–M6 có đủ và đúng thứ tự (`20261231005800`, `20261231005900`, `20261231010000`, `20261231010100`, `20261231010200`, `20261231010300`). Nội dung M1–M4 khớp `origin/dev`, M5–M6 khớp làn B trước merge.

| Lệnh | Kết quả |
| --- | --- |
| Kiểm nhanh theo repo với `pnpm typecheck`, `pnpm exec eslint test/http/platform/openapi-presentation.http-spec.ts`, `pnpm exec prettier --check test/http/platform/openapi-presentation.http-spec.ts`, `pnpm arch:check`, `pnpm rules:check`, `pnpm rules:format` | Tất cả qua. |
| `pnpm test:gates --maxWorkers=2` | 376/376 qua trong 19 suite. Jest cảnh báo phải dừng một worker sau khi test kết thúc, exit 0. |
| `pnpm test:http --maxWorkers=2` với `openapi-response-examples`, `openapi-presentation`, `new-software-retired` | 35/35 qua trong 3 suite. |
| `pnpm test:integration --maxWorkers=2` với `budget-review-table`, `department-budget-cycles`, `pool-transfer-answers-ask`, `review-explanation-needs-form` | 34/34 qua trong 4 suite trên PostgreSQL 18 cục bộ dành riêng cho test. |
| `pnpm arch:docs:check`, `pnpm prisma validate` | Tệp sinh kiến trúc khớp và schema Prisma hợp lệ. |

`git diff --check` sạch trên bốn tệp xử lý khi merge. Diff toàn nhánh so với `origin/dev` còn báo hai dấu cách ngắt dòng Markdown ở `src/modules/budgets/README.md:76` có sẵn từ làn B.

### GAP và GitHub Actions

GAP-12 và GAP-13 đã được Owner chấp nhận theo D18-AC và D18-AD ghi trong tài liệu giao việc. Lượt merge không phát sinh GAP nghiệp vụ mới.

| Mã | Mục | Tệp | Việc thấy và hướng xử lý |
| --- | --- | --- | --- |
| GAP-14 | Tài liệu giao việc | `review/REVIEW-B-FIX-2026-12-18.md` | Không tìm thấy tệp review được dẫn trong các ref đã fetch của repo. Dùng SHA đã review và quyết định GAP-12/GAP-13 được nêu trực tiếp trong tài liệu giao việc. Đề nghị điều phối bổ sung đường dẫn đến bản review. |

Merge commit đã được push lên `origin/feat/d3-b`. Ngay sau push, `git status --short --branch` chỉ có `## feat/d3-b...origin/feat/d3-b`.

GitHub CLI đã xác thực bằng mã thiết bị. Hai lệnh dispatch trả exit 0.

- `gh workflow run ci.yml --ref feat/d3-b` chạy trên `fb90563d5a195529a34348e5cda89e17123faeb8`, commit chỉ bổ sung báo cáo sau merge. **8/8 job thực thi qua** trong 33 phút 40 giây. Job deploy được bỏ qua theo điều kiện workflow. [CI 50301580842](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50301580842).
- `gh workflow run nightly.yml --ref feat/d3-b -f ref=70254117c27fc5d83608d3da4ce99add4930caa5` ghim checkout của các job vào merge commit. **6/6 job qua** trong 30 phút 55 giây, gồm ba shard integration, integration tuần tự, flows và mutation. [Nightly 50301586209](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50301586209).
- `gh run watch 50301580842 --exit-status -i 30` và `gh run watch 50301586209 --exit-status -i 30` đều trả exit 0 khi theo dõi lần lượt. `gh run view` xác nhận cả hai kết thúc với `success`.
