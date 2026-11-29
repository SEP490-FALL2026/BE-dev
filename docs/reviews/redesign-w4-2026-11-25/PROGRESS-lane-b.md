# Tiến độ đợt 4 làn B

Skill-first. Dùng executing-plans, test-driven-development, be-quick-check và verification-before-completion để triển khai và kiểm từng gói.

Nền là commit `86562437` của `feat/redesign-w4`. Worktree `D:/Đồ án/w4-lane-b` tách riêng. Cổng 0 xác nhận đợt 3 có trên `origin/dev`, migration cuối là `20261204000700` và grep khóa E5 rỗng.

| Gói        | Commit                             | Trạng thái   | Bằng chứng                      |
| ---------- | ---------------------------------- | ------------ | ------------------------------- |
| A-T1       | `46d88aa1`, `a7760410`, `d7dff37f` | B0 và B1 đạt | [A-T1](pkg/A-T1.md)             |
| A-POL2     | `51a3b96d`                         | B0 và B1 đạt | [A-POL2](pkg/A-POL2.md)         |
| B-SUBMIT-R | `be012662`                         | B1 đạt       | [B-SUBMIT-R](pkg/B-SUBMIT-R.md) |
| B-NEED-R   | `3f82146b`                         | B1 đạt       | [B-NEED-R](pkg/B-NEED-R.md)     |
| B-SPEND-R  | `54f4ea41`                         | B1 đạt       | [B-SPEND-R](pkg/B-SPEND-R.md)   |

## Kiểm tra local

- `pnpm install --frozen-lockfile --prefer-offline` và `pnpm prisma:generate` thành công.
- 7 spec unit chọn lọc có 102 test đạt. `pnpm test:gates --runInBand` có 346 test đạt.
- `pnpm typecheck`, `pnpm arch:check`, `pnpm rules:check` và Prettier đạt.
- ESLint toàn repo đạt khi chạy bằng Node 22 với `--max-old-space-size=8192`. Lượt chạy với heap mặc định hết bộ nhớ.
- OpenAPI export dùng Node 22 theo CI. `git diff --exit-code -- openapi.json` trả 0. Node 24.0.2 gặp lỗi phân giải `catalog.api` khi chạy export trên Windows.
- Sau ba refactor, 119 unit test trong 11 spec chọn lọc đạt. Typecheck, ESLint cho tệp thay đổi, kiểm tra kiến trúc, sơ đồ sinh lại, kiểm tra tài liệu và OpenAPI đều đạt.

## Cổng và bàn giao

- CI nền chạy tay trên `dev` có đúng commit `86562437`. Ba shard integration có lần lượt 256, 181 và 201 test đỏ. Cần kết quả B0 để đối chiếu từng test. [Run nền](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46043853099)
- Người giao việc đã cho phép push nhánh `feat/redesign-w4-lane-b` để chạy B0 trước khi refactor. Commit harness được push trước, sau đó mới push hai gói A.
- B0 lần đầu có 906 suite unit đạt. Hai spec integration W4 dừng khi dựng nhân viên vì mã dài hai ký tự. Job quality yêu cầu sinh lại sơ đồ module cho cạnh `requests` → `budgets`. [Run B0 lần đầu](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46092053644)
- Đối chiếu tên suite và tên test cho B0 lần đầu cho thấy 637 lỗi trùng run nền. 10 lỗi mới thuộc hai spec W4 và cùng xuất phát từ bước dựng mã nhân viên.
- Commit `a66c616f` sửa mã fixture và sinh lại sơ đồ bằng `pnpm arch:graph`. `pnpm arch:docs:check` đạt. [Run B0 sau sửa](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46109335421)
- B0 lần hai qua quality và spec rút khỏi hàng đợi. Spec đặc tả đỏ ở ba ca. Đã sửa dữ liệu K1 tháng, dùng một database cho toàn suite và ghi nhận hợp đồng HTTP thực tế của guard nhân viên chưa xếp phòng trong D-1.
- Commit `47bdf937` xác nhận ba bản sửa trên. Commit `d7dff37f` dùng builder phòng ban phù hợp ngày nghiệp vụ cố định cho ca không có Cost Center. [CI của `47bdf937`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46111328257) · [CI của `d7dff37f`](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46111552455)
- B0 đạt tại `d7dff37f`. Hai spec integration mới và job quality đều đạt. Đối chiếu tên suite và từng test cho thấy toàn bộ 637 lỗi integration còn lại đã có trong 638 lỗi trên run nền. [B0](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46111552455)
- B1 đạt tại `54f4ea41`. Hai spec integration W4 đạt. Job quality đạt 10.221 unit test và 346 test kiểm tra tĩnh. HTTP contract, integration tuần tự và smoke test cũng đạt. Toàn bộ 637 lỗi integration song song trùng tên suite và tên test với run nền. [B1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46114002889)
- Full test chỉ chạy trên CI GitHub.

## Review sau B1

- Harness mở chu kỳ ngân sách khi vừa tạo hoặc khi GET trả `DRAFT`, và chờ HTTP 201 ở route mở. Commit riêng `f07dde02`.
- Ca policy nhóm theo QĐ-116b xác nhận trưởng phòng rút được dòng đã duyệt nhu cầu đang chờ trình, với lý do bắt buộc. Ca
  tích hợp xác nhận Request đã trả về người xin vẫn ở trạng thái chi `RETURNED_TO_REQUESTER` sau khi từ chối thao tác rút
  của trưởng phòng.
- Quick check bằng Node 22 đạt `pnpm typecheck`, ESLint và Prettier trên các tệp sửa, `pnpm arch:check`,
  `pnpm rules:check`, `pnpm rules:format`, 346 test tĩnh và 94 unit test trong 4 spec liên quan. OpenAPI export không
  thay đổi `openapi.json`.
- CI tay tại `c4086786` đạt job quality (10.244 unit test, 346 test tĩnh), HTTP contract, integration tuần tự và smoke
  test. Hai spec integration W4 `request-single-characterization` và `head-withdraw-submission-queue` đều đạt.
  [CI tay sau review B1](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46125525574)
- Ba shard integration song song đỏ lần lượt 256, 180 và 201 test. Đối chiếu đường dẫn suite và tên đầy đủ từng test với
  run nền cho thấy 637 ca đỏ đều trùng nền, với 0 ca đỏ mới. Suite `device-return-task.integration-spec.ts` đạt ở lượt
  này, gồm ca nhắc trả thiết bị quá hạn từng ngày làm việc từng đỏ ở nền.
  [Run nền](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46043853099)

### D-2 cần Owner chốt kết quả chi theo mục phiếu

- `AccessRequestNotFoundError` dùng `NOT_IN_TICKET` cho phiếu, kể cả khi mục có trong phiếu nhưng người gọi không xem
  được (§7.6). `NO_SPEND_STEP` từ `SpendDecisionRefusedError` tiếp tục phát tín hiệu nội bộ `NO_OPEN_STEP`. Đề xuất C-SPEND
  dò quyết định gần nhất của người gọi để trả `ALREADY_DECIDED` khi gửi lại cùng quyết định, còn lại trả `NO_SPEND_STEP`
  đúng danh sách §8.3 #4.
- Với `STEP_NOT_PENDING`, đề xuất dò quyết định đã ghi như trên, sau đó dùng `NOT_CHECKABLE` khi bước tồn tại nhưng hiện
  không thể quyết. Policy giữ kết cục nội bộ `STEP_NOT_PENDING` để Owner chốt cách ánh xạ.
- Đề xuất C-SPEND chặn mục hai bước trước khi quyết bằng `USE_BATCH` theo §7.6. Nếu luồng một bước vẫn phát sinh
  `BOUNCED_TO_HEAD` hoặc `GROUP_USES_LINES`, đề xuất coi đó là vi phạm điều kiện đầu vào của luồng và xử lý ở service.
  Cả hai kết cục hiện chỉ có trong policy nội bộ.

## Gói nối giai đoạn 1 — Codex

Skill đã đọc: `ponytail` full; `superpowers:using-superpowers`, `executing-plans`, `test-driven-development`,
`verification-before-completion`, `using-git-worktrees`; repo `be-quick-check`; `api-and-interface-design`,
`git-workflow-and-versioning`; `openai-docs` cho CLI ping. Prompt/SPLIT-JOIN/SPEC/PLAN thắng hướng dẫn skill khi khác.

- Nền live sau `git fetch origin`: `4b5bc133d`, chứa `3c75d63f` và `SPLIT-JOIN.md`.
- Worktree `D:/FPT/FALL2026/Code/w4-join-b`, nhánh `feat/redesign-w4-join-b`; đã push upstream riêng.
- `pnpm.cmd install --frozen-lockfile --prefer-offline`: exit 0; `pnpm.cmd prisma:generate`: exit 0 (Prisma 7.9.1).
- Chỉ sửa file cột Bảo, dòng wiring/registry và generated được cho phép. Không đổi `PROGRESS-biz.md`, harness hoặc các service chỉ đọc.
- Pre-flight: C-NEED/C-SPEND dùng chung DTO đã có; lấy mục qua `visibleTicket`, không dùng `itemsOf` đã xóa.
- D-2 đã được chốt ở SPLIT-JOIN §4; dùng `SpendDecisionRepo.decisionOfLatestStep`, không tự đổi luật lô.
- Owner yêu cầu ping 4 giờ: Windows task `Codex-W4-Join-B-Ping-4h`, `PT4H`, first `2026-11-29T08:48:21+07:00`;
  `codex queue --resume` tới đúng thread, đã nhận ping trong thread; khi xong hoặc dừng cứng thì ping giữ nguyên trạng thái dừng. Script ở `NOTE MD/CodexCron/` ngoài repo.

| Gói     | sha                                | Ca SPEC                      | Lệnh kiểm + số thật                  | CI                                          |
| ------- | ---------------------------------- | ---------------------------- | ------------------------------------ | ------------------------------------------- |
| C-NEED  | `afdcf396` + sửa review `baef9d30` | §7.5 A–H, §7.9 C, §11.3 #2   | 26 unit pass / 0 fail; gates 349/349 | Xong; 0 đỏ mới, spec mới xanh `46224039363` |
| C-SPEND | `baef9d30`                         | §7.6 A–G, §7.14 IT, §11.3 #3 | 66 unit pass / 0 fail; gates 349/349 | Xong; 0 đỏ mới, spec mới xanh `46224039363` |

### Bàn giao trước quyết định registry (lịch sử)

- `openapi-example-manifest.ts` sau C-NEED: 399 dòng theo gate (400 nếu đếm phần rỗng sau newline cuối).
  Thêm import + spread message riêng C-SPEND sẽ vượt trần 400. Không tự tách file gộp ngoài quyền chỉ thêm dòng; cần điều phối nếu không có cách trong phạm vi.
- Prettier kiểm trực tiếp `docs/generated/routes.md` đỏ; kiểm bản HEAD bằng stdin cũng exit 1. Generator hiện cố ý ghi bảng Markdown chưa căn cột,
  còn `arch:docs:check` so byte với chính generator: không format tay hay sửa generator ngoài phạm vi. Giữ kết quả thất bại này; chưa gọi bộ kiểm toàn bộ xanh.

### C-NEED — bằng chứng local

- RED: spec mới fail `Cannot find module './ticket-need-decision.service'`, 0 test chạy.
- GREEN sau `git restore`: `CI=true pnpm.cmd test -- src/modules/requests/need-decision/ticket-need-decision.service.spec.ts src/modules/requests/need-decision/need-decision.service.spec.ts` = 23 passed / 0 failed (16 mới, 7 lẻ).
- Đột biến bỏ `orderByPosition`: `pnpm.cmd exec jest --runTestsByPath src/modules/requests/need-decision/ticket-need-decision.service.spec.ts --runInBand -t 'case H'` = 1 failed (H), 15 không chọn;
  bắt buộc `git restore -- src/modules/requests/need-decision/ticket-need-decision.service.ts`, rồi chạy lại 23/23 như trên.
- Lượt đầu thêm flags sau `pnpm test --` khiến Jest chọn rộng ngoài spec; đã hủy ngay, không dùng kết quả đó làm bằng chứng. Lượt đột biến dùng `exec jest --runTestsByPath` đúng 1 file.
- `pnpm typecheck`: exit 0 sau sửa kiểu fixture; ESLint mọi TS thêm/sửa: exit 0; `arch:check`: 0 vi phạm; `arch:capabilities --module requests`: 49 capability, 160 cạnh, 0 vòng.
- `rules:check`: 565 file / 4243 link / 0 lỗi; `rules:format`: exit 0. `test:gates`: 348 pass / 1 fail do manifest 401 dòng;
  chuyển đúng import/spread mã lỗi sang aggregator requests, chạy lại `test-support-structure`: 20 pass / 0 fail. Không nới gate.
- `openapi:export`: exit 0, đúng 1 operation mới (475 tổng); `arch:graph`, `arch:routes`, `arch:docs:check`: exit 0.
- Integration 14 ca đã viết, chưa chạy trên máy; ca đồng thời có 20 barrier mới, hai bên gọi HTTP thật.

| Ca SPEC  | Test                                                                       | Vị trí                                                                                                                                                            |
| -------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| §7.5 A–H | `it.each` A–H, chấm trước/đúng lựa chọn/replay/thứ tự                      | `src/modules/requests/need-decision/ticket-need-decision.service.spec.ts:78`; `test/integration/requests/request-ticket-need-decision.integration-spec.ts:121`    |
| §7.9 C   | Hai mục RETURN rồi mỗi mục gửi lại ghi chú riêng                           | `test/integration/requests/request-ticket-need-decision.integration-spec.ts:185`                                                                                  |
| §11.3 #2 | Need quyết ‖ rút mục, 20 lần, không ghi nửa                                | `test/integration/requests/request-ticket-need-decision.integration-spec.ts:243`                                                                                  |
| §7.6 A–G | Hai bước bị chặn, RETURN đúng lựa chọn, recheck/replay và lô giữ đích HEAD | `src/modules/requests/spend-approval/ticket-spend-decision.service.spec.ts:76`; `test/integration/requests/request-ticket-spend-decision.integration-spec.ts:151` |
| §11.3 #3 | Ticket quyết ‖ single quyết, 20 lần, một quyết định/cam kết                | `test/integration/requests/request-ticket-spend-decision.integration-spec.ts:251`                                                                                 |
| §7.14 IT | IT2 NOT_IN_CHARGE, IT1 hoàn tất 200, mục còn lại giữ nguyên                | `test/integration/requests/request-ticket-grant-in-charge.integration-spec.ts:33`                                                                                 |

Full test chỉ chạy trên CI GitHub.

### Lịch sử review cuối làn B và C-SPEND

- Đã đọc thêm `superpowers:requesting-code-review` và `superpowers:receiving-code-review`.
- Một reviewer độc lập chỉ đọc cả nhánh + file C-SPEND đang viết; không sửa file, không chạy test, không giao tiếp bên ngoài.
- Sửa Important G: unit tái hiện current head thấy mục nhưng không giữ bước, trả nhầm `NOT_IN_TICKET` (RED 1), rồi dùng `checkNeedDecision` trong service mới
  để trả `NOT_THE_ASSIGNEE` cho mục đã visible; không sửa service lẻ. Integration G dùng current head thật, bước giao người khác.
- Sửa Important replay lookup: 4 unit (raw pg connection error và `TransientDatabaseError`, cả hai gói) RED 4, rồi GREEN 42/42 unit mới;
  lỗi đọc replay trả `RETRYABLE TRANSIENT_FAILURE`, mục sau vẫn quyết. Lỗi lạ vẫn ném.
- Integration dùng `PrismaService` để đọc xác nhận (không SQL thô trong spec nghiệp vụ); precondition lấy `/budgets/mine`, khẳng định đúng Cost Center của `P-DES` và `runningUncommitted.amount = 0`.
- Hai race đặt barrier ngay trước hàm khóa thật `AccessRequestRepo.lockById`, chuyển tiếp nguyên hàm thật; 2 `DbTx` khác nhau tới barrier trước khi tranh khóa, lặp 20 lần.
- PATCH giá dùng `expectedUpdatedAt` mới mỗi lần (kể cả khôi phục); task cấp tạo bằng API cũ 201 và hoàn tất 200, không đổi contract cũ.
- Chỉnh mô tả OpenAPI cho đúng thứ tự: mục invisible vẫn ở position của nó, chỉ id ngoài phiếu đứng cuối.
- C-SPEND RED: thiếu service; GREEN ban đầu 21/21. Đột biến RETURN lấy mọi mục: ca D RED 1, 20 không chọn; đã `git restore` rồi GREEN 64/64 trong 4 spec.
- Sau sửa review, 6 spec liên quan GREEN 92/92 (19 unit C-NEED + 7 core; 23 unit C-SPEND + 43 core/policy/batch).
- Lint phát hiện complexity 14/12 ở `decideOne` sau bổ sung bắt lỗi lookup; tách đúng việc đọc replay thành `afterClosedStep`, không nới trần. Lint 2 service exit 0; 42 unit mới vẫn xanh.
- Kiểm support cuối: 348 pass / 1 fail do `api-coverage-manifest.ts` 402 dòng. Chưa nới gate.
- Sau câu hỏi xin ngoại lệ 1 dòng trống của `openapi-example-manifest.ts`, user trả lời `continue`; đã xóa đúng 1 dòng trống, file đúng 400 dòng theo gate.
- Đã hỏi tiếp ngoại lệ **2 dòng trống** của `api-coverage-manifest.ts` (398 nền + 4 import/spread = 402), đang chờ; chưa xóa hai dòng này.
- Run nền live `46116992628` đã tải và parser kiểm số đúng 637 test đỏ / 108 file theo cặp `(file, tên test đầy đủ)`.
- Chưa dispatch CI; integration/http chưa được tuyên bố xanh.

### Điểm dừng phạm vi trước quyết định registry 29/11 (đã gỡ)

- Đính chính câu hỏi trước: `api-coverage-manifest.ts` chỉ có **1 dòng trống**. Đề xuất cụ thể là bỏ dòng trống và comment một dòng
  `/** Inventory of exported HTTP operations. Add entries and HTTP tests together. */`, giữ nguyên mọi operation/import/spread và trần gate 400.
- Đã hỏi riêng ngoại lệ đúng 2 dòng này; **chưa có trả lời**, chưa xóa. PLAN §3.2/CODE-PROMPT luật 22 chỉ cho thêm dòng ở file gộp;
  prompt người giao việc giới hạn registry về file mảnh + dòng import/spread, nên dừng phần registry/commit C-SPEND/push/CI.
