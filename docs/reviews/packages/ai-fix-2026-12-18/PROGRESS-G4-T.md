# PROGRESS G4-T · 22/12/2026

Nhánh `tests/ai-fix-audit-1218`. SHA tooling T‑1 đến T‑6 `8d94bcd0a4bafde1b3746f1820f3fa3f69d9a0e3`. SHA nền `c57265d9d8440af4195b4e3b159632f997aaffb4`. SPEC G4 0.2.4 và prompt Bảo được đối chiếu trên `origin/docs/coordinator-2026-12-22c` tại `85bd4fa2dc4d4d4275dc49661df74bc300c6c8bd`.

| Task | Commit      | Kết quả                                                                                                                                 |
| ---- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| T‑1  | `fcb01d802` | Chế độ GATE và REPORT, kiểm ID, metadata, nhóm cặp A/B, cổng theo ô, `storedRelations` và hồi quy `legacy` của Trần.                    |
| T‑2  | `bd23442f8` | Chấm theo `errorKind` và mã invocation. Hóa đơn và Trần có thể nhận 503 hoặc timeout tổng hợp.                                          |
| T‑3  | `e0920281d` | Tính các khóa nhãn `null`, phân biệt với khóa vắng và giữ phép đo cũ cho `legacy`.                                                      |
| T‑4  | `8fc2d2d85` | Loại quan hệ `CONTRADICTS` có quote thiếu, rỗng hoặc không nguyên văn khỏi tử số độ đúng và recall. Giữ kiểm quote ở readings và pairs. |
| T‑5  | `9053178e7` | Ghi `calls` trong JSONL ngay cả khi chưa cấu hình thư mục raw. Đếm riêng mỗi lần gọi client, gồm lỗi parse.                             |
| T‑6  | `8d94bcd0a` | Ghi bốn tầng, so `selectedPass` bằng giá trị trên khóa có nhãn, đọc sidecar và phân biệt `MODEL`, `PAYLOAD_REJECTED` với lỗi hậu kiểm.  |

Các ca tiêm dùng `HttpAiServiceClient` thật với `FetchLike` thay thế trong runner. Nhánh 503 nhận HTTP 503 ở mọi lần thử. Nhánh timeout chờ ở tầng fetch đến khi deadline của client hủy. Hóa đơn vẫn chạy qua `InvoiceReadingRunService` và Trần qua HTTP route `ceiling-document-ai-check`. Runner đọc mã invocation từ cơ sở dữ liệu và ghi mã client ở trường riêng `clientErrorCode`.

## Kiểm thử

