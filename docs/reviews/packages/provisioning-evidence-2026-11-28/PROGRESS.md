# PROGRESS — Provisioning evidence files

## Review vòng 1 — tiếp tục từ SPEC 1.4

- Skill đã đọc lại: `ponytail` full, `using-superpowers`, `receiving-code-review`, `executing-plans`, `test-driven-development`, `verification-before-completion`, repo `be-quick-check`, `create-migration`; không mapping tên skill. Giữ ledger hiện có, không tạo workspace/brief trùng.
- Pull fast-forward đúng nhánh: HEAD `715d7447df3a330647a99256273704325b66096d`, worktree sạch. SPEC 1.4 sửa validation UUID thành 422; user xác nhận CI `46164800057` có 637 đỏ trùng nền và thông điệp lỗi giống hệt. Giữ run này làm nền review, đồng thời lưu lịch sử nền dev cũ.
- Thực thi tuần tự, mỗi mục/bullet một commit; không full test/HTTP/integration/DB/Docker local. Mỗi commit Q theo PLAN §4 + unit liên quan; cuối push/CI tay/phân loại từng test và ghi `logsCodex.txt`.

| Mục | Việc                                               | Trạng thái | SHA      | Kiểm thật                                                | CI                     |
| --- | -------------------------------------------------- | ---------- | -------- | -------------------------------------------------------- | ---------------------- |
| R1  | Helper chung attach/link/organization, giữ hành vi | hoàn thành | 6d803534 | Q exit 0; gates 346/0; contract unit 141/0               | 46187518231; 0 lỗi mới |
| R2  | Đồng thời một IT, hai task, cùng file              | hoàn thành | ec50bd82 | Q exit 0; gates 346/0; evidence unit 23/0                | 46187518231; 0 lỗi mới |
| R3  | Đặt repo/audit test đúng file                      | hoàn thành | 04f124d8 | Q exit 0; gates 346/0; provisioning+expiry 440/0         | 46187518231; 0 lỗi mới |
| R4  | D-n cho hai refactor và nợ CatalogApi spec         | hoàn thành | f438d82a | Q exit 0; gates 346/0; unit bảo toàn 20/0                | 46187518231; 0 lỗi mới |
| N1  | Task id chuẩn hóa và now của frame                 | hoàn thành | 79ada603 | Q exit 0; gates 346/0; unit 565/0                        | 46187518231; 0 lỗi mới |
| N2  | Hằng purposes và các trần                          | hoàn thành | 71268d1b | Q exit 0; gates 346/0; unit 167/0; generators 0          | 46187518231; 0 lỗi mới |
| N3  | Repo ném lỗi khi bất biến sai                      | hoàn thành | cd49ba22 | Q exit 0; gates 346/0; repo unit 5/0                     | 46187518231; 0 lỗi mới |
| N4  | Xóa target chết PROVISIONING_TASK                  | hoàn thành | 35ccba66 | Q exit 0; gates 346/0; contract unit 144/0               | 46187518231; 0 lỗi mới |
| N5  | Import trùng/thứ tự                                | hoàn thành | 5f876021 | Q exit 0; gates 346/0; unit 423/0                        | 46187518231; 0 lỗi mới |
| N6  | Mock attach không tự sort                          | hoàn thành | 1fbffd23 | Q exit 0; gates 346/0; revocation unit 9/0               | 46187518231; 0 lỗi mới |
| N7  | Rollback dùng upload thật                          | hoàn thành | 023c0a92 | Q exit 0; gates 346/0; helper/catalog unit 23/0          | 46187518231; 0 lỗi mới |
| N8  | Dòng khóa 3c tiếng Việt                            | hoàn thành | fc013ada | Q 0; gates 346/0; catalog+licensing 2212/0; generators 0 | 46187518231; 0 lỗi mới |

- Đã push 12 commit và dispatch [CI review 46187518231](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46187518231), head `fc013adab9a07bab995a8e317b07b77270523008`. Chưa kết luận integration/HTTP mới trước khi CI xong. Baseline review cố định `46164800057`, đủ 637 cặp file/full title từ ba log shard.
- CI review: smoke đã success **48 pass/0 fail**, 10 suites; inband đã success (số timing/serial lấy từ log run này). Chưa kết luận các shard integration hoặc toàn CI.

### Kết quả review vòng 1 — đã hoàn tất, chờ điều phối review

- Run [46187518231](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46187518231) đã **completed/failure**, head `fc013adab9a07bab995a8e317b07b77270523008`. Quality/HTTP/smoke/inband đều **success**; deploy skipped. Failure toàn run do nợ integration cũ; không gọi toàn CI xanh.
- Quality: unit **10284 pass/0 fail**, 913 suites; gates **346 pass/0 fail**, 17 suites; migrations áp dụng thành công, schema drift **No difference detected**, OpenAPI khớp export. So nền unit tăng đúng 18 ca/2 file, không mất ca cũ.
- HTTP **2869 pass/0 fail**, 124 suites; smoke **48 pass/0 fail**, 10 suites; timing **31 pass/0 fail**, 8 suites; serial **100 pass/0 fail**, 14 suites.
- Shard (1) **1902 pass/256 fail/1 skipped**; (2) **1908 pass/180 fail**; (3) **1802 pass/201 fail/4 skipped**. Tổng **5612 pass/637 fail/5 skipped**, 510 suites pass/108 fail/1 skipped. Cả hai file integration feature **PASS**; ca same-uploader và rollback dùng upload thật nằm trong file chính đã PASS. Không chạy vòng sửa CI.
- Phân loại **từng** test: tập 637 cặp file/full title khớp hoàn toàn nền review `46164800057`; **637 nợ cũ/0 mới/0 thiếu**. So thông điệp trước code frame/stack sau bỏ log timestamp/ANSI/UUID: 636 trùng, 1 chỉ đảo thứ tự hai admin (D-7). Bảng đủ 637 test và từng kết quả so thông điệp ở `CI-CLASSIFICATION-46187518231.md`, không chỉ so số fail.
- **D-7 — quan sát nợ kiểm thử cũ, không chặn review evidence:** `subscription-vendor-admins-http.integration-spec.ts:230` vẫn expected admins rỗng nhưng nhận E-IT1 OWNER + E-IT2 ADMIN, flag false. Thứ tự hai hàng đảo so nền do `workspace.repo.ts` sắp `employeeId.localeCompare` và UUID fixture khác nhau; `subscription-view.service.ts` giữ thứ tự. Query/service/test liên quan không đổi từ `715d7447`. Giữ nguyên ngoài SPEC, không sửa test hay thứ tự nghiệp vụ cũ; không tuyên bố mọi message thô giống hệt.
- Trước commit báo cáo: typecheck, lint **31 file sửa**, arch/rules/rules:format/format exit 0; gates **346 pass/0 fail**; unit catalog+licensing **2212 pass/0 fail**, 211 suites. Sau code head CI chỉ có tài liệu báo cáo; không thay source/test/migration/generated để khỏi lệch code đã xác minh.
- Tất cả R1–R4/N1–N8 xong theo 12 commit riêng. D-4 là nợ đặt CatalogApi spec giữ lại theo chỉ đạo; D-5/D-6 ghi rõ hai refactor trước PLAN; D-3 giải phóng vị trí repo spec bằng factory nội bộ, không đổi body; D-7 chỉ là nợ nền quan sát. Không có D-n cần Owner đang chặn.
- Các giới hạn gần trần giữ nguyên: contract/public/provisioning 25 file; provisioning-task.repo 483 dòng code/500; manifest 398/400, coverage 399/400, registry events 391/400, revocation policy spec 389/400 không thêm ca. DocumentService giảm 498→461 dòng vật lý; helper/spec 70/143, integration 394/800, audit spec 214/400.
- Báo cáo tổng review được ghi vào `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`, giữ lịch sử báo cáo trước. Không PR/merge/rebase/stash/deploy, không sửa requests/migration cũ/merged-migrations/dependency/gate/registry/suppression. **Full test chỉ chạy trên CI GitHub.** Dừng chờ điều phối review, không tự ghi accepted/Owner đã duyệt.