- Code C-SPEND và sửa review C-NEED còn nguyên trong worktree để xem; không rollback hay commit code khi gate còn đỏ.
- Kiểm mới nhất: 92/92 unit trong 6 spec; typecheck exit 0; ESLint mọi TS thay đổi exit 0; Prettier mọi TS thay đổi + OpenAPI + README module + tracker exit 0.
- Generator cuối: 476 operation, 49 capability / 162 cạnh / 0 vòng; `arch:docs:check` exit 0. Giữ failure Prettier trực tiếp generated như phần trên.
- Khi có trả lời: xử lý đúng 2 dòng được hỏi → test-support-structure (20 test) → ghi kết quả/commit theo gói → push nhánh B → dispatch CI →
  so từng cặp `(file, full test name)` với nền 637/108 → sửa đỏ mới tối đa 2 vòng → cập nhật tracker và ghi đè `NOTE MD/logsCodex.txt` ≤ 40 dòng.
- Cron vẫn bật mỗi 4 giờ, nhưng ping không thay thế câu trả lời đang thiếu và không được vượt điểm dừng này.

### Tiếp tục theo quyết định registry ngày 29/11

- User đã trả lời chính thức: giữ nguyên mọi dòng trống/comment trong `api-coverage-manifest.ts`; bỏ đúng 2 dòng C-SPEND mới thêm ở file gộp,
  nối `API_COVERAGE_W4_C_SPEND` qua file mảnh của làn B `api-coverage-manifest-w4-c-need.ts`. Quyết định này thay đề xuất xóa 2 dòng ở điểm dừng trước.
- Đã áp đúng cách nối này, không nới gate, không sửa manifest của Neon. `pnpm test:gates` đã đạt toàn bộ; không có gate khác đỏ.
- `pnpm test:gates` sau nối: **349 passed / 0 failed, 17 suite**. `api-coverage-manifest.ts` không còn diff so với commit sau C-NEED, giữ nguyên comment và dòng trống.
- Kiểm lại trước commit: 6 unit spec **92 passed / 0 failed**; `typecheck`, ESLint mọi TS thay đổi, Prettier TS/OpenAPI/README: exit 0;
  `arch:check`: 3268 module, 17711 cạnh, 0 vi phạm; `rules:check`: 565 file / 4243 link / 0 lỗi.
- Commit C-SPEND sẽ mang cả các sửa review của C-NEED đã ghi ở trên, đều nằm trong file sở hữu làn B; chưa coi integration/http xong cho đến CI.
- Đã commit `baef9d30`, push đúng nhánh `feat/redesign-w4-join-b`; dispatch bằng `gh workflow run ci.yml --ref feat/redesign-w4-join-b`.
  [CI làn B — 46224039363](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46224039363), source head `baef9d30224713a829387ad6e4c47aca1c2a1994`.
- Phương pháp so: khóa `(đường dẫn spec, tên test đầy đủ)`; so cả thông điệp lỗi trước code-frame/stack, bỏ mã màu terminal và thay riêng UUID `error.requestId`
  ngẫu nhiên bằng `<request-id>` khi so. Giữ nguyên lỗi gốc trong artifact đối chiếu; không bỏ mã lỗi, status, expected/received hoặc nội dung lỗi nghiệp vụ.
- Bản thân parser có self-check code-frame/mã màu, và đếm lại nền đúng 637/108; chưa kết luận 0 đỏ mới khi run chưa xong.

### Kết quả cổng cuối — 29/11

Skill đã đọc: `ponytail` full; `superpowers:executing-plans`, `superpowers:test-driven-development`,
`.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`; danh sách skill bổ sung ở đầu mục gói nối.

- **C-NEED xong**: commit `afdcf396` + sửa review trong `baef9d30`; 26/26 unit chọn lọc local; integration mới 14/14 trên CI.
- **C-SPEND xong**: commit `baef9d30`; 66/66 unit chọn lọc local; integration quyết chi 12/12 + IT theo phạm vi 1/1 trên CI.
- [Run 46224039363](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46224039363), source head `baef9d30224713a829387ad6e4c47aca1c2a1994`: overall **failure**.
  `quality`, `http-contract`, `integration-inband`, `e2e-smoke` xanh; ba shard integration đỏ; deployment bị skip.
- Quality: **10469 unit passed / 0 failed, 937 suite**; gates **349 passed / 0 failed, 17 suite**. Hai spec unit service mới đều PASS trong log quality.
- HTTP: **2872 passed / 0 failed, 125 file**. In-band: serial **100 passed / 0 failed, 14 file**; timing **31 passed / 0 failed, 8 file**.
- Integration song song: **5678 passed / 637 failed, 631 file**. Shard 1: 1921/256; shard 2: 1913/180; shard 3: 1844/201 (pass/fail).
- Artifact từng spec mới: `request-ticket-need-decision` **14/0** (shard 3), `request-ticket-spend-decision` **12/0** (shard 2),
  `request-ticket-grant-in-charge` **1/0** (shard 1). Tổng **27/27**; hai ca race chạy đủ vòng lặp 20 theo spec.
- Đối chiếu **từng cặp (file, full test name)** với [nền 46116992628](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628):
  cùng **637 test / 108 file**, **0 test đỏ mới**, **0 test nền hết đỏ**. Không phân loại theo tên file đơn thuần.
- So thông điệp sau bỏ màu và riêng UUID `error.requestId`: **628 khớp**, **8 chỉ khác UUID fixture**, **1 khác UUID và thứ tự hai vendor admin**.
  Tám trường hợp UUID đã kiểm cả quan hệ lặp của ID, giữ nguyên mọi chữ/kỳ vọng/mã lỗi/giá trị khác.
  Trường hợp vendor admin vẫn cùng `E-IT1 OWNER` và `E-IT2 ADMIN`, `working=true`, `vendorAdminsBelowMinimum=false`;
  nền và nhánh đều kỳ vọng danh sách rỗng, cờ true. Không coi thông điệp khác là khớp nguyên văn.
- Bảng đối chiếu đầy đủ 637 test và thông điệp ở mục dưới. Bằng chứng máy: `NOTE MD/CodexCron/ci-test-classification.json` giữ cả hai lỗi gốc,
  `ci-summary.json`, log nền/run mới, artifact `ci-46224039363/`, script `compare-ci.py` + `review-ci.py` có self-check và assert số đếm.
  Kiểm tra số fail trong artifact = số test parser phân loại = 637; không bỏ sót test đỏ vì parser.
- Registry theo quyết định chính thức 29/11: file gộp `api-coverage-manifest.ts` đúng 400 dòng, không đổi so với sau C-NEED,
  không xóa comment/dòng trống; C-SPEND nối qua fragment C-NEED của làn B. Không nới gate.
- OpenAPI/generated qua generator: **476 operation**, requests **49 capability / 162 cạnh / 0 vòng**; `arch:docs:check` exit 0.
- **D-n:** không có quyết định nghiệp vụ mới cần Owner; D-2 thực hiện nguyên SPLIT-JOIN §4.
- **Bàn giao:** giữ nguyên nợ N-1…N-7; fixture tạo ticket bằng repo vì C-SUBMIT chưa gộp. Điều phối gộp nhánh B và xử lý va chạm registry/generated với làn N;
  không merge/rebase, không mở PR. 637 lỗi nền chưa sửa. Prettier trực tiếp `docs/generated/routes.md` vẫn đỏ như HEAD nền, đã ghi nguyên kết quả;
  không sửa tay generated hoặc generator ngoài phạm vi.
- Windows task `Codex-W4-Join-B-Ping-4h` giữ chu kỳ PT4H; ping không tự mở lại việc sau trạng thái hoàn tất/dừng.
- Full test chỉ chạy trên CI GitHub.
- **Dừng sau báo cáo**, chờ điều phối gộp và review; không tự bắt đầu giai đoạn 2.

- Kiểm lại trước commit tracker: `typecheck`, ESLint mọi TS của nhánh, `arch:check`, `rules:check` đều exit 0; gates **349/349**; 6 unit spec **92/92**; OpenAPI export không drift, `arch:docs:check` exit 0.
- Đã đọc thêm `superpowers:systematic-debugging`: lượt gọi kiểm đầu dùng PowerShell `ErrorActionPreference=Stop` nên banner `$ tsc --noEmit` trên stderr bị coi là `NativeCommandError`;
  chưa có lỗi TypeScript hay gate đỏ. Gọi lại qua `cmd /c` để giữ nguyên output/exit code: typecheck exit 0. Không đổi code, assertion hoặc cấu hình gate.
- Sửa bản ghi tracker bị mất dấu do pipe ASCII của PowerShell; tái sinh nguyên bảng đối chiếu với pipe UTF-8, giữ nguyên mọi tên test và lỗi từ JSON gốc.

### Đối chiếu từng test đỏ — CI 46224039363 / nền 46116992628

Các thông điệp dưới đây bỏ mã màu, code-frame/stack và thay riêng requestId ngẫu nhiên theo phương pháp đã nêu.
`BASELINE_SAME_ERROR` là cùng thông điệp sau bước đó. Hai nhãn fixture giữ cả thông điệp nền và nhánh để kiểm lại khác biệt.

<details>
<summary>test/integration/budgets/commitment-release-by-day.integration-spec.ts</summary>

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › B-C1: a K2 seat of a request with months of use granted late gives back nothing before the months its end counts back to` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › B-C1: licensing tells the end of the seat the request made, in the chain and in the revocation` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › M-10: a K2 seat granted after its commitment began gives back the months and the days before the grant` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › RV-07: a K2 seat whose revocation is completed in the middle of a month gives back the rest of the year less the days used` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › a K2 seat granted late on the 25th gives back the days of that month before the grant, since the months it covers begin on the 25th` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › a K2 seat granted late whose term the contract cut gives back the month of the three held that comes before the ones the seat covers (approved 15/03, granted 01/04, the contract ends 20/05)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › a request to go on using of the chain gives back its own months; the request before it only what is left of its own` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › a request to go on using with months of use counts its months from the day after the end it renews: 15/06, 15/07 and 15/08 are June, July and August` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for a seat goes back by the day (RV-07, M-06, M-10; integration, real PostgreSQL) › the money held for a seat whose person is transferred goes back from the day of the transfer by the same months: the three that began on 15/03, 15/04 and 15/05` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/budgets/commitment-release-ledger-rule.integration-spec.ts</summary>

- `a commitment goes back once for the transfer of its right, by its own ledger (integration, real PostgreSQL) › R1: the right is taken away for ABRUPT_DEPARTURE in the grace: the total given back is what the transfer gave, from its day, and nothing more` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `a commitment goes back once for the transfer of its right, by its own ledger (integration, real PostgreSQL) › R1: the right is taken away for DEPARTURE in the grace: the total given back is what the transfer gave, from its day, and nothing more` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `a commitment goes back once for the transfer of its right, by its own ledger (integration, real PostgreSQL) › R1: the right is taken away for TIME_LIMITED_EXPIRY in the grace: the total given back is what the transfer gave, from its day, and nothing more` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `a commitment goes back once for the transfer of its right, by its own ledger (integration, real PostgreSQL) › R1: the right is taken away for TRANSFER in the grace: the total given back is what the transfer gave, from its day, and nothing more` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `a commitment goes back once for the transfer of its right, by its own ledger (integration, real PostgreSQL) › R2 (a): a transfer from before the release has no release of its own: the revocation by the transfer gives the commitment back, once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `a commitment goes back once for the transfer of its right, by its own ledger (integration, real PostgreSQL) › R2 (b): the commitment of the year that began in the grace goes back when the right is taken away; the year that gave back the day of the transfer does not again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/budgets/commitment-release-on-transfer.integration-spec.ts</summary>

- `the money held for the old rights of a transfer goes back once, the day it takes effect (integration, real PostgreSQL) › BLK-3: the revocation that follows the grace gives nothing back again, so the whole release is the part from the day the transfer took effect` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for the old rights of a transfer goes back once, the day it takes effect (integration, real PostgreSQL) › QĐ-111bg: gives back the months from the day the transfer takes effect, less the days used, with the reason and the reference of the transfer and the right` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for the old rights of a transfer goes back once, the day it takes effect (integration, real PostgreSQL) › a revocation that no transfer asked for still gives back by the day, as before` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for the old rights of a transfer goes back once, the day it takes effect (integration, real PostgreSQL) › gives back nothing of a commitment whose price a month was never kept` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for the old rights of a transfer goes back once, the day it takes effect (integration, real PostgreSQL) › gives back nothing the second time the same transfer is told, and creates no commitment for the new department` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the money held for the old rights of a transfer goes back once, the day it takes effect (integration, real PostgreSQL) › gives nothing back for a right whose price is not by the month (K4, K5), a right no request made, or a right of no commitment` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/budgets/spend-commitment-lifecycle.integration-spec.ts</summary>

- `the money held for a request goes back to the budget over PostgreSQL (US-06-06) › a grant that fails (AC-3, AC-7) › keeps the commitment while the grant is only failing, and gives all of it back when the IT Admin closes it as failed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/budgets/spend-commitments.integration-spec.ts</summary>

- `the commitment held when a request is approved over PostgreSQL (US-06-04, US-06-07, US-06-09) › one commitment for the cost that falls on the company (AC-1, AC-5) › QĐ-97c: leaves Finance nothing to record or confirm (no review of Finance exists), and the IT Admin can grant it at once (AC-2)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/budgets/transfer-grace-sweep-ledger.integration-spec.ts</summary>

- `the revocation the sweep opens and the commitment of the old right (integration, real PostgreSQL) › D-87 end to end: a transfer from before the release (no release the day of the transfer) gives the commitment back once, from the day the sweep ends the right` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the revocation the sweep opens and the commitment of the old right (integration, real PostgreSQL) › QĐ-111bg, BLK-3 end to end: the sweep of the grace takes the right away and the commitment, given back the day of the transfer, is not given back again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the revocation the sweep opens and the commitment of the old right (integration, real PostgreSQL) › R-49 and the commitment of the next year: the year the pass of 01/01 held after the transfer goes back whole when the right is given again, and the year the day of the transfer gave back does not again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the revocation the sweep opens and the commitment of the old right (integration, real PostgreSQL) › R-49 on a transfer from before the release: the grant that ends the old right gives its commitment back once, from the day it ends, and the sweep gives nothing after it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the revocation the sweep opens and the commitment of the old right (integration, real PostgreSQL) › R-49: given again on the same subscription in the grace, the commitment of the old right — which the day of the transfer gave back — is not given back again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/catalog/application-responsibility-http.integration-spec.ts</summary>

- `the responsible IT Admin of an application over HTTP (integration, real PostgreSQL) › the responsibility transfer (BB-4) › hands to the one already responsible without writing or auditing anything, and answers changed false` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the responsible IT Admin of an application over HTTP (integration, real PostgreSQL) › the responsibility transfer (BB-4) › lets the responsible IT Admin hand the application to another working IT Admin, audits who gave it to whom, and then refuses the one who gave it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the responsible IT Admin of an application over HTTP (integration, real PostgreSQL) › the responsibility transfer (BB-4) › m-05: a responsible IT Admin who has left but whose account nobody locked yet is not a working IT Admin: the application needs one, another takes it, and nobody hands it to the leaver` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the responsible IT Admin of an application over HTTP (integration, real PostgreSQL) › the responsibility transfer (BB-4) › m-05: when the responsible person is no longer a working IT Admin the application says it needs one, any IT Admin takes it for themselves only, and the Super Admin names any` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the responsible IT Admin of an application over HTTP (integration, real PostgreSQL) › the responsibility transfer (BB-4) › refuses another IT Admin while the application has a responsible IT Admin who works (403), and a person who is not a working IT Admin (422), changing nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `the responsible IT Admin of an application over HTTP (integration, real PostgreSQL) › the responsibility transfer (BB-4) › two IT Admins who take an application that needs one at the same moment: one gets 200, the other 403, and exactly one is responsible` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 1\n    + Received  + 1\n\n      Array [\n    -   200,\n    +   403,\n        403,\n      ]`.

</details>

<details>
<summary>test/integration/catalog/application-retirement-http.integration-spec.ts</summary>

- `the retirement of an application over HTTP (integration, real PostgreSQL) › US-04-01 AC-14: a perpetual purchase never holds an application, and needs no liquidation first` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `the retirement of an application over HTTP (integration, real PostgreSQL) › US-04-01 AC-9: is refused while assignments and a running subscription hold it, lists exactly them, and revokes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the retirement of an application over HTTP (integration, real PostgreSQL) › does not hold an application with an assignment that failed or ended, or a term that ran out; it holds one that ends today or never` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the retirement of an application over HTTP (integration, real PostgreSQL) › takes no seat under a retired application, from a request or from a baseline file` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/catalog/contract-link-integrity.integration-spec.ts</summary>

- `a contract link keeps the rule after it is made (integration, real PostgreSQL) › the plan of a linked subscription stays a plan of a shared stock › does not look at a plan that no contract holds` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: 200\n    Received: 409`.

- `a contract link keeps the rule after it is made (integration, real PostgreSQL) › the plan of a linked subscription stays a plan of a shared stock › lets the plan change again once the subscription is unlinked, and a plan that stays K2 or K4 never trips on its link` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: 200\n    Received: 409`.

- `a contract link keeps the rule after it is made (integration, real PostgreSQL) › the plan of a linked subscription stays a plan of a shared stock › refuses a plan that becomes K1 while a subscription of it rests on a contract: 409 reason CONTRACT_LINKS, the plan and the link stay, and the database refuses too` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 4\n    + Received  + 2\n\n      Array [\n        409,\n    -   "PLAN.IN_USE_BLOCKS_CHANGE",\n    -   Object {\n    -     "reason": "CONTRACT_LINKS",\n    -   },\n    +   "PLAN.WORKSPACE_PROFILE_BLOCKS_TYPE_CHANGE",\n    +   undefined,\n      ]`.

- `a contract link keeps the rule after it is made (integration, real PostgreSQL) › the plan of a linked subscription stays a plan of a shared stock › refuses the same for K3 by the row (the route does not take K3 as a target, 422 PLAN.PROVISIONING_TYPE_NOT_SUPPORTED), and for a K4 plan that leaves` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/catalog/plan-constraints.integration-spec.ts</summary>

- `plans and workspace profiles (integration, PostgreSQL constraints) › plans › ties the pricing model to the kind: K1 and K2 have one, K3 and K5 have none, K4 either (it is bought once, B-5)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBeNull()\n\n    Received: "23514"`.

- `plans and workspace profiles (integration, PostgreSQL constraints) › workspace profiles › exists only for a K2, K3 or K4 plan (trigger; X-IT.4b lets a K4 plan with an admin console have one)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

</details>

<details>
<summary>test/integration/catalog/plan-key-binding.integration-spec.ts</summary>

- `the key binding of a plan over HTTP (integration, real PostgreSQL) › a subscription of a plan bundled with the machine › is refused: nothing is bought for such a plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "SUBSCRIPTION.PLAN_HAS_NO_SUBSCRIPTION"\n    Received: "SUBSCRIPTION.PERPETUAL_IS_LICENSE_LOT"`.

- `the key binding of a plan over HTTP (integration, real PostgreSQL) › changing a plan › refuses to change the binding of a plan that has a perpetual purchase (KEY_BINDING_PURCHASES)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/catalog/plan-terms-constraints.integration-spec.ts</summary>

