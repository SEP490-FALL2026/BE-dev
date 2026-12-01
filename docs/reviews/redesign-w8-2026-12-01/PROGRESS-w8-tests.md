# W8 TEST — tiến độ

Skill đã đọc: `superpowers:using-superpowers`, `agent-skills:using-agent-skills`,
`superpowers:systematic-debugging`, `superpowers:test-driven-development`,
`superpowers:executing-plans`, `.claude/skills/be-quick-check/SKILL.md`,
`superpowers:verification-before-completion`, `superpowers:dispatching-parallel-agents`,
`superpowers:using-git-worktrees`, `agent-skills:git-workflow-and-versioning`,
`agent-skills:incremental-implementation`, `ponytail:ponytail` (full),
`superpowers:requesting-code-review`, `superpowers:receiving-code-review`.

## Kết quả chốt — Owner duyệt 02/12

- Đã thực hiện qua T7 trên `fix/w8-tests`. Mã được CI kiểm: `40105a0bc00ce62d4881a4197d561077cfea50d1`.
- CI cuối `46557347895` completed **failure** vì integration còn đỏ nền:
  **488 tên nền hết đỏ / 149 còn đỏ / 0 đỏ mới**, 55 file còn đỏ, 79 tên đổi thông điệp.
  Đây là so tên đầy đủ với 637 tên của run46116992628; không suy từ một shard.
- `quality`, `http-contract`, `integration-inband`, `e2e-smoke` đều **success**.
  Shard1:49failed/2150passed/1skipped; shard2:48failed/2092passed;
  shard3:52failed/1990passed/4skipped. Tổng149failed/6232passed/5skipped trên6386test.
- 24 nhóm lỗi đầu và toàn bộ tên: `NOTE MD/CodexCron/w8-ci-46557347895/`.
  Các skip có ở run trước; không thêm skip/only hoặc sửa gate/manifest.
- T7 xóa đúng16ca/4file,22→6registrations;16ca không thuộc637tên đỏ nền nên việc xóa
  không tạo ra số488hết đỏ. Sáu thân ca giữ/16expect được AST reviewer xác nhận.
- Final review9file fix: G2, grant-self-claim, ghost-return, group-request-grant,
  leaver-request-closure, offboarding-cancel-after-last-day, saas-issue-submit đều filePASS.
  Hai file khác còn ca nền không liên quan: revocation-open thiếu field wire cũ;
  saas-issue-notifications còn một ca actor ngoài scope. Không gọi toàn bộ9file đã xanh.
- S-1 source plan/subscription mismatch được xác nhận500/23514, giữ422/error-code
  assertion, ghi `pkg/t3-src-bugs.md`; dừng ở ranh giới cần sửa nghiệp vụ src theo Owner.
  Chín FK pool-purchase là nợ fixture, không gắn nhãn bug source. Chưa ready-to-merge.
- Cron xác minh cuối: `Codex-W8-Tests-Ping-2h30` Disabled, Enabled=False.
  Báo cáo cuối ghi một lần `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`.

| Gói | SHA chính / sửa bổ sung | Kết luận thực tế |
| --- | --- | --- |
| TX | 9e2c330ae | ma trận16ca, Owner02/12 duyệt |
| T0 | 649549951,cd552651e,b25ba1c99,62c3d5f82 | primary fixture/regression,clock11/11,quyền QĐ-118 |
| T1 | 116e98f62,a13142bc6 | preview.byCode trước sửa;7regressionPASS |
| T2 | b99bf9929,cd1b91376,cb9421ceb | đã mở lại/cast đúng;3ca subscription-constraints nền vẫn đỏ nguyên assertion |
| T3 | 20930e32d,8c18da3c2,d54b8a728,bd7746f4a,40105a0bc | decision/queue/G2/self RequestPASS;giữ S-1 và nợ fixture/contract cũ |
| T4 | ec5f3194d,f09b1ed0a,b986cfe00,2099b1628,40105a0bc | nguồn phòng có IT/clock/cleanup;đo đầy đủ ở CI cuối |
| T5 | fe4e0dc43,afe61c5ea,27533a060,264e5efec,40105a0bc | request/budget fixtures/cleanup;đo đầy đủ ở CI cuối |
| T6 | 02a65003a,14adb6049,8581c589c,ce7552cb6 | workspace/actor/legacy read;đo đầy đủ ở CI cuối |
| T7 | 7c11c9562 | đúng16ca xóa,6ca giữ,không xóa source |