- Ruling R1: helper có hậu tố `.service.ts` theo từ vựng file của repo (thay ví dụ `.ts` thuần của review), là các hàm dùng chung trong `catalog/contract`, không provider/constructor mới. Helper + spec đưa thư mục từ 23 lên đúng 25 file. Caller giữ cách sắp ID cũ; evidence vẫn canonical lowercase, bulk cũ giữ sort cũ. Giá phải trả nếu sai là thứ tự kiểm/khóa hoặc thông điệp lỗi thay đổi; sẽ kiểm bằng unit helper và CI catalog/licensing.
- R1 RED: 12 fail/0 pass ở helper mới với skeleton chưa triển khai; GREEN và kiểm cuối `CI=true pnpm test --maxWorkers=2 src/modules/catalog/contract`: **141 pass/0 fail**, 6 suites. Typecheck/eslint 4 file/arch/rules/format/OpenAPI export exit 0; gates **346 pass/0 fail**, 17 suites; OpenAPI không drift. Không chạy integration/HTTP local.
- `Kiểm giữ R1:` create vẫn role → purpose → size/type; upload giữ ownership/status/expiry/ETag/signature/quarantine/copy cleanup; contract attach giữ ownedBy → role → purpose → contract lookup → lock/reread → trạng thái. Signer và bulk giữ lock/reread → uploader → purpose → trạng thái → ghi → audit cùng tx; organization đọc ở đúng điểm/tx cũ. Link giữ visibility trước ký, key final ?? pending, 300 giây, audit chỉ expiresAt; mọi lỗi/lời nhắn cũ giữ nguyên.
- R2: thêm một IT phụ trách hai task cùng gửi file của chính mình; barrier giữ hàng document bằng connection thứ ba, đợi hai backend chờ khóa rồi thả. Assert đúng 200/422, code `PROVISIONING_TASK.EVIDENCE_FILE_INVALID`, problem **ALREADY_ATTACHED**, file thuộc winner, loser còn IN_PROGRESS, chỉ một audit COMPLETED/ATTACHED. TransactionRunner không retry 40P01 nên lỗi deadlock sẽ làm cặp status này đỏ. Ca hai IT giữ nguyên toàn bộ assertion, chỉ dùng chung helper barrier.
- Kiểm R2: typecheck/eslint/arch/rules/format/OpenAPI exit 0, không drift; gates **346 pass/0 fail**, 17 suites; `CI=true pnpm test --maxWorkers=2 src/modules/licensing/provisioning/evidence-files` **23 pass/0 fail**, 2 suites. Test integration mới chỉ chạy CI theo luật; chưa tuyên bố nó PASS trước CI.
- D-3 — quyết định kỹ thuật R3: root `provisioning/` đã 25 file, cần repo spec đúng vị trí. Chuyển nguyên `RevocationTaskFactory` vào entry `revocation-open/provisioning-revocation-open.service.ts` của nhóm **đã có**, giữ `RevocationService` ở gốc để expiry vẫn gọi capability entry như cũ. Không đổi class/provider/constructor/thân hàm; đổi import factory trong service/module, unit factory cạnh entry; root đúng 25 file sau khi thêm repo spec. Không wrapper/barrel/cạnh mới. Giá nếu sai là import/wiring/graph thay đổi; kiểm bằng typecheck, unit, gates và generators, không nới trần.
- R3 vòng sửa 1: bản di chuyển cả hai class làm arch đỏ `group-is-private` ở hai caller expiry; chưa commit. Thu hẹp như D-3, khôi phục nguyên import expiry/public và vị trí RevocationService từ HEAD; không sửa rule. Unit trước sửa 440/0, kết quả cuối ghi sau kiểm lại.
- R3 vòng sửa 2: sau thu hẹp, arch chỉ còn tên entry thiếu tiền tố trước `-revocation-open`, không khớp regex của rule. Đổi đúng tên chuẩn `provisioning-revocation-open.service.ts` và spec/import tương ứng; không thay class/hành vi. Nếu kiểm lại còn hỏng sẽ lưu WIP/khôi phục gói và dừng theo luật hai vòng.
- R3 chuyển riêng ca repo `findInOrganization` từ frame spec sang `provisioning-task.repo.spec.ts`; chuyển ca audit mảng rỗng từ grant-completion spec sang `provisioning.service.spec.ts`. Giữ cùng assertions và tên ca; các test frame/grant cũ còn nguyên. CatalogApi spec giữ chỗ cũ theo chỉ đạo, nợ kỹ thuật sẽ ghi ở R4.
- Ruling về kiểm: các commit review chạy đúng Q của PLAN §4 (typecheck, eslint file sửa, arch/rules/format/gates/unit). OpenAPI/arch generators chạy khi metadata hoặc vị trí service thay đổi và ở mốc cuối; không lặp export cho commit chỉ đổi test/mock/tài liệu. Không đổi bất cứ gate hay CI drift check nào.
- R3 cuối: typecheck/eslint/arch/rules/format/generators/arch:docs:check exit 0; gates **346 pass/0 fail**, 17 suites; provisioning + expiry **440 pass/0 fail**, 32 suites. Body factory đối chiếu byte sau imports với HEAD không đổi; không drift OpenAPI. Root provisioning 25 file, unit repo cạnh repo, audit cạnh service.
- `Kiểm giữ R3:` factory vẫn businessToday → workDepartments → notStarted → acting IT → retry parameter → insertRevocation → notify unplaced; không đổi class/provider, lời nhắn, constructor hoặc query. RevocationService giữ toàn bộ kiểm/khóa/re-read/reason/hook cũ. Hai ca test di chuyển giữ assertion, mọi unit cũ vẫn chạy đủ 440 ca trong phạm vi.

### Nợ kỹ thuật theo review vòng 1