- `plan terms and opinions (integration, PostgreSQL constraints) › plan_terms › keeps a numeric install limit at one device or more, and only for a K4 plan (trigger)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `plan terms and opinions (integration, PostgreSQL constraints) › plan_terms › moves the plan to a kind that cannot hold a numeric limit only after the limit is gone (trigger)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

</details>

<details>
<summary>test/integration/catalog/seat-baseline-contracts.integration-spec.ts</summary>

- `what licensing reads of catalog and organization (integration, real PostgreSQL) › CatalogApi, the facade of catalog › locks the subscription FOR UPDATE until the transaction ends, so a change of its seats waits` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: false\n    Received: true`.

- `what licensing reads of catalog and organization (integration, real PostgreSQL) › CatalogApi, the facade of catalog › names an internal plan, which has no subscription and no seats bought` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 0
      + Received  + 4

      @@ -2,14 +2,18 @@
          "allowsMidTermReduction": false,
          "applicationId": "a59c41dc-2286-4073-93eb-ce19812bad09",
          "applicationKind": "INTERNAL",
          "applicationName": "App 10",
          "applicationStatus": "APPROVED",
      +   "keyBinding": null,
          "kind": "PLAN",
          "missing": Array [],
      +   "monthlyUnitPriceMinor": null,
          "planId": "cf62b94b-9d09-42e8-970a-8c753e9e6bae",
          "planName": "Plan 11",
          "provisioningType": "K5",
          "purchasedQuantity": null,
      +   "referenceCommitmentMonths": null,
          "status": null,
          "subscriptionId": null,
      +   "subscriptionLineId": null,
        }
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 0
      + Received  + 4

      @@ -2,14 +2,18 @@
          "allowsMidTermReduction": false,
          "applicationId": "3dc3c750-b37f-4382-8d9e-02a86af228d2",
          "applicationKind": "INTERNAL",
          "applicationName": "App 10",
          "applicationStatus": "APPROVED",
      +   "keyBinding": null,
          "kind": "PLAN",
          "missing": Array [],
      +   "monthlyUnitPriceMinor": null,
          "planId": "9172f652-0ff8-41bc-9863-94b0d2843bc5",
          "planName": "Plan 11",
          "provisioningType": "K5",
          "purchasedQuantity": null,
      +   "referenceCommitmentMonths": null,
          "status": null,
          "subscriptionId": null,
      +   "subscriptionLineId": null,
        }
  ```

- `what licensing reads of catalog and organization (integration, real PostgreSQL) › CatalogApi, the facade of catalog › names the plan, the application and the seats bought of a subscription` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 0
      + Received  + 6

      @@ -2,18 +2,24 @@
          "allowsMidTermReduction": false,
          "applicationId": "d7722249-4357-49f0-86cc-07898bddf114",
          "applicationKind": "SAAS",
          "applicationName": "App 1",
          "applicationStatus": "APPROVED",
      +   "keyBinding": null,
          "kind": "SUBSCRIPTION",
          "missing": Array [
            "START_DATE",
            "BILLING_CYCLE",
            "UNIT_PRICE",
          ],
      +   "monthlyUnitPriceMinor": null,
          "planId": "c38f35a2-9e6a-413b-87bb-de9eab051759",
          "planName": "Plan 3",
          "provisioningType": "K2",
          "purchasedQuantity": 100,
      +   "referenceCommitmentMonths": null,
      +   "responsibleItAdminEmployeeId": "c44bfd4e-2da5-4cd9-b5a7-17f058da304d",
      +   "seatCounting": "FIXED",
          "status": "DRAFT",
          "subscriptionId": "d80cbb03-957f-4364-91cb-4a6d83aec6f4",
      +   "subscriptionLineId": null,
        }
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 0
      + Received  + 6

      @@ -2,18 +2,24 @@
          "allowsMidTermReduction": false,
          "applicationId": "747b387e-bff5-46cc-bbe5-588456cd6b9a",
          "applicationKind": "SAAS",
          "applicationName": "App 1",
          "applicationStatus": "APPROVED",
      +   "keyBinding": null,
          "kind": "SUBSCRIPTION",
          "missing": Array [
            "START_DATE",
            "BILLING_CYCLE",
            "UNIT_PRICE",
          ],
      +   "monthlyUnitPriceMinor": null,
          "planId": "823ace2b-b54a-4624-bf60-71e2c06013e7",
          "planName": "Plan 3",
          "provisioningType": "K2",
          "purchasedQuantity": 100,
      +   "referenceCommitmentMonths": null,
      +   "responsibleItAdminEmployeeId": "2a4842bd-8098-4efe-b870-8a29d2dfad5c",
      +   "seatCounting": "FIXED",
          "status": "DRAFT",
          "subscriptionId": "a1138a05-29df-4bf0-a5f8-1cd0b7d1da54",
      +   "subscriptionLineId": null,
        }
  ```

- `what licensing reads of catalog and organization (integration, real PostgreSQL) › CatalogApi, the facade of catalog › says a subscription with all its data is active and lacks nothing, and a draft what it lacks (US-04-03 AC-6)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `what licensing reads of catalog and organization (integration, real PostgreSQL) › CatalogApi, the facade of catalog › says the seats bought are not known while the subscription has no quantity` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/catalog/seat-guards-http.integration-spec.ts</summary>

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › US-04-02 AC-9: the suggestion to consider a K2 plan, which blocks nothing › counts people, not assignments, and leaves out what ended, failed or sits on a K2 plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: A personal right of a K1 plan names its months and the day its billing counts from`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › US-04-02 AC-9: the suggestion to consider a K2 plan, which blocks nothing › is a hint only: saving and granting go on as usual` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: A personal right of a K1 plan names its months and the day its billing counts from`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › US-04-02 AC-9: the suggestion to consider a K2 plan, which blocks nothing › shows it from three different people on K1 plans of the software, and not before` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: A personal right of a K1 plan names its months and the day its billing counts from`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › US-04-03 AC-5: a cut of the seats waits for a grant that is being made, and then counts it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `Fewer than 1 backends reached a lock wait in time.`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › US-04-03 AC-5: the number of seats cannot go under the assignments that hold one, tasks waiting or failed included` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › US-04-03 AC-6: a draft takes no seat, from a request or from a baseline file, and says what it lacks` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › counts an assignment that begins later, which will hold its seat from that day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `changeSeats: expected 422, got 409 {"success":false,"error":{"code":"SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER","message":"The seats of a subscription are not edited: buy, correct or reduce them on its lines.","details":{"routes":["subscriptionLineSeatPurchase","subscriptionLineSeatCorrection","subscriptionLineSeatReduction"]},"requestId":"<request-id>"}}`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › does not count an assignment that failed, one that ended, or one of another subscription` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `changeSeats: expected 422, got 409 {"success":false,"error":{"code":"SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER","message":"The seats of a subscription are not edited: buy, correct or reduce them on its lines.","details":{"routes":["subscriptionLineSeatPurchase","subscriptionLineSeatCorrection","subscriptionLineSeatReduction"]},"requestId":"<request-id>"}}`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › lets a subscription with no seats bought yet have them set, with nothing to compare` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `changeSeats: expected 200, got 409 {"success":false,"error":{"code":"SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER","message":"The seats of a subscription are not edited: buy, correct or reduce them on its lines.","details":{"routes":["subscriptionLineSeatPurchase","subscriptionLineSeatCorrection","subscriptionLineSeatReduction"]},"requestId":"<request-id>"}}`.

- `the guards of the seats of a subscription over HTTP (integration, real PostgreSQL) › takes a seat as soon as the draft is complete, and a plan with no subscription is never a draft` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/catalog/shared-pool-subscription-http.integration-spec.ts</summary>

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the IT Admin who answers for the subscription (R-E03) › is judged again when a draft becomes active, whoever was named (F-001) › lets the person who answers be changed alone on an old K1 subscription whose cycle is no longer accepted (F-009)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the IT Admin who answers for the subscription (R-E03) › is judged again when a draft becomes active, whoever was named (F-001) › refuses the update that makes a draft active when the person stored lost the role` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `changeSeats: expected 422, got 409 {"success":false,"error":{"code":"SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER","message":"The seats of a subscription are not edited: buy, correct or reduce them on its lines.","details":{"routes":["subscriptionLineSeatPurchase","subscriptionLineSeatCorrection","subscriptionLineSeatReduction"]},"requestId":"<request-id>"}}`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the IT Admin who answers for the subscription (R-E03) › is left empty on data older than the rule: it is read and changed as before, with a warning` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `changeSeats: expected 200, got 409 {"success":false,"error":{"code":"SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER","message":"The seats of a subscription are not edited: buy, correct or reduce them on its lines.","details":{"routes":["subscriptionLineSeatPurchase","subscriptionLineSeatCorrection","subscriptionLineSeatReduction"]},"requestId":"<request-id>"}}`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the IT Admin who answers for the subscription (R-E03) › is needed to complete a draft, and a draft may be given the person before it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the commitment and the billing cycle (R-G01, R-E01, Q-09) › Q-09: a new write names only MONTHLY or ANNUAL, and a stored quarterly cycle is read with a warning and changed as before` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "SUBSCRIPTION.BILLING_CYCLE_UNSUPPORTED"\n    Received: "VALIDATION_ERROR"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the commitment and the billing cycle (R-G01, R-E01, Q-09) › R-E01: a K1 plan is for one month and paid by the month` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "SUBSCRIPTION.K1_MONTHLY_ONLY"\n    Received: "SUBSCRIPTION.K1_HAS_NO_SUBSCRIPTION"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the commitment and the billing cycle (R-G01, R-E01, Q-09) › stores a year paid by the month, a year paid by the year and a month paid by the month; a perpetual purchase takes none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the subscription that prices its plan (Q-04) › is refused to a draft and to a period a later one continues` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the subscription that prices its plan (Q-04) › leaves exactly one primary when two are set at the same moment, and never a 500` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the shared-pool fields of a subscription over HTTP (integration, real PostgreSQL) › the subscription that prices its plan (Q-04) › takes the flag off the one that had it, and one is the most there is` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

</details>

<details>
<summary>test/integration/catalog/subscription-constraints.integration-spec.ts</summary>

- `subscriptions (integration, PostgreSQL constraints) › QĐ-111an: an active subscription priced in dong with the snapshot of the same currency (rate 1, SAME_CURRENCY, no exchange rate) satisfies every constraint` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › QĐ-111an: holds the original price (amount and currency) together or none of it, from 0 to 10^15, in a currency of the table` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › gives a perpetual purchase no term at all: no end, renewal, notice, cycle, auto renewal or mid-term reduction (QĐ-49c)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › gives an internal application no subscription, and allows a perpetual purchase for licensed software only (trigger)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › holds the price fields together or none of them, and the conversion snapshot together or none of it (INV-04)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › is active only with its data complete: a start date, a price with its snapshot, a cycle for a term, a quantity for a purchase` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › keeps the dates in order: start before end, renewal at most a day after the end, notice before renewal` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › keeps the price between 0 and 10^15 minor units and the converted value between 0 and 10^18` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › makes a per-seat plan need the quantity to be active, and lets a flat-rate plan do without (trigger)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › refuses a currency that is not in the table and an exchange rate that does not exist (foreign keys)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › refuses a quantity below zero` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › refuses a subscription for a plan that does not exist (foreign key)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

- `subscriptions (integration, PostgreSQL constraints) › stores a draft with nothing known and a complete subscription` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "plans" violates check constraint "plans_key_binding_k4"`.

</details>

<details>
<summary>test/integration/catalog/subscription-expiry-http.integration-spec.ts</summary>

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › expiry=EXPIRED › does not list a plan by the month whose payment day has passed while seats are held: it goes on to the next payment day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › expiry=EXPIRED › does not list what is past its deadline when nobody holds a seat any more: nothing is left to adjust` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › expiry=EXPIRED › lists what is past its deadline while seats are still held, with the days past as negative days left` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › expiry=SOON › leaves out what is still far, what has no date to count from and a purchase made once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › expiry=SOON › lists from the point of adjustment to the day of the deadline, with the days left and what they count to` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › mine=true › goes with the expiry filter: the near ones of the caller` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › mine=true › lists only the subscriptions the caller answers for, and all of them when it is not asked` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the page › counts the total of the expiry filter, not of the whole list, and pages it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the page › refuses a value of the filters it does not know` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the period of a plan by the year › is EXPIRED only after the renewal day, counting the days past from it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the period of a plan by the year › stays SOON after the deadline to cancel while the renewal day is ahead, the days left to the deadline negative` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the rows › carry the logo of the application, null when none is set` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the rows › carry the seats of a shared pool: bought, held, free, and under revocation; none for a purchase made once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the rows › name who answers for the subscription and when it was created` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › the rows › say nothing of expiry when no filter is asked and a row is not near its point` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › what runs a period › says nothing of a draft, even with a renewal day three days away, nor of a period a later one continues` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the subscriptions near or past their adjustment point, over HTTP (integration, real PostgreSQL) › what runs a period › shows as SOON or EXPIRED on a row exactly the rows the filter finds, so the total of the filter is the count of the badges` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/catalog/subscription-owner-and-milestone-http.integration-spec.ts</summary>

- `subscriptions and perpetual purchases over HTTP (integration, real PostgreSQL): the owner department and the milestone for a cancellation › a subscription has no owner department (QĐ-113g) › refuses a department a caller names, on a declaration and on a change: the body takes no such field` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `subscriptions and perpetual purchases over HTTP (integration, real PostgreSQL): the owner department and the milestone for a cancellation › the milestone for a cancellation (US-04-03) › F5: a K1 term has no point of adjustment, so its alerts are empty whatever its dates say (the renewal says NOT_POOL_TERM)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `subscriptions and perpetual purchases over HTTP (integration, real PostgreSQL): the owner department and the milestone for a cancellation › the milestone for a cancellation (US-04-03) › lists exactly the subscriptions that warn about having no anchor, whichever way the data is combined` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

</details>

<details>
<summary>test/integration/catalog/subscription-vendor-admins-http.integration-spec.ts</summary>

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › activating (QĐ-110k) › asks nothing of a K1 plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › activating (QĐ-110k) › asks nothing of a K4 plan with no admin console (201), and asks it of one with (422 until the profile is whole)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › activating (QĐ-110k) › lets the draft be saved, refuses to make it active while the profile is short, and activates it once the profile names two IT Admins` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 200 "OK"`.

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › activating (QĐ-110k) › refuses a K2 plan with no profile: 422 SUBSCRIPTION.VENDOR_ADMINS_REQUIRED, nothing is written` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 201 "Created"`.

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › reading (QĐ-110u): who administers the plan, and two flags that never refuse › answers a subscription older than the rule (no profile) with no admins and both flags, and does not block it` — `BASELINE_FIXTURE_UUID_AND_ADMIN_ORDER`.

  Same unexpected E-IT1 OWNER and E-IT2 ADMIN, working=true, belowMinimum=false; fixture UUIDs differ and the two objects swap order. Expected admins=[] and belowMinimum=true in both runs.

  Nền:

  ```text
  expect(received).toMatchObject(expected)

      - Expected  -  2
      + Received  + 17

        Object {
          "ownerAccountEmailMissing": true,
          "status": "ACTIVE",
      -   "vendorAdmins": Array [],
      -   "vendorAdminsBelowMinimum": true,
      +   "vendorAdmins": Array [
      +     Object {
      +       "employeeCode": "E-IT2",
      +       "employeeId": "679f25d5-6cbe-4731-87ab-428cddefa4d0",
      +       "fullName": "Person E-IT2",
      +       "role": "ADMIN",
      +       "working": true,
      +     },
      +     Object {
      +       "employeeCode": "E-IT1",
      +       "employeeId": "f7285a38-c0c0-49a2-ba2c-f9df508f40ac",
      +       "fullName": "Person E-IT1",
      +       "role": "OWNER",
      +       "working": true,
      +     },
      +   ],
      +   "vendorAdminsBelowMinimum": false,
        }
  ```

  Nhánh:

  ```text
  expect(received).toMatchObject(expected)

      - Expected  -  2
      + Received  + 17

        Object {
          "ownerAccountEmailMissing": true,
          "status": "ACTIVE",
      -   "vendorAdmins": Array [],
      -   "vendorAdminsBelowMinimum": true,
      +   "vendorAdmins": Array [
      +     Object {
      +       "employeeCode": "E-IT1",
      +       "employeeId": "8528777e-24c3-441e-b2a5-4a3efe23d242",
      +       "fullName": "Person E-IT1",
      +       "role": "OWNER",
      +       "working": true,
      +     },
      +     Object {
      +       "employeeCode": "E-IT2",
      +       "employeeId": "fa609abf-39c0-4eb5-bd71-6bea21ab0f0e",
      +       "fullName": "Person E-IT2",
      +       "role": "ADMIN",
      +       "working": true,
      +     },
      +   ],
      +   "vendorAdminsBelowMinimum": false,
        }
  ```

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › reading (QĐ-110u): who administers the plan, and two flags that never refuse › flags the email missing, and the admins below two when one of them has left; the subscription still reads and changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `changeSeats: expected 200, got 409 {"success":false,"error":{"code":"SUBSCRIPTION.SEAT_COUNT_VIA_LEDGER","message":"The seats of a subscription are not edited: buy, correct or reduce them on its lines.","details":{"routes":["subscriptionLineSeatPurchase","subscriptionLineSeatCorrection","subscriptionLineSeatReduction"]},"requestId":"<request-id>"}}`.

- `the vendor admins of a subscription: the gate and the read (integration, real PostgreSQL) › reading (QĐ-110u): who administers the plan, and two flags that never refuse › is quiet for a plan that needs no admins: empty list, no email, no flag` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/dashboards/revocation-sla.integration-spec.ts</summary>

- `the report of the SLA of the revocations (integration, real PostgreSQL) › D-124: the sweeper of the overdue notices tells of the late departure and says nothing of the transfer past its deadline` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › RD-R1: a departure of a person with no department is in the report of the Super Admin, grouped under the key with no id, and in the report of no IT Admin` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › RD-R2: a departure with one task done and a right that never got a task is not finished before its deadline either; the day the deadline passes it is overdue, never finished and then overdue` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › an IT Admin reads only the departments in charge: no row, no figure of another department` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › answers the Super Admin and the IT Admin only` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › counts a window by the day it opens on: a range that holds none reports nothing, not a zero rate` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › gives the figures of the whole company to the Super Admin: completed, on time, overdue open, the median and the share` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › groups by department or by IT Admin, the ones with the most overdue first, named, and pages the rows` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › refuses a range that ends before it starts or lasts over a year, a source or a grouping that does not exist, with 422` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- ``the report of the SLA of the revocations (integration, real PostgreSQL) › tells departures from transfers with `source`, and gives each its own figures`` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the report of the SLA of the revocations (integration, real PostgreSQL) › the new requests of the people in the grace of their transfer › counts them, and the ones granted by the last day of the grace, in the scope of the reader` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

</details>

<details>
<summary>test/integration/devices/devices-acknowledgement.integration-spec.ts</summary>

- `the notice, the signed BM-06 and the acknowledgement of the holder (integration, real PostgreSQL) › W2-07 (b), (c), (e): hides NO_COLLECTOR machines from AWAITING_ACKNOWLEDGEMENT, blocks acknowledgement, and enables collector with H17 & working guard` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "employees" violates check constraint "employees_work_state_matches_status"`.