| CI đủ log | SHA | Hết đỏ | Còn nền | Mới |
| --- | --- | ---: | ---: | ---: |
| 46547539875 | 09156024c | 320 | 317 | 4 |
| 46551673460 | 917822b23 | 365 | 272 | 0 |
| 46553055546 | d4b2ccc24 | 446 | 191 | 0 |
| 46554058529 | bd7746f4a | 461 | 176 | 1 |
| 46555347928 | ce7552cb6 | 485 | 152 | 1 |
| 46557347895 | 40105a0bc | 488 | 149 | 0 |

Run queue có một lỗi kết nối seed-rerun, không lặp ở run sau; không sửa file SEED.
Run ce7552 có một tên mới G2 đọc task sai actor, đã sửa ở40105a0 và filePASS ở CI cuối.
Một lượt sửa3nhóm Important sau fresh review;1Minor deferred về fake request department
được ghi D-31. Quyết định D-20…D-31 đã chốt, không có mục treo chờ Owner.

Phần bên dưới giữ lịch sử từng vòng, không thay kết luận cuối ở trên.

## Phạm vi và resume

- Worktree `D:/FPT/FALL2026/Code/w8-tests`, nhánh `fix/w8-tests`, nền `07cd642b6`
  (`origin/int/redesign-w8`, fetch thành công 01/12/2026).
- Thứ tự: TX → T0 → T1 → T2 → T3 → T4 → T5 → T6 → T7; T7 được Owner duyệt02/12 đúng16ca.
- Coordinator02/12 thắng ERRATA, sau đó SPEC/PLAN. Không sửa nghiệp vụ src hoặc gate/manifest/config/AI/SEED.
  Ngoại lệ Owner: một unit spec clock; assertion quyền khớp QĐ-118* theo D-14; còn lại giữ assertions.
- Owner bổ sung bảo vệ máy: không local HTTP/integration/e2e/flows/Docker/DB/seed;
  lint chỉ file sửa, `NODE_OPTIONS=--max-old-space-size=4096`; Jest unit chỉ spec sửa,
  `CI=true`, `--maxWorkers=2`; lệnh nặng tuần tự. Full test chỉ chạy trên CI GitHub.
- Primary sửa/kiểm/push tuần tự; subagent `tx_readonly_audit` chỉ đọc và trả bằng chứng TX.
- Owner yêu cầu tắt cron ngày 01/12/2026: task `Codex-W8-Tests-Ping-2h30` đã xác minh `Disabled`, `Enabled=False`. Chỉ tiếp tục khi Owner ping; không tự bật lại.

## Chuẩn bị và nền

- `git fetch origin`: sandbox chặn SSH; chạy lại với quyền được review, exit 0.
- SPEC tồn tại ở `origin/int/redesign-w8`; tạo worktree đúng nhánh, không merge/rebase.
- `pnpm.cmd install --frozen-lockfile --prefer-offline`: exit 0 (1070 packages),
  lượt sandbox EACCES được thay bằng lượt có quyền mạng; `pnpm.cmd prisma:generate`: exit 0.
- Thư mục baseline prompt không tồn tại. Đã tải lại `gh run view 46116992628
--repo SEP490-FALL2026/BE-dev --log-failed`: run failure, SHA
  `595cdc4872de98495cd6657da5a2ebdd0f7839c1`.
- Trích log bằng `NOTE MD/CodexCron/ci-failures.mjs` (có assert self-check):
  **637 tên đỏ, 108 file**, log Jest lặp hai phần nên loại duplicate `(file, name)`.
  Dữ liệu khôi phục ở `NOTE MD/ci-baseline-46116992628/`; không gọi đây là CI mới.

## Gói

