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
- Cổng B1: đã push code head `86ff3c011df039729cf1804181e2b7399739f0d3`; dispatch CI [46230834101](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46230834101). Run xác nhận đúng head; đang chờ kết quả, chưa kết luận hai ca tiền mới hoặc toàn bộ integration xanh.
- CI lượt 1: 638 đỏ/109 file; ngoài 637 nền có 1 NEW_FAILURE ở licensing/grant-block-lock-order: “never deadlocks … across 20 …” timeout 30000 ms. Spec/harness/code licensing+personnel không đổi trong B1; run trước 46224039363 suite 2/2, 33,32 s gồm beforeAll 6,65 s. Đã rerun riêng shard 1 cùng SHA để kiểm biến động thời gian; chưa gọi 0 đỏ mới. Giữ classification-attempt1.json và toàn bộ log/artifact lượt 1 ngoài repo.
- B1-6: bản báo cáo cũ đọc thực tế 7 dòng đã lưu logsCodex-before-b1.txt; báo cáo cuối của vòng này phải có bảng 11 mục/sha/kiểm, bảng đột biến và status sau restore, từng job CI, cả lượt timeout mới và kết quả rerun, lệch và Bàn giao. Đã đọc thêm superpowers:systematic-debugging để phân tích timeout; chưa kết luận nguyên nhân do tải.

| Mục   | sha                 | Việc                                     | Kiểm local: unit pass/fail; gates pass/fail |
| ----- | ------------------- | ---------------------------------------- | ------------------------------------------- |
| B1-1  | 2dcf4bc9            | Siết cặp race/replay                     | 92/0; 349/0                                 |
| B1-2  | f87ef212            | Hai ca tiền và unit thứ tự               | 93/0; 349/0                                 |
| B1-3  | c6534cac            | Manifest 399 dòng, nối fragment          | 93/0; 349/0                                 |
| B1-4  | fce3c1c7            | Tên/comment theo hành vi                 | 93/0; 349/0                                 |
| B1-5  | 6e497421            | Bỏ bảng 637 test, tóm tắt ngoài repo     | 93/0; 349/0                                 |
| B1-6  | Commit báo cáo cuối | Báo cáo đủ mục 5; đã chốt cả hai attempt | 97/0; 349/0                                 |
| B1-7  | 500f342b            | Mock đúng hợp đồng, ca phòng thủ         | 95/0; 349/0                                 |
| B1-8  | 715e1e91            | Tên đúng checklist hợp lệ                | 95/0; 349/0                                 |
| B1-9  | 87bdd2fe            | Chỉ hai description 409 OpenAPI          | 95/0; 349/0                                 |
| B1-10 | dfca6c1f            | Giữ lịch sử 474, thêm 476                | 95/0; 349/0                                 |
| B1-11 | 86ff3c01            | Chỉ truyền decision/reason/checklist     | 97/0; 349/0                                 |

- Gộp cả phần tóm tắt cổng cũ trùng lặp vào đúng 4 dòng ở trên; chi tiết lượt cũ giữ trong artifact ngoài repo. Không xóa bằng chứng thất bại.
- Lệch quy trình: arch:capabilities cho B1-1 chạy bổ sung ở lượt B1-2 (log b1-1-2-capabilities.log, 49/162/0); các lượt sau có trong quick-b1.py. B1-4 dùng comment nghĩa hành vi thay mã D-2 để thỏa điều kiện không còn mã nội bộ.

### Chốt cổng FIX-B1