</details>

<details>
<summary>test/integration/devices/devices-register.integration-spec.ts</summary>

- `the register of company machines (integration, real PostgreSQL) › US-09-01 AC-9: a machine is not registered to a person who does not exist, is handing over, or on a day that cannot be` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: conflicting key value violates exclusion constraint "employee_placements_no_overlap"`.

</details>

<details>
<summary>test/integration/devices/devices-stop-request.integration-spec.ts</summary>

- `stopping collection on the holder request (integration, real PostgreSQL) › US-09-04 AC-3, AC-7, AC-12: any IT Admin completes it; the batch is then refused, the credential stays, and the registration keeps one projection` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `stopping collection on the holder request (integration, real PostgreSQL) › US-09-04 AC-7: an IT Admin who holds a machine asks and completes it themselves, and the request says so` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `stopping collection on the holder request (integration, real PostgreSQL) › the notices of a request (FX-T9c) › FX-T9c Review 2: an IT Admin who asks for their own machine is not told; the other IT Admins who can act are` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `stopping collection on the holder request (integration, real PostgreSQL) › the notices of a request (FX-T9c) › FX-T9c: when nobody is in charge, every IT Admin who can act is told, and not the holder` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/department-software-list-http.integration-spec.ts</summary>

- `the list of software of a department over HTTP (integration, real PostgreSQL) › changing the list (P16) › falls to every IT Admin while nobody who can act is in charge of the department` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the list of software of a department over HTTP (integration, real PostgreSQL) › changing the list (P16) › leaves one entry and one conflict when two IT Admins add the same place together` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   200,\n    -   409,\n    +   403,\n    +   403,\n      ]`.

- `the list of software of a department over HTTP (integration, real PostgreSQL) › the list of my department (P17) › is the list of the department the caller is placed in, and nobody names another` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/department-software-proposals-http.integration-spec.ts</summary>

- `the proposals for the list of software of a department over HTTP (integration, real PostgreSQL) › proposing › is told to every IT Admin who can act while nobody is in charge of the department` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      Expected: ArrayContaining ["f354e23f-4f4f-4922-9bfe-69cc522120d0", "dd63561d-7741-4448-9c00-ba625c593b3b", "eb0c69d9-4109-46b2-8a49-99f3908c6024"]
      Received: ["cc45fdd1-777f-428c-9e92-0290a65167e7"]
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      Expected: ArrayContaining ["7b44286e-db25-4573-acc8-4c9da93a9f3c", "9eaa591b-74e5-40f7-811b-b826287cdf79", "d034231d-d269-4276-9812-9c06c02c8e09"]
      Received: ["7a5c7f83-759e-4128-88fa-de9b89ce4b8d"]
  ```

- `the proposals for the list of software of a department over HTTP (integration, real PostgreSQL) › reading the proposals › pages newest first and then by id, the same pages twice, and filters by state` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/department-tools-http.integration-spec.ts</summary>

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › AC-13, F22: lists exactly the seats the people of the department hold, on any subscription, and the service accounts it owns, and none of another department` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › AC-13: lets the head of the department read it, and it is the same list` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › AC-17: refuses the head of another department, and the roles that have no business here` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › F22, US-07-05 AC-19: terminating is a K1 seat whose renewal was cancelled and no seat that only has an end day › does not tell a renewed seat, which ends on a day and goes on in the next record` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › F22, US-07-05 AC-19: terminating is a K1 seat whose renewal was cancelled and no seat that only has an end day › tells the K1 seat whose renewal was cancelled, until the end of the paid period, and the seat that has no revocation as not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › F22: groups by the department of the holder (QĐ-103d): a person of design on a subscription of finance is a tool of design, not of finance` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › answers 404 for a department that does not exist, 422 for a bad id or page, and has no way to write the list` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › does not list a seat that has ended, and counts the seats of every page in the summary` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the tools a department uses (US-03-06 AC-13, AC-17, F22, integration, real PostgreSQL) › shows a start that is only the day of recording with its label, never as a grant date` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

</details>

<details>
<summary>test/integration/licensing/handover-removed.integration-spec.ts</summary>

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source ABRUPT_DEPARTURE with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source DEPARTURE with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source GHOST_SEAT with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source MANAGER_NOT_NEEDED with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source RETURN with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source TIME_LIMITED_EXPIRY with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the handover confirmation is gone (integration, real PostgreSQL) › revokes a seat of a plan that loses data for the source TRANSFER_REVIEW with no duty, no hold and no notice: the IT Admin takes it and completes it at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/k4-key-pool-grant.integration-spec.ts</summary>

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09 (R-E05): a purchase is refused while the pool still has a free key; a withdrawn key is not free` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09 (US-07-01 AC-2): two IT Admins who give the same last key: one is served, the other is refused` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09: a K4 completion names its key; a K2 completion names none; nothing is written on a refusal` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09: a key promised to an open grant is not free: with none left the grant is refused and a purchase is allowed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09: grants K4 from a free key of the store and gives the key to the seat when the task is completed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09: refuses a key of another purchase, a key already given and a withdrawn key, with 409` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09: with the pool empty the IT Admin buys a key, imports it and gives it to the seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `BR-MF1-09: the grant of a K4 key from the pool (integration, real PostgreSQL) › BR-MF1-09c: a K4 key given from the pool records its purchase price as the cost avoided; a bought key records none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/license-assignment-revocation.integration-spec.ts</summary>

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › activeOnly › agrees with the stock summary for a K4 plan: the keys given out are the rights in force of its subscription` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › activeOnly › agrees with the stock summary: the people who hold a K1 plan are the rights in force of its subscription` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › activeOnly › counts and pages the rights in force on the same filter` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › activeOnly › lists all of them for false and without it, and refuses a value that is not a flag with 422` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › activeOnly › lists only the rights in force: not one that ended, and one that begins later is a right already` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › activeOnly › lists the holders of the keys of a K4 subscription, one person for each key given out` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › revocation on a row › follows the task as it is worked: taken, then in progress` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › revocation on a row › has none for a seat nobody is taking back, for one whose revocation was completed and for one whose only reason was taken back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › revocation on a row › is a revocation task, the one the routes of provisioning work on` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › revocation on a row › is the same for a personal account (K1) and for the holder of a key (K4)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › revocation on a row › names the task that is open for a seat, its state, and that it can be taken now` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › revocation on a row › says a task still in its grace is not claimable yet (the same claimableNow as the task itself)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the plan of a row › gives the logo the IT Admin pasted for the application` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the plan of a row › names the plan and its application with the logo of it, null while none was given` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the states of the task that is open › is not open once the task was closed as failed: the seat is held and nobody is taking it back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the states of the task that is open › is open while the task waits, and says so: QUEUED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the states of the task that is open › is still open when the task failed and waits for the decision of the IT Admin: FAILED, which the front end reads from status` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the states of the task that is open › is still open when the task waits for its next try: RETRY_SCHEDULED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the holders of a subscription and their revocation, over HTTP (integration, real PostgreSQL) › the states of the task that is open › is what the stock counts as being taken back: the plan revoking is the number of rows with a revocation` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/licensing-provisioning-task-read-contracts.integration-spec.ts</summary>

- `provisioning task read contracts (integration, real PostgreSQL) › answers the summary fields only in the list, and the rest in the detail` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `provisioning task read contracts (integration, real PostgreSQL) › measures the elapsed time of an open task at the moment of each read, so two reads apart differ by that time` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `provisioning task read contracts (integration, real PostgreSQL) › reads the long text columns of no task and takes the same number of statements for 3 tasks as for 12` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/my-software-http.integration-spec.ts</summary>

- `my software rights (integration, real PostgreSQL) › keeps a right that ended out of the current list and shows it among the ended ones; a failed grant is in neither` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › lets a person who holds the Employee role besides another role read their own list only` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › lists every right the Employee holds today or later, across K1, K2, K4 and K5, and nothing else` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › never shows the rights of another person, even of the same purchases` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › pages in a stable order, oldest start first then by id, with the same total on every page` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › reads a page in a fixed number of statements however many rights it holds, and never the key vault` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › reads the own list for every role and refuses an anonymous call` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › reads the status at the business day: a renewal that takes over later is upcoming and the old record is not about to end` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › shows a K4 right as granted and never the key of its purchase, an account identifier or a price` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › tells a grant not done yet, an open revocation and a K1 access running to the end of the paid period` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

- `my software rights (integration, real PostgreSQL) › tells the end day of a time-limited right and that it is about to end, and an end that passed as expired` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of MS-E1`.

</details>

<details>
<summary>test/integration/licensing/pool-grant-avoided-cost.integration-spec.ts</summary>

- `the cost avoided by a grant from the pool, and the grant that names no subscription (integration, real PostgreSQL) › P0-05: with no subscription named, the grant takes the primary subscription of the plan, else the one with a free seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: new row for relation "subscriptions" violates check constraint "subscriptions_active_term_monthly_price"`.

- `the cost avoided by a grant from the pool, and the grant that names no subscription (integration, real PostgreSQL) › R-E06 K2: a grant completed on 14/07 at a monthly price of 15 records 6 months and 90; the commitments are not touched` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the cost avoided by a grant from the pool, and the grant that names no subscription (integration, real PostgreSQL) › R-E06: a K1 grant is not from the pool, so nothing is recorded` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the cost avoided by a grant from the pool, and the grant that names no subscription (integration, real PostgreSQL) › R-E06: nothing is recorded for a grant with a purchase, and a second completion does not record again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the cost avoided by a grant from the pool, and the grant that names no subscription (integration, real PostgreSQL) › S1-04: a K1 grant buys its own seat in the same transaction, with no department asked` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-decision-http.integration-spec.ts</summary>

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › F08: after a hand-off a GET of the task reads the last error, the kind and the reason of the failure and the tries that the table kept` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › QĐ-77m: an IT Admin does not decide for themselves while another can, and the decision is marked when none can` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › QĐ-77m: when no other IT Admin can act, the one who is the beneficiary decides, and each decision is marked as made by oneself` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › US-07-04 AC-10: closing without a reason, with a blank one or a missing one closes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › US-07-04 AC-11: closing a failed revocation closes the task and leaves the assignment in force, the seat taken` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › US-07-04 AC-14: only an IT Admin decides; Finance, an employee and the Super Admin are refused and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › US-07-04 AC-6, AC-12 and US-07-01 AC-6: closing a failed grant fails its assignment and frees the seat, which can be granted again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › US-07-04 AC-8: retry puts the task back in the queue of the same channel, the failure gone, the seat still taken` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › US-07-04 AC-9, F08: nothing hands a failed task over by itself; the IT Admin does, with no evidence and the last error, failure kind and reason and tries kept, and the evidence is asked when the person completes it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › decides on a failed task only: every other state answers that it is not failed, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › lets the person whose grant failed be granted again as a new assignment, the failed one left in the history` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › refuses to hand over a task that is by hand already, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › retry and close at once, the close first, leave the task and its assignment consistent: closed, the assignment failed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › retry and close at once, the retry first, leave the task and its assignment consistent: queued again, the assignment in force` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what an IT Admin decides about a failed task, over HTTP (integration, real PostgreSQL) › two IT Admins closing one failed task at once: one closes it, the other is told it is not failed, the assignment fails once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-department-and-role.integration-spec.ts</summary>

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › SoD-5: the IT Admin who serves themselves (F24) › counts the other IT Admins in the transaction of the act, marks the audit event and tells the Super Admin once, when no other IT Admin can act` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › SoD-5: the IT Admin who serves themselves (F24) › does not mark or tell anything while another IT Admin can do the work, and the work is refused` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the evidence of the work by hand, for every kind of grant (F08, T-8) › K1: completing with no evidence, or with blank evidence, is refused 422 and the task stays in progress` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the evidence of the work by hand, for every kind of grant (F08, T-8) › K2: completing with no evidence, or with blank evidence, is refused 422 and the task stays in progress` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the evidence of the work by hand, for every kind of grant (F08, T-8) › K4: completing with no evidence, or with blank evidence, is refused 422 and the task stays in progress` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the evidence of the work by hand, for every kind of grant (F08, T-8) › K5: completing with no evidence, or with blank evidence, is refused 422 and the task stays in progress` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the grant target of a request (F20, rewritten for the shared pool) › grants a request of another department on a subscription of the seeded one: the seat is counted on that subscription (one pool for all departments)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the grant target of a request (F20, rewritten for the shared pool) › grants a subscription owned by another department than the one of the request: 201, the seat carries the department of the person` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the grant target of a request (F20, rewritten for the shared pool) › grants the subscription of the department of the request, and the seat carries the department of the person` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat and the work on a task: the department of the seat, the role and SoD-5 (integration, real PostgreSQL) › the role of whoever works the queue (F13) › refuses, in the services and not only at the guard of the routes, a person who is not an IT Admin: nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-failure-http.integration-spec.ts</summary>

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › LD-08: keeps at most 1000 characters of a connector error, the first ones, and a shorter one whole` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › US-01-04 AC-13: the most tries are fixed when the task is made, and a later change reaches only the tasks made after it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › US-07-04 AC-1: a temporary failure waits for its next try, longer each time, and shows the tries over the most allowed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › US-07-04 AC-2: a permanent failure is not tried again; the IT Admin has a decision to make, the seat stays taken and nothing is closed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › US-07-04 AC-3, AC-4: a AUTHENTICATION failure is not tried again, and its kind is kept for the ones who act on it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › US-07-04 AC-3, AC-4: a QUOTA_EXCEEDED failure is not tried again, and its kind is kept for the ones who act on it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › US-07-04 AC-7: when the last try fails too, the task is handled as a permanent failure, by the number the configuration gives` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › is the entry of the connector only: a task by hand, a task that does not exist and a task that is over are refused` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › records each failure in the audit trail as the system, with the kind and the tries, and never the technical detail` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › shows a failure of a task by hand as the kind NOT_DONE, so that it goes the same way` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what a failed try of the connector leads to, over HTTP (integration, real PostgreSQL) › with no retry allowed at all, the first temporary failure already needs a decision` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-grant-cancellation-transfer.integration-spec.ts</summary>

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › answers ENDED for a task that is already cancelled, and changes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › cancels a task being worked only with the evidence that the work was undone, and keeps it in the audit event` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › keeps the withdrawal of the requester and the departure of the beneficiary as before: a task nobody has worked needs no evidence` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › needs the confirmation also for a task waiting for its next try, and cancels it with it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › needs the confirmation for a task that failed, where a withdrawal would leave it to the IT Admin` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › needs the confirmation of the check with the vendor even for a task nobody has worked, and then cancels it with its assignment so the seat is free again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `cancelling the grant of a request for a beneficiary who was transferred (integration, F29) › never cancels a grant that is done: the person has a real entitlement, and the answer says so` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-grant-http.integration-spec.ts</summary>

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-1 (US-07-01): takes the seat from today and queues a manual task for the IT Admin in charge, who is named` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-11 (US-07-01): K5 needs no subscription, takes no seat anywhere, and refuses one if named` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-13 (US-07-01): once the baseline is closed an assignment with no request is refused by the API and by the database, and one of a request still works` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-15 (US-07-01): the assignment of a request is not marked as a baseline one while the baseline is open` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-17 (US-07-01): does not grant to someone who has left, and points to closing the request as cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-2 (US-07-01): two IT Admins granting the last seat at once: exactly one succeeds, the other is told the seats are gone` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   201,\n    -   409,\n    +   403,\n    +   403,\n      ]`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-4 (US-07-01): refuses a second seat for the person who already holds one on the subscription` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-6 (US-07-01): grants a seat again after the old one ended, as a new assignment that leaves the old one whole` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-7, AC-8 (US-07-01) and AC-4 (US-07-02): the card has the steps of the kind of provisioning, in the name of whoever works` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › AC-9 (US-07-01): grants only to a company account: a personal one, another company or no work email is refused` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › US-01-11 AC-4: a department with no IT Admin in charge still gets the task, in the general queue, with a warning` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › US-02-02 AC-15: does not grant to someone who starts after today, and writes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › audits the assignment and the task in the same transaction, without the account of the vendor` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › does not queue the grant of the own request of an IT Admin while another usable IT Admin can, and writes nothing (R-D1, QĐ-77m)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "PROVISIONING.ANOTHER_IT_ADMIN_NEEDED"\n    Received: "PROVISIONING.NOT_IN_CHARGE"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › refuses K3, which is only specified, and keeps no assignment or task` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: plan_change_blocked: LICENSE_LOTS`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › takes the subscription of the plan when a K1 or K2 grant names none; refuses one of another plan, or none that exists, or a plan with nothing to take a seat from` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the day the right begins is the day the task of the grant is completed (BR-MF1-06a, RV-04, S1-01) › BR-MF1-06a: a request made on 10/11 and granted on 13/11 begins on 13/11: granted_on is written, valid_from is not touched` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 409 {"success":false,"error":{"code":"EMPLOYEE.NOT_STARTED","message":"The employee has not started working in a department yet.","requestId":"<request-id>"}}`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the day the right begins is the day the task of the grant is completed (BR-MF1-06a, RV-04, S1-01) › BR-MF1-06a: a seat with no end asked for keeps none when it is completed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the day the right begins is the day the task of the grant is completed (BR-MF1-06a, RV-04, S1-01) › BR-MF1-06a: the end is the end the request asked for, a year from the completion at the latest (QĐ-106b)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › B-R1 (INV-07): a person with a term whose contract ended before the day of the grant gets no seat: 409 PROVISIONING.CONTRACT_ENDED, nothing written` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › INV-07: a right with no months (a key bought once) gives the seat of a person with a term the end of their contract, and one of staff none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › does not cut the end at the end of the calendar year, even when the subscription the seat is taken on is flexible (R-D03)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 409 "Conflict"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › gives the seat of a contractor the last day of the term, today plus the months minus a day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › gives the seat of an employee the last day of the term, today plus the months minus a day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › gives the seat of an intern the last day of the term, today plus the months minus a day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of a seat over HTTP (integration, real PostgreSQL) › the end of the seat comes from the request (INV-07, R-15, QĐ-98) › gives the seat of free internal software no end by term: it costs nothing and has no term to bind (R-H1)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/provisioning-k1-checklist.integration-spec.ts</summary>

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › is completed with every step ticked in order and the evidence; the card then shows when each was ticked, and the listeners read the mailbox lock` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-9`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses a checklist whose steps are of the other variant: a departure that sends only the renewal and the evidence is incomplete` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-17`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses a missing step: K1_CHECKLIST_INCOMPLETE, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-11`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses a step that is not done: K1_CHECKLIST_INCOMPLETE, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-12`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses a step ticked with no time: K1_CHECKLIST_INCOMPLETE, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-13`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses blank evidence: K1_CHECKLIST_INCOMPLETE, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-15`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses no checklist at all: K1_CHECKLIST_INCOMPLETE, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-10`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses no evidence: K1_CHECKLIST_INCOMPLETE, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-14`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who leaves: six steps, in order, the mailbox lock last › refuses the mailbox lock (6) ticked before the sign-out of the sessions (3): K1_CHECKLIST_OUT_OF_ORDER, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-16`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who still works: the renewal and the evidence, no mailbox › is completed with the two steps; the card shows them ticked and the listeners read no mailbox lock` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-18`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who still works: the renewal and the evidence, no mailbox › refuses the renewal ticked after the evidence, and a step sent twice` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-22`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who still works: the renewal and the evidence, no mailbox › refuses the step MAILBOX_LOCKED, which a person who still works does not have: COMPLETION_NOT_ALLOWED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-19`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who still works: the renewal and the evidence, no mailbox › refuses the step MAILBOX_PASSWORD_RESET, which a person who still works does not have: COMPLETION_NOT_ALLOWED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-20`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person who still works: the renewal and the evidence, no mailbox › takes a step done before the task was made, as the reset of the mailbox at the block is (D-64, QĐ-110b, QĐ-110c)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-21`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person with two K1 seats: the mailbox is locked by the last revocation only (R-1, S17, P28) › does not ask the lock of a person who still works, with one seat or two: two steps each` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-31`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person with two K1 seats: the mailbox is locked by the last revocation only (R-1, S17, P28) › does not ask the lock while another K1 seat of the person is not revoked: no task yet, its revocation withdrawn, or closed as failed (D-62, QĐ-111az)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-29`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person with two K1 seats: the mailbox is locked by the last revocation only (R-1, S17, P28) › does not count the revocations of another person or of another kind of grant` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-30`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person with two K1 seats: the mailbox is locked by the last revocation only (R-1, S17, P28) › lets exactly one of two completions made at once take the lock: the one that comes second is the last and is asked for it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-28`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person with two K1 seats: the mailbox is locked by the last revocation only (R-1, S17, P28) › refuses the lock on the first and the five steps on the last` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-27`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › a person with two K1 seats: the mailbox is locked by the last revocation only (R-1, S17, P28) › shows five steps on both cards while both are to do; the first is completed without the lock, and the second then shows six` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-26`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › a seat revoked for ABRUPT_DEPARTURE has the DEPARTURE checklist, nothing ticked, whether it is taken or not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-2`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › a seat revoked for DEPARTURE has the DEPARTURE checklist, nothing ticked, whether it is taken or not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-1`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › a seat revoked for GHOST_SEAT has the STILL_EMPLOYED checklist, nothing ticked, whether it is taken or not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-5`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › a seat revoked for MANAGER_NOT_NEEDED has the STILL_EMPLOYED checklist, nothing ticked, whether it is taken or not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-4`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › a seat revoked for RETURN has the STILL_EMPLOYED checklist, nothing ticked, whether it is taken or not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-3`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › a seat revoked for TIME_LIMITED_EXPIRY has the STILL_EMPLOYED checklist, nothing ticked, whether it is taken or not` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-6`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › follows the reasons that stand: a departure added to a return makes it DEPARTURE, and taken back it is STILL_EMPLOYED again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-8`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the card tells which checklist to tick › is on the detail only: a row of the list has none, and a revocation of another kind has none at all` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-7`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the evidence, and the other ways of completing › shows none for a K1 revocation completed before the checklist existed, and for one that was cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-25`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the evidence, and the other ways of completing › takes the evidence written beside the checklist when the checklist has none, and the checklist's own when both are written` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-23`.

- `the checklist of a K1 revocation, over HTTP (integration, real PostgreSQL) › the evidence, and the other ways of completing › tells a way that does not fit the kind before the checklist, and refuses a checklist for a kind that has none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1CL-24`.

</details>

<details>
<summary>test/integration/licensing/provisioning-k1-grant-checklist.integration-spec.ts</summary>

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is completed with both steps in order and the evidence › does not refuse a step ticked before the task was made or ahead of the clock: only the order counts` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is completed with both steps in order and the evidence › is final: a second completion is refused as before, and the card keeps what was ticked` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is completed with both steps in order and the evidence › keeps the steps with the task, completes it, tells the request, and shows what was ticked on the card` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is completed with both steps in order and the evidence › takes the evidence written beside the checklist, and the one in the checklist when both are sent` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › a step ticked with no time: refused, nothing kept` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › a step with done false: refused, nothing kept` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › both steps ticked and no evidence, in the checklist or beside it: refused` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › evidence only, as before the checklist: refused, telling the variant and the steps` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › no checklist and no evidence is the answer it always was: PROVISIONING_TASK.EVIDENCE_REQUIRED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › only the first step: refused, nothing kept` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a K1 grant is not completed without its checklist (PROVISIONING.K1_CHECKLIST_INCOMPLETE) › only the second step: refused, nothing kept` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a grant of another kind takes no checklist › K2: a checklist is refused with PROVISIONING.K1_CHECKLIST_NOT_ALLOWED and nothing is told of steps; evidence alone completes it as before` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › a grant of another kind takes no checklist › K5: the same` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › no field of the completion can carry a password or any secret: the body names steps, instants and a note, never a credential` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › the card tells which steps to tick › a K1 grant has the checklist GRANT with both steps, nothing ticked, from the moment the IT Admin presses "Grant"` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › the card tells which steps to tick › a grant of another kind has none: K2 and K5` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › the card tells which steps to tick › is on the detail only: a row of the list has none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › the steps keep their order and their names › a step of a revocation, or a step sent twice: PROVISIONING.K1_CHECKLIST_NOT_ALLOWED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › the steps keep their order and their names › a step the server does not know is a validation error, and so is a variant sent by the client` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the checklist of the grant of a K1 seat, over HTTP (integration, real PostgreSQL) › the steps keep their order and their names › the second step timed before the first: PROVISIONING.K1_CHECKLIST_OUT_OF_ORDER, telling the steps` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-lock-order.integration-spec.ts</summary>