- **D-4 — nợ đặt test CatalogApi:** giữ các ca facade/onboarding trong `catalog/public/catalog-duplicate.policy.spec.ts` vì `public/` đã đủ 25 file. Điều phối yêu cầu giữ chỗ này; không coi là unit của duplicate policy. Mở `catalog.api.spec.ts` khi có tái tổ chức public hợp lệ giải phóng một file, rồi chuyển nguyên ca/assertion; không tăng trần hoặc thêm allowlist để dời ngay. Hiện vẫn chạy cả ca policy lẫn facade, không bỏ coverage.
- **D-5 — refactor kỹ thuật ngoài PLAN: OnboardingFactsService**, commit `96d829a6`. `CatalogApi` đã có 8 constructor dependency; thêm evidence service cần một vị trí. Bỏ service trung gian chỉ forward plan summaries và ba phép đếm, gọi trực tiếp các service cũ từ facade; giữ thứ tự application → plan → subscription, dữ liệu trả và lỗi truyền ra. Không đổi quyền hay transaction. Unit bảo toàn tại `catalog-duplicate.policy.spec.ts`; điều phối đã chấp nhận sau đối chiếu lời nhắn lỗi của CI `46164800057`. Đây là quyết định kỹ thuật của review, không gán Owner acceptance.
- **D-6 — refactor kỹ thuật ngoài PLAN: RevocationCompletedFactsReader**, commit `6a3f48bd`. Completion đã có 8 dependency, nên chuyển nguyên `planOf`/`completedOf` và query/guard vào `RevocationAftermath` cùng nhóm, bỏ lớp reader và provider không còn caller. Aftermath 7 dependency, completion 8 gồm evidence files; giữ message, thứ tự lấy plan/chain/reasons và completed facts cho hooks. Unit và CI bảo toàn; điều phối chấp nhận sau đối chiếu lời nhắn lỗi, không mở luật nghiệp vụ. Nợ tổ chức: khi thiết kế lại use case thu hồi, tách lại theo trách nhiệm có đủ chỗ dependency, không thêm lớp forward chỉ để né trần.
- D-3 là quyết định đặt factory để thực hiện R3, không thay hai refactor D-5/D-6. Không có D-n cần Owner đang chặn; D-4 là nợ giữ lại có điều kiện dỡ, D-5/D-6 là quyết định kỹ thuật đã được điều phối chấp nhận theo chỉ đạo review.
- R4 kiểm: Q typecheck/eslint/arch/rules/format exit 0; gates **346 pass/0 fail**, 17 suites; unit `catalog-duplicate.policy.spec.ts` + `revocation-completion.service.spec.ts` **20 pass/0 fail**, 2 suites. Commit chỉ có tài liệu, không đổi behavior/test.
- N1: read scope/list/link dùng `task.id` repository trả về; không đổi role/organization/acting/error mapping. Ba write path chuyển nguyên Date `now` từ frame tới catalog; public input `now?` giữ tương thích các caller/test cũ không truyền, default vẫn là Date hiện tại như trước. Unit xác nhận timestamp cho mọi file, grant/extend và hai route thu hồi.
- N1 RED **3 fail/26 pass**, 2 suites; GREEN **565 pass/0 fail**, 35 suites. Assertion cũ về IDs/purpose/tx giữ nguyên, chỉ bổ sung tham số timestamp và ca ID hoa/thường; không đổi expected error/status cũ. Q cuối ghi sau.
- N1 kiểm cuối: typecheck/eslint/arch/rules/format exit 0; gates **346 pass/0 fail**, 17 suites; unit **565 pass/0 fail**, 35 suites. Hai vòng chỉnh kiểm nhanh chỉ sửa matcher Date `any` thành Date cố định rồi format chain, không sửa logic/rule. `Kiểm giữ:` role → organization → task → acting, 404 hiding; attachment đầu write, cùng tx, lỗi uploader/purpose/state; các kiểm/khóa/hook cũ sau đó không đổi.
- N2 chỉ gom hằng số: `PROVISIONING_EVIDENCE_PURPOSES`, `PROVISIONING_EVIDENCE_FILES_MAX=3`, `PROVISIONING_EVIDENCE_LIST_MAX=3×2` ở catalog public types; licensing re-export alias `EVIDENCE_FILES_MAX`. Repo/schema/description dùng cùng nguồn, input body thô vẫn 20. Không sửa expected literal cũ của unit; chúng bảo toàn thứ tự purposes, query take=6, max=3 và lỗi cũ. Description list đổi chữ `six` thành số `6` qua generator, không đổi schema/route/message.
- N2 kiểm cuối: Q exit 0; gates **346 pass/0 fail**, 17 suites; contract + evidence unit **167 pass/0 fail**, 8 suites; generators/arch:docs:check exit 0. OpenAPI diff đúng một dòng description list, 474 operations giữ nguyên. Không đổi expected test cũ hay registry.
- N3 RED **2 fail/3 pass**: purpose sai và attachedAt null đều bị flatMap bỏ âm thầm. Đổi sang map và ném lỗi bất biến rõ ràng khi projection READY vi phạm; giữ nguyên filter/order/select/take/tx và mapping dòng hợp lệ. Không tạo mã nghiệp vụ mới cho dữ liệu mà CHECK DB không cho tồn tại.
- N3 GREEN **5 pass/0 fail**, 1 suite; Q exit 0; gates **346 pass/0 fail**, 17 suites. Không đổi expected query của test cũ. Module graph sinh từ N2 có tăng số import constants licensing→catalog (112→115), sẽ commit tại mốc generated cuối; không sửa tay.
- N4 bỏ target không có caller production khỏi generic `assertPurposeAttachesTo`. Tách nguyên phép so purpose route của evidence service thành `assertProvisioningEvidencePurpose` trong policy và gọi thật ở helper callback. Ba assertion trước đây chỉ kiểm target chết nay gọi guard stage đang dùng, giữ nguyên không ném/lớp lỗi kỳ vọng và hai purposes; không xóa/bớt ca test hoặc đổi guard chủ cũ. Đây là chuyển consumer của cùng kiểm theo yêu cầu xóa target chết, không nới expectation.
- N4 kiểm cuối: Q exit 0; gates **346 pass/0 fail**, 17 suites; contract unit **144 pass/0 fail**, 6 suites. Không còn generic target chết, số ca giữ nguyên. Guard stage giữ exact purpose equality và lớp lỗi như trước.
- N5 gộp import trùng catalog.types/provisioning.errors/licensing.types và sắp external trước relative trong 8 file review; giữ import type/value tương ứng. Script dùng parser TypeScript so các statement ngoài import trước/sau bằng nhau. Không đổi code body, test body, constructor hoặc provider. Không thêm tool/dependency vào repo.
- N5 kiểm cuối: Q exit 0; gates **346 pass/0 fail**, 17 suites; CatalogApi + provisioning unit **423 pass/0 fail**, 29 suites. Không đổi một assertion hay thân hàm nào.
- N6 mock `attach` không còn lặp implementation sắp ID. Default trả `[]`; hai ca completion/cut có file khai literal `['a','b']`, ca ALREADY_GONE khai `['a']`; giữ mọi expected ID/purpose/error/audit và call order. Sort thật vẫn được kiểm bằng policy/service unit và integration, không do mock giả lập.
- N6 Q cuối exit 0; gates **346 pass/0 fail**, 17 suites; revocation unit **9 pass/0 fail**, 1 suite. Vòng chỉnh 1 bỏ callback tham số không dùng thành `jest.fn` có tuple type, không eslint suppression. Không đổi assertion nào.
- N7 ca rollback dùng `uploaded()` thật qua declare → FakeObjectStorage bytes → complete, không INSERT row. Khẳng định UUID file đứng trước id thiếu để file hợp lệ được gắn trước khi lỗi; sau rollback file vẫn PENDING_ATTACH/chưa có chủ và audit bằng đúng ảnh trước (chỉ có các audit upload hợp lệ), task vẫn IN_PROGRESS/không completion audit qua helper cũ. Thay expected `[]` của fixture SQL bằng baseline audit của upload thật, giữ nguyên yêu cầu không có audit mới, không nới kiểm rollback.
- N7 kiểm: Q exit 0; gates **346 pass/0 fail**, 17 suites; helper/catalog attachment unit **23 pass/0 fail**, 2 suites. Không chạy integration local; ca mới chờ CI tay. Không đổi source nghiệp vụ hoặc test ngoài ca được review yêu cầu.
- N8/mốc cuối: dòng khóa 3c đã viết tiếng Việt ở cả mục đích, thứ tự và ghi chú; không đổi tầng/loại khóa. Typecheck/eslint/arch/rules/rules:format/format exit 0; gates **346 pass/0 fail**, 17 suites; unit toàn catalog + licensing **2212 pass/0 fail**, 211 suites. Generated artifacts chờ generator cuối, chỉ thay qua lệnh được phép.
- Generator cuối OpenAPI/routes/graph/arch:docs:check/capabilities catalog+licensing exit 0, không vòng; commit graph đúng artifact đã sinh (licensing→catalog 112→115 do ba import constants), OpenAPI vẫn 474 operations. Cả contract/public/provisioning đúng 25 file, không chạm đường dẫn bị cấm từ `715d7447`. Unit helper mới 143 dòng, integration feature 394/800, audit unit 214/400; DocumentService giảm 498→461 dòng vật lý.
- Tự đối chiếu review: R1 chung helper; R2 có same-uploader race và exact ALREADY_ATTACHED; R3 repo/audit tests cạnh file; R4 D-4/5/6; N1 canonical id/frame time; N2 constants; N3 không bỏ hàng; N4 không target chết; N5 không import trùng; N6 mock literal; N7 upload thật rollback; N8 dòng khóa tiếng Việt. Không dispatch thêm reviewer để lặp review fix pass đã nhận; xác minh cuối bằng quick checks và CI tay, không gán lại Owner acceptance.