| Gói | SHA                                | Trạng thái                                                  | Kiểm tra / CI                                                                   | Hết đỏ / còn đỏ / đỏ mới                                 |
| --- | ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| TX  | `9e2c330ae`                        | đã push; 16 ca/4 file chờ Owner; không xóa                  | rules:check 565 files/4240 links/0 errors; diff --check exit 0                  | chưa áp dụng                                             |
| T0  | `649549951` + `cd552651`           | CI đầu failure; 6 regression PASS; đang sửa hồi quy fixture | CI 46490975786: HTTP/inband/E2E xanh, quality 4 unit đỏ; integration 560 tên đỏ | hết đỏ 81 / còn nền 556 / mới 8 (4 integration + 4 unit) |
| T1  | diagnostic116e98f62 / fix a13142bc | 7 regression PASS ở CI T6; còn lỗi khác                     | CI46504878614                                                                   | số toàn run xem bên dưới                                 |
| T2  | b99bf992 → cd1b9137                | DỪNG:14 xanh→đỏ, wrong SQL enum; patch đã lưu               | restore đúng4file về a13142bc                                                   | không tiếp tục T2                                        |
| T3  | 20930e32                           | helper3 regression và lock race PASS;9 fixtureFK unresolved | CI46504878614                                                                   | chưa coi whole package xanh                              |
| T4  | ec5f3194 / repair1 pending         | CI đọc xong; sửa thêm scope P-CL/substitute                 | kiểm nhanh vòng sửa                                                             | chưa đo repair                                           |
| T5  | fe4e0dc4 / repair1 afe61c5e        | invoice PASS;6spec/44 blocker403 đang sửa                   | kiểm nhanh vòng sửa                                                             | chưa đo repair                                           |
| T6  | 02a65003 / repair1 14adb604        | placement PASS; ghost scope đang sửa                        | review partial do usage limit                                                   | chưa đo repair                                           |

## Quyết định và nợ

### Vòng bổ sung fixture 02/12

Final review fix D-31: chín file,3nhóm Important từ reviewer99file được sửa một lượt;
không mở review thứ hai. Typecheck0, eslint9file0, arch0, rules565/4240/0;
gates19suite/371testPASS74.136s,heap4096/maxWorkers2. Runtime cần CI của commit fix.
Một Minor hoãn có ghi rõ; source S-1 giữ đỏ ở t3-src-bugs.md, không sửa nghiệp vụ.
Không thêm/xóa case ngoài16T7; cleanup script assert counts không đổi.

CI46553055546 pin d4b2ccc24 completed failure:446hếtđỏ/191cònnền/0mới,
86tên nền có thông điệp khác baseline. quality/http-contract/integration-inband/e2e-smoke
xanh. CI46551673460 pin917822b23:365/272/0,88messagechanges. Chi tiết tên và nhóm ở
NOTE MD/CodexCron/w8-ci-ID. Các run này chưa chứa queue bd7746f4 hoặc final reviewfix;
không nhận làm evidence runtime của code mới hơn.

Vòng D-28/D-29: sáu file sửa. Application responsibility và Ghost G2 theo QĐ-118*,
mỗi ca đổi kỳ vọng quyền có FIX-TEST. Bốn factory gán đúng primary phòng nguồn;
không đổi assertions. Typecheck0, eslint đúng6file0, arch0, rules565/4240/0;
gates19suite/371testPASS35.726s,maxWorkers2,heap4096. Cần CI pin SHA commit vòng này.
Không có source nghiệp vụ/seed/config thay đổi, không xóa thêm test sau16T7.

CI46551673460 pin917822b23: quality/http-contract/integration-inband/e2e-smoke đã xanh;
shard3 completed114fail/1928pass/4skip,0tênmới trong shard. Bốn ca T2 constraint hết
đỏ; hai ca vendor-admin trở lại đỏ nền do khôi phục PATCH thật D-21. Chưa dùng số
shard làm tổng run, hai shard khác đang chạy. Vòng queue bd7746f4 đã push với CI46554058529;
repair2 d4b2ccc24 đang CI46553055546. Tất cả phải so đúng SHA, không nhận số run cũ
là evidence code mới hơn.

