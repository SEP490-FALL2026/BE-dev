# Xử lý review vòng 1

Skill: `ponytail` full, `receiving-code-review`, `executing-plans`, `test-driven-development`, `verification-before-completion`, repo `be-quick-check`, `create-migration`; không mapping tên. Base review `715d7447` (SPEC 1.4), nhánh `feat/provisioning-evidence-files`.

User xác nhận nghiệp vụ/bảo mật APPROVE, kiến trúc cần sửa và run `46164800057` có 637 đỏ trùng nền, thông điệp lỗi giống hệt. Đây là ghi nhận chỉ đạo review, không tự gán Owner acceptance. Các sửa dưới đây giữ hành vi ngoài SPEC và không thay policy thu hồi K1/K2.

Q mỗi commit: `pnpm typecheck`, `pnpm exec eslint <file sửa>`, `pnpm arch:check`, `pnpm rules:check`, `pnpm format:check`, `CI=true pnpm test:gates` và `CI=true pnpm test --maxWorkers=2 <unit liên quan>`. Lint gọi đúng CLI đã cài, không đổi config. Mọi Q cuối exit 0, gates 346 pass/0 fail; phạm vi unit và số thật:

| Mục | SHA        | Kết quả                                                                                                                   | Unit pass/fail                                   |
| --- | ---------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| R1  | `6d803534` | Helper chung `document-attach-link.service.ts` cho vòng attach, ký final-key/fallback, organization; hai service cùng gọi | contract 141/0; helper RED 12 fail trước         |
| R2  | `ec50bd82` | Giữ ca hai IT; thêm cùng một IT, hai task, barrier, một 200/một 422 ALREADY_ATTACHED, một chủ và audit                    | evidence service/policy 23/0; integration chỉ CI |
| R3  | `04f124d8` | Repo case về `provisioning-task.repo.spec.ts`, audit về `provisioning.service.spec.ts`; không đổi assertion               | provisioning+expiry 440/0                        |
| R4  | `f438d82a` | D-4 nợ CatalogApi spec, D-5/D-6 hai refactor có lý do và kiểm giữ                                                         | facade+revocation 20/0                           |
| N1  | `79ada603` | Canonical task.id cho acting/list/link; frame now tới catalog và attachedAt                                               | 565/0; regression RED 3 fail/26 pass             |
| N2  | `71268d1b` | Public purposes và các trần 3/6; repo, policy, schema và description dùng chung                                           | contract+evidence 167/0                          |
| N3  | `cd49ba22` | READY sai purpose/attachedAt ném invariant error; không bỏ dòng bằng flatMap                                              | repo 5/0; RED 2 fail/3 pass                      |
| N4  | `35ccba66` | Bỏ generic target chết, giữ stage guard được service gọi và các expected cũ                                               | contract 144/0                                   |
| N5  | `5f876021` | Gộp import trùng, external trước relative, giữ type/value và body                                                         | facade+provisioning 423/0                        |
| N6  | `1fbffd23` | Mock attach trả literal theo ca, không sort, giữ assertion                                                                | revocation 9/0                                   |
| N7  | `023c0a92` | Rollback dùng upload thật và so audit với baseline upload                                                                 | helper/catalog 23/0; integration chỉ CI          |
| N8  | `fc013ada` | Dòng 3c tiếng Việt, giữ thứ tự khóa; graph được sinh bằng generator                                                       | catalog+licensing 2212/0, 211 suites             |

Generator cuối `openapi:export`, `arch:routes`, `arch:graph`, `arch:docs:check`, capabilities catalog/licensing exit 0; 474 operations, không vòng. OpenAPI chỉ đổi wording `six` → `6`; schema, số route và success/error messages giữ nguyên. Graph đếm thêm ba import constants licensing→catalog, không có cạnh module mới.

## Kiểm giữ và quyết định kỹ thuật