Skill đã đọc: `ponytail` (full), `using-superpowers`, `using-agent-skills`, `executing-plans`, `test-driven-development` (+ `writing-good-tests.md`), `verification-before-completion`, `git-workflow-and-versioning`, `using-git-worktrees`, repo `be-quick-check`, repo `create-migration`. Không cần mapping tên skill.

## Nền và phạm vi

- Worktree `D:/FPT/FALL2026/Code/BE-evidence`; branch `feat/provisioning-evidence-files`; HEAD đầu `3cd7e875`, base `595cdc48`; worktree sạch khi bắt đầu.
- `git fetch origin`: thành công (ngoài sandbox); không merge/rebase/chuyển nhánh.
- `pnpm.cmd install --frozen-lockfile --prefer-offline`: exit 0, không đổi dependency.
- Run nền dev mới nhất đã xong: [46116992628](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628), `failure`, 2026-11-28 06:31:21 UTC; phân loại từng test ở P5.
- Full test chỉ chạy trên CI GitHub. Không chạy integration/http/Docker/seed/migration ở máy; SQL migration được viết theo SPEC, thay cho lệnh `db:migrate:dev` trong skill do giới hạn trực tiếp của task.
- Ledger dùng file này theo yêu cầu task; không tạo workspace/brief trùng lặp của skill. Thực thi tuần tự P1 → P2a → P2b → P3a → P3b → P4 → P5.

## Gói và bằng chứng

| Gói | Trạng thái | sha                 | EV                   | Lệnh kiểm + pass/fail thực tế                                                     | CI                                   |
| --- | ---------- | ------------------- | -------------------- | --------------------------------------------------------------------------------- | ------------------------------------ |
| P1  | hoàn thành | bac2e26f            | SPEC §4              | quick checks exit 0; gates 346 pass/0 fail; unit 68 pass/0 fail                   | 46164800057                          |
| P2a | hoàn thành | b1a7440b            | EV-01…05             | quick checks 0; gates 346 pass/0 fail; unit 116 pass/0 fail                       | 46164800057                          |
| P2b | hoàn thành | 96d829a6            | EV-09/10/14 catalog  | quick checks 0; gates 346 pass/0 fail; catalog 1079 pass/0 fail                   | 46164800057                          |
| P3a | hoàn thành | d99e3371            | EV-06..12 complete   | quick checks 0; gates 346 pass/0 fail; unit 390 pass/0 fail                       | 46164800057                          |
| P3b | hoàn thành | 6a3f48bd            | EV-06..12 revocation | lint 4214 file/0 lỗi; gates 346 pass/0 fail; catalog+licensing 2181 pass/0 fail   | 46164800057                          |
| P4  | hoàn thành | 0457a395            | EV-13..16            | quick checks 0; gates 346 pass/0 fail; unit 407 pass/0 fail; 474 operations       | 46164800057                          |
| P5  | hoàn thành | aa0ad0f6 + a01ff901 | SPEC §8, EV-08/09    | quick checks 0; gates 346 pass/0 fail; unit 2194 pass/0 fail; cuối 17 pass/0 fail | 637 nợ cũ/0 mới; 4 job bắt buộc xanh |

## Pre-flight interfaces

- P1 → P2: `DocumentPurpose` union và Prisma enum đồng bộ trong P1; khai báo DTO chỉ mở ở P2a.
- P2b → P3/P4: attach cùng `DbTx`, lỗi public `DocumentAttachRefusedError`, list/link qua public API; không query catalog từ licensing.
- P3a → P3b: policy danh sách, attach service, lỗi và `AuditValue` chung; attach trước mọi ghi/khóa tầng thấp.
- P3 → P4: file READY mở qua route riêng, xét `requireActingItAdmin` hiện tại; không qua scope đọc rộng.
- P1 guard: định nghĩa mới nhất `20261022130000_document_final_key_and_expiry`; giữ nguyên `document_attachment_guard`, không `CREATE OR REPLACE` trong M2.

## D-n

### D-1 — ĐÃ ĐÓNG: lỗi chữ trong SPEC, commit d8f59225

- SPEC §8 ca 6 yêu cầu: “Thu hồi K2 `UNTIL_PAID_END` kèm 1 PDF, rồi `access-cut` kèm 1 ảnh `ACCESS_CUT_EVIDENCE`”. PLAN P5 đòi đủ nguyên 11 ca.
- Code hiện hành: `revocation.policy.ts:78-85` chỉ cho K1 `RENEWAL_CANCELLED`; K2 chỉ `ACCOUNT_REMOVED`/`ALREADY_GONE`. `planCompletion` ở dòng 176-185 từ chối mọi access field của cách không phải `RENEWAL_CANCELLED`. Mapper trả 422 `REVOCATION.COMPLETION_NOT_ALLOWED`.
- Unit có sẵn `revocation.policy.spec.ts:99-135` ghim rõ K2 không dùng `RENEWAL_CANCELLED` và không nhận `paidThroughOn`, `accessState`, `accessCutOn`, `accessEvidence`. Đã chạy nguyên file: **62 pass, 0 fail**, không sửa test/kỳ vọng cũ.
- Giữ hành vi cũ theo LUẬT CỨNG 1 và 4. Không tự đổi K2 thành K1 trong test, không mở luật K2 để làm xanh.
- Đã xử lý theo chỉ đạo user và SPEC 1.3 `d8f59225`: ca 6 là **K1** `UNTIL_PAID_END`, dùng checklist theo test hiện hành. K2 giữ 422 `REVOCATION.COMPLETION_NOT_ALLOWED`.
- Lịch sử: đợt trước dừng sau P1 vì mâu thuẫn này. Nay tiếp tục P2a → P5, không cần thay đổi nghiệp vụ thu hồi.

### D-2 — ĐÃ ĐÓNG: user cho phép thêm đúng route vào expectation inventory POST

