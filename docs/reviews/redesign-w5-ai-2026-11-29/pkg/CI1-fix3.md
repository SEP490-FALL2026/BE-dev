# CI1 — vòng sửa 3 theo Owner D-43

**Kết luận cuối:** CI 46380232238 trên fd8dea8b workflow failure nhưng đạt tiêu chí Owner: 637 nền + đúng hai ngoại lệ C0/T4, 0 đỏ mới khác. Đủ 39/39 spec mới PASS, policy-library 12/12 có LB1-01, multi 4/4 có RETURN. M2 đã áp và migrate/drift success. Quality 10934 unit/977 suites, 352 gates/17 suites, 311 script test; E2E 48/48, serial 100/100, timing 31/31. Đủ tên/message ở CI-CLASSIFICATION-46380232238.md; không runtime suite error, artifact fail count 639 bằng parser. Báo cáo/dừng, không vòng 4; các đoạn đang chạy/chờ phía dưới là lịch sử. C0 D-1 chưa là Owner nghiệm thu.

**Cập nhật sau duyệt D-42/D-44:** đã áp đúng hai patch sau SHA/apply --check; quyền chờ bên dưới là lịch sử. D-42 đúng ba literal 50→51 + README count/L1; D-44 đúng comment/filter chỉ POL-MF1; không migration mới. Kiểm nhanh cuối dùng w5a-CI1-final-checks.py/results.json riêng, không ghi đè bằng chứng kiểm D-43 trước. Push/dispatch CI vòng 3 theo Owner rồi báo cáo/dừng; không vòng 4.

Source cuối D-42/D-44 đã commit/push `fd8dea8b3959803535a7df5f985b9944a2d496b9`, push exit 0, working tree sạch sau commit. Dispatch CI vòng sửa 3 [46380232238](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46380232238), head xác minh fd8dea8b; đang chạy, chưa có verdict LB1-01/M2 drift. Run này chứa cả D-40/D-41 seed/fixture và D-43 RETURN. Không tự vòng 4.

**Kiểm nhanh sau D-42/D-44:** 15/15 lệnh exit 0, 16 unit/2 suites (initial-policies.policy + cross-check-items.policy), 352 gates/17 suites, 28 Node test/8 suites của capability-graph. RED script trên CI trước có đúng hai ca; sau đúng patch Owner, toàn file 28/28 GREEN. Typecheck, ESLint đúng integration sửa, arch, rules, OpenAPI, graph, routes, capabilities requests/ai-assist, rules:format và Prettier đúng ba file đều exit 0. git diff --numstat openapi.json docs/generated rỗng. Không chạy integration/HTTP local; LB1-01/RETURN/M2 vẫn cần CI chứa các commit sửa. Không thêm mutation nghiệp vụ mới: chỉ metadata card và assertion đã duyệt; các mutant nguồn nghiệp vụ giữ bằng chứng gói trước.

Skill đã đọc: ponytail full, executing-plans, test-driven-development, be-quick-check, verification-before-completion. Đọc lại Skill Preflight sau compact; tiếp tục solo trên feat/redesign-w5a.

Source commit/push: `9851651eeb7df89994be2c3d31c010d66d16bc1e`; push exit 0, dcc4bd83→9851651e. Scope assert đúng bảy file: một integration và sáu tài liệu bằng chứng. git diff --check exit 0, git status -s rỗng sau commit. Task Scheduler xác minh lại Codex-W5a-Ping-2h Disabled, stop marker True.

## Phạm vi và chứng cứ

Owner duyệt patch w5a-CI1-return-assertion-proposal.patch SHA-256 e2c7644e0e1e3837df592df56b09927a644594a622d56bb0569e777ff083c0fb và đúng một vòng sửa CI thứ ba. Đã kiểm SHA/apply --check exit 0 rồi áp; theo yêu cầu bổ sung của Owner, hai vế assertion RETURN cùng localeCompare (requestId ở kết quả, ID ở kỳ vọng). Giữ toEqual và đủ requestId/outcome/reason, mọi assertion APPROVE/source không đổi. Nợ đợt 8 heldBy.orderBy ghi FIX-TEST; không tự sửa query hoặc nhận vòng 4.

RED thật trên CI 46363270183: cross-check-multi.integration-spec.ts:198 nhận đủ ba RETURNED/reason null nhưng khác thứ tự ticket. heldBy không orderBy; route RETURN giữ hành vi cũ, test mới đã giả định thứ tự. Integration không chạy local; GREEN của đúng ca này còn chờ CI chứa commit vòng 3. Unit 16/16 không thay thế bằng chứng PostgreSQL đó. Không tạo mutation nghiệp vụ mới vì vòng này chỉ đổi đúng assertion đã được duyệt; các mutation B4 đã ghi ở pkg/B4.md.

## Lệnh kiểm thực

Chạy tuần tự bằng w5a-CI1-fix3-checks.py, kết quả đầy đủ tại NOTE MD/CodexCron/w5a-CI1-fix3-results.json, từng log cùng tiền tố.

| Lệnh                                                                                                          | Kết quả                                      |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| pnpm.cmd exec prettier --write test/integration/requests/cross-check-multi.integration-spec.ts                | exit 0                                       |
| pnpm.cmd typecheck                                                                                            | exit 0                                       |
| pnpm.cmd exec eslint test/integration/requests/cross-check-multi.integration-spec.ts                          | exit 0                                       |
| pnpm.cmd arch:check                                                                                           | exit 0                                       |
| pnpm.cmd rules:check                                                                                          | exit 0                                       |
| pnpm.cmd test:gates                                                                                           | exit 0; 352 pass / 17 suites                 |
| CI=true pnpm.cmd test -- src/modules/requests/spend-approval/spend-batch-decision.service.spec.ts --runInBand | exit 0; 16 pass / 1 suite                    |
| pnpm.cmd openapi:export                                                                                       | exit 0; git diff --numstat openapi.json rỗng |
| pnpm.cmd arch:graph                                                                                           | exit 0                                       |
| pnpm.cmd arch:routes                                                                                          | exit 0                                       |
| pnpm.cmd arch:capabilities --module requests                                                                  | exit 0                                       |
| pnpm.cmd arch:capabilities --module ai-assist                                                                 | exit 0                                       |

Tự review diff: chỉ block assertion RETURN thay đổi trong source/test; mọi phần còn lại của integration giữ nguyên so dcc4bd83. Báo cáo CI1 kiểm lại có đủ 652 test Jest và hai script Node riêng, 637 nền/tối đa hai ngoại lệ/15 đỏ khác; 38/39 spec mới xanh, M2 drift skipped. D-40/D-41 đã push nhưng chưa nằm trong run 46363270183.

## Điểm chờ

Kiểm tài liệu cuối: pnpm.cmd rules:check, pnpm.cmd rules:format, pnpm.cmd exec prettier --check đúng bảy file thay đổi đều exit 0; w5a-CI1-fix3-doc-checks.json. Không chạy full test hoặc integration local.

D-42 vẫn chờ đúng README requests + capability-graph.test.mjs, patch 6091 bytes SHA-256 dbe1d8a85cca27939aa2216efbf762927a90752157c99cfa2f519824ed59a995 chưa áp. Hai lỗi script này đã chứng minh chặn quality trước M2 migrate/drift. Chưa dispatch lượt CI vòng 3 khi quyền gỡ chặn còn chờ; không dùng câu trả lời D-43 ở ô D-42 làm phê duyệt hai file. Chưa kết thúc nhiệm vụ hoặc ghi cổng đạt.

Full test chỉ chạy trên CI GitHub.