- `the grant and the closing of a failed grant of one request for a group, on one subscription (integration, F25) › both finish: the closing takes the request before the subscription and the assignment, as the grant takes the request before the subscription` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-pool-purchase.integration-spec.ts</summary>

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09a (AC-2): refuses a purchase while the pool has free seats of the plan, even in another subscription of it, and keeps the refusal` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `SubscriptionDuplicatePlanError: The plan already has a live subscription: add seats to it or renew it instead of declaring another.`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09a (AC-2): refuses a purchase while the subscription named itself has free seats` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09a (AC-3, Q-36): with no seat free and one only being taken back, a purchase needs a reason; with one it adds a seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09a (AC-4): free seats of another plan do not stop a purchase on a plan that is full` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09a (DA4-20): the seats of a draft subscription of the plan are not free: a purchase is recorded` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `SubscriptionDuplicatePlanError: The plan already has a live subscription: add seats to it or renew it instead of declaring another.`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09b (AC-8): with the pool empty and nothing being taken back, a purchase needs no reason and buys one seat for one person` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › BR-MF1-09b (R-E05): a purchase on a plan that is not K2 or K4 is 422, and a grant with no purchase on a full pool is 409 with the free seats of the plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › G9-04 (BR-MF1-09b, BR-MF1-09d): every K1 grant buys the seat of its holder and records it as K1_SUBSCRIPTION` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › X-IT.7 (QĐ-110v): a grant that buys no seat, a refused purchase and a purchase made by the IT Admin who answers tell nobody` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › X-IT.7 (QĐ-110v): the seat a grant buys on a K2 pool is told once to the IT Admin who answers for it, with the request it was bought for` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › X-IT.7 (S-4): the seat bought by every K1 grant tells nobody` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › the grant takes the seat of the pool for a person of another department than the department that owns the subscription (QĐ-103d)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › the race of two grants for the last seat: one is 201, the other 409 SEAT_CAPACITY (US-07-01 AC-2)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   201,\n    -   409,\n    +   403,\n    +   403,\n      ]`.

- `the purchase recorded with a grant from the shared pool (integration, real PostgreSQL) › two grants with a purchase for an empty pool each buy their own seat: no seat is shared and none is lost` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   201,\n    -   201,\n    +   403,\n    +   403,\n      ]`.

</details>

<details>
<summary>test/integration/licensing/provisioning-queue-http.integration-spec.ts</summary>

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › QĐ-77m (US-01-05 AC-12): an IT Admin cannot work their own task while another IT Admin can, and can when none can, marked as such` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-01-11 AC-1, AC-4: the queue by default is the one of the IT Admin in charge, and the general one has the tasks nobody works` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-01-11 AC-7: a change of the IT Admin in charge of a department reaches the tasks made after it, and leaves the earlier ones with who was in charge` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-01-11 AC-8: when the IT Admin in charge has left, the tasks go to the general queue and the audit keeps who was in charge` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-01 AC-17: a person who left after the task was made cannot have it started, and the task is unchanged` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-02 AC-1, US-07-01 AC-12, US-07-02 AC-7: an IT Admin not in charge takes the task and completes it with evidence, under their own name` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-02 AC-2: ten days in progress change nothing: only a person completes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-02 AC-3: manual and connector tasks are in one queue and measured the same way; no one works the connector by hand` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-02 AC-5: completing without evidence, with a blank one or a missing one saves nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-02 AC-6, US-07-01 AC-5: not done is recorded as a failure, never as completed, and the seat stays taken` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › US-07-02 AC-7, US-01-11 AC-5, AC-6: Finance, an employee and the Super Admin cannot read or work the queue, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › keeps the order of work: completing or failing a task nobody has taken is refused, and taking it again is a no-op` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › lets another IT Admin take over a task in progress, and the audit says from whom` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › two IT Admins completing one task at once: one completes it, the other is told it is not in progress` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the queue of provisioning tasks over HTTP (integration, real PostgreSQL) › two IT Admins taking one task at once: both are answered, the second takes it over, and both are recorded` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/licensing/provisioning-revocation-complete.integration-spec.ts</summary>

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › AC-19: a seat whose access runs on ends at the end of the paid period, terminating until then, and still counts` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-DONE-11`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › AC-19: cutting the access earlier brings the end of the seat forward, once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-DONE-12`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › AC-5: locking the company account takes nothing back, and a completion without the state of the access is not stored` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-K1-LOCK`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › ends a seat the day the access was cut when that is sooner than the paid period, and never after it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-DONE-13`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › lets a paid period that ends today give the seat back today, with nothing left to do` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-DONE-14`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › refuses a cut with no day, no evidence or a day that is ahead, and a run-on access with a cut day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-DONE-10`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K1: the renewal is cancelled and the state of the access is kept (US-07-05 AC-5, AC-19) › takes no cut for a task that is not a K1 revocation, and answers 404 and 409 where they belong` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K2: the member is removed from the workspace (US-07-05 AC-1, AC-2, AC-4) › AC-1, AC-2, AC-17: the seat is free only once the account is removed, and nothing about money changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K2: the member is removed from the workspace (US-07-05 AC-1, AC-2, AC-4) › AC-4: an account the person removed themselves is completed with the note of who confirmed it, never without` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K2: the member is removed from the workspace (US-07-05 AC-1, AC-2, AC-4) › answers 409 to a completion of a task nobody took or that is completed, and changes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K2: the member is removed from the workspace (US-07-05 AC-1, AC-2, AC-4) › answers one completion and one 409 when two IT Admins complete at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K2: the member is removed from the workspace (US-07-05 AC-1, AC-2, AC-4) › ends the seat of someone who began today tomorrow: its period is never empty, so it counts one more day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K2: the member is removed from the workspace (US-07-05 AC-1, AC-2, AC-4) › refuses a completion with no evidence, a blank one or a way that does not fit, and the seat stays` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › K5: revoked outside the system (US-07-05 AC-8) › ends the assignment with the evidence, and no seat, subscription or money changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › a revocation that could not be done leaves the right where it was (US-07-05 AC-15) › keeps the assignment whole through the failure, the retry and the closing, and a new task can end it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › answers 409 NOT_REVOCATION to the completion and the access cut of the task of a grant, and it is unchanged` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › who works a revocation (US-07-05 AC-18, QĐ-77m) › AC-18: Finance, the Super Admin and an employee can neither complete nor cut, and the task is unchanged` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `completing a revocation by the kind of grant, over HTTP (integration, real PostgreSQL) › who works a revocation (US-07-05 AC-18, QĐ-77m) › an IT Admin who is the person revoked cannot complete it while another IT Admin can` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/provisioning-revocation-open.integration-spec.ts</summary>

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › BR-MF5-04: the timing and the notice a source may ask for › R-J08 đè mốc: a sudden departure on a seat in its grace leaves no day not before, so the seat can be taken at once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › BR-MF5-04: the timing and the notice a source may ask for › R-J08: every other source gives no timing: no day not before, taken at once, nobody told` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › BR-MF5-04: the timing and the notice a source may ask for › US-10-07 AC-18 hoàn tất: a task in progress whose day not before moved back (a reason with none was withdrawn) is not completed before it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › BR-MF5-04: the timing and the notice a source may ask for › US-10-07 AC-18: a seat in its grace is not taken before the day, with the day in the answer and nothing changed; it is on the day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › US-07-05 AC-12: opens for a person who left and keeps the seat until the work is done` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › a revocation the system opens on a rule, with nobody to name (QĐ-110c, QĐ-110p) › is not an IT Admin asking for their own seat: no self-execution is judged and nobody is told` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-OPEN-36`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › a seat has one task, however many reasons ask for it (QĐ-64a) › opens another task after the first was closed as failed, and the seat is still whole` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › an IT Admin who is the person revoked (QĐ-77m, US-01-05 AC-12) › is not restricted for a person who is not an IT Admin, and another IT Admin may ask for it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toMatchObject(expected)\n\n    - Expected  - 1\n    + Received  + 1\n\n      Object {\n    -   "created": true,\n    +   "created": false,\n      }`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › an IT Admin who is the person revoked (QĐ-77m, US-01-05 AC-12) › is refused while another usable IT Admin can ask, and the seat is untouched` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "ANOTHER_IT_ADMIN_NEEDED"\n    Received: null`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › an IT Admin who is the person revoked (QĐ-77m, US-01-05 AC-12) › may ask when no other IT Admin can, and the act is marked as self-executed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-OWN-IT`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › opens the task in the queue of the IT Admin in charge of the department of the holder today` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › which seat may be revoked › opens for K1 and for K5, the one that takes no seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-OPEN-23`.

- `opening the revocation of a seat, the one gate of every source (integration, real PostgreSQL) › which seat may be revoked › refuses a seat of K3, which has no revocation, and writes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: plan_change_blocked: LICENSE_LOTS`.

</details>

<details>
<summary>test/integration/licensing/provisioning-revocation-read-contracts.integration-spec.ts</summary>

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the card of a revocation in the list and the detail (LD-08) › shows a task of a grant with no revocation block, and a revocation with no request` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the card of a revocation in the list and the detail (LD-08) › shows the note of the plan about what to do before the seat is taken away on the card of a revocation, in the row and the detail, and null on a grant and when the plan has none (QĐ-110g, P14)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the hook a module that extends a revocation registers (US-07-05 AC-11) › can refuse to let the work start or end, and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 500 "Internal Server Error", got 403 "Forbidden"`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the hook a module that extends a revocation registers (US-07-05 AC-11) › does not take part in the task of a grant` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the hook a module that extends a revocation registers (US-07-05 AC-11) › is asked before the task is taken and before it is completed, and told after each` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the personal seats of a person and the revocation under way (US-07-05 AC-11, g6-offboarding-record) › leaves out a seat that ended, a seat of someone else and a service account` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the personal seats of a person and the revocation under way (US-07-05 AC-11, g6-offboarding-record) › lists the open personal seats with how each is taken away and the live revocation of each` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the personal seats of a person and the revocation under way (US-07-05 AC-11, g6-offboarding-record) › takes the same number of statements for 2 seats as for 6` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `TypeError: Cannot read properties of undefined (reading 'id')`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the seats whose access runs on to the end of a paid period (US-07-05 AC-19, BM-08) › names the person, the seat and the day the access ends, and only for those whose access still runs on` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-RD-5`.

- `the reads and the hook of a revocation (integration, real PostgreSQL) › the seats whose access runs on to the end of a paid period (US-07-05 AC-19, BM-08) › takes the same number of statements for 2 people as for 8` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-RD-6`.

</details>

<details>
<summary>test/integration/licensing/provisioning-revocation-withdraw.integration-spec.ts</summary>

- `withdrawing the reason of a revocation (integration, real PostgreSQL) › AC-22 US-07-05: cancels a task that failed, and one waiting for its retry` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `withdrawing the reason of a revocation (integration, real PostgreSQL) › cancel thu hồi: the cancel of a revocation that a reason still asks for is refused; a grant in progress is refused as before` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `withdrawing the reason of a revocation (integration, real PostgreSQL) › gỡ khi đang làm: a task in progress is cancelled for the IT Admin who took it, and left to be closed for another` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `withdrawing the reason of a revocation (integration, real PostgreSQL) › idempotent: taking back twice, on a task that is completed, or a reference that is not there, writes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/renewal-request.integration-spec.ts</summary>

- `the renewal of a right that ends on a day over PostgreSQL (US-05-14) › a request of its own, which approval turns into the record that follows (AC-1) › renews a paid right through the spend step, holds the cost for the new term and keeps the seats of every day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the renewal of a right that ends on a day over PostgreSQL (US-05-14) › a request of its own, which approval turns into the record that follows (AC-1) › renews a right of internal software: the old record keeps its end, a new one begins there and nobody is waited for` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the renewal of a right that ends on a day over PostgreSQL (US-05-14) › a seat that can no longer be renewed when the approval comes (apply) › fails the request, lets the cost go back and keeps the approval, when the seat was taken away meanwhile` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the renewal of a right that ends on a day over PostgreSQL (US-05-14) › a stay over twelve months in all (AC-3) › asks for no confirmation however many months the records run on without a break: the stay is counted and shown, never confirmed in words (QĐ-98)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the renewal of a right that ends on a day over PostgreSQL (US-05-14) › a stay over twelve months in all (AC-3) › asks for nothing for a short stay, and adds no step` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the renewal of a right that ends on a day over PostgreSQL (US-05-14) › who may ask, and for which right (US-05-14 AC-1) › refuses a right with no end date, one that another record follows, and a service account` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/renewal-window-extension.integration-spec.ts</summary>