- CI [46162602020](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46162602020), job `http-contract` có **1 fail/2868 pass**, 124 suites (123 pass/1 fail).
- Test đỏ mới: `test/http/licensing/provisioning.http-spec.ts:414`, tên đầy đủ `provisioning queue routes (e2e, no database) › has no route that makes a revocation: each source opens it through the licensing facade (US-07-05 AC-3)`.
- Test so khớp toàn bộ POST của `/provisioning-tasks`, nhận thêm `/{id}/evidence-files/{fileId}/links` đúng SPEC EV-14. Run nền HTTP xanh nên đây là đỏ mới, không được gọi là nợ cũ.
- LUẬT CỨNG 4 cấm đổi expectation test cũ, chỉ cho ngoại lệ purpose list và số operation. Không thể thêm route đúng SPEC mà giữ nguyên inventory này; không đổi route/filter/OpenAPI/gate để né assertion.
- Giữ nguyên file test. Đề xuất cụ thể, **chưa áp dụng**: thêm đúng chuỗi `/{id}/evidence-files/{fileId}/links` vào mảng expected ở dòng 414–428; giữ nguyên mọi route cũ và assert `/revoke` 404. Patch để xem tại `D-2-proposed-http-expectation.patch`.
- P5 bị chặn bởi luật cứng, chưa hoàn tất. Chỉ thu nốt kết quả run hiện tại và bàn giao; không chạy vòng sửa CI hoặc commit code đỏ. Cần Owner cho phép thêm ngoại lệ này trước khi tiếp tục.
- Cập nhật sau snapshot bàn giao: user trả lời trực tiếp **“Cho phép thêm đúng route này”** cho câu hỏi về patch đã trình bày. Đã áp dụng đúng một dòng `/{id}/evidence-files/{fileId}/links`; không đổi kỳ vọng nào khác. D-2 đóng, tiếp tục P5 và các job integration còn chạy. Snapshot chặn trước đó giữ lại làm lịch sử, không phải trạng thái hiện tại.

## Kiểm chứng P1

- RED: `CI=true pnpm.cmd test -- src/modules/catalog/contract/contract.policy.spec.ts --runInBand`: 64 pass, **4 fail** do hai khóa purpose chưa tồn tại trong `PURPOSE_ROLES` (runtime TypeError, không phải lỗi biên dịch). Bốn ca thêm mới bao phủ IT được chọn và Finance bị `DocumentPurposeForbiddenError`.
- GREEN: `CI=true pnpm.cmd test -- src/modules/catalog/contract/contract.policy.spec.ts`: **68 pass, 0 fail**, 1 suite.
- `pnpm.cmd prisma:validate`: exit 0; `pnpm.cmd prisma:generate`: exit 0; không kết nối/chạy migration DB.
- `pnpm.cmd typecheck`: exit 0.
- `pnpm.cmd exec eslint src/modules/catalog/contract/contract.policy.ts src/modules/catalog/contract/contract.policy.spec.ts`: exit 0.
- `pnpm.cmd arch:check`: exit 0, 3 211 modules/17 316 dependencies, 0 violation.
- `pnpm.cmd rules:check`: exit 0, 565 files/4 243 links, 0 error.
- `pnpm.cmd format:check`: exit 0.
- `CI=true pnpm.cmd test:gates`: **346 pass, 0 fail**, 17 suites, gồm `migration-order.gate-spec.ts`.
- Mapping lệnh PLAN P1: `pnpm test -- test/gates/migration-order.gate-spec.ts` dùng runner unit (`src/.*.spec.ts$`) nên không chọn gate. Gate được kiểm bằng runner đúng `test:gates` ở trên; không đổi config/runner.
- Self-review: đúng hai migration mới; enum/cột nullable/index đồng bộ; hai CHECK chép định nghĩa hiện hành và thêm đúng owner mới; không FK mới; không thay guard/migration cũ/merged manifest. `NEW_DOCUMENT_PURPOSES` chưa đổi (để P2a).
- `Kiểm giữ:` P3 chưa triển khai; không service ghi cũ nào được sửa.
- File gần trần có sẵn: `document.service.ts` 498 dòng tổng; `revocation.policy.spec.ts` 389/400 dòng; cả hai chưa sửa. `contract.policy.spec.ts` sau P1: 303/400 dòng.
- Tính năng chưa dùng được: P1 chỉ chuẩn bị schema/type/quyền chọn ở policy; chưa mở DTO upload, chưa gắn/đọc file.
- Trước commit báo cáo dừng, chạy lại đúng bộ kiểm nhanh PLAN §4: typecheck/eslint/arch/rules/format đều exit 0; gates **346 pass, 0 fail** (17 suites); unit policy **68 pass, 0 fail** (1 suite). Không đổi source sau commit P1; báo cáo ghi sha `bac2e26f`.
- CI: chưa dispatch run nhánh, chưa phân loại từng test đỏ vì dừng trước P5. Log nền đã tải để tra cứu, không dùng kết quả local để kết luận CI xanh.

- Tiếp tục theo SPEC 1.3 `d8f59225`; không sửa lại P1.

## P2a — EV-01…05

- RED: contract policy 7 fail/67 pass; GREEN: catalog/contract 116 pass/0 fail (3 suites). Unit policy has 74 cases.
- Quick checks: typecheck, changed-file eslint, arch:check, rules:check, format:check exit 0; gates 346 pass/0 fail (17 suites); targeted unit 116 pass/0 fail.
- Self-review: WebP only for two new purposes; existing MIME/size/name rules kept; signature uses pictureKindOf; READY evidence is HIDDEN for general routes. DocumentService already passes purpose through `{ ...input, maxBytes }`, so no edit needed there.

## P2b — Catalog

- Ruling: `CatalogApi` đã đủ 8 phụ thuộc. Bỏ lớp `OnboardingFactsService` trung gian: ba phép đếm giữ nguyên thứ tự ở facade, `getPlanSummaries` gọi trực tiếp `PlanFactsService.summaries`; `SubscriptionFactsService` mở `count` qua repo hiện có. Chỗ trống dùng cho service bằng chứng, không tăng trần/gate hoặc thêm facade. Thêm unit bảo toàn kết quả onboarding và mapping lỗi public. Chỉ mở rộng file trong catalog; không đổi nghiệp vụ.
- RED service: 9 fail/9 total vì chưa có hành vi; GREEN: 9 pass/0 fail.
- Vòng sửa 1: lint bắt `require-await` trong test doubles và format chuỗi mock; sửa `Promise.resolve` và format, không đổi kỳ vọng test hay suppression. Lint chạy lại exit 0.
- Vòng sửa 2: gate chỉ còn `catalog/public: 26 files`; thêm các ca facade vào `catalog-duplicate.policy.spec.ts` hiện có cùng thư mục (25 file), không thay kỳ vọng cũ. Không tăng trần gate hoặc tạo ngoại lệ.
- Kết quả cuối: `pnpm typecheck`, eslint các file sửa, `arch:check`, `rules:check`, `format:check` exit 0; `CI=true pnpm test:gates` 346 pass/0 fail (17 suites); `CI=true pnpm test -- src/modules/catalog` 1079 pass/0 fail (103 suites). Đây đồng thời là mốc sau P2b.
- Self-review EV-09/10/14: khóa id tăng, uploader → purpose → trạng thái, ghi/audit cùng tx; query list chỉ projection READY của task, take 6, attachedAt/id; query link lọc cả task/id/status/purpose, ký 300 giây và audit chỉ expiresAt. Không qua mayOpen ở route riêng.

## P3a — Hoàn tất cấp