Vòng queue tiếp theo (D-27, commit cùng cập nhật này): 16→16ca; không có test bị xóa.
Typecheck0, eslint1file0, arch0, rules565/4240/0; gates19suite/371testPASS61.839s,
heap4096/maxWorkers2. Bốn ca quyền cũ cập nhật theo QĐ-118d/e/h + FIX-TEST;
ba ca race/takeover giữ actor và kết quả; năm appointment đều cleanup finally.

| Gói | SHA | Phạm vi |
| --- | --- | --- |
| T3 | d54b8a728 | failed-task decision scope/self QĐ-118h;3clock placement;SaaS substitute API |
| T4 | b986cfe00 | transfer/departure impact source department primary IT1 |
| T5 | 27533a060 | request/budget/group factories primary đúng phòng;SaaS substitute API |
| T6 | 8581c589 | expiry owner setupSA;legacy service department rõ;contract usage haiK2 |

15file sửa; không xóa thêm test, không đổi assertion ngoài hai ca self được QĐ-118h
và Owner02/12 cho phép. Kiểm tuần tự heap4096: typecheck0; eslint14file0 và decision
spec riêng0; typecheck sau decision0; arch0violation, rules565/4240/0;
gates19suite/371testsPASS42.223s,maxWorkers2. Không local test DB/HTTP/integration.
CI46551673460 pin917822b23 đang đo vòng Owner trước, chưa chứa các commit này.
Vòng này cần CI riêng pinSHA cuối; chưa gọi những test qua blocker là đã xanh.

### Cập nhật Owner02/12 — thay trạng thái lịch sử trong bảng trên

| Gói | SHA mới | Trạng thái |
| --- | --- | --- |
| T2 mở lại | cb9421ceb | áp patch, cast đúng PlanKeyBinding; giữ assertion; chờ CI mới |
| T0 clock | b25ba1c99 | Owner D-8 ngoại lệ unit spec; 11/11unitPASS |
| T7 | 7c11c9562 | xóa đúng16ca/4file,22→6it;6thân/16expect giữ nguyên, AST reviewer xác nhận |
| T3 review | 8c18da3c2 | giữ PATCH action cho mọi caller; ledger helper explicit |
| T0 QĐ-118 | commit liền trước progress này | P-DES primary thật;2actor race;P-NOIT403;SA handover;self-execution audit/notice; chờ CI |

Kiểm02/12: typecheck exit0; eslint đúng12file exit0. Sau cập nhật quyền: eslint2file
phát hiện nested expect matcher unsafe assignment, sửa truy vấn audit typed; chạy lại
đúngfile exit0. arch:check0violation/3417modules/18490dependencies; rules:check
565files/4240links/0errors; test:gates19suites/371testsPASS (112.604s), maxWorkers2,
heap4096. Unit clock1suite/11testPASS (33.345s). Không local HTTP/integration/DB.
Không chạy openapi:export vì không thay API source hoặc schema; CI quality kiểm toàn nhánh.
Cron xác minh lại taskDisabled/EnabledFalse. Full evidence ngoài repo w8-02dec-*.log.

CI repair1 `46547539875`, SHA09156024c, đã completed failure:320hếtđỏ/317cònnền/4mới.
4mới đều unit clock, không có integration mới; HTTP/inband/E2E xanh, quality4failed/
10919passed,995suites. Integration shard1:81failed/2118passed/1skipped;
shard2:120failed/2029passed;shard3:116failed/1933passed/4skipped. Các skip có sẵn,
không thêm skip/only. Số này trước Owner02/12 code; không dùng làm kết luận CI mới.

Xem `OVERNIGHT-DECISIONS-w8-tests.md`. Không có kết luận full suite xanh.
Đọc tracker, quyết định, git log và trạng thái CI trước khi resume; không làm lại gói xong.

## CI đã đọc trước vòng sửa1/rollback

| Mốc | Run         | Hết đỏ | Còn nền | Mới | Kết luận |
| --- | ----------- | ------ | ------- | --- | -------- |
| T2  | 46500977383 | 153    | 484     | 20  | failure  |
| T4  | 46502873751 | 234    | 403     | 20  | failure  |
| T6  | 46504878614 | 272    | 365     | 18  | failure  |