- `the window and the IT extension of a renewal (integration, real PostgreSQL, BR-MF1-08) › BR-MF1-08d RV-03: approval opens an IT task EXTEND; the IT Admin extends the right › an extension task closed as failed ends the renewal as FAILED, writes no record that follows and leaves the right its old end` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the window and the IT extension of a renewal (integration, real PostgreSQL, BR-MF1-08) › BR-MF1-08d RV-03: approval opens an IT task EXTEND; the IT Admin extends the right › approval leaves the right as it is and opens the task; completing it writes the record that follows` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the window and the IT extension of a renewal (integration, real PostgreSQL, BR-MF1-08) › QĐ-111l: the time of use the holder enters › takes a right that goes on with no end for internal software: no new end date, none on the record that follows (R-46)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/return-request-conditions.integration-spec.ts</summary>

- `which seat may be returned, and what the return leaves behind over PostgreSQL (US-05-13) › a seat that was granted, in the same day (postcondition) and by a request that cannot be withdrawn (US-05-08) › ends a seat granted today on the day after, because its period is never empty` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `which seat may be returned, and what the return leaves behind over PostgreSQL (US-05-13) › a seat that was granted, in the same day (postcondition) and by a request that cannot be withdrawn (US-05-08) › tells the person who cannot withdraw a request that was granted which seat to return, and follows it (AC gắn rút)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `which seat may be returned, and what the return leaves behind over PostgreSQL (US-05-13) › what is refused, and leaves nothing behind › refuses a seat that has ended, a service account and a seat whose grant is not done; takes a K4 seat (BR-MF1-09)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `which seat may be returned, and what the return leaves behind over PostgreSQL (US-05-13) › when the revocation cannot be done (AC-8) › leaves the seat held and the return waiting, and fails the return only when the IT Admin closes the task` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/rule-seats.integration-spec.ts</summary>

- `what the rules of wasted seats read of licensing (integration, real PostgreSQL) › lists a person seat with the root of its chain, its plan facts, the revocation under way and the K1 access that runs on` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-RS-2`.

</details>

<details>
<summary>test/integration/licensing/saas-issue-department.integration-spec.ts</summary>

- `the reports of SaaS errors by department (integration, real PostgreSQL) › the IT Admin who is not in charge › reads the report of another department with scope=all and moves it, as before (the report is still handled by whoever is free)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/saas-issue-integrity.integration-spec.ts</summary>

- `what the database refuses about SaaS issues (integration, real PostgreSQL) › refuses to rewrite what was reported or who it was given to, and to delete a report (55000)` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 1
      + Received  + 1

        Object {
          "change": "assigned_it_admin_employee_id = '6ab883e9-ae59-42e0-ade1-c8c364f1385d'",
      -   "state": "55000",
      +   "state": null,
        }
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 1
      + Received  + 1

        Object {
          "change": "assigned_it_admin_employee_id = 'a5320b9d-8577-44fa-ae56-3ded2ffc0b22'",
      -   "state": "55000",
      +   "state": null,
        }
  ```

</details>

<details>
<summary>test/integration/licensing/saas-issue-notifications.integration-spec.ts</summary>

- `the notices of the reports of SaaS errors, over PostgreSQL (FX-T4a, FX-T4b) › SAAS_ISSUE_STATE_CHANGED › tells a reporter who is an IT Admin when another IT Admin handles their report` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the notices of the reports of SaaS errors, over PostgreSQL (FX-T4a, FX-T4b) › SAAS_ISSUE_STATE_CHANGED › tells the appointed substitute when the reporter answers` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: null value in column "organization_id" of relation "department_it_substitutes" violates not-null constraint`.

- `the notices of the reports of SaaS errors, over PostgreSQL (FX-T4a, FX-T4b) › SAAS_ISSUE_SUBMITTED › tells the appointed substitute when nobody is in charge, and tells Super Admin when no one acts` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: null value in column "organization_id" of relation "department_it_substitutes" violates not-null constraint`.

</details>

<details>
<summary>test/integration/licensing/shared-pool-next-period.integration-spec.ts</summary>

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › B2B-02 a grant that names a next period not started yet is 422 SUBSCRIPTION_NOT_GRANTABLE: the seat is taken on the period that runs, and nothing is bought on either` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › B2B-02 the next period adds no seat to give before it runs: an extra seat it bought is not free today, so a grant that buys is recorded on the period that runs` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › B2B-02 the seats carried to a next period not started yet are the same seats: ten seats and four people leave six free, not twelve` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › FX2-R1 a grant closed as failed gives back the seat of both periods: the right on the next period goes with it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › FX2-R1 a grant that buys a seat on the period that runs finds the seat of the next period too: one seat, two seats next, both held from its first day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › FX2-R1 a next period that buys fewer seats than the grant needs buys the seat itself, 201, since no department owns it (QĐ-113g) and it is always the pool` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › FX2-R1 a seat granted after the next period was recorded ahead goes on into it: ten seats and four people, five seats next, the fifth person holds the fifth from its first day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › FX2-R1 a seat that ends before the next period begins is not carried into it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › G9-01 (F-012) a next period still a draft leaves the period that runs grantable and pricing the plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › G9-01 a full pool whose seats were carried to a next period not started yet has no free seat: a grant buys, and one without a purchase is 409 SEAT_CAPACITY` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 409 "Conflict", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › G9-05 a grant that names a period a next period that runs took over is 422 SUBSCRIPTION_NOT_GRANTABLE, and buys nothing on it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 422 "Unprocessable Entity", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › S20-T4c (A1C-06) a seat granted to end after the renewal day still buys the seat of the next period of the pool` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › S20-T4c (A1C-06) a seat granted to end on the renewal day is not carried into the next period of the pool, and buys no seat for it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › S20-T4c (R2-8) a request granted after the IT Admin recorded the adjustment: the next period of the pool is full, the old one has a free seat, the grant succeeds and buys one more seat for the next period` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › S20-T4c a next period of the pool with room buys nothing: the seat carried takes the free one` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › V-6 a seat granted to end on the day after the renewal day of a plan by the year, the next period beginning that day, is carried and buys its seat: its last day is judged against the renewal day` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `G9-01 the shared pool between a renewal recorded and the next period (integration, real PostgreSQL) › V-6 a seat granted to end on the renewal day itself, the next period beginning that day, is still not carried and buys nothing (A1C-06)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/licensing/stock-summary.integration-spec.ts</summary>

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › mine › keeps the plans whose subscriptions the caller answers for, and counts only those` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › mine › lists every plan for false, absent, and for another IT Admin without mine` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › the figures agree with the lists they sum up › K2: the seats of the plan are those of its subscription in GET /subscriptions, and the free and being taken back are what the queue of grants reads` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › the figures agree with the lists they sum up › K4: the keys are the totals of GET /license-keys by state` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › what each kind of plan holds › counts the keys of a K4 plan: in the store (not withdrawn), given to a seat and withdrawn` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › what each kind of plan holds › counts the people who hold the personal account of a K1 plan, with no figure of a free seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › what each kind of plan holds › counts the seats of a K2 plan: bought, held from today on (a seat that begins tomorrow too, one that ended not), free and being taken back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › what each kind of plan holds › gives the logo the IT Admin pasted for the application, null for one with none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › what each kind of plan holds › names the plan, its application and the logo of it on each row` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › what each kind of plan holds › says the seats bought and free are not known for a flat rate` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › which plans are listed › lists one row for each plan that gives out seats, keys or accounts and has a subscription to give from, none for a draft, an ended subscription or an internal plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › which plans are listed › lists the one plan asked for, and none for a plan with nothing to count or that does not exist` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

- `the stock of the plans by what they give out, over HTTP (integration, real PostgreSQL) › which plans are listed › lists the plans by application and plan, and pages them with a total that agrees on every page` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/optimization/ghost-seat-g2-reclaim.integration-spec.ts</summary>

- `the board of wasted seats and the reclaim of a G2 (integration, real PostgreSQL) › US-07-05 AC-15: a reclaim closed as failed puts the G2 back to open, and it can be reclaimed again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the board of wasted seats and the reclaim of a G2 (integration, real PostgreSQL) › US-10-05 AC-5, AC-8: an IT Admin not in charge reclaims an open G2; the task is ABRUPT_DEPARTURE, in the queue at once, audited byInCharge false` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the board of wasted seats and the reclaim of a G2 (integration, real PostgreSQL) › US-10-05 AC-7, DA6-40: the summary keeps the four groups apart and says what internal software lacks` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBeGreaterThanOrEqual(expected)\n\n    Expected: >= 1\n    Received:    0`.

- `the board of wasted seats and the reclaim of a G2 (integration, real PostgreSQL) › answers 409 NOT_RECLAIMABLE for a G1, for a G2 already decided and for a closed one; 409 SEAT_NOT_REVOCABLE for a service account; 404 for an id that is none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/optimization/ghost-seat-g2.integration-spec.ts</summary>

- `G2: the seat of a person who left (integration, real PostgreSQL) › DA6-23: a listener that finds the recommendation locked does not wait; the next run settles it from the status of the task (ACCEPTED when the task carries its reason)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `G2: the seat of a person who left (integration, real PostgreSQL) › DA6-38: a paused recommendation whose seat chain holds no seat any more is left to its own item; an open one is closed SEAT_ENDED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `G2: the seat of a person who left (integration, real PostgreSQL) › US-07-05 AC-12: an open G2 learns of a task opened after it; the completed task ends it SEAT_ENDED (it carries another reason than this recommendation)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `G2: the seat of a person who left (integration, real PostgreSQL) › US-07-05 AC-15, DA6-02: a claim of the task changes nothing; a task closed as failed puts the G2 back to open` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `G2: the seat of a person who left (integration, real PostgreSQL) › US-10-01 AC-2, US-12-15 line 28: a person who left yesterday and still holds Jira gets an open ACTION G2, told to the IT Admin in charge` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toHaveLength(expected)\n\n    Expected length: 1\n    Received length: 0\n    Received array:  []`.

- `G2: the seat of a person who left (integration, real PostgreSQL) › US-10-01 AC-20, DA6-27: a K1 seat whose renewal was cancelled and whose access runs on to a day makes one decided G2 with that day, none twice, and closes after it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `no seat of E-G2-K1`.

</details>

<details>
<summary>test/integration/optimization/ghost-seat-return.integration-spec.ts</summary>

- `the return of the IT Admin and the end of a reclaim the head decided (integration, real PostgreSQL) › AC-10 (re-decision): after a return the head reclaims again 3 days later: the same first day, no second notice to the holder, and the reason is added to the same live task without a 23505` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the return of the IT Admin and the end of a reclaim the head decided (integration, real PostgreSQL) › AC-10, OI-02: the IT Admin returns it with a reason: the task is cancelled, the head is told, the due day counts again from today; a second return is 409, no reason is 422, a G2 is 409` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

- `the return of the IT Admin and the end of a reclaim the head decided (integration, real PostgreSQL) › AC-11, AC-12: after a return, a keep or an exemption of 6 months tells the holder the revocation is cancelled; an exemption of 13 months is 422 and tells nobody` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the return of the IT Admin and the end of a reclaim the head decided (integration, real PostgreSQL) › AC-12, AC-13 (Q-95, DA6-25): a task closed as failed leaves it RECLAIM_DECIDED; another IT Admin reclaims it again: a new task with the old first day, no notice, the duty with the head who decided` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the return of the IT Admin and the end of a reclaim the head decided (integration, real PostgreSQL) › US-10-07 AC-1, AC-2: a completed task ends the G3 ACCEPTED (the seat is gone: the next day it is not recommended again)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the return of the IT Admin and the end of a reclaim the head decided (integration, real PostgreSQL) › return while working: the IT Admin who took the task may return it (cancelled); another IT Admin is refused (409 TASK_IN_PROGRESS) and nothing changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/organization/department-contract-http.integration-spec.ts</summary>

- `department profiles, heads and the MANAGER role over HTTP (integration, real PostgreSQL): the contract the move of the departments keeps › department contract kept by the Wave 3 move › answers a new department with the exact profile wire` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 0\n    + Received  + 2\n\n    @@ -9,10 +9,12 @@\n        "head",\n        "headHistory",\n        "headHistoryHasMore",\n        "id",\n        "itAdmin",\n    +   "itCoverage",\n    +   "itSubstitute",\n        "memberCount",\n        "name",\n        "starting",\n        "status",\n        "successor",`.

- `department profiles, heads and the MANAGER role over HTTP (integration, real PostgreSQL): the contract the move of the departments keeps › department contract kept by the Wave 3 move › pages the list in code order with the exact pagination, and searches code and name ignoring case` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 0\n    + Received  + 2\n\n    @@ -7,10 +7,12 @@\n        "effectiveFrom",\n        "function",\n        "head",\n        "id",\n        "itAdmin",\n    +   "itCoverage",\n    +   "itSubstitute",\n        "memberCount",\n        "name",\n        "starting",\n        "status",\n        "updatedAt",`.

</details>

<details>
<summary>test/integration/organization/department-use-open-work.integration-spec.ts</summary>

- `what keeps a department in use: the open provisioning tasks (integration, F15) › BR-MF1-02/07: requester revision keeps both the department and its Cost Center in use` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what keeps a department in use: the open provisioning tasks (integration, F15) › QĐ-111bc: a paid request waiting for a head that is not named yet keeps the department and its Cost Center in use as well` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what keeps a department in use: the open provisioning tasks (integration, F15) › answers nothing for a department with no task` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what keeps a department in use: the open provisioning tasks (integration, F15) › does not count a task that is done or closed as failed, nor another department's` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what keeps a department in use: the open provisioning tasks (integration, F15) › is bounded: a page shorter than the total names the first by id and still counts them all` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

- `what keeps a department in use: the open provisioning tasks (integration, F15) › lists the tasks that are open for the department, by id, for the seats that carry the department and not for a seat that carries none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `grant: 403 {"success":false,"error":{"code":"PROVISIONING.NOT_IN_CHARGE","message":"Only the IT Admin in charge or an appointed substitute for this department may act on this task.","requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/personnel/departure-block-moment.integration-spec.ts</summary>

- `the block moment of a departure (integration, real PostgreSQL) › a handover with a last working day › announces nothing for a handover cancelled before the moment, and touches no request of the person` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `the block moment of a departure (integration, real PostgreSQL) › a handover with a last working day › announces the block once, on the first day the person is refused: machines end, every open request is cancelled, the Super Admin and the IT Admin are told` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

</details>

<details>
<summary>test/integration/personnel/departure-impact.integration-spec.ts</summary>

- `the impact of a departure, read and never written (integration, real PostgreSQL) › counts the subscriptions and the applications the person answers for in the catalog (R-8)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a departure, read and never written (integration, real PostgreSQL) › keeps the numbers it read with the record of the departure, read before the record changes anything` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a departure, read and never written (integration, real PostgreSQL) › lists the rights to take away, the requests the system closes, those it leaves to the IT Admin, what it gives back to the budget, and the deadline` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a departure, read and never written (integration, real PostgreSQL) › says a head who leaves needs a successor, as the caller judged it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a departure, read and never written (integration, real PostgreSQL) › tells what the system does when the access is blocked: the same requests are closed, the others are left to the IT Admin` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a departure, read and never written (integration, real PostgreSQL) › writes nothing: every table it could touch is as it was after the call` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/departure-vendor-admins.integration-spec.ts</summary>

- `the vendor admin roles of a person who leaves (X-IT.6, integration, real PostgreSQL) › lists each plan the person administers at the vendor with their role, and nothing for a person who administers none` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: insert or update on table "plan_workspace_admins" violates foreign key constraint "plan_workspace_admins_plan_id_fkey"`.

- `the vendor admin roles of a person who leaves (X-IT.6, integration, real PostgreSQL) › tells every IT Admin once for the plan when the person who leaves is the last who works as one among its admins` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: insert or update on table "plan_workspace_admins" violates foreign key constraint "plan_workspace_admins_plan_id_fkey"`.

- `the vendor admin roles of a person who leaves (X-IT.6, integration, real PostgreSQL) › tells nobody when another IT Admin who works also administers the plan` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: insert or update on table "plan_workspace_admins" violates foreign key constraint "plan_workspace_admins_plan_id_fkey"`.

</details>

<details>
<summary>test/integration/personnel/it-handover-http.integration-spec.ts</summary>

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › a transfer: the same hand-over, the milestone is the day it takes effect (SPEC P5) › is refused for a transfer that was cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   409,\n    -   "IT_HANDOVER.SOURCE_CANCELLED",\n    +   403,\n    +   "AUTHORIZATION.FORBIDDEN",\n      ]`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › a transfer: the same hand-over, the milestone is the day it takes effect (SPEC P5) › keeps the item when the transfer is recorded; before the day only the one who moves hands over, and the record shows it done` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 1\n    + Received  + 1\n\n      Array [\n        403,\n    -   "IT_HANDOVER.NOT_YET_YOURS",\n    +   "AUTHORIZATION.FORBIDDEN",\n      ]`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › a transfer: the same hand-over, the milestone is the day it takes effect (SPEC P5) › lets any IT Admin hand over from the day it takes effect, and tells every IT Admin once when the grace opens` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      Expected: ArrayContaining ["af18ab69-9a40-4c8b-8570-fa594515e4fb", "2158a3cf-7ec8-4d31-9d17-a4333a742fd3"]
      Received: ["66d0107e-4189-417a-8c51-7ddab3ef8eee"]
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      Expected: ArrayContaining ["d67cfc23-aed0-4067-ba4e-cba9e3e772db", "0d0e344f-c076-4c2d-8466-b0de5c272947"]
      Received: ["1ca3bd55-8bb5-44e3-93a9-5c40a59786d6"]
  ```

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › before the block: only the IT Admin who leaves (R-26) › refuses another IT Admin with 403 and moves nothing; the person who leaves hands everything over` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "IT_HANDOVER.NOT_YET_YOURS"\n    Received: "AUTHORIZATION.FORBIDDEN"`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › before the block: only the IT Admin who leaves (R-26) › writes the Audit Trail (the file and each thing moved, naming the file), the log of the case and the notice of the one who took it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › from the block: any IT Admin › X-IT-R3: refuses a target whose own departure already blocks their access, as one who has left: 422 TARGET_NOT_IT_ADMIN` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   422,\n    -   "IT_HANDOVER.TARGET_NOT_IT_ADMIN",\n    +   403,\n    +   "AUTHORIZATION.FORBIDDEN",\n      ]`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › from the block: any IT Admin › is refused for a departure that was cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   409,\n    -   "IT_HANDOVER.SOURCE_CANCELLED",\n    +   403,\n    +   "AUTHORIZATION.FORBIDDEN",\n      ]`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › from the block: any IT Admin › is the IT Admin’s alone, and a case that does not exist is 404` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: 403\n    Received: 200`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › from the block: any IT Admin › lets another IT Admin hand over once the access is blocked (a departure blocked now)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › from the block: any IT Admin › refuses the one who is not an IT Admin who works, the same person, and a second hand-over with nothing left` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   422,\n    -   "IT_HANDOVER.TARGET_NOT_IT_ADMIN",\n    +   403,\n    +   "AUTHORIZATION.FORBIDDEN",\n      ]`.

- `the hand-over of an IT Admin who leaves, over HTTP (integration, real PostgreSQL) › the milestone: every IT Admin is told once, nothing is held back (R-26, QĐ-110j) › tells every IT Admin who works at the block moment when the person still answers for something, once, and not when it was handed over` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/offboarding-access-block.integration-spec.ts</summary>

- `the block of the access from the day after the last working day (integration, real PostgreSQL) › a departure blocked now (departure-block-now-mode, AC-32, QĐ-110b) › has the day it is recorded as its last working day, leaves the person at once, and refuses them from the next request` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the block of the access from the day after the last working day (integration, real PostgreSQL) › the IT Admin does not wait for the state LEFT (Task 3, S-11) › refuses the lock of the account and the revocations before the block, with CASE_NOT_BLOCKED, and lets them through after it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 4\n    + Received  + 4\n\n      Array [\n        Array [\n    -     409,\n    -     "OFFBOARDING_CASE.CASE_NOT_BLOCKED",\n    +     403,\n    +     "OFFBOARDING_CASE.NOT_IN_CHARGE",\n        ],\n        Array [\n    -     409,\n    -     "OFFBOARDING_CASE.CASE_NOT_BLOCKED",\n    +     403,\n    +     "OFFBOARDING_CASE.NOT_IN_CHARGE",\n        ],\n      ]`.