- CI [46230834101 attempt 2](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46230834101/attempts/2), code head 86ff3c01: overall failure; quality/HTTP/smoke/inband xanh, ba shard integration đỏ nền, deploy skip.
- Lượt 1: 638/109, 1 đỏ mới timeout 30000 ms ở grant-block-lock-order, 0 nền hết đỏ. Rerun riêng shard 1 cùng SHA: suite đó 2/2; lượt hiện tại 637/108 trùng tên đầy đủ với nền 46116992628, 0 đỏ mới, 0 nền hết đỏ.
- Thông điệp hiện tại: 628 khớp sau bỏ màu/requestId; 8 chỉ đổi UUID fixture; 1 đổi UUID và thứ tự hai vendor admin, giữ nguyên nội dung lỗi. Đã so từng tên + lỗi, không phân loại theo file.
- Hai ca tiền B1-2 và race #3 đạt trong spec spend 14/14 không skip; need 14/14, IT 1/1 = 29/29. CI unit 10474/10474, gates 349/349, HTTP 2872/2872, serial 100/100, timing 31/31, smoke 48/48.
- Đối chiếu: `NOTE MD/CodexCron/B1/compare-ci.py` + `review-attempt1.py`; lượt cuối `B1/attempt2/compare-ci.py` + `review-ci.py`. Giữ cả hai bộ log/artifact/ci-test-classification.json ngoài repo; không dán danh sách test vào tracker.
- B1-6 kiểm local: mọi bước quick-b1.py b1-6 exit 0; unit 97/97, gates 349/349. Bàn giao giữ nợ N-1, gom selection/replay, predicate need và wiring ở FIX §3; timeout lượt 1 chưa có kết luận nguyên nhân, không sửa/nới test ngoài phạm vi.
- Full test chỉ chạy trên CI GitHub. Chưa chạy integration/http/e2e, đột biến integration, pnpm check/full test, Docker, seed hoặc migration trên máy. Dừng sau báo cáo, chờ điều phối gộp/review.

## Giai đoạn 2 — Codex

- Skill đã đọc: `superpowers:executing-plans`, `superpowers:test-driven-development`, `be-quick-check`, `superpowers:verification-before-completion`; thêm `ponytail:ponytail` mức full, `superpowers:requesting-code-review`, `superpowers:systematic-debugging`, tham chiếu `writing-good-tests.md`.
- Nhánh `feat/redesign-w4-p2-c`, worktree `D:/FPT/FALL2026/Code/w4-p2-c`; nền `origin/dev` `d05895bdf9791dd1d98186d432b34efa1abde9ba` có `SPLIT-JOIN-2.md`. Fetch, install frozen lock, Prisma generate, push upstream đã xong.

| Gói              | Code sha | Ca SPEC       | Kiểm local                                                     | CI                                                                                                                                  |
| ---------------- | -------- | ------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| P2C-1 / D-MOBILE | aab8c709 | §7.14 (1)–(4) | typecheck/eslint/format/arch/rules/generators 0; gates 349/349 | [46243949317](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46243949317): bốn ca mới 4/4; 0 đỏ mới; overall failure do nền |