Cả3run HTTP/inband/E2E xanh; quality4 unit clock src đỏ (994passed suites/10919passed tests). T6 mới18=14 doT2SQLenum+4 unit ngoài làn. Các số này pin02a65003, CHƯA đại diện rollback/repair đang làm. Full artifacts NOTE MD/CodexCron/w8-ci-ID/{summary.json,remaining-groups.json,resolved.txt,remaining.txt,new.txt,message-changes.json}.

## Vòng R2 (02/12, Sonnet) — 149 tên còn đỏ

Quy trình: đọc `pkg/remaining-149-classified.md`, sửa S-1 và đổi người giữ máy ở src (hai commit `fix(...)`), rồi fixture/kỳ vọng theo nhóm thư mục; mỗi vòng đẩy `origin fix/w8-tests` và chạy CI tay.
Kiểm local mỗi lần: `tsc --noEmit`, eslint đúng file đổi, `arch:check`, `rules:check`, `test:gates` (371 test), `test:discovery`, `arch:docs:check`, jest unit catalog/devices/licensing-provisioning. Không chạy integration/HTTP/Docker local.

| Mốc | Run | Hết đỏ (trong 149) | Còn lại (trong 149) | Tên đỏ mới | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| R2-1 `22a2a2777` | 46571175148 | 45 | 104 | 1 | gate `test-size`: một spec 817 dòng (đã sửa ở R2-3) |
| R2-2 `373bc3290` | 46573206159 | 128 | 21 | 2 | gate `test-size` và `test-support-structure` (provisioning-harness 425 dòng); đã sửa |
| R2-3 `e45241971` | 46575588865 | 130 | 19 | 0 | gates xanh; còn lại là ca đã sửa ở mốc sau + 3 ca avoided-cost |
| R2-4 `bf2ef370c` | 46577326987 | 141 | 8 | 0 | còn usage-device-scope (422: body holder-change thiếu `softwareRemoval`) và 3 ca avoided-cost |
| R2-5 `08e7ed356` | 46581238868 | 146 | 3 | 0 | HTTP/inband/e2e xanh; integration còn đúng 3 tên (D-38); `quality` đỏ ở bước `Audit production dependencies` (ngoài phạm vi test) |

Còn đỏ sau R2-5 (mỗi ca có lý do ở `OVERNIGHT-DECISIONS-w8-tests.md` D-38, cần Owner/Opus chốt thiết kế):
`pool-grant-avoided-cost` "R-E06 K2 ... 14/07", `pool-grant-avoided-cost` "R-E06: nothing is recorded for a grant with a purchase ...", `k4-key-pool-grant` "BR-MF1-09c".

## Vòng R3 (02/12, Sonnet) — review Opus r2

Làm I-1, I-2, D-38, M-1, M-2, M-4, M-5 (M-3, F-1..F-3 chỉ ghi nhận); chi tiết ở `FIX-TEST-w8-tests.md` (Vòng R3) và `OVERNIGHT-DECISIONS-w8-tests.md` D-39..D-41.
Kiểm local: `tsc --noEmit`, eslint đúng file đổi, `arch:check`, `rules:check`, `test:gates` (gate `module-layout` bắt ca unit 433 dòng, đã gộp ca vào `assignment-tx.spec` bằng `it.each`), jest unit `src/modules/licensing/assignment` (ca I-2 thấy đỏ trước khi sửa src). Không chạy integration/HTTP/Docker local.

| Mốc | Run | Hết đỏ | Còn lại | Tên đỏ mới | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| R3-1 `6c1aab81d` | 46589547516 | 637 | 0 | 5 | năm ca của spec `pool-grant-avoided-cost-real` đỏ `EMPLOYEE.NOT_STARTED`: người dựng ở ngày thật, gửi Request ở ngày giả 14/07 |
| R3-2 `a97a37449` | 46592924095 | 637 | 0 | 0 | người và phòng dựng trong `onBusinessDay`; mọi job test xanh (integration 1/2/3, inband, http-contract, e2e); `quality` đỏ chỉ ở bước `Audit production dependencies` (cross-spawn, điều phối sửa riêng) |