</details>

<details>
<summary>test/integration/personnel/offboarding-block-lifecycle.integration-spec.ts</summary>

- `the block of a departure over its life (integration, real PostgreSQL) › a new departure over a block in force (M1) › keeps the day the person was refused from and makes the block the new departure’s own` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the block of a departure over its life (integration, real PostgreSQL) › lifting the block with an unlock (M2, QĐ-81) › lifts the block a cancelled departure left, with the reason, and the person signs in again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the block of a departure over its life (integration, real PostgreSQL) › the lock of the company account and the cancellation (H1) › is kept when the handover is cancelled afterwards, and the block stays for the Super Admin to lift` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the block of a departure over its life (integration, real PostgreSQL) › the lock of the company account and the cancellation (H1) › writes the lock of the account once from the handover too (M3): the database refuses a second lock` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the block of a departure over its life (integration, real PostgreSQL) › what the case shows after a cancellation (L2, L3) › shows no block for a cancelled case, and asks for the lock of a handover that is already blocked` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/offboarding-cancel-after-last-day.integration-spec.ts</summary>

- `cancelling a handover after its last working day (integration, real PostgreSQL) › a handover past its last working day, with revocations opened by the IT Admin › asking again is refused as the handover is not under way any more, and nothing more is withdrawn` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › a handover past its last working day, with revocations opened by the IT Admin › does not bring the machines back when the Super Admin lifts the block with an unlock (D09)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › a handover past its last working day, with revocations opened by the IT Admin › withdraws the reasons of the departure, ends the machines and counts what it did to the tasks (S3, D08, D09)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › a handover whose last working day is not past › counts nothing for a block in force when the IT Admin opened no revocation, and still ends the machines` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › a handover whose last working day is not past › takes nothing back: the person keeps their machines and no task is touched` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › a person who has left (R-41) › cannot be cancelled: 409, and the tasks and the registrations stay as the departure left them` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › the controlled procedure (no account) › cancels the departure of the Super Admin after the last working day and withdraws as the OPERATOR, not as an account` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `device: 422 {"success":false,"error":{"code":"VALIDATION_ERROR","message":"Request validation failed.","details":{"issues":[{"code":"invalid_value","path":"deviceType"},{"code":"unrecognized_keys","path":""}]},"requestId":"<request-id>"}}`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › what a cancellation leaves alone (MF2-C review) › takes nothing back from a task that is completed, and tells those whose access runs on apart (alreadyDone)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `cancelling a handover after its last working day (integration, real PostgreSQL) › what a cancellation leaves alone (MF2-C review) › tells an IT Admin who can act, never the person who left, when that person was the IT Admin in charge` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 404 "Not Found"`.

</details>

<details>
<summary>test/integration/personnel/offboarding-departure.integration-spec.ts</summary>

- `the departure of a person, the revocations and the closing (integration, real PostgreSQL) › a departure nobody planned (AC-18) › lets every tool go at once, the one that loses data too: no handover is asked (QĐ-110g)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the departure of a person, the revocations and the closing (integration, real PostgreSQL) › the kinds of provisioning (AC-16, AC-21) › refuses a seat that has no revocation as a whole command, skips it by default and keeps a K1 whose access runs on` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: plan_change_blocked: LICENSE_LOTS`.

- `the departure of a person, the revocations and the closing (integration, real PostgreSQL) › the revocations (AC-4, AC-5, AC-20) › are completed by the IT Admin with no handover step, and the case stays open until the lock of the mailbox is written, then the system closes it (AC-20, QĐ-110e)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the departure of a person, the revocations and the closing (integration, real PostgreSQL) › the revocations (AC-4, AC-5, AC-20) › are made only when the IT Admin asks, the server counts them, the reason is the standard one and the lock of the account comes first or together` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 4\n    + Received  + 4\n\n      Array [\n        Array [\n    -     409,\n    -     "OFFBOARDING_CASE.CASE_NOT_BLOCKED",\n    +     403,\n    +     "OFFBOARDING_CASE.NOT_IN_CHARGE",\n        ],\n        Array [\n          422,\n          "VALIDATION_ERROR",\n        ],\n        Array [\n          422,\n          "VALIDATION_ERROR",\n        ],\n        Array [\n    -     409,\n    -     "OFFBOARDING_CASE.ACCOUNT_LOCK_NOT_RECORDED",\n    +     403,\n    +     "OFFBOARDING_CASE.NOT_IN_CHARGE",\n        ],\n      ]`.

</details>

<details>
<summary>test/integration/personnel/offboarding-grounds-and-reasons.integration-spec.ts</summary>

- `the basis and the reasons of a departure (integration, real PostgreSQL) › opens the revocations with the standard reason when the IT Admin sends no note, and with the note added when it does (L-412)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/offboarding-revocation-existing-task.integration-spec.ts</summary>

- `offboarding revocations when seats already hold an open task (integration, real PostgreSQL) › adds departure reason onto an existing QUEUED K1 RETURN task, switches checklist to DEPARTURE, rejects second call, and completes with MAILBOX_LOCKED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `offboarding revocations when seats already hold an open task (integration, real PostgreSQL) › rolls back inline accountLock when openRevocations adds nothing and throws NOTHING_TO_REVOKE` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   409,\n    -   "OFFBOARDING_CASE.NOTHING_TO_REVOKE",\n    +   403,\n    +   "OFFBOARDING_CASE.NOT_IN_CHARGE",\n      ]`.

</details>

<details>
<summary>test/integration/personnel/offboarding-unplaced.integration-spec.ts</summary>

- `unplaced employee offboarding and first placement (integration, real PostgreSQL) › a person with no placement who holds seats (D-S18) and the day a first placement takes effect (D-S28) › 8. opens no handover duty anywhere for the seat of a planned leaver: the IT Admin opens the revocation, the task starts at once, the case closes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `unplaced employee offboarding and first placement (integration, real PostgreSQL) › a person with no placement who holds seats (D-S18) and the day a first placement takes effect (D-S28) › 8b. does the same for an abrupt departure: the person is LEFT at once and the revocation of the seat is not held` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/role-duties.integration-spec.ts</summary>

- `the roles of a person who leaves and the duties of a workspace (integration, real PostgreSQL) › Finance and the spending approver leave without anyone to take over (AC-27) › records both, locks both, closes both, and an approved request still reaches its grant` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the roles of a person who leaves and the duties of a workspace (integration, real PostgreSQL) › a workspace whose owner leaves (AC-28) › records the handover, warns with the workspace, tells again at the departure and keeps the case open until the owner changes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/transfer-effective-grace.integration-spec.ts</summary>

- `the day a transfer takes effect (integration, real PostgreSQL) › BLK-3 end to end: the revocation the grace ends in (source TRANSFER) gives nothing back again, so the whole release is the part from the day of the transfer` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the day a transfer takes effect (integration, real PostgreSQL) › is idempotent: the second time the day is seen nothing is released, closed or told again` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/transfer-grace-closure.integration-spec.ts</summary>

- `the system closes the transfer of a person who moved (integration, real PostgreSQL) › keeps the transfer open while a right is left to take back, and closes it with no task to complete when the rights ended another way` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/transfer-grace-regrant.integration-spec.ts</summary>

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › R-49 on a K1 right: the seat of the old right is carried on — one seat for the person, the quantity of the subscription and the purchase of the grant do not rise` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › T-MF3 (R-49): asked again and granted on the same subscription, the old right ends the day of the grant, and the grace takes back only the other right` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › a grant still waiting keeps the transfer open: the other rights are taken back and done, the transfer is not closed until the grant is decided` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › a grant that fails after the other rights were taken back: the old right is open again, the transfer was still open, so the grace takes it back too` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › a grant that fails gives the old right back: the person is not left with neither, and the grace takes it back as it takes the others` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › a request that replaces nothing grants as ever: a person who never held the plan gets one seat and no right ends` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › a right a task of revocation with a non-transfer reason is working is not ended by the grant: the grant meets the overlap with revocation details` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   422,\n    -   "LICENSE_ASSIGNMENT.OVERLAP",\n    +   403,\n    +   "PROVISIONING.NOT_IN_CHARGE",\n      ]`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › a right given again the very day of the transfer is the new department’s: the grace does not take it back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › concurrency barrier (20 runs): regrant vs IT claiming/completing the same QUEUED TRANSFER revocation has 0 deadlocks and preserves INV-02` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toContain(expected) // indexOf\n\n    Expected value: 403\n    Received array: [201, 422]`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › regrant is refused with 422 and revocation details when QUEUED TRANSFER task also has DEPARTURE reason or task is FAILED` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   422,\n    -   "LICENSE_ASSIGNMENT.OVERLAP",\n    +   403,\n    +   "PROVISIONING.NOT_IN_CHARGE",\n      ]`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › regrant when a TRANSFER revocation is QUEUED withdraws it (CANCELLED), ends old right today, and closes transfer on next sweep` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `asking again on the same subscription in the grace of a transfer (integration, real PostgreSQL) › the picture of the closing says which right was given again and which was taken back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/transfer-impact.integration-spec.ts</summary>

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › counts the grace from the next working day when the transfer takes effect on a day off` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › counts the subscriptions and the applications the person answers for in the catalog (R-8)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › leaves out the requests sent from another department than the one the person leaves` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › lists the rights taken back when the grace ends, the paid requests of the old department the system closes, those it leaves to the IT Admin, what it gives back to the budget, and the days of the grace` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › says a head who is moved needs a successor, as the caller judged it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › tells what the system does the day the transfer takes effect: the same paid requests of the old department are closed, the others are left to the IT Admin` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the impact of a transfer, read and never written (integration, real PostgreSQL) › writes nothing: every table it could touch is as it was after the call` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/personnel/transfer-read-grace.integration-spec.ts</summary>

- `reading a transfer and its grace (integration, real PostgreSQL) › P7: a transfer that took effect is in grace, with the last day, the old rights, the money that went back and the picture of the rights` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `reading a transfer and its grace (integration, real PostgreSQL) › P7: the old right says it is being taken away, with the task, once the system opens the revocation of the grace` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `reading a transfer and its grace (integration, real PostgreSQL) › P8: the person reads their own transfer while the grace lasts: the departments, the last day and the rights that are still theirs; nobody reads anybody else` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `reading a transfer and its grace (integration, real PostgreSQL) › R-21: stepping down from a role is not a transfer: no transfer is made, no grace opens, nobody is told, and the seat stays` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/access-request-internal-path.integration-spec.ts</summary>

- `requests over HTTP: from an approved request to a granted seat (integration, real PostgreSQL) › an internal tool with no fee (US-05-20 AC-1, AC-2, AC-7) › goes from the approval of the head straight to the IT Admin: no spend step, no seat question` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `requests over HTTP: from an approved request to a granted seat (integration, real PostgreSQL) › an internal tool with no fee (US-05-20 AC-1, AC-2, AC-7) › is completed only with evidence, and the request is completed with it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `requests over HTTP: from an approved request to a granted seat (integration, real PostgreSQL) › how the grant ends (FR-2.5) › fails the request only when the IT Admin closes the grant as failed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `requests over HTTP: from an approved request to a granted seat (integration, real PostgreSQL) › only a request that is approved and not yet granted may be granted (US-07-01 AC-3, AC-16) › grants a request once: a second press gives back the task that exists, and two at the same time make one` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `requests over HTTP: from an approved request to a granted seat (integration, real PostgreSQL) › only a request that is approved and not yet granted may be granted (US-07-01 AC-3, AC-16) › leaves the request granted-to-be when the grant itself is refused: nothing is half done` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: 422\n    Received: 403`.

</details>

<details>
<summary>test/integration/requests/access-request-new-software.integration-spec.ts</summary>

- `requests over HTTP: software that is not in the catalog (integration, real PostgreSQL) › who fills the assessment (US-01-12 AC-2, US-05-06 AC-12) › is filled by an IT Admin, who is the one asked when none in charge is named, and the assignee need not be them` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/access-request-withdrawal.integration-spec.ts</summary>

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › a grant that failed (AC-9, QĐ-113d: reached only with the rule lifted) › cancels nothing for a request that was not withdrawn, and only a failed task` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › a grant that failed (AC-9, QĐ-113d: reached only with the rule lifted) › waits for the IT Admin to close the task as cancelled, and only then ends and gives the money back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › only before the first decision (QĐ-113d) › refuses with WITHDRAWAL_AFTER_DECISION once the head decided, at every step after it, and changes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › what a withdrawal after the approval does, which only the system reaches now (AC-5, QĐ-113d) › cancels the task nobody has worked with its assignment: the seat is free, nothing failed (AC-5)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › what a withdrawal after the approval does, which only the system reaches now (AC-5, QĐ-113d) › refuses a grant that is done and points to the return (AC-3)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › what a withdrawal after the approval does, which only the system reaches now (AC-5, QĐ-113d) › refuses while the task is being worked, and tells the requester to ask again with its result (AC-3)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › what the database refuses whoever writes › lets a task be cancelled before it is worked or after it failed, never while it is worked or once done` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requester withdraws a request that is still waiting over PostgreSQL (US-05-08) › what the database refuses whoever writes › lets an assignment be cancelled once, only while open, with an empty period, and never also failed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/assessment-queue.integration-spec.ts</summary>

- `the proposals waiting for IT assessment (integration, real PostgreSQL) › going on from the list › is the same request the detail and the routes of the assessment read, and a stale row answers 409 on the route` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the proposals waiting for IT assessment (integration, real PostgreSQL) › which proposals it holds › opens a department nobody who works is in charge of to every IT Admin, as held by nobody` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toMatchObject(expected)\n\n    Matcher error: received value must be a non-null object\n\n    Received has value: undefined`.

</details>

<details>
<summary>test/integration/requests/beneficiary-transferred-closure.integration-spec.ts</summary>

- `closing a request because its person was transferred (integration, real PostgreSQL) › a line of a request for a group › needs the confirmation of the vendor check for a task that is being worked, and a done grant is left alone` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `closing a request because its person was transferred (integration, real PostgreSQL) › a request for one person › does not undo a grant that is done: the request is completed, and the right goes to the held rights of the transfer` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `closing a request because its person was transferred (integration, real PostgreSQL) › a request for one person › needs the confirmation of the vendor check for a task that is open, and then cancels it and frees the seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `closing a request because its person was transferred (integration, real PostgreSQL) › a request for one person › needs the same confirmation for a task that failed, and then cancels it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/grant-self-claim.integration-spec.ts</summary>

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › can be completed at once, with no claim between` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › does not hand a grant closed as failed back as if it were done: the request is over and a new press is refused` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › gives back the same task when the same IT Admin presses again, and makes no second task or seat` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › gives back the task of the IT Admin who took it when another presses, who does not take it over` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › is still refused to anybody who is not an IT Admin, even to ask for a task that exists` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › makes a task that is already the property of the IT Admin who pressed, in progress, with the time they took it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › makes one task when two IT Admins press at the same moment, and both are given it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   201,\n    -   201,\n    +   403,\n    +   403,\n      ]`.

- `the grant that takes the work for the IT Admin who presses it (integration, real PostgreSQL) › still refuses the IT Admin who is the person the seat is for while another usable IT Admin can do it, and writes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "PROVISIONING.ANOTHER_IT_ADMIN_NEEDED"\n    Received: "PROVISIONING.NOT_IN_CHARGE"`.

</details>

<details>
<summary>test/integration/requests/group-line-closure.integration-spec.ts</summary>

- `removing a person who left from a request for a group (integration, real PostgreSQL) › once the spend is approved only the share of the person goes back › cancels a task that is being worked only with the evidence that the work was undone` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `removing a person who left from a request for a group (integration, real PostgreSQL) › once the spend is approved only the share of the person goes back › cancels the task of the person with its assignment and leaves the task of the others alone` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `removing a person who left from a request for a group (integration, real PostgreSQL) › once the spend is approved only the share of the person goes back › does not touch a person whose seat is real: the line is over, and the way back is the revocation of the departure` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `removing a person who left from a request for a group (integration, real PostgreSQL) › the request closes only when no line is live › ends as completed when the others were granted, as the most that was done, not as cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `removing a person who left from a request for a group (integration, real PostgreSQL) › what is refused › refuses a person who still works, a line that ended, a withdrawal that waits for the IT Admin, and nobody’s line` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `removing a person who left from a request for a group (integration, real PostgreSQL) › what the database keeps › keeps the cause and the end of a cancelled line, and moves only the lines that may be cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/group-request-edge.integration-spec.ts</summary>

- `the edges of a request for a group over PostgreSQL (US-05-17 AC-5, AC-8, AC-9, AC-16, US-06-08 AC-10) › T-R38, FR-2.8, INV-07: a person with a term gives the months and is cut at the end of their own contract, on their own line only (AC-8)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBe(expected) // Object.is equality\n\n    Expected: "1000000"\n    Received: "3000000"`.