| Kiểm tra                                                                                                                                                                            | Kết quả                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm exec jest --config test/config/jest.ai-audit.cjs --runInBand --runTestsByPath test/ai-audit/score-ai-audit.ai-audit.ts test/ai-audit/score-ai-audit-observations.ai-audit.ts` | 46/46 test, 2 suite, PostgreSQL 17.12 cô lập.                                                                                           |
| Runner với PDF tổng hợp, `AI_UNAVAILABLE` và `AI_TIMEOUT` cho Hóa đơn và Trần                                                                                                       | 4/4 test runner. Đọc lại JSONL thấy 4/4 invocation đúng mã, hai tính năng đều có 0 lần gọi lỗi ngoài kịch bản và không có lỗi cấu trúc. |
| GATE với bộ tổng hợp đủ bốn ô mỗi tính năng và dữ liệu hồi quy Trần                                                                                                                 | Mã thoát 0, cả ba tính năng đạt.                                                                                                        |
| `pnpm typecheck`                                                                                                                                                                    | Mã thoát 0.                                                                                                                             |

Lệnh ESLint toàn repo của `pnpm lint` đạt mã thoát 0 khi chạy lại với Node heap 8 GiB. Lượt mặc định ban đầu hết bộ nhớ.

`pnpm test --maxWorkers=2 --silent` có 12.832 test đạt và 3 test lỗi trong tổng 1.221 suite. Cả ba lỗi nằm trong `src/modules/notifications/inbox/notification-target.recipients.policy.spec.ts`, ở phép tra `meDepartmentTransferGet` và `accessRequestGet`. Chạy riêng suite đó tái hiện 3 lỗi. Cây `src/` của SHA tooling và SHA nền đều là `5a07c58acfec90e13351dd2ee6d9b739c47a4aaa`.

`pnpm rules:check` kiểm tra 567 tệp và 4.248 liên kết, ghi nhận 0 lỗi. `pnpm rules:format` và kiểm Prettier trên báo cáo đều đạt. Dòng log bàn giao được ghi vào `D:/Đồ án/NOTE MD/logs.txt`, vị trí đang dùng trên máy này.

PR #291 đã đưa bản sửa `mysql2` vào `dev` tại `271531186dfdc0e81185dfaa1c7960952bac2844`. G4-T cherry-pick hai tệp dependency vào `2795ceb01e70072c28e31fea3cfcb87cd2f76c7c` và chạy [Backend CI #50973119861](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50973119861). Job quality chạy đạt 12.835/12.835 unit test trên Linux rồi đỏ ở gate `test-support-structure.gate-spec.ts` vì runner audit giả lập `businessToday` trực tiếp từ nhánh nền. Shard integration 1 còn có lỗi fixture ngân sách trong `spend-budget-check-years.integration-spec.ts` và `budget-harness-december.integration-spec.ts`.

Commit `c6bee25b0505803119ce018db4ef293e6ad10c1d` chuyển runner sang `pretendBusinessToday` và giữ khả năng đổi ngày nghiệp vụ theo từng bộ. Các gate đạt 376/376, nhóm audit và runner đạt 50/50 trên PostgreSQL 17.12, và kiểm tra test discovery đạt. [Backend CI #50974773931](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50974773931) chạy lại trên commit này. Các lượt kiểm tra tại chỗ dùng dữ liệu tổng hợp, còn overlay trên ứng viên và G4-DIAG thuộc lượt xác minh tiếp theo.

Lượt chạy lại đã đạt quality, HTTP contract, E2E smoke, integration tuần tự và job select. Shard integration 1 tái hiện hai lỗi fixture ngân sách của lượt đầu. `spend-budget-check-years.integration-spec.ts` nhận `EMPLOYEE.NOT_STARTED`. `budget-harness-december.integration-spec.ts` nhận `BudgetNotYourCostCenterError`. Hai shard còn lại vẫn chạy khi xác nhận thất bại này. Git xác nhận các cây `src/`, `test/support/`, `test/integration/`, `test/config/` và workflow CI trùng nhánh nền G4-T.

## Sửa sau review vòng 1

Đối chiếu SPEC-G4 0.2.6 tại `37a5d763f2c8e73b5f82a2a1b9a6e3bc9379a355`. Scorer chấm sai các ô của dòng Hóa đơn thiếu, giữ phép đếm `VERIFIED` sai trên dòng dư và kiểm tra trường của các dòng có mặt. Độ đúng tính cả nhãn `null`. Mẫu số độ phủ của Hóa đơn và Trần chỉ tính ô đúng có nhãn khác `null`. Với `SCAN`, `AI_UNAVAILABLE` và `AI_TIMEOUT`, `final: null` hợp lệ về cấu trúc. Mã invocation được chấm ở cổng ca lỗi.

Commit `5398e4ef6340dd49c0f20c703b37f67820b9c733` áp đúng patch `d2fd4f8d0a6e69eb6e73ac804d15d7ac6d218682` vào ba fixture ngân sách. Commit `9ba76ef35f04397526f1882774652566301836c2` sửa scorer và thêm test hồi quy. Commit `25bbcf8edd2981546ffc4ab17251e55b5c3f13ec` sửa hai assertion của VD‑1i để đáp ứng ESLint.

| Kiểm tra vòng 1                                                         | Kết quả                                                                                                                                             |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hai suite Jest audit với cấu hình `jest.ai-audit.cjs`                   | 66/66 trên PostgreSQL 17.12 cô lập. Trước khi sửa scorer, 7 ca mới của VD‑2g, VD‑2i, VD‑3b và VD‑3c đỏ theo kỳ vọng.                                |
| Ba suite integration ngân sách với cấu hình `jest.integration.cjs`      | 22/22 trên cùng phiên bản PostgreSQL trong một lượt chạy riêng.                                                                                     |
| `pnpm typecheck` và ESLint toàn repo                                    | Mã thoát 0.                                                                                                                                         |
| Backend CI trên `25bbcf8edd2981546ffc4ab17251e55b5c3f13ec`              | Shard 2 đỏ ở một ca KPI-2. Các fixture ngân sách đã qua CI. [Run #50990353874](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50990353874). |
| `access-request-timing-summary.integration-spec.ts` sau khi sửa fixture | 6/6 trên PostgreSQL 17.12 cô lập. Typecheck và ESLint của tệp sửa đạt.                                                                              |
| Backend CI trên `ebeea9e8d0731511fbfc3390cea7ee2c39fc0f1c`              | Xem kết quả từng job sau khi sửa fixture KPI-2. [Run #50997312416](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/50997312416).             |

Jest local dùng dependency đã cài sẵn. pnpm 11.1.3 chạy script với kiểm tra đồng bộ dependency ở mức cảnh báo do thiết lập `overrides` của `node_modules` lệch lockfile.

Ca KPI-2 kỳ vọng trung vị 200 giây. Đặt mốc duyệt cuối ở thời điểm cách mốc cấp 0,5 giây tái hiện kết quả 201 giây trên PostgreSQL 17.12. Code làm tròn 199,5 giây phê duyệt thành 200 và 0,5 giây cấp quyền thành 1 rồi cộng hai phần. Commit `ebeea9e8d0731511fbfc3390cea7ee2c39fc0f1c` dùng `setExactGrantTimings` để đặt đồng bộ các mốc theo số giây nguyên và giữ nguyên các kỳ vọng của test.

## MUT

Mỗi đột biến chạy riêng trên bản sao tooling. Suite sạch chạy xanh trước khi tiêm. Kết quả đỏ là lỗi assertion của VD được chỉ định.

| MUT     | Thay đổi                                            | VD bắt được          | Kết quả |
| ------- | --------------------------------------------------- | -------------------- | ------- |
| MUT-T1  | Áp độ đúng gộp cho từng ô                           | VD‑1                 | Đỏ      |
| MUT-T2  | Bỏ so mã invocation của ca lỗi                      | VD‑2                 | Đỏ      |
| MUT-T3  | Bỏ khóa nhãn `null` khỏi mẫu số                     | VD‑3                 | Đỏ      |
| MUT-T4  | Bỏ qua quote `null`                                 | VD‑4                 | Đỏ      |
| MUT-T5  | Đếm lỗi theo lượt được chọn                         | VD‑5                 | Đỏ      |
| MUT-T5b | Bỏ `parseStatus` khỏi điều kiện đếm lỗi             | VD‑5, `INVALID_JSON` | Đỏ      |
| MUT-T2b | Tính 422 dự kiến của `SCAN` là lỗi ngoài kịch bản   | VD‑2b                | Đỏ      |
| MUT-T1b | Cho qua mẫu số 0                                    | VD‑1d                | Đỏ      |
| MUT-T6  | Bỏ các fact đọc từ sidecar                          | VD‑6(b2)             | Đỏ      |
| MUT-T6b | Gán `BE_DOWNGRADE` cho mọi khóa vắng ở tầng 2       | VD‑6(f)              | Đỏ      |
| MUT-T1c | Bỏ `case-map.json` khi REPORT dùng layout `holdout` | VD‑1f                | Đỏ      |

Vòng 1 chạy lại đủ 11 đột biến cũ và 14 biến thể dưới đây. Hai suite đạt 66/66 ở đối chứng. Mỗi biến thể chỉ thay mã trong lượt Jest của chính nó và đỏ ở assertion của VD mục tiêu.

| MUT     | Đột biến                                                                                                                                  | VD bắt được  | Kết quả               |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------ | --------------------- |
| MUT-T7  | Tính lại lỗi cấu trúc khi lệch số dòng                                                                                                    | VD‑2g, VD‑3b | 4 ca đỏ               |
| MUT-T8  | Lần lượt bỏ `structure`, bỏ `legacy`, cho `unexpectedCalls` luôn đạt                                                                      | VD‑1h        | Cả 3 biến thể đỏ      |
| MUT-T9  | Bỏ ngoại lệ `recall_CONTRADICTS` tại `NEW/HAPPY`                                                                                          | VD‑1h        | Đỏ                    |
| MUT-T10 | Chỉ so `case` của cặp A/B hoặc chấp nhận `TUNE` trong `GATE`                                                                              | VD‑1i        | Cả 2 biến thể đỏ      |
| MUT-T11 | Dùng mã `UNAVAILABLE` cho `AI_TIMEOUT`, cho `SCAN` có ô `VERIFIED`, bỏ kiểm `lines` của `NOT_DOCUMENT`, hoặc nhận `EMPTY_REASON` khi rỗng | VD‑2h        | Cả 4 biến thể đỏ      |
| MUT-T12 | Giữ fact và task `TERM` trong yêu cầu model                                                                                               | VD‑6(b3)     | Đỏ                    |
| MUT-T13 | Đưa nhãn `null` vào mẫu số độ phủ                                                                                                         | VD‑3c        | Cả Hóa đơn và Trần đỏ |
| MUT-T14 | Chỉ miễn cấu trúc khi mẫu lỗi đúng                                                                                                        | VD‑2i        | Đỏ                    |

## GAP

| GAP   | Mục và tệp                                                                           | Việc thấy                                                                                                                                                | Quyết định hoặc đề xuất                                                                                                                                                                                              |
| ----- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GAP-1 | §0, §1.1, §4.1, VD‑1g · `score-ai-audit.ts`                                          | Thiếu `expect.storedRelations` ở mẫu có `TERM` cho hai cách phân loại. VD‑1g mô tả khóa đầu ra dư. §4.1 yêu cầu bộ giữ kín có đủ nhãn tầng lưu.          | Theo VD‑1g, khóa `TERM` quan sát được mà không có nhãn tạo `EXTRA_OUTPUT_KEY` và GATE mã 1. Khai `storedRelations` sai định dạng là lỗi đầu vào mã 2. G4-H kiểm đủ nhãn trước khi khóa bộ.                           |
| GAP-2 | §1.1, §2.4 · `score-ai-audit.ts`                                                     | Lệnh scorer chỉ có đường dẫn bộ đang chấm, trong khi Trần cần đo lại bộ cũ cùng lượt.                                                                    | Thêm `--legacy-dataset-root` và `--legacy-out-dir`. Dùng layout `holdout` của bộ Trần cũ và cùng `--run`. GATE có Trần trả 2 khi thiếu dữ liệu hồi quy. REPORT có thể in cột `legacy` khi truyền đủ hai cờ.          |
| GAP-3 | §1.3, VD‑1, SPEC nền §8.3 · `score-ai-audit.ai-audit.ts`                             | Một mẫu Hóa đơn đủ khóa có mẫu số `6 + 5 × số dòng hàng + 3 × số dòng thuế`, nên fixture không tạo được đúng 10 khóa như VD‑1.                           | Fixture G4 khai 10 khóa theo VD‑1. Scorer G4 dùng tập khóa khai trong nhãn, bộ sinh dữ liệu thật giữ schema đầy đủ và scorer chế độ cũ giữ kiểm schema nền.                                                          |
| GAP-4 | §1.2 · `score-ai-audit-errors.ts`                                                    | `EMPTY_REASON` gồm cả lý do không nêu việc. SPEC không quy định cách phân loại câu tự do trong scorer.                                                   | Dùng loại ca đã duyệt từ nhãn và chấm điều kiện đầu ra HTTP 200, parse `OK` và tập quan hệ không rỗng, tất cả `SILENT`. G4-H/G4-T2 chịu trách nhiệm xác nhận loại ca khi lập nhãn.                                   |
| GAP-5 | §2.4, §4.3 · `score-ai-audit-metadata.ts`, `ai-audit-analysis-observations.ts`       | Sidecar đầy đủ yêu cầu `factPeople`, còn ví dụ sidecar tối thiểu chỉ có `facts`. Danh sách overlay ban đầu cũng chỉ nêu tệp CLI chính.                   | `factPeople` và `questionPeople` lấy dưới từng `requestRef` khi có. Overlay cần chép thêm `scripts/dev/score-ai-audit-cells.ts`, `scripts/dev/score-ai-audit-errors.ts` và `scripts/dev/score-ai-audit-metadata.ts`. |
| GAP-6 | §0, T‑5 · `score-ai-audit.ts`                                                        | JSONL trước G4 không có `calls`. Tính lỗi gọi từ lượt được chọn sẽ thiếu dữ liệu.                                                                        | Chế độ cũ nhận JSONL cũ. GATE và REPORT yêu cầu JSONL có `calls` và trả 2 nếu trường này vắng.                                                                                                                       |
| GAP-7 | §2.3, T‑6 · `ai-audit-analysis-observations.ts`, `ai-audit-document-observations.ts` | G4-DIAG cần bằng chứng cụ thể để gọi nhánh hạ hoặc nghi ngờ nhãn. Tooling chỉ quan sát các tầng và không có quyết định của điều phối về từng trường hợp. | Ghi `UNKNOWN` khi xác định có hạ nhưng chưa xác định nhánh. Căn cứ `BE_MISSED`, `POLARITY` và `LABEL` được gắn trong G4-DIAG sau khi đọc bằng chứng.                                                                 |
| GAP-8 | §1.1 0.2.6 và R‑1 · `score-ai-audit.ts`                                              | §1.1 miễn ô vắng khi ca lỗi đạt §1.2. R‑1 vẫn báo lỗi nếu ô vắng thuộc dòng có mặt của `SCAN`, `HYBRID` hoặc `NOT_DOCUMENT`.                             | Chờ điều phối chốt phép chấm trường bị thiếu trong dòng có mặt của ca lỗi đạt §1.2. Giữ phép kiểm hiện tại cho trường hợp này. VD‑2g kiểm trường hợp thiếu cả dòng.                                                  |