- R1: role/purpose/type/size upload; owner/status/expiry/ETag/signature/quarantine/copy cleanup; contract lookup và lock/reread; uploader → purpose → state → write → audit cùng tx; query organization ở điểm cũ; link visibility, finalObjectKey fallback, TTL 300 giây, audit chỉ expiresAt.
- N1: gắn đầu callback write và cùng frame transaction; mọi guard/khóa/hook cũ sau đó giữ nguyên. Timestamp mặc định vẫn tương thích caller không truyền; ba đường production đều truyền frame now.
- **D-3:** để có repo spec cạnh repo mà root đã 25 file, chuyển nguyên factory nội bộ vào entry nhóm `revocation-open/` đã có; giữ RevocationService ở root cho expiry callers. Body factory khớp nguyên bản; constructor/provider không đổi, không wrapper/barrel. Root vẫn 25 file. Hai vòng chỉnh arch trước commit ghi đủ ở PROGRESS, không nới gate.
- **D-4:** CatalogApi tests giữ trong `catalog-duplicate.policy.spec.ts` theo chỉ đạo vì public đủ 25 file; chuyển khi tái tổ chức public giải phóng vị trí hợp lệ, không giảm coverage.
- **D-5/D-6:** hai refactor ngoài PLAN trước đây chỉ giảm lớp forward/constructor pressure, giữ thứ tự count/plan/chain/reasons và lỗi; điều phối chấp nhận sau đối chiếu thông điệp lỗi. Lý do và điều kiện xem lại ghi tại PROGRESS; không gọi đó là Owner acceptance.
- Không migration/dependency mới, không sửa requests/manifest migration/gate/registry/suppression; không stash/merge/rebase/PR/deploy. Contract/public/provisioning đều 25 file. DocumentService giảm 498→461 dòng vật lý; helper 70 dòng, spec 143/400; integration chính 394/800, audit spec 214/400.

## CI

[CI review 46187518231](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46187518231) chạy head `fc013adab9a07bab995a8e317b07b77270523008`, đã hoàn tất. Quality/HTTP/smoke/inband success; toàn run failure do **637 nợ cũ, 0 lỗi mới**, tập file/title khớp hoàn toàn baseline review `46164800057`. Không chạy vòng sửa CI.

| Job             | Pass / fail / skipped | Ghi chú                                                         |
| --------------- | --------------------- | --------------------------------------------------------------- |
| quality unit    | 10284 / 0 / 0         | 913 suites; tăng đúng 18 ca/2 file so nền                       |
| quality gates   | 346 / 0 / 0           | 17 suites; migration thành công, không schema drift             |
| HTTP            | 2869 / 0 / 0          | 124 suites; cả provisioning cũ và evidence mới PASS             |
| smoke           | 48 / 0 / 0            | 10 suites                                                       |
| timing          | 31 / 0 / 0            | 8 suites                                                        |
| serial          | 100 / 0 / 0           | 14 suites                                                       |
| integration (1) | 1902 / 256 / 1        | 256 cũ/0 mới; K1 evidence PASS                                  |
| integration (2) | 1908 / 180 / 0        | 180 cũ/0 mới                                                    |
| integration (3) | 1802 / 201 / 4        | 201 cũ/0 mới; file feature gồm same-uploader/rollback thật PASS |

Đủ [637 test và từng so thông điệp](CI-CLASSIFICATION-46187518231.md). 636 nội dung lỗi trùng sau bỏ timestamp/ANSI/UUID; một ca D-7 chỉ đảo thứ tự hai vendor admin vì sort theo employeeId UUID cũ. Các field/role/flag và lỗi kỳ vọng vẫn như nền; source/test/query đó không đổi. Không gọi mọi message thô là giống hệt và không sửa nợ ngoài SPEC.

Kiểm trước commit tài liệu cuối: typecheck/lint 31 file/arch/rules/rules:format/format exit 0; gates 346/0; unit hai module 2212/0, 211 suites. Sau CI head chỉ thay tài liệu báo cáo. Đã hoàn tất các mục được giao, dừng chờ điều phối review; không tự ghi Owner acceptance.

Full test chỉ chạy trên CI GitHub. Kho trong integration là FakeObjectStorage; PostgreSQL thật; chưa chứng minh S3/MinIO production hoặc deploy.