- Cả bốn ca tạo phiếu qua `POST /request-tickets` thật với WEB; người xin/phòng/H1 mới mỗi ca, giá dòng thật 200000, kỳ hạn 1 tháng, ngân sách 10000000, đọc Cost Center từ `GET /budgets/mine`, kiểm `runningUncommitted = 0`; các thao tác đơn/hộp thư dùng MOBILE. Không viết tay amount/routing/request row, không sửa src/harness/manifest.
- SPEC §7.14 (1): mobile employee kiểm `ticketRef` ở danh sách/chi tiết, rút mục đầu, mục hai còn PENDING; file 8 pass/4 fail nền. (2): mobile need quyết riêng mục đầu, mục hai chưa có decision; file 12/12. (3): mobile spend quyết một mục phiếu ONE_STEP của H1, chỉ mục đầu có decision/HELD; file 13/13. (4): mobile session kiểm hai subject/target riêng cho từng mục ở hộp thư E1 và H1; file 25/25. Tổng bốn file 58 pass/4 fail cũ, không skip; ca mới 4/4.
- Bảo toàn ca cũ: script `P2C/scope-check.json` bỏ đúng khối/import mới thì cả bốn file nguyên văn nền. Không sửa bốn lỗi AC-1/AC-2/AC-5/rút khi đang cấp. Đây là test ghim hành vi đã có; không sửa production code, không thực hiện RED/mutation integration tại máy do Owner cấm.
- Review chỉ đọc bằng reviewer đang có, không tạo agent: không thấy Critical/Important. Minor chưa làm: phép kiểm riêng ánh xạ Cost Center; không áp dụng đề nghị so với `department.unitId` vì SPLIT yêu cầu đọc ID từ route, không giả định giá trị đó. Các ca này kiểm mobile, không thay test hợp đồng ngân sách.
- Ruling: dùng ngày 01/12 thay 01/06 vì `withApprover` tạo C1 trước ca, placement từ tháng 10; tránh lùi ngày trước khi C1 vào làm, vẫn còn một tháng hợp lệ trong năm. Hai spy khôi phục bằng finally. Nếu giả định lịch nghiệp vụ sai thì fixture có thể đỏ; CI xác nhận cả bốn ca xanh.
- Local quick: typecheck 0; eslint 4 file 0; Prettier 5 file 0; arch:check 0 (3284 module/17864 dependencies); capabilities 50/166, không cycle; rules 565 file/4243 link/0 lỗi; gates 349/349 (17 suite); openapi:export, arch:graph, arch:routes, arch:docs:check đều 0. Không có unit spec được sửa để chọn chạy local.
- Giữ lỗi local: `pnpm lint` hết heap 4 GB sau 344,5 s, exit 134 (`P2C/lint.log`); lint file chạm theo PLAN §4 đạt, full lint đã đạt trên CI (heap 6144 MB của workflow), không sửa gate/config.
- Giữ lệch kiểm đếm: phép kiểm gán cứng 477 theo SPLIT fail, PowerShell vẫn chạy commit tạm 118c09d8; đã kiểm lại blob nền/hiện tại đều 479 operationId, diff sinh rỗng, amend trước push thành aab8c709. OpenAPI và routes đều giữ 479, capabilities 50/166; không sửa số để khớp tài liệu.
- CI từng job: select success; quality success (unit 10595/10595, gates 349/349, lint/format/typecheck/build/schema/OpenAPI đạt); HTTP success 2896/2896; e2e-smoke success 48/48; inband success (timing 31/31, serial 100/100); shard 1 failure (1929 pass/256 fail/1 skip), shard 2 failure (1946/180/0), shard 3 failure (1836/201/4); Deploy to VPS skipped.
- So từng tên đầy đủ + lỗi với nền 46116992628: 637/108 trùng tập tên, 0 đỏ mới, 0 nền hết đỏ; 628 khớp sau bỏ màu/requestId, 8 chỉ UUID fixture, 1 UUID + thứ tự hai vendor admin (giữ vai trò/nội dung lỗi). Không phân loại theo file. Bản raw + phân loại + script + timings tại `NOTE MD/CodexCron/P2C/`, nhất là `ci-test-classification.json`, `ci-summary.json`, `compare-ci.py`, `review-ci.py`; không dán danh sách test vào tracker.
- D-n cần Owner: không có thay đổi luật/kỳ vọng. Bàn giao: điều phối đối chiếu con số lịch sử 477 trong SPLIT-JOIN-2 §6 với nền d05895bd thực tế 479; giữ nợ bốn ca mobile employee sang đợt 8 và minor review ở trên. Không sửa file ngoài sở hữu.
- Chưa chạy integration/http/e2e, RED/mutation integration, pnpm check/full test, Docker, seed hoặc migration tại máy. Full test chỉ chạy trên CI GitHub. Hoàn tất phạm vi P2C-1, dừng sau báo cáo, chờ điều phối review/gộp; không mở PR.
- Kiểm trước commit tracker (chỉ Markdown): cả 10 bước quick-doc.py exit 0, gates 349/349; lint TS/unit file sửa không áp dụng vì không có TS/unit thay đổi. Generator không content drift; code được CI kiểm vẫn nguyên vẹn aab8c709. Log tại `P2C/doc-check/`.

## Giai đoạn 2 — Bảo

Nhánh `feat/redesign-w4-p2-b` bắt đầu từ `origin/dev` `d05895bd`. Worktree `D:/Đồ án/w4-p2-b`. Bộ kiểm dùng executing-plans, test-driven-development,
be-quick-check và verification-before-completion. Review độc lập đã kiểm tra diff rồi rà lại hai fixture chỉnh sau review.

| Mục   | Commit     | Tệp kiểm                                                                                                                                                                                                                                                                                      | Integration local đạt/trượt |
| ----- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| P2B-1 | `5e8890de` | `request-ticket-view` (2), `request-ticket-withdrawal` (6), `spend-batch-ticket-order` (2), `spend-batch-reply-note` (4), `request-ticket-head-conversion` (5), `request-ticket-need-decision` (14), `request-ticket-spend-decision` (14), `request-ticket-grant-in-charge` (1), cùng harness | 48/0                        |
| P2B-2 | `57824e88` | `request-ticket-need-decision`, `request-ticket-spend-decision`, `request-ticket-head-conversion`, cùng harness                                                                                                                                                                               | 33/0                        |
| P2B-3 | `89843e6b` | `request-ticket-need-decision`                                                                                                                                                                                                                                                                | 14/0                        |
| P2B-4 | `470bb60a` | `request-ticket-decision-boundaries`                                                                                                                                                                                                                                                          | 3/0                         |
| P2B-5 | `faba403b` | `request-ticket-submit`                                                                                                                                                                                                                                                                       | 8/0                         |