- `the edges of a request for a group over PostgreSQL (US-05-17 AC-5, AC-8, AC-9, AC-16, US-06-08 AC-10) › measures the time of a group like any request: where it waited and, once every grant is done, how long it took (US-05-15 AC-1)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/group-request-grant.integration-spec.ts</summary>

- `the grant of the people of a request for a group, one person at a time, over PostgreSQL (US-05-17 AC-6, AC-7) › a grant that fails for one person fails that line alone (AC-6) › ends the request as failed when nobody was granted, and gives everything back` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of the people of a request for a group, one person at a time, over PostgreSQL (US-05-17 AC-6, AC-7) › a grant that fails for one person fails that line alone (AC-6) › gives back the share of that person only, and the others are granted and completed as usual` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of the people of a request for a group, one person at a time, over PostgreSQL (US-05-17 AC-6, AC-7) › every person has a seat of their own (AC-7) › grants one person once: a second grant of the same line gives back the task that exists, and the other person is still to be granted` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of the people of a request for a group, one person at a time, over PostgreSQL (US-05-17 AC-6, AC-7) › every person has a seat of their own (AC-7) › lets two IT Admins grant two people at once, and neither waits for the other to finish the group` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toEqual(expected) // deep equality\n\n    - Expected  - 2\n    + Received  + 2\n\n      Array [\n    -   201,\n    -   201,\n    +   403,\n    +   403,\n      ]`.

- `the grant of the people of a request for a group, one person at a time, over PostgreSQL (US-05-17 AC-6, AC-7) › every person has a seat of their own (AC-7) › makes one assignment and one task for each person, on that person’s own company account, and completes the request when the last is done` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the grant of the people of a request for a group, one person at a time, over PostgreSQL (US-05-17 AC-6, AC-7) › what may be granted (AC-6) › lists one row for each approved person, with the size of the group, until each is granted` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/group-request-notifications.integration-spec.ts</summary>

- `what the people of a group are told, each of what became of them alone, over PostgreSQL (US-05-15 AC-9, US-05-17) › tells each person only of their own line when the spend, the grant and a failure differ, and the sender of all three` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/group-request-withdrawal.integration-spec.ts</summary>

- `withdrawing one person of a request for a group, or what is left of it, over PostgreSQL (US-05-17 AC-10, US-05-08) › once the spend is approved the share of the person goes back and nobody else’s does (AC-10) › cancels the task and the assignment of a person nobody has worked, as cancelled and never as failed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `withdrawing one person of a request for a group, or what is left of it, over PostgreSQL (US-05-17 AC-10, US-05-08) › once the spend is approved the share of the person goes back and nobody else’s does (AC-10) › lets the line wait for the IT Admin when the grant had failed, and ends it, giving back the share, when the task is cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `withdrawing one person of a request for a group, or what is left of it, over PostgreSQL (US-05-17 AC-10, US-05-08) › once the spend is approved the share of the person goes back and nobody else’s does (AC-10) › refuses while the task is being worked and when the seat is real, saying where the seat is` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `withdrawing one person of a request for a group, or what is left of it, over PostgreSQL (US-05-17 AC-10, US-05-08) › the whole request when a person has a seat already (AC-10) › refuses the whole when a task is being worked, and changes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `withdrawing one person of a request for a group, or what is left of it, over PostgreSQL (US-05-17 AC-10, US-05-08) › the whole request when a person has a seat already (AC-10) › withdraws every person who has not ended, keeps the one who was granted, and gives back what the others held` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/leaver-request-closure.integration-spec.ts</summary>

- `the requests and grants of a person who left (integration, real PostgreSQL) › a grant is not started for a person who left (QĐ-77f) › grants and claims for a person who hands over, and refuses both once the person has left` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › a grant is not started from the day a departure blocks the person (QĐ-110d) › holds the beneficiary FOR SHARE before it reads the block, as the grant does: a departure that blocks them meanwhile is seen` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › a grant is not started from the day a departure blocks the person (QĐ-110d) › lets another IT Admin take over a task already being worked once the block is in force: the check with the vendor can change hands` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › a grant is not started from the day a departure blocks the person (QĐ-110d) › refuses to grant and to claim a queued task once the block is in force, before the person is marked left, and leaves the task being worked as it is` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › the IT Admin closes the request of a person who left (AC-25) › cancels a task that failed with its assignment, and a task being worked only with the evidence that the work was undone` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › the IT Admin closes the request of a person who left (AC-25) › ends a request that holds money and a task nobody worked as cancelled: the seat is free, the money back, nothing failed` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › what is open is listed and nothing changes by itself (AC-24) › lists the request that waits for the need step and the grant being worked beside the record of the departure` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › what refuses the closing › refuses a person who still works, a request that ended, a withdrawal that waits and a stranger, and changes nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the requests and grants of a person who left (integration, real PostgreSQL) › what the database refuses › keeps the cancellation columns and the state together, and lets a task being worked end as cancelled only for this reason` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/mobile-employee-requests.integration-spec.ts</summary>

- `the Employee on the phone: own software, own requests, send and withdraw a simple request (US-16-01, integration) › choosing, previewing and sending (AC-4, AC-5, AC-8) › blocks software the employee already holds, and shows the seat they hold (AC-5)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the Employee on the phone: own software, own requests, send and withdraw a simple request (US-16-01, integration) › my software and my requests (AC-1, AC-2 by id, AC-3) › lists on the phone the software granted from a request of the employee, to them alone and with no figure of money (AC-1)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the Employee on the phone: own software, own requests, send and withdraw a simple request (US-16-01, integration) › my software and my requests (AC-1, AC-2 by id, AC-3) › reads each request of the employee by id with the state the web shows: waiting on whom, granted, refused with its reason (AC-2)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the Employee on the phone: own software, own requests, send and withdraw a simple request (US-16-01, integration) › withdrawing (AC-6) › refuses once the grant is being carried out (a decision was taken), and sends a granted request to the return on the web` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/my-requests.integration-spec.ts</summary>

- `my requests: whose they are and what a row says (integration, real PostgreSQL) › what a row says in each state, and that it is what the detail says › says refused with the reason of the head, completed with nobody to wait for, and withdrawn with the moment` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/offboarding-integrity.integration-spec.ts</summary>

- `offboarding data and reads (integration, real PostgreSQL) › what the database refuses › lets the person who left keep only the lock of the account and the closing, each written once, and the day once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/offboarding-self.integration-spec.ts</summary>

- `who writes the departure of a person, and the one about an IT Admin (integration, real PostgreSQL) › leaves the technical steps to the IT Admin: the lock of the account and the revocations go through after the Super Admin marks the person left` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/request-outcome-listeners.integration-spec.ts</summary>

- `the outcomes of a request told to the context that listens (integration, real PostgreSQL) › tells it for each person of a group on their own: the line that is granted and the line that is closed, and nobody else` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the outcomes of a request told to the context that listens (integration, real PostgreSQL) › tells it that the grant completed, for the person, on the day, and not before: a request that is only decided is not told` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/request-timings.integration-spec.ts</summary>

- `the time a request took over PostgreSQL (US-05-15 AC-1, AC-6, AC-11) › only a grant that was completed counts (AC-6) › does not count a task that is queued, in progress or failed, and counts one that was completed, and takes the median of the counted ones` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the time a request took over PostgreSQL (US-05-15 AC-1, AC-6, AC-11) › only a grant that was completed counts (AC-6) › writes the moment of the grant only for the request whose task was completed, and the database refuses it for any other state` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the time a request took over PostgreSQL (US-05-15 AC-1, AC-6, AC-11) › the example of the story (AC-11) › sent 09:00 on the 1st, decided on the 2nd, sent on the 5th, decided 10:00 on the 6th and granted 10:00 on the 7th` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the time a request took over PostgreSQL (US-05-15 AC-1, AC-6, AC-11) › where the time went, when the check blocked the request first (AC-1, BR-MF1-06i) › has a segment for the need, the wait in the queue, the decision of the spend and the grant, and none of Finance (its review is retired)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/requests-dashboard-facts.integration-spec.ts</summary>

- `RequestsDashboardApi facts agree with source lists (integration, real PostgreSQL) › openRequestsSentBy › counts exactly the open requests of the person: not a completed, refused or withdrawn one, a draft, a colleague request or one sent on their behalf` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/return-renewal-constraints.integration-spec.ts</summary>

- `what the database refuses about a return and a renewal (US-05-13, US-05-14) › the renewal of a right › never changes what was asked for, never deletes the detail and writes the record once` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `what the database refuses about a return and a renewal (US-05-13, US-05-14) › the return of a seat › never changes a return that has ended` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/return-request.integration-spec.ts</summary>

- `the return of a seat over PostgreSQL (US-05-13) › the revocation gives the seat back, and saves nothing (postconditions) › frees the seat today when the IT Admin completes the revocation, and completes the return` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the return of a seat over PostgreSQL (US-05-13) › the revocation gives the seat back, and saves nothing (postconditions) › lets a K1 right run to the end of the paid period, and the return is complete when the renewal is cancelled` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

- `the return of a seat over PostgreSQL (US-05-13) › the revocation gives the seat back, and saves nothing (postconditions) › returns a K5 right off the system, taking no seat and changing no subscription (AC-10)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/saas-issue-handling.integration-spec.ts</summary>

- `handling a report of an error in a SaaS right (integration, real PostgreSQL) › lets an IT Admin who is not in charge handle it, and the record names who did and for whom (US-07-11 AC-7)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/saas-issue-submit.integration-spec.ts</summary>

- `reporting an error in a SaaS right (integration, real PostgreSQL) › who a report is given to (W2-27 H6, W2-Q10) › gives it to the appointed substitute over the IT Admin in charge, with assignedByFallback true` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `error: null value in column "organization_id" of relation "department_it_substitutes" violates not-null constraint`.

</details>

<details>
<summary>test/integration/requests/self-service-every-role.integration-spec.ts</summary>

- `self-service belongs to every account, with one role per account › lets each request-capable role return its own seat and report its own SaaS issue` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expect(received).toBeGreaterThan(expected)\n\n    Expected: > 1\n    Received:   0`.

</details>

<details>
<summary>test/integration/requests/step-reassignment.integration-spec.ts</summary>

- `who holds a step when the organization or a role changes, over PostgreSQL (US-05-12) › the department of the requester changes (AC-1, AC-6, AC-9) › touches neither a need step already approved, nor the spend step that follows, nor the task of the grant (AC-7, AC-9)` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/withdrawal-before-first-decision.integration-spec.ts</summary>

- `the requester withdraws only before the first decision (integration, real PostgreSQL) › free software in a department with no head, which goes straight to the IT Admin › is withdrawn before its task is begun, and refused after; the list agrees` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/year-start-commitments-renewal.integration-spec.ts</summary>

- `the commitment of 01/01 of a right a renewal extended over PostgreSQL (BR-MF1-09e, QĐ-109b) › BR-MF1-09e, QĐ-111ak: the renewal holds the year of the record that follows the renewed one: what its approval kept of the months of its new term that begin in that year` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 200 "OK", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/requests/year-start-commitments.integration-spec.ts</summary>

- `the commitments of 01/01 over PostgreSQL (BR-MF1-09e, FR-5.8a, QĐ-109a) › the seat that runs on 01/01 and the department that bears it (BR-MF1-09e) › BR-MF1-09e: a chain whose last record ended before 01/01 holds nothing` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the commitments of 01/01 over PostgreSQL (BR-MF1-09e, FR-5.8a, QĐ-109a) › the seat that runs on 01/01 and the department that bears it (BR-MF1-09e) › BR-MF1-09e: a seat handed over to a person of another department is followed to the record that runs, and charged to that department` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the commitments of 01/01 over PostgreSQL (BR-MF1-09e, FR-5.8a, QĐ-109a) › who gets a commitment, and for how much › BR-MF1-09e: a request for a group counts the people granted, the one being granted and the one not yet granted: three seats` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the commitments of 01/01 over PostgreSQL (BR-MF1-09e, FR-5.8a, QĐ-109a) › who gets a commitment, and for how much › BR-MF1-09e: a request that was granted and still runs on 01/01 gets one` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the commitments of 01/01 over PostgreSQL (BR-MF1-09e, FR-5.8a, QĐ-109a) › who gets a commitment, and for how much › BR-MF1-09e: a right that ended before 01/01 has no commitment for the year` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/usage/contract-usage-sources.integration-spec.ts</summary>

- `the usage sources of a contract, over HTTP (integration, real PostgreSQL) › pages the sources in a fixed order: no source twice and none missed across the pages` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

- `the usage sources of a contract, over HTTP (integration, real PostgreSQL) › shows Finance and the IT Admin the sources of the applications of the contract, each once, and the sources of no other application` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 422 "Unprocessable Entity"`.

</details>

<details>
<summary>test/integration/usage/usage-device-scope.integration-spec.ts</summary>

- `the usage of a machine by department of the IT Admin (integration, real PostgreSQL) › answers 404 for a machine that does not exist, on both routes` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the usage of a machine by department of the IT Admin (integration, real PostgreSQL) › answers an empty page, not an error, for the days of a machine that only people of another department held` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the usage of a machine by department of the IT Admin (integration, real PostgreSQL) › reads the days of a machine of its own department, and of the department with no IT Admin, not of the other IT Admin` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the usage of a machine by department of the IT Admin (integration, real PostgreSQL) › reads the tool status of a machine in scope and an empty page for one outside it` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

- `the usage of a machine by department of the IT Admin (integration, real PostgreSQL) › shows each IT Admin only what the holder of their own department left on a machine that changed hands` — `BASELINE_SAME_ERROR`.

  Nền = nhánh: `expected 201 "Created", got 403 "Forbidden"`.

</details>

<details>
<summary>test/integration/usage/vendor-account-review-notices.integration-spec.ts</summary>

- `the notices of the differences with a vendor over PostgreSQL (FX-T5) › from a confirmed report of the vendor › tells every IT Admin who can act when the one in charge of the application cannot` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 2
      + Received  + 1

        Array [
      -   "28e63e8d-401e-46a8-9531-b747c95ce4de",
      -   "555cd86d-39f8-48b2-a537-3970a3a04c4e",
      +   "0beea6b3-b76d-4490-9d8a-198d732c2f42",
        ]
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 2
      + Received  + 1

        Array [
      -   "02b8d893-3838-450e-ac86-682e4e13b28c",
      -   "5a625dc6-a275-4097-bc76-82cf09b66b99",
      +   "143cbd6b-f4d0-43f3-8021-6e74ecb640f6",
        ]
  ```

- `the notices of the differences with a vendor over PostgreSQL (FX-T5) › from an invoice Finance closed as a suspicion › has no application, so tells every IT Admin who can act, with the vendor of the invoice` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 2
      + Received  + 1

        Array [
      -   "28e63e8d-401e-46a8-9531-b747c95ce4de",
      -   "555cd86d-39f8-48b2-a537-3970a3a04c4e",
      +   "0beea6b3-b76d-4490-9d8a-198d732c2f42",
        ]
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 2
      + Received  + 1

        Array [
      -   "02b8d893-3838-450e-ac86-682e4e13b28c",
      -   "5a625dc6-a275-4097-bc76-82cf09b66b99",
      +   "143cbd6b-f4d0-43f3-8021-6e74ecb640f6",
        ]
  ```

- `the notices of the differences with a vendor over PostgreSQL (FX-T5) › from the tools the collector reports that are not on the allowlist › tells every IT Admin who can act once for the day, with neither application nor vendor; a second batch of the day is not told again` — `BASELINE_FIXTURE_UUID_ONLY`.

  Only fixture UUIDs differ; all other message text and repeated-ID relationships are identical.

  Nền:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 2
      + Received  + 1

        Array [
      -   "28e63e8d-401e-46a8-9531-b747c95ce4de",
      -   "555cd86d-39f8-48b2-a537-3970a3a04c4e",
      +   "0beea6b3-b76d-4490-9d8a-198d732c2f42",
        ]
  ```

  Nhánh:

  ```text
  expect(received).toEqual(expected) // deep equality

      - Expected  - 2
      + Received  + 1

        Array [
      -   "02b8d893-3838-450e-ac86-682e4e13b28c",
      -   "5a625dc6-a275-4097-bc76-82cf09b66b99",
      +   "143cbd6b-f4d0-43f3-8021-6e74ecb640f6",
        ]
  ```

</details>

## FIX-W4-JOIN-B1 — Codex

Skill đã đọc: `ponytail` full; `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `.claude/skills/be-quick-check/SKILL.md`, `superpowers:verification-before-completion`.

- B1-1: race chỉ chấp nhận hai cặp loại trừ nhau: single 200 → ticket APPROVED/ALREADY_DECIDED; single 409 SPEND.NO_SPEND_STEP → ticket APPROVED/null. Giữ đủ bất biến DB và 20 vòng.
- Đột biến replay luôn fallback: unit 5 fail / 18 pass; `git restore -- src/modules/requests/spend-approval/ticket-spend-decision.service.ts`; `git status -s` sau restore chỉ còn spec integration sửa. Log `NOTE MD/CodexCron/b1-1-mutation.log`. Chưa chạy integration trên máy; CI chứng minh ca sạch.
- B1-1 kiểm sạch: typecheck, ESLint TS nhánh, arch:check, rules:check, OpenAPI export, Prettier exit 0; gates 349/349; 6 unit spec 92/92. Lệnh `python NOTE MD/CodexCron/quick-b1.py b1-1`, log từng lệnh ngoài repo.
- B1-2: thêm hai ca integration với Cost Center riêng, ngân sách 1.000.000/600.000; hai mục có check 200.000 rồi PATCH giá dòng thật lên 600.000. Ca đảo thân chỉ r1 giữ 600.000, r2 trả về; ca RETURN r1 bỏ pending 200.000 rồi r2 vừa đủ 600.000. Kiểm đúng cam kết, pendingFor, pendingSpend, runningUncommitted; không SQL sửa tiền.
- Đột biến đi theo body.requestIds: unit “gives the earlier position…” 1 fail / 23 không chọn; bắt buộc git restore service; status chỉ còn hai spec của mục này. Log b1-2-mutation.log; chưa chạy integration đột biến trên máy, CI chạy hai ca sạch.
- B1-2 kiểm sạch: quick-b1.py b1-2 exit 0 từng bước; 93/93 unit, gates 349/349; capabilities chạy riêng b1-1-2-capabilities.log: 49 capability/162 cạnh/0 vòng. Hai ca integration viết, chưa chạy trên máy.
- B1-3: khôi phục dòng trống sau RouteErrorStatus, chuyển import/spread success C-SPEND từ file gộp vào fragment của mình; so từng dòng nền origin/feat/redesign-w4: mọi dòng nền còn nguyên, file gộp 399 dòng.
- B1-4: tên test mô tả replay và comment giải thích closed-step, không giữ mã nội bộ trong tên/comment mới; comment coverage đổi sang hành vi. rg trên mọi TS mới của nhánh không có D-n/C-NEED/C-SPEND/RB-n (exit 1 = không khớp). Comment lịch sử ngoài dòng sửa được giữ nguyên.
