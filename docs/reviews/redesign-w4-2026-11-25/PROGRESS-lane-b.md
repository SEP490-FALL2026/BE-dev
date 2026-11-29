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
- Bằng chứng chi tiết 637 test và thông điệp chỉ giữ ngoài repo, không dán vào tracker. Bằng chứng máy: `NOTE MD/CodexCron/ci-test-classification.json` giữ cả hai lỗi gốc,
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

### Tóm tắt đối chiếu CI giai đoạn 1

- Run 46224039363 / nền 46116992628: 637/108 trùng tên đầy đủ, 0 đỏ mới, 0 nền hết đỏ.
- Thông điệp: 628 giống sau bỏ màu/requestId; 8 chỉ khác UUID fixture; 1 khác thêm thứ tự E-IT1 OWNER/E-IT2 ADMIN, cùng nội dung lỗi.
- Spec integration mới: 27/27 xanh; unit chọn lọc 92/92; gates 349/349; run tổng vẫn failure.
- Đối chiếu bằng `compare-ci.py` + `review-ci.py`; log, artifact và 637 cặp tên/lỗi chỉ ở `NOTE MD/CodexCron/` ngoài repo.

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

- B1-5: bỏ toàn bộ bảng 637 test/cặp lỗi; giữ tóm tắt 4 dòng và artifact ngoài repo. Bản trước gỡ lưu `NOTE MD/CodexCron/PROGRESS-before-b1-5.md`.
- B1-7: hai mock mặc định trả items tăng position đúng hợp đồng visibleTicket; mỗi spec có một ca riêng “defensively sorts an out-of-contract unsorted ticket read”. Đính chính đột biến cũ: H chỉ đỏ do mock đảo, integration H không bắt bỏ sort vì nguồn đã sắp.
- Kiểm đột biến bỏ orderByPosition với mock mới: chỉ ca phòng thủ unit đỏ (1 fail / 19 pass, H xanh); git restore service, status chỉ hai unit spec sửa. Log b1-7-mutation.log. Đây là phòng thủ, không tuyên bố integration H diệt đột biến đó.
- B1-8: chọn phương án đổi tên thành “conceals a nonexistent ticket when the checklist is valid”, khớp thân gửi checklist hợp lệ; giữ 404 REQUEST_TICKET.NOT_FOUND. Không tuyên bố ca này kiểm ưu tiên so với lỗi checklist.
- B1-9: hai mô tả 409 phân biệt lỗi checklist (chưa quyết mục nào) với lỗi không định giá giữa vòng: dừng call, giữ mục đã quyết, gửi lại an toàn. Chỉ đổi description qua decorator và generator OpenAPI.
- B1-10: khôi phục nguyên dòng lịch sử 474 từ nền; thêm dòng 476 cho ticket need/spend, không đổi assertion operation 476. B1-9 JSON diff đã xác nhận chỉ đúng hai description 409 thay đổi.
- B1-11: hai unit mới RED 2 / 45 pass vì body còn requestIds; đổi hai chỗ gọi single-item service sang object tường minh { decision, reason, checklist }, giữ judged và mọi xử lý lỗi. Log b1-11-red.log; bộ kiểm xanh sẽ ghi sau khi chạy.
- B1-11 GREEN: quick-b1.py b1-11 exit 0 mọi bước, unit 97/97, gates 349/349. Generator cuối arch:graph/routes/capabilities + arch:docs:check exit 0; 476 operation, 49 capability/162 cạnh/0 vòng; generated graph/routes không đổi. B1-6 sẽ chốt báo cáo đầy đủ sau khi phân loại CI, không thay bằng tóm tắt chat.