- Dựng bằng `pnpm install --frozen-lockfile --prefer-offline` và `pnpm prisma:generate`. Mỗi mục chạy `pnpm typecheck`, `pnpm exec eslint <tệp TS sửa>`,
  `pnpm arch:check`, `pnpm rules:check`, `pnpm test:gates` (349/0) và `pnpm test:integration --runTestsByPath <tệp integration của mục>` bằng PostgreSQL
  17 riêng. Hai vòng đua quyết nhu cầu và quyết chi giữ 20 lượt mỗi ca, khi GH-1 và GH-2 đang bật.
- Lượt cuối `pnpm test:integration --maxWorkers=3 --runTestsByPath <10 spec đã đổi hoặc thêm>` đạt 59/0. Typecheck, ESLint và Prettier đạt.
- `pnpm openapi:export`, `pnpm arch:graph`, `pnpm arch:routes` và `pnpm arch:capabilities --module requests` đều exit 0 trên Node 22. OpenAPI và tài
  liệu sinh lại cho diff rỗng. Có 479 operation, 50 capability của requests, 166 cạnh, 0 vòng.
- Hai ca thứ tự chèn ngược trong `request-ticket-head-conversion` (đổi trưởng phòng ngay và sweep ngày hiệu lực) dùng `RequestTicketRepo.insert` và
  `AccessRequestService.writeWithin`. API chèn theo vị trí, trong khi hai ca này cần lưu mục 2 trước mục 1. Precheck, giá dòng, Cost Center và định
  tuyến vẫn đi qua service thật.
- Ca G dùng lịch bổ nhiệm thật. Vào ngày có hiệu lực, người giữ chức trưởng phòng mới đọc được phiếu trong khi bước nhu cầu vẫn do trưởng phòng cũ
  giữ trước lượt quét phân công lại. Ba ca P2B-4 trả đúng `NO_SPEND_STEP`, `NOT_THE_ASSIGNEE` và `OWN_REQUEST`.

### CI và đối chiếu

- Workflow dispatch chạy trên `faba403b`. [Run nhánh](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46243810387)
- Nền có 637 test đỏ trong 108 spec, theo tên đầy đủ và thông điệp lỗi. [Run nền](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628)
- `select`, `quality`, `http-contract`, `integration-inband` và `e2e-smoke` đều success. Quality có 10.595 unit test và 349 gate đạt. HTTP có 2.896 test
  đạt. Integration-inband có 31 timing và 100 serial test đạt. E2E có 48 test đạt. `Deploy to VPS` skipped.
- `integration (1)`: 1.927 đạt, 256 đỏ, 1 skipped. `integration (2)`: 1.945 đạt, 180 đỏ. `integration (3)`: 1.838 đạt, 201 đỏ, 4 skipped.
  Cả 10 spec sửa hoặc thêm đều xanh trên CI.
- So theo `(đường dẫn spec, tên test đầy đủ)` và thông điệp lỗi, bỏ mã màu, khung mã và stack trace. 637 test đỏ trong 108 spec đều trùng tên nền,
  với 0 test đỏ mới và 0 test hết đỏ. Có 485 thông điệp trùng, 143 chỉ khác UUID `requestId`, 8 chỉ khác UUID fixture và 1 khác thêm thứ tự
  hiển thị E-IT1 OWNER/E-IT2 ADMIN nhưng cùng nội dung lỗi. Cả hai danh sách tên và thông điệp gốc lưu ngoài repo trong `comparison.json`.
- Run đúng commit dev gốc cũng có cùng 637 tên test đỏ. [Run dev d05895bd](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46240660766)

### Bàn giao

Ba ca P2B-4 đúng kỳ vọng, không phát sinh D-n cần Owner. 637 test đỏ thuộc nền đã có.