- Skill bổ sung đã đọc: `debugging-and-error-recovery` để chẩn đoán lỗi kiểm nhanh theo log, sửa tối thiểu và kiểm lại đúng bước đỏ.
- RED: 16 fail/16 ca mới; GREEN và kiểm cuối: `CI=true pnpm test -- src/modules/licensing/provisioning` **390 pass/0 fail**, 27 suites.
- `typecheck`, eslint các file sửa, `arch:check`, `rules:check`, `format:check`: exit 0; gates **346 pass/0 fail**, 17 suites. Vòng sửa 1: matcher bất đối xứng của Jest bị kiểu `any` nên thay bằng khẳng định lớp lỗi + problem; format lại DTO. Không nới rule hay kỳ vọng cũ.
- Ruling: `write` chung gắn file ở dòng đầu trước khi rẽ GRANT/EXTEND; `writeExtension` không gắn lần hai. Cả hai nhánh trả mảng id từ `write` để dựng audit; unit chứng minh đúng một lần gắn, trước mọi ghi và không markCompleted khi gắn bị từ chối. Input type dùng chung cho hai nhánh để giữ trần 60 dòng/hàm.
- `Kiểm giữ:` `assertItAdmin`, khóa và đọc lại tác vụ, `requireActingItAdmin`, `cleanEvidence`/K1 trước frame, `assertNotRevocationTask`, `nextStatus`, `assertKeyFits`, checklist K1, `markCompleted`, khóa/chọn K4, `recordGranted`, gate báo kết quả và `markCostBorne` giữ thứ tự cũ giữa chúng.
- Thêm hàng khóa `3c` trong database rules; registry mã 422 dùng file mảnh. Chưa sửa service thu hồi.

## P3b — Hoàn tất thu hồi và cắt truy cập

- RED: 7 fail/2 pass ở spec service; GREEN và kiểm nhanh cuối: provisioning **397 pass/0 fail**, 27 suites; gates **346 pass/0 fail**, 17 suites; typecheck/eslint/arch/rules/format exit 0.
- Ruling: service đã đủ 8 phụ thuộc. Chuyển nguyên `planOf` và `completedOf` của `RevocationCompletedFactsReader` vào `RevocationAftermath` cùng nhóm; giữ mọi query/guard/thứ tự đọc. Xóa reader trung gian không còn caller; constructor aftermath có 7 phụ thuộc, completion có 8 kể cả file bằng chứng. Test cũ chỉ cập nhật fixture constructor, không đổi kỳ vọng.
- Vòng sửa 1: lint báo complete 61 dòng do chữ ký input mở rộng; đưa kiểu input ra `EvidenceCompletionInput`, thân callback và thứ tự cũ không đổi. Không tăng trần/suppression.
- `Kiểm giữ:` `assertRevocationTask`, `nextStatus`, `assertNotBefore`, `BEFORE_WORK`, đọc plan, `lockLine`, `ending.lock`, checklist K1, `planCompletion`/`cleanEvidence`/note `ALREADY_GONE`, `planKeyReturn`, ghi hoàn tất/kết thúc quyền, completion facts/`AFTER_WORK`, aftermath; access-cut giữ `NOT_TERMINATING`, `AssignmentNotOpenError`, `planAccessCut` và shorten. Gắn file đứng trước chúng trong write theo EV-09/12.
- Unit mới kiểm attach trước khóa/ghi, lỗi attach không khóa/ghi, audit mảng rỗng khi không gửi file, `ALREADY_GONE` có note vẫn gửi file được. Registry mã 422 của cả hai route đã chuyển vào cùng file mảnh.
- Mốc P3b đang chạy: typecheck, toàn lint, gates, unit catalog + licensing; chỉ sang P4 khi xanh.

### Trạng thái khi lượt thực thi bị ngắt

- P3a đã commit `d99e3371`; P3b còn WIP, chưa commit. P4/P5 chưa triển khai, chưa push hoặc dispatch CI.
- Mốc P3b: typecheck exit 0; `pnpm lint` mặc định kết thúc exit 134 với lỗi hết heap khoảng 4 GB. Không phải kết quả lint xanh.
- Đã thử lại với `NODE_OPTIONS=--max-old-space-size=6144`, cùng mức của `.github/workflows/ci.yml:146`; lượt này bị ngắt trước khi ghi nhận kết quả. Session `31418` không còn tồn tại và PID node đã theo dõi `34888` không còn hiện diện khi kiểm tra lại. Không kết luận mốc đã đạt.
- Bộ kiểm nhanh P3b trước mốc vẫn có bằng chứng: typecheck/eslint/arch/rules/format exit 0; gates 346 pass/0 fail; unit provisioning 397 pass/0 fail. Chưa có kết quả unit catalog + licensing của mốc này.
- Log CI nền đã trích được 637 test đỏ duy nhất thuộc 108 suite (`baseline-failures.log`, file log không commit); chưa phân loại run nhánh vì chưa tới P5.

### Tiếp tục sau lần ngắt

- Theo yêu cầu tiếp tục của user, lint đã kiểm **đủ 4.214 file**, 15 lô, **0 lỗi/0 cảnh báo**. Tập file khớp cả `rg --hidden --no-ignore`; chỉ loại `src/generated/**` đúng cấu hình ESLint. Mọi log lô đều rỗng, exit 0.
- Ruling về môi trường: sau OOM của `pnpm lint` và lần heap 6144 MB bị ngắt, gọi đúng CLI ESLint đã cài (`node node_modules/eslint/bin/eslint.js <files>`) theo lô để giới hạn RAM/độ dài command line Windows. Không đổi tập file, cấu hình, rule, threshold hoặc suppression. Giữ nguyên bằng chứng OOM, không báo lệnh `pnpm lint` cũ xanh.
- Đang kiểm mới typecheck/arch/rules/format/gates và toàn unit catalog + licensing với `maxWorkers=2` để giới hạn RAM; không chạy integration/http/full unit ở máy.
- Báo cáo tổng khi xong P5 sẽ lưu tại `D:/FPT/FALL2026/NOTE MD/logsCodex.txt` theo yêu cầu mới của user; file hiện trống khi đọc.
- Mốc P3b đã đạt: lint đủ 4.214 file xanh theo lô; typecheck/arch/rules/format exit 0; gates **346 pass/0 fail** (17 suites); `CI=true pnpm test --maxWorkers=2 src/modules/catalog src/modules/licensing` **2181 pass/0 fail**, 209 suites. Có thể sang P4.

## P4 — Route đọc file

- RED service: 8 fail/7 pass; GREEN: phạm vi đọc dùng `requireActingItAdmin(undefined, …)`; Super Admin bỏ qua acting check; IT ngoài phạm vi/EmployeeNotStarted/tác vụ chưa xếp phòng đã hoàn tất bị 404. Query task thêm `findInOrganization` không khóa để đảm bảo cả Super Admin không đọc chéo tổ chức.
- Kiểm cuối: typecheck, eslint các file sửa, arch/rules/format, arch:docs:check exit 0; gates **346 pass/0 fail**, 17 suites; unit provisioning **407 pass/0 fail**, 27 suites.
- Generator đã chạy `openapi:export`, `arch:routes`, `arch:graph`, capabilities licensing/catalog (không vòng); có **474 operations**. Không sửa tay generated files.
- Vòng sửa 1: bỏ cast thừa trong helper unit. Hai file support sát trần 400 dòng: chuyển nguyên entry của ba route hoàn tất sang file mảnh cùng feature; không đổi tên/value cũ. Hiện manifest success 398 dòng, coverage 399 dòng.
- Ruling: cập nhật số operation của HTTP presentation từ 472 lên 474 ngay cùng P4 thay vì đợi P5, để commit route không giữ kỳ vọng đếm sai đã biết. Đây đúng ngoại lệ EV-01 được user cho phép; HTTP chỉ chạy trên CI.
- Ruling: SPEC §8/PLAN P5 ghi validation UUID là 400, nhưng API contract và pipeline Zod hiện hành trả 422 `VALIDATION_ERROR`. Giữ hành vi 422 của repo theo luật không đổi behavior ngoài EV; test HTTP mới ở P5 sẽ khẳng định 422, không thay global pipe hay kỳ vọng test cũ. Đây là lệch tài liệu về HTTP validation, không mở quyền hay đổi luật gắn/xem file.
- Collection registry chỉ thêm entry bounded và ledger event của đúng route mới, nguồn SPEC EV-13/Q-EV3 và schema max(6)/repo take(6); giữ INITIAL registries và mọi gate/suppression.
- Skill bổ sung đã đọc: `requesting-code-review` và `code-reviewer.md`; sẽ dùng một reviewer ngữ cảnh mới cho toàn nhánh sau P5, chỉ đọc.

## P5 — Kiểm thử luồng và review toàn nhánh

- Preflight sau compact đã đọc lại đủ `executing-plans`, `test-driven-development` + `writing-good-tests.md`, `verification-before-completion`, `ponytail` full, repo `be-quick-check`, `create-migration`; không mapping tên skill.
- Thêm `ProvisioningEvidenceHarness` kế thừa `RevocationHarness`, giữ nguyên harness cũ; PostgreSQL thật, chỉ `FakeObjectStorage` và request gate là stand-in theo khuôn hiện có.
- Ruling: tách ca K1 thu hồi/cắt truy cập sang `provisioning-evidence-files-revocation.integration-spec.ts` với harness bắt buộc, các ca còn lại ở file chính. Mỗi file một app/database, tránh trộn hai harness hoặc sửa hành vi cũ; không bỏ ca nào.
- Integration bổ sung rollback sau file thứ nhất, SQLSTATE + tên constraint, barrier khóa hàng tài liệu ở connection thứ ba, đổi IT phụ trách, phòng mồ côi, storage 503 và số query ở 2/6 file. HTTP có role/UUID/body/OpenAPI, giữ 422 `VALIDATION_ERROR` theo ruling P4. Chưa chạy các spec này ở máy.
- Vòng sửa local 1: Prettier cần thêm một lượt format ở HTTP chain; lint ban đầu 1 lỗi format/0 cảnh báo, sau format 0 lỗi/0 cảnh báo. Không đổi rule hoặc test cũ.
- Review độc lập một lượt toàn nhánh (`595cdc48..0457a395` + file P5), reviewer chỉ đọc, không chạy DB/test hay sửa Git. Ba Important, không Critical/Minor, không có mục Declined to judge; chi tiết ở `REVIEW.md`. Không dispatch review lần hai.
- Final fix pass: chuẩn hóa chữ thường UUID trước Set/sort để cùng danh tính PostgreSQL có một thứ tự khóa; thêm 3 ca unit hồi quy. RED **3 fail/14 pass**, 2 suites. Sửa fixture đọc tác vụ thứ hai bằng IT2 và thêm ca phòng mồ côi; không đổi expectation test cũ.
- GREEN cuối: `CI=true pnpm test --maxWorkers=2 src/modules/catalog src/modules/licensing` **2194 pass/0 fail**, 209 suites; `CI=true pnpm test:gates` **346 pass/0 fail**, 17 suites. Typecheck, eslint 8 file, arch/rules/rules:format/format exit 0. Generators + arch:docs:check và capabilities hai module exit 0, không drift sinh ngoài P4. Chưa có kết quả integration/HTTP tại commit P5; sẽ push/dispatch và ghi bằng chứng CI sau.
- `Kiểm giữ:` fix catalog chỉ chuẩn hóa ID trước vòng khóa; giữ organization read, khóa/đọc lại document, uploader → purpose → trạng thái, markAttached và audit cùng tx. Policy giữ TOO_MANY trước DUPLICATE, không đổi empty/undefined. Không chạm service nghiệp vụ cũ ở fix này.
- Đã push `aa0ad0f6`, dispatch [46162602020](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46162602020). Run nền giữ cố định [46116992628](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46116992628), không lấy dev mới thay nền. Nền: quality/http-contract/integration-inband xanh, e2e-smoke skipped; 637 test đỏ/108 suite ở ba shard integration.
- Skill đọc thêm: `finishing-a-development-branch`; menu merge/PR và chạy full local của skill không áp dụng vì user đã chỉ đạo giữ worktree/nhánh, không PR/merge, full chỉ CI. Không cần hỏi lại lựa chọn đã được chỉ định.
- Skill đọc thêm khi CI đỏ: `systematic-debugging`; trace log → inventory POST → route đúng EV-14 → luật cấm đổi expectation; không sửa production để né test.

### Bàn giao tại D-2 — 28/11/2026 23:11 (UTC+7)

- **P5 CHƯA XONG.** Tại snapshot cuối, run còn `in_progress`; không tuyên bố toàn CI xanh hoặc không có lỗi integration mới. Ba shard vẫn chạy. Phân loại test đỏ đã biết và link từng job tại `CI-CLASSIFICATION.md`.
- Đã xác nhận trên CI: quality xanh, unit **10266 pass/0 fail** (911 suites), gates **346 pass/0 fail** (17 suites); e2e-smoke **48 pass/0 fail** (10 suites); integration-inband timing **31 pass/0 fail** (8 suites), serial **100 pass/0 fail** (14 suites). HTTP **2868 pass/1 fail**, 123 suites pass/1 fail. Spec HTTP mới `provisioning-evidence-files.http-spec.ts` PASS.
- Không chạy vòng sửa CI vì D-2 cấm thay expectation cần thiết. Không cancel run đang chạy; điều phối có thể lấy log hoàn tất từ cùng run id. Không gọi lỗi mới này là nợ nền.
- Kiểm trước commit tài liệu bàn giao: typecheck/arch/rules/rules:format/format exit 0; eslint 4 file của fix cuối 0 lỗi/0 cảnh báo; gates **346 pass/0 fail**, 17 suites; unit hai file policy/catalog đã sửa **17 pass/0 fail**, 2 suites. Không thêm code production sau `aa0ad0f6`.
- Gần trần: `provisioning-task.repo.ts` **483 dòng code/500** (560 dòng vật lý); `document.service.ts` 498 dòng vật lý (không sửa); `openapi-example-manifest.ts` **398/400**, `api-coverage-manifest.ts` **399/400**, `api-collection-registry-events.ts` **391/400**; `revocation.policy.spec.ts` **389/400**, không thêm ca. Spec integration mới dài nhất 363/800, harness 38/400.
- Guard P1: giữ nguyên `document_attachment_guard` từ migration `20261022130000_document_final_key_and_expiry`; chỉ thêm hai migration mới, enum/cột/index/CHECK như SPEC. Không sửa migration cũ, requests, merged-migrations, dependency, gate/suppression; không PR/merge/rebase/stash.
- Báo cáo tổng được lưu tại `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`, ghi rõ chặn D-2 và CI còn chạy để Claude tiếp tục kiểm. Đây là bàn giao dừng theo luật, không phải báo cáo P5 hoàn tất hay Owner acceptance.
- Full test chỉ chạy trên CI GitHub. Giữ nguyên worktree và nhánh chờ điều phối quyết định D-2.

### Tiếp tục sau D-2

- User cho phép thêm **đúng route link** vào expectation inventory POST. Patch đã áp dụng, diff test cũ chỉ một dòng thêm; không có thay đổi assertion/route cũ khác. Bản ghi bàn giao D-2 phía trên là lịch sử trước câu trả lời này.
- Shard integration (3) của run `46162602020` đã xong: **1801 pass/201 fail/4 skipped**, 164 suites pass/41 fail/1 skipped. Đối chiếu từng cặp file + full title: **201 nợ cũ, 0 mới**. `provisioning-evidence-files.integration-spec.ts` **PASS**.
- Vòng sửa CI 1 chỉ sửa expectation được phép; chờ kết quả hai shard còn lại và kiểm lại trước commit/dispatch. Không áp dụng lại thay đổi production.
- Shard integration (1): **1901 pass/257 fail/1 skipped**, 170 suites pass/37 fail; **256 nợ cũ/1 mới**. Ca mới K1 dừng ở fixture `no seat of E-EV-K1`, chưa tới thao tác file; ca K2 bảo toàn luật vẫn pass.
- Root cause K1 fixture: `SeatTargetService.resolveSubscription` (nhánh K1) trả target PLAN, `subscriptionId=null` theo W3-17; `RevocationHarness.seat({subscriptionId})` ghi được assignment nhưng đọc lại qua filter subscription cũ nên không tìm thấy. Unit có sẵn `seat-target-k1.service.spec.ts` ghim hành vi này. Sửa **test mới** thành `h.plan('K1')` + `h.seat({planId})`; không sửa harness cũ, production, filter hoặc expectation test cũ. Đây là sửa thứ hai trong cùng vòng CI 1, không phải mở luật K1/K2.
- Run đầu đã xong: integration shard 2 **1908 pass/180 fail**, 175 suites pass/31 fail; toàn bộ **180 nợ cũ/0 mới**. Tổng unique cả run **639 đỏ = 637 nợ cũ + 2 mới**, khớp đủ 637 cặp file/title của nền. Bảng từng test tại `CI-CLASSIFICATION-46162602020.md`; không phân loại chỉ theo số lượng.
- Kiểm vòng sửa CI 1: typecheck/eslint hai test/arch/rules/rules:format/format/generators/arch:docs:check exit 0; gates **346 pass/0 fail**; unit hai file đã sửa của implementation **17 pass/0 fail**. Hai thay đổi test đang chờ CI xác minh, không chạy HTTP/integration local.
- Vòng sửa CI 1 đã commit/push `a01ff901`; dispatch [46164800057](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46164800057), head chính xác `a01ff9016d1762d9e42f7604b08019837be69d53`. Chờ xác minh hai lỗi mới; chưa đánh dấu P5 xong.
- Lượt xác minh: HTTP **2869 pass/0 fail**, 124 suites; spec inventory cũ và evidence HTTP mới đều PASS. Inband timing **31 pass/0 fail**, serial **100 pass/0 fail**; smoke **48 pass/0 fail**. Chưa có kết luận ba shard integration.

### Kết quả cuối — P5 hoàn thành theo PLAN §7

- [CI cuối 46164800057](https://github.com/SEP490-FALL2026/BE-dev/actions/runs/46164800057), head `a01ff9016d1762d9e42f7604b08019837be69d53`, đã kết thúc. Kết luận toàn run `failure` do nợ nền, **không phải toàn CI xanh**. Quality, HTTP, smoke và inband đều `success`; deploy `skipped`.
- Quality: unit **10266 pass/0 fail**, 911 suites; gates **346 pass/0 fail**, 17 suites. Migrations được áp dụng thành công trên CI, schema drift **No difference detected**, OpenAPI và arch docs khớp. Không chạy migration/DB ở máy.
- HTTP **2869 pass/0 fail**, 124 suites; smoke **48 pass/0 fail**, 10 suites; timing **31 pass/0 fail**, 8 suites; serial **100 pass/0 fail**, 14 suites.
- Integration (1): **1902 pass/256 fail/1 skipped**; (2): **1908 pass/180 fail**; (3): **1801 pass/201 fail/4 skipped**. Tổng **5611 pass/637 fail/5 skipped**, 510 suites pass/108 fail/1 skipped. Hai file integration mới đều PASS, gồm K1 và bảo toàn K2.
- So **từng** cặp file/full title: **637 nợ cũ, 0 mới, 0 thiếu so với tập nền**. Bảng đủ từng test: `CI-CLASSIFICATION-46164800057.md`; lịch sử 639 test của run đầu và hai lỗi mới đã sửa: `CI-CLASSIFICATION-46162602020.md`. Không suy ra chỉ từ tổng fail.
- Một vòng sửa CI, hai lỗi mới đã hết: inventory POST (user cho phép D-2) và fixture K1 đọc theo plan thay filter subscription cũ. Không thay expectation nào khác; không sửa production sau `aa0ad0f6`. D-1/D-2 đều đóng, không có D-n chờ quyết định.
- Kiểm cuối trước commit tài liệu: typecheck, eslint hai test đã sửa, arch/rules/rules:format/format exit 0; gates **346 pass/0 fail**; unit hai file implementation cuối **17 pass/0 fail**. Log `final-*.log`; không lặp full test local.
- Self-review EV-01…16 có liên kết test ở bảng dưới; review độc lập ba Important đã xử lý, không Critical/Minor/Declined to judge. Không có lần review độc lập thứ hai; kết quả sau sửa do implementer xác minh bằng unit và CI.
- P1 giữ nguyên guard; P3 giữ các kiểm cũ như các mục `Kiểm giữ:` và commit messages. Source mới chỉ ở catalog/licensing và test; không chạm requests, migration cũ, merged-migrations, dependency hay suppression. Không PR/merge/rebase/stash/deploy.
- Full test chỉ chạy trên CI GitHub. Báo cáo tổng ở `D:/FPT/FALL2026/NOTE MD/logsCodex.txt`; giữ worktree/nhánh để điều phối review. **Hoàn thành triển khai theo PLAN, chưa phải Owner acceptance.**

### Self-review EV → kiểm thử

| EV    | Kiểm thử / file                                                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------ |
| 01–03 | `contract.policy.spec.ts`: purposes/roles, upload types, target và hiding; integration ca 8/9                |
| 04–05 | `contract.policy.spec.ts`: WebP signature/length; integration PNG/WebP ca 1, byte giả ca 9                   |
| 06–07 | grant/revocation service unit: omitted/empty IDs, ALREADY_GONE, EXTEND; integration ca 2/K1                  |
| 08    | evidence-files policy unit: max/duplicate/canonical UUID; integration ca 3                                   |
| 09–10 | catalog evidence service unit + repo unit; grant/revocation unit; integration ca 1/4/10 rollback/owner/audit |
| 11    | grant completion unit EXTEND; revocation completion unit ALREADY_GONE; K1 integration ca 6                   |
| 12    | service unit order/failure; integration ca 5 frame wins, ca 11 two connections/barrier                       |
| 13    | evidence service unit + repo unit; integration ca 1/7, collection 2/6 files/query projection                 |
| 14    | catalog/link unit, integration ca 7 TTL/no-store/audit without URL/foreign file                              |
| 15    | evidence service unit Super/IT/EmployeeNotStarted/TC-4; integration ca 7 current IT/orphan; HTTP role tests  |
| 16    | integration storage outage 503/no audit; existing shared HTTP mapping retained                               |
