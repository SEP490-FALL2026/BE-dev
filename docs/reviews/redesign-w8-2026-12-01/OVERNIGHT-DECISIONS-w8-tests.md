# Authority update 02/12

## D-20 — ĐÃ CHỐT — actor thật và luật QĐ-118

- Câu hỏi: sửa các ca quyền cũ sau Owner duyệt D-14 thế nào để vẫn kiểm đúng hành vi?
- Chọn: P-DES có primary là chính `h.it1.employeeId`, giữ các assertion actor/default;
  beneficiary dương ở P-DES, beneficiary riêng ở P-NOIT. Race tạo IT thứ hai phụ trách
  phòng của beneficiary thứ hai, giữ hai actor thực, cạnh tranh một pool và assertion cũ.
- P-NOIT giữ thiếu IT, theo QĐ-118d/g phải403 NOT_IN_CHARGE và không ghi task/assignment;
  thay kỳ vọng general queue cũ theo quyền Owner cho các ca nguồn khớp QĐ-118*.
  Không bổ nhiệm substitute để lách primary. Bàn giao dùng SA; IT403 FORBIDDEN;
  pending notification chỉ SA, theo QĐ-118f.
- Phương án bỏ guard/substitute cho mọi phòng/giữ IT được bàn giao đều trái luật mới.
- Nguồn: `provisioning-grant-http.integration-spec.ts` beforeAll/AC-2/P-NOIT;
  `it-handover-http.integration-spec.ts`; `it-handover.service.ts:55`;
  `personnel-notifier.service.ts:367`; `provisioning-task-frame.service.ts:146`.
- Hoàn tác: revert riêng commit fixture/quyền; không có dữ liệu thật hoặc service đổi.

## D-21 — ĐÃ CHỐT — không chọn endpoint bằng expected status

- Review phát hiện `changeSeatsFixture` tự chuyển expected200 sang ledger làm hai ca
  vendor-admin không còn kiểm PATCH đã viết. Chọn khôi phục PATCH cho mọi caller
  `changeSeats`, chỉ helper `changeSeatsViaLedger` được gọi tường minh khi cần dựng fixture.
- Không đổi assertion để che 409 SEAT_COUNT_VIA_LEDGER. Ca luật PATCH cũ còn đỏ ghi nợ;
  không xóa thêm ngoài16 T7. Nguồn: `test/support/seat-ledger-calls.ts:6` và
  `subscription-vendor-admins-http.integration-spec.ts` hai ca action changeSeats.
- Hoàn tác: revert riêng commit review nếu Owner đổi hợp đồng helper; rủi ro phương án
  tự chọn endpoint là báo xanh sai hành vi, vì thế loại.

## D-22 — ĐÃ CHỐT — T7 theo title AST chính xác

- Chọn ánh xạ dòng BASE của TX sang title literal rồi xóa đúng16 statement; không dùng
  số dòng checkout hiện tại để cắt. Giữ6 thân ca, dọn scaffold không dùng trong4testfile.
- Nguồn: `pkg/t7.md`; `NOTE MD/CodexCron/w8-t7-counts.json`; Owner02/12.
- Hoàn tác: revert commit T7 khôi phục đủ16ca và scaffold, không tác động schema/source.

## D-23 — ĐÃ CHỐT — mã lỗi HTTP của quyền bàn giao

- Coordinator ghi IT403 FORBIDDEN là lý do ở service. Controller cả hai route có
  `@RequireRoles('SUPER_ADMIN')` nên IT bị guard từ chối trước service, mã wire hiện
  hành chính xác `AUTHORIZATION.FORBIDDEN` (controller:24,70,95). QĐ-118f quy định quyền,
  không đổi namespace mã HTTP. Chọn403 và mã có namespace; FIX-TEST ba ca ghi rõ.
- Phương án đổi guard/service hoặc kỳ vọng bare FORBIDDEN ở HTTP đều sai tầng hợp đồng;
  không sửa source. Nguồn: `src/modules/personnel/it-handover/it-handover.controller.ts:24`.
- Hoàn tác: đổi đúng ba string expectation nếu Owner yêu cầu mã HTTP mới và làn nghiệp vụ
  đã sửa mapping; không thay quyền/HTTP status. Fresh reviewer phát hiện trước CI mới.

## D-24 — ĐÃ CHỐT — ca tự cấp theo QĐ-118h

- Ca cũ đòi403 ANOTHER_IT_ADMIN_NEEDED dù IT phụ trách có Request GRANTABLE. QĐ-118h
  thay QĐ-77m: IT có scope tự thực thi sau phê duyệt, audit selfExecuted và báo SA.
  Source khớp QĐ; quyền Owner02/12 cho ca khác QĐ-118* áp dụng.
- Chọn201, vẫn qua gate GRANTABLE đã có; kiểm đúng thêm1assignment/task, claimedBy IT,
  audit CREATED có selfExecuted=true và đúng1notice cho SA. Không đổi service hay gate giả.
- Phương án giữ403 trái luật hoặc chỉ đổi201 bỏ kiểm audit/notification đều không đủ.
- Nguồn: `Docs/Decisions/project-decisions.md:225`;
  `provisioning-task-frame.service.ts:193,206`;
  `tasks/provisioning-grant-task.service.ts:61` và test provisioning-grant-http ca QĐ-118h.
- Hoàn tác: revert đúng một case nếu Owner thay QĐ-118h; không đụng luồng phê duyệt thật.

## D-25 — ĐÃ CHỐT — fixture bổ sung sau phân loại CI repair1

- Câu hỏi: 403/metadata/null lookup còn lại có phải lỗi service? Đối chiếu source cho
  thấy fixture thiếu primary, substitute thiếu appointed_at, K1 không còn subscription,
  member placement tạo trước đồng hồ giả. Chọn sửa14file cục bộ ở `pkg/repair2.md`.
- Các phương án đổi expected, mở scope chung, gán substitute toàn suite hoặc tạo approved
  Request bằng INSERT đều loại. Dùng helper T0 đúng factory, API SA chỉ định/thay owner,
  departmentId legacy rõ ràng, tạo member dưới business clock đã giả.
- Contract usage dedup/pagination dùng hai application K2 thay ứng dụng K4 gắn contract
  subscription trái QĐ-115au; không đổi số application/plan hoặc assertions.
- Nguồn: CI46547539875/failures.json; `pkg/repair2.md`; source
  `provisioning-task-frame.service.ts:146`, `test/support/legacy-service-account.ts:33`,
  `test/support/builders/organization.builder.ts:25`, QĐ-118d/e/f và QĐ-115au.
- Hoàn tác: revert commit fixture bổ sung của từng gói, không chạm schema hoặc dữ liệu thật.
  Chưa gọi số ca qua blocker là số ca xanh; chỉ CI mới xác nhận.

## D-26 — ĐÃ CHỐT — failed-task decision có primary và substitute đúng phòng

- CI repair1 có14ca dừng403 trước assertions, một self case còn luật QĐ-77m. Chọn
  P-DES primary IT1; a1 là member thực sự của P-DES. Ba race và hai self case bổ nhiệm
  a1 bằng SA API trong riêng từng ca, kết thúc trong finally; không gán substitute toàn suite.
- Hai ca self theo QĐ-118h: actor được chỉ định tự close/retry dù primary còn dùng được,
  và vẫn tự quyết khi primary locked. Giữ trạng thái/audit hiện hành; thay hai403 cũ
  bằng200 trên hai task độc lập, kiểm audit selfExecuted và1notice SA mỗi task.
- Các lựa chọn primary a1/grant IT1 ngoài scope, alias token, mở quyền toàn bộ hoặc đổi
  assertions race đều loại. Ba race giữ barrier, thứ tự hai actor và tất cả kết quả.
- Nguồn: `provisioning-decision-http.integration-spec.ts` beforeAll/2self/3race;
  QĐ-118d/e/h; `provisioning-task-frame.service.ts:193,206`; reviewer tx_readonly_audit.
- Hoàn tác: revert riêng commit decision fixture/quyền; không đổi source/gate/lời phê duyệt.

## D-27 — ĐÃ CHỐT — queue đọc/thao tác và tự thực thi theo QĐ-118

- Setup P-DES primary là tài khoản thật IT1; tên a1 trong fixture dùng cùng primary,
  không có token mang danh nhân viên khác. A3 vẫn IT khác, không có quyền nếu chưa chỉ định.
  `fresh/freshInQueue` nhận actor/phòng tường minh cho P-OLD/P-SWAP, không mở scope chung.
- Bốn ca luật cũ cập nhật theo Owner D-14: primary làm và IT ngoài phạm vi403; MINE là
  work có acting scope, ALL là read scope gồm phòng thiếu IT; GENERAL422 bị bỏ; primary
  rời đi không tự chuyển tác vụ cho IT khác; tự thực thi theo QĐ-118h có audit/notice SA.
- P-NOIT giữ primary null: chỉ định tạm để dựng task queued hợp lệ rồi end trong finally,
  sau đó kiểm awaitingItAdmin=true/actingItAdmins=[] và MINE ngoài phạm vi rỗng.
  P-OLD dựng task bằng primary thật trước khi terminate, claim/grant ngoài phạm vi403;
  chỉ sau SA chỉ định mới được làm, audit/default lịch sử giữ nguyên.
- Ba ca takeover/race bổ nhiệm A3 riêng sau tạo task, cleanup finally. Race claim bắt
  đầu QUEUED, đếm đúng hai CLAIMED của hành động đang kiểm sau fixture audit; giữ2actors,
  lock/barrier, kết quả và before null→IT1→A3. Không xóa audit để sửa số đếm.
- Nguồn: `provisioning-queue-http.integration-spec.ts`; DTOscope:138;
  `tasks/provisioning.service.ts:40`; QĐ-118d/e/h; audit reviewer finish_readonly_review.
- Hoàn tác: revert riêng queue commit. Không thay service, request approval, guard hay query DTO.

## D-28 — ĐÃ CHỐT — application responsibility chỉ Super Admin đổi

- Source policy:27 và controller:35 khớp QĐ-118f/l: IT được qua role guard nhưng policy
  cấm đổi người phụ trách, kể cả tự nhận khi thiếu người. Mã HTTP ở đây vẫn
  APPLICATION.RESPONSIBILITY_NOT_YOURS, khác handover dùng role guard SA.
- Chọn SA cho positive/validation/no-op; audit actor_roles SUPER_ADMIN. Ca hai IT tranh
  nhận giữ connection lock/waiters/Promise.all, cả hai403, responsible vẫn null, không
  có audit chuyển giao. Sáu ca thay kỳ vọng quyền được ghi riêng FIX-TEST theo Owner D-14.
- Không cho IT tự nhận bằng đổi source/role hoặc alias SA token. Các phép kiểm target
  không dùng được, audit before/after, no-op và reads/paging giữ nguyên.
- Nguồn: `catalog/application-responsibility-http.integration-spec.ts`;
  `application-responsibility.policy.ts:27`; `application-responsibility.controller.ts:35`.
- Hoàn tác: revert đúng commit sáu ca nếu Owner thay QĐ; không đổi business source.

## D-29 — ĐÃ CHỐT — actor đúng phòng trong reclaim và các factory còn thiếu

- Bốn file transfer-read-grace/mobile-employee-requests/offboarding-departure/return-request:
  gán primary IT1 qua helper tại đúng phòng nguồn; không gán target/stranger/headless.
- Ghost G2 đang ở P-WORLD có primary worldIT. Các thao tác positive/negative business
  guard dùng worldIT, giữ assertions; không đổi primary hoặc thêm substitute. Ca IT ngoài
  scope cũ theo QĐ-118d/g: thêm403 GHOST_SEAT.NOT_IN_CHARGE/zero writes rồi primary
  thực thi, giữ ABRUPT_DEPARTURE/task shape và audit byInCharge=true đúng actor thật.
- Nguồn: `pkg/repair3.md`; `board-reclaim.service.ts:53`;
  audit read-only tx_readonly_audit. Phương án đổi global harness hoặc gán tạm để IT
  ngoài phạm vi vẫn được làm là che premise, không chọn.
- Hoàn tác: revert riêng fixture commit; không ảnh hưởng dữ liệu thật, source hoặc seed.

## D-30 — ĐÃ CHỐT — giữ lỗi source plan mismatch đỏ

- CI46551673460 xác nhận grant planA/subscriptionB nhận500 SQL23514 thay422 domain.
  Guard có nhưng target resolver ghép planA yêu cầu với periodB; DB chặn liên kết sai.
- Chọn ghi `pkg/t3-src-bugs.md` S-1, giữ `.expect(422)` và assertion error code. Không
  đổi fixture negative để tránh kích hoạt, không sửa source hoặc diễn dịch500 thành422.
- Nguồn: `seat-target.service.ts:144,161,192`; `provisioning-grant-writer.service.ts:461`;
  `provisioning-grant-http.integration-spec.ts:240`; raw CI log có SQLSTATE và constraint.
- Hoàn tác quyết định không cần revert dữ liệu/code: làn nghiệp vụ sửa resolver rồi CI
  phải tự làm case này xanh. Đây là giới hạn source bắt buộc giữ của TEST.

## D-31 — ĐÃ CHỐT — một lượt sửa Important sau review toàn nhánh

- Reviewer fresh-context whole_branch_readonly rà99file, kết luận3nhóm Important/1Minor.
  Chọn sửa9file: task G2 đọc bằng worldIT thật; grant Request thật và revocation self
  theo QĐ-118h đúng primary; manager revocation dùng seat riêng; bỏ khóa toàn bộ account;
  substitute IT2 chỉ hai ca cần và tất cả appointment mới được end trong finally.
  Hai clock ghost cũng restore trong finally. Giữ assertion không liên quan quyền.
- Hai fake grant dùng employee seed nhưng fake request P-DES là Minor: cả hai phòng
  cùng primary IT1, chưa làm sai kết quả quyền. Để lại theo review, không mở fix pass
  thứ hai; rủi ro fixture snapshot thiếu chính xác nếu thay scope sau này. Không coi đây
  là source bug; nên truyền seed.departmentId khi có gói fixture sau.
- Nguồn: `pkg/review-w8-tests.md`; QĐ-118h; `pkg/t3-src-bugs.md` không sửa S-1;
  các ca permission đổi có từng dòng FIX-TEST. Script ngoài repo w8-review-cleanup.cjs
  assert8cleanup+2case grants và số test không đổi.
- Hoàn tác: revert riêng commit review-fix; không có business source/DB/seed thay đổi.

Owner approved all existing D entries. D-18 STOP is superseded: T2 reopened with PlanKeyBinding. D-8 grants the single unit-spec clock exception. D-14 authorizes QD-118 permission test updates. T7 approved exactly16. Historical rationale below is retained for audit; no approval is pending.

# W8 TEST — quyết định qua đêm

Skill đã đọc: xem `PROGRESS-w8-tests.md` (Skill Preflight).

## D-1 — OWNER APPROVED 02/12 — song song chỉ đọc

- Câu hỏi: đầu prompt yêu cầu subagents nhưng thân giao một người sửa tuần tự.
- Phương án: chia người sửa cùng lúc; không dùng agent; primary sửa tuần tự và agent đọc độc lập.
- Chọn phương án cuối: thỏa yêu cầu subagent, giữ một nhánh/một người sửa, không chung DB/lệnh nặng.
- Nguồn: `AGENTS.md:67` (multi-agent độc lập); `PLAN.md:12` (trong làn tuần tự);
  ERRATA mục chung (gộp TA+TB), chỉ dẫn trực tiếp của Owner trong phiên 01/12.
- Hoàn tác: dừng agent đọc; không có code cần hoàn tác.

## D-2 — OWNER APPROVED 02/12 — khôi phục baseline từ run gốc

- Câu hỏi: `NOTE MD/ci-baseline-46116992628` không có trên đĩa.
- Phương án: dùng số ước lượng trong SPEC; dùng CI khác; tải lại chính run 46116992628.
- Chọn tải log thất bại của run gốc, xuất tên/file/thông điệp bằng script ngoài repo;
  assert self-check parser, tập tên đúng 637 và file đúng 108. Giữ log thô để đối chiếu.
- Nguồn: `SPEC.md:135` (nhóm nền), `SPEC.md:186` (so tên CI);
  `NOTE MD/CodexCron/ci-failures.mjs` và `NOTE MD/ci-baseline-46116992628/summary.json`.
- Hoàn tác: thay tập nền bằng bản Owner cung cấp, tính lại toàn bộ diff; không ảnh hưởng code.

## D-3 — OWNER APPROVED 02/12 — bằng chứng RED ở GitHub

- Câu hỏi: helper cần regression integration; Owner cấm integration local và cấm commit code đỏ.
- Phương án: chạy integration local; đẩy commit cố ý đỏ; dùng ca đỏ nền làm bằng chứng lỗi,
  thêm regression integration và xác minh trên CI sau sửa.
- Chọn phương án cuối. Không chạy DB local, không đẩy commit cố ý đỏ. Ghi rõ regression mới
  chưa có lượt RED riêng nếu chưa quan sát trên CI; không tuyên bố đủ RED→GREEN của helper.
- Nguồn: Owner bổ sung bảo vệ máy 01/12; prompt luật 5; `PLAN.md:153` (T0 regression).
- Hoàn tác: Owner cho phép một lượt RED riêng trên CI thì chạy theo cơ chế đã duyệt;
  không cần đổi assertions hay hạ gate.

## D-4 — OWNER APPROVED 02/12 — SQL chỉ trong fixture T0 được giao rõ

- Câu hỏi: bổ sung cuối prompt cấm SQL thẳng, nhưng ERRATA và T0 yêu cầu SQL thô gán IT fixture.
- Phương án: bỏ T0; đi DepartmentService (vướng trần 4 phòng); giữ ngoại lệ fixture T0 đã ghi rõ.
- Chọn giữ ngoại lệ đúng T0: UPDATE phòng fixture, không đổi service/guard, regression chứng minh
  API vẫn từ chối phòng thứ năm. Không mở rộng SQL nghiệp vụ/seed hay lách guard sản phẩm.
- Nguồn: `ERRATA-2026-12-01.md:36` (mục TEST, helper SQL); `PLAN.md:148` (T0);
  `src/modules/organization/department/department.policy.ts:20`.
- Hoàn tác: revert thay đổi T0 riêng; không có migration/dữ liệu dùng chung.

## D-5 — OWNER APPROVED 02/12 — đo T0 trên nền nhánh đã giao

- Câu hỏi: PLAN muốn A0 vào int trước T0; nhánh đã giao chưa có A0 và Owner cấm merge/rebase.
- Phương án: chờ vô hạn; nhập code làn AI trái lệnh; sửa fixture và đo trên nền đã pin.
- Chọn sửa fixture/CI trên nền đã pin: `analysis-run.service.ts:58–61` đang tắt loop mặc định
  khi NODE_ENV=test, nên chưa có nhiễu do A0 bật mặc định. Không sửa env và không nhập nhánh khác.
  CI là bằng chứng riêng của nhánh TEST; CI nhánh gộp sau A0 vẫn thuộc Owner.
- Nguồn: ERRATA mục chung, prompt chuẩn bị từ origin/int/redesign-w8; PLAN §5.1.3;
  `src/modules/ai-assist/decision-analysis-model/analysis-run.service.ts:58`.
- Hoàn tác: khi Owner gộp A0 và TEST, đo lại CI nhánh gộp; không cần hạ gate/đổi logic fixture.

## D-6 — OWNER APPROVED 02/12 — TX ghi riêng, không sửa bảng quyết định dùng chung

- Câu hỏi: PLAN TX gợi ý điền QUESTIONS trong khi làn TEST được giao pkg/tx.md và tracker riêng.
- Phương án: sửa QUESTIONS chung; ghi đề nghị đã xác minh trong pkg/tx.md kèm nguyên trạng duyệt.
- Chọn file riêng để tránh ghi đè tài liệu điều phối/Đã quyết. 16 ca chỉ là đề nghị xem,
  không ca nào được tự xác nhận Owner duyệt và không xóa test.
- Nguồn: ERRATA mục 9; `QUESTIONS.md:54–69`; `pkg/tx.md`.
- Hoàn tác: Owner sao ma trận xác minh vào bảng điều phối nếu muốn; không ảnh hưởng code.

## D-7 — OWNER APPROVED 02/12 — log T1 trong lúc chờ CI T0

- Câu hỏi: cần in byCode trên GitHub trước khi chọn fix T1; T0 đang chạy CI trên SHA cố định.
- Phương án: chờ T0 rồi mới thêm log; thêm log không đổi hành vi, giữ riêng SHA/CI mỗi giai đoạn.
- Chọn phương án sau để dùng thời gian chờ CI. Code vẫn một người tuần tự; máy chỉ chạy một
  lệnh nặng; chưa chọn/sửa fixture T1 trước byCode, chưa công bố T0 hoàn tất trước số đo.
- Nguồn: Owner yêu cầu xem khả năng song song; PLAN T1 bước 0; `pkg/t1.md`.
- Hoàn tác: revert riêng commit diagnostic nếu T0 chạm stop condition; CI T0 không bị đổi SHA.

## D-8 — OWNER APPROVED 02/12 — quality đỏ vì unit clock fixture ngoài làn

- Câu hỏi: 4 unit test dưới src kỳ vọng tháng 11, service dùng tháng 12 hiện tại; quality bắt buộc xanh.
- Phương án: sửa assertion; sửa clock fixture spec ngoài làn; ghi bằng chứng, để làn sở hữu xử lý và tiếp tục phần TEST.
- Chọn phương án cuối: giữ cả lệnh cấm src và assertion, không công bố quality xanh hoặc Owner chấp nhận đỏ.
  Đây không phải lỗi nghiệp vụ source đã xác nhận, và source/spec này không đổi từ nền nhánh TEST.
- Nguồn: CI quality job `142103350192`, `pkg/t0-src-bugs.md`, `FIX-TEST-w8-tests.md`.
- Hoàn tác: làn sở hữu cố định đồng hồ fixture rồi Owner gộp; chạy lại quality trên nhánh gộp.

## D-9 — OWNER APPROVED 02/12 — T1 dùng target preview và giữ đủ caller

- Câu hỏi: log K1 hợp lệ nhưng lookup dùng subscription cũ; bốn harness không bao phủ các caller inline.
- Phương án: tăng ghế/đổi luật; cấp qua route thật; dùng đường baseline đang hỗ trợ K1 và target đã resolve.
- Chọn phương án cuối theo log `byCode: {}` và source `baseline-target.policy.ts:25`:
  K1 baseline được hỗ trợ. Tái dùng builder qua service, trả preview, lỗi preview ném rõ.
  Sửa thêm ba fixture inline cùng nguyên nhân trong licensing (vẫn thuộc TEST) để không bỏ sót caller.
  Thêm expectedEndDate optional cho helper để không mất dữ liệu Return/Dashboard hiện có.
- Nguồn: CI job `142109534848`; `test/support/seat-fixture.ts:4`;
  `src/modules/licensing/assignment/baseline-target.policy.ts:25`; `pkg/t1.md:19`.
- Hoàn tác: revert riêng commit fix T1; giữ commit diagnostic và log CI để Owner chọn cách khác.

## D-10 — OWNER APPROVED 02/12 — giữ factory department+Unit trung lập

- Câu hỏi: nhiều 403 ở phòng riêng có nên đổi default RequestHarness.departmentWithUnit thành it1?
- Phương án: đổi chung factory; thêm option opt-out và sửa hàng loạt; giữ trung lập, gán IT rõ ở caller cần.
- Chọn giữ trung lập: 314 tham chiếu/khai báo trong 162 file, gồm AI/e2e/serial và nhiều ca
  cố không có IT. Đổi chung có thể che luật no-IT/fallback và sinh hơn 10 hồi quy.
  Mọi fixture sửa ở gói sau phải chỉ định đúng actor/phòng, không đổi mặc định factory.
- Nguồn: `test/support/request-harness.ts:162`; `test/integration/requests/assessment-queue.integration-spec.ts:167`;
  `test/integration/licensing/saas-issue-in-charge.integration-spec.ts:72`;
  `test/integration/dashboards/dashboards-http.integration-spec.ts:108`.
- Hoàn tác: không có code factory đã đổi; Owner muốn factory mới thì thêm helper opt-in ở file mới,
  không đổi ca cố không có IT hoặc file làn khác.

## D-11 — OWNER APPROVED 02/12 — T2 giữ đúng cửa kiểm luật

- Câu hỏi: fixture PERPETUAL cũ bị chặn trước luật key binding; làm sao giữ nguyên assertion?
- Phương án: đổi expected error; tạo lot thật cho ca đã mua và TERM cho ca bundled;
  chèn dữ liệu để lách guard. Chọn phương án thứ hai qua API đang hỗ trợ.
- Lý do: lot là hành vi mua perpetual hiện hành; TERM đi tới assertShape bundled trước
  poolRules, vẫn kiểm đúng 422/PLAN_HAS_NO_SUBSCRIPTION. Không đổi ý nghĩa test.
- Nguồn: `pkg/t2.md`; `src/modules/catalog/subscription/subscription.service.ts:242`;
  `src/modules/catalog/subscription/subscription.policy.ts:140`.
- Hoàn tác: revert riêng fixture T2, giữ assertions và yêu cầu Owner chọn route thay thế.

## D-12 — OWNER APPROVED 02/12 — ledger chỉ cho success fixture

- Câu hỏi: changeSeats có cả fixture thành công và test exact lỗi PATCH cũ.
- Phương án: chuyển mọi caller sang correction và giả response; đổi assertions;
  chuyển riêng success quantity fixture, giữ request của ca negative/concurrency/null.
- Chọn phương án cuối: không giả lỗi422/body, không tự kích hoạt draft hoặc chọn line
  đầu khi nhiều line. Các test legacy chưa đúng contract tiếp tục ghi nợ, không gọi xanh.
- Nguồn: `test/support/seat-ledger-calls.ts:7`; `pkg/t3.md`;
  `src/modules/catalog/subscription-line/correction/subscription-line-correction.http-errors.ts:41`.
- Hoàn tác: revert delegate/helper T3, giữ regression mới để Owner quyết đường thay thế.

## D-13 — OWNER APPROVED 02/12 — tách chuẩn bị khỏi cuộc đua grant/block

- Câu hỏi: ca 20 race vượt30s, không có bằng chứng40P01; làm sao giữ kiểm đồng thời?
- Phương án: tăng timeout/giảm vòng; bỏ assertion; chuyển riêng setup request sang beforeAll.
- Chọn cuối: giữ20 race, barrier, tạo offboarding sau beforeEach và tất cả assertion.
  beforeAll vẫn300000 theo file cũ; không tạo trước offboarding để tránh bị beforeEach đánh dấu.
- Nguồn: `test/integration/licensing/grant-block-lock-order.integration-spec.ts:20`.
- Hoàn tác: chuyển setup worker/request về từng vòng; không đổi timeout/expectation.

## D-14 — OWNER APPROVED 02/12 — giữ assertion quyền cũ chưa đồng thời thỏa luật hiện hành

- Câu hỏi: provisioning-grant-http và it-handover đòi actor/default owner hoặc quyền
  trái với source hiện hành; có nên thay quyền fixture rộng để buộc test xanh?
- Phương án: đổi assertion/source trái phạm vi; thêm quyền làm mất premise; giữ exact
  assertions, sửa các root fixture độc lập và ghi các ca chưa thể thỏa vào FIX-TEST.
- Chọn cuối: không tự xác nhận đây là bug source hay luồng đã được Owner duyệt xóa.
  Phần TEST khác tiếp tục, không dừng toàn gói và không nhận acceptance xanh.
- Nguồn: `pkg/t3.md`, `pkg/t4.md`;
  `src/modules/personnel/it-handover/it-handover.service.ts:55`;
  `test/integration/licensing/provisioning-grant-http.integration-spec.ts:66`.
- Hoàn tác: Owner chốt luật/quyền rồi làn sở hữu sửa source hoặc duyệt cập nhật test
  riêng; assertions hiện chưa bị đổi nên không cần khôi phục expected.

## D-15 — OWNER APPROVED 02/12 — đồng hồ fixture invoice top-up

- Câu hỏi: test proration21/11→01/12 chạy01/12, pool kết thúc30/11 nên không còn nơi
  nhận invoice; nên đổi kỳ hạn, đổi tiền hay cố định ngày fixture?
- Chọn cố định businessToday/h.today về22/11 trước toàn bộ setup của ca, restore
  finally. Giữ end/renewal/purchasedAt và exact333333, không sửa nghiệp vụ tính tiền.
- Phương án khác: kéo dài pool làm mất premise10/30; đổi expected che test; cả hai loại.
- Nguồn: `pkg/t5.md`; `test/integration/requests/purchase-invoice-pool-variance.integration-spec.ts:287`;
  `src/modules/requests/purchase-invoice/purchase-invoice-plan.service.ts:209`.
- Hoàn tác: bỏ hai spy và finally trong đúng ca; không đổi fixture tiền hoặc source.
  Code NO_PLACE hiện là trace source, chưa có body runtime để xác nhận.

## D-16 — OWNER APPROVED 02/12 — cô lập workspace trong fixture T6

- Câu hỏi: fixture cũ dùng một plan/vendor nhiều declaration độc lập; luật mới cấm
  trùng live plan/workspace và profile nay thuộc workspace.
- Phương án: bỏ guard; thay assertion; cô lập đúng fixture theo premise của từng test.
- Chọn cuối: billing-only dùng plan riêng; retirement dùng plan mới cùng application;
  milestone giữ plan chung và workspace riêng vì query/assert theo planId. Negative
  vendor-admin dùng vendor riêng; legacy read chỉ xóa admins/email workspace đúng ID.
- Nguồn: `pkg/t6.md`; `test/integration/catalog/subscription-duplicate-workspace.integration-spec.ts:29`.
- Hoàn tác: revert fixture riêng T6; dữ liệu chỉ trong disposable DB ở CI, không seed/DB thật.

## D-17 — OWNER APPROVED 02/12 — placement lịch sử không phụ thuộc ngày chạy

- Câu hỏi: fixture đóng placement ngày thực+1 khiến ngày giả01/12 còn thành viên.
- Chọn khoảng05/01→06/01/2026 trước ngày giả, sau hireDate và department effective;
  giữ totalMembers0/serviceAccounts1 và guard announcement hiện hành.
- Phương án khác: đổi expected1 làm mất premise chỉ service giữ phòng; tắt trigger/xóa
  announcement là lách guard, không làm. Nếu CI chứng minh có announcement thì phải
  sửa cách dựng fixture qua service clock, không tháo guard.
- Nguồn: `test/integration/organization/unit-only-cost-attribution.integration-spec.ts:238`;
  `src/modules/organization/employee/employee-manual.service.ts:133`;
  `prisma/migrations/20261118120000_first_placement_correction/migration.sql:66`.
- Hoàn tác: revert UPDATE fixture riêng, không có dữ liệu production bị thay đổi.

## D-18 — OWNER APPROVED 02/12 — dừng và hoàn tác T2 theo ngưỡng hồi quy

- Câu hỏi:14 test trước xanh đỏ mới do SQL enum cast sai ở T2; có tự sửa tên enum tiếp?
- Phương án: sửa tiếp dù vượt stop condition; lưu patch và hoàn tác đúng gói, báo Owner.
- Chọn hoàn tác theo luật >10 xanh→đỏ. Nguồn lỗi đã rõ: `KeyBinding` không tồn tại,
  schema `PlanKeyBinding`; không đổ lỗi source hoặc claim T2 đã xanh.
- Nguồn: CI46500977383/46502873751/46504878614; `pkg/t2.md`;
  `prisma/migrations/20261124100200_device_activations/migration.sql:6`.
- Hoàn tác quyết định: Owner cho phép mở lại T2 thì áp patch đã lưu và sửa đúng enum,
  chạy lại CI; hiện không tiếp tục code T2 khi chưa có chỉ đạo mới.

## D-19 — OWNER APPROVED 02/12 — sửa scope fixture sau CI, giữ actor và luật

- Câu hỏi: grant/return bị403 trước luật release/withdrawal/in-progress cần kiểm.
- Chọn gán primary đúng phòng trong factory từng spec; ca cần hai IT thì bổ nhiệm
  substitute qua API, không đổi actor thành primary hoặc nới assertion403 thành409.
- Phương án khác: đổi factory mặc định làm mất noIT; SQL tạo approved request giả hoặc
  tháo guard để né FK; đều không làm. Các ca thiếu real request cần phân tích flow thật.
- Nguồn: `pkg/t4.md`, `pkg/t5.md`, `pkg/review-w8-tests.md` và CI46504878614.
- Hoàn tác: revert riêng commit repair của từng gói, giữ logRED/decisions/expected cũ.

## D-32 — R2 (02/12, Sonnet) — S-1 sửa theo phác thảo review r1, thêm nhánh lô K4

- Câu hỏi: resolver `SeatTargetService` ép `planId` của Request lên thuê bao/lô của plan khác.
- Chọn: K1 luôn plan của thuê bao; K2 nhận plan yêu cầu khi là plan của thuê bao hoặc thuê bao có `subscription_line` của plan đó,
  nếu không trả plan của thuê bao; K4 luôn plan của lô (cả ref theo lô); `requireGrantable` truyền `planId`. Thứ tự lock 6 -> 6a/6c -> 7 giữ.
- Phương án khác: chỉ sửa ở `provisioning-grant-writer` (bỏ qua K4) — không chọn vì cùng gốc.
- Nguồn: `pkg/review-opus-r1.md` §3; commit `b8acd49e4`. Hoàn tác: revert commit đó (ca 422 cũ lại 500).

## D-33 — R2 — đổi người giữ máy: chỉ phòng người đang giữ (QĐ-118i)

- `judgeDeviceActor`: có người giữ thì chỉ xét phòng người giữ (hoặc người làm thay tạm); không có người giữ (giao từ kho) xét phòng người nhận.
  `requireLifecycleActor` chọn người chi phối = người giữ cũ, nếu không có thì người nhận; người chưa xếp phòng chi phối thì cần người chỉ định.
  Thay thế máy (người giữ = người nhận) không đổi. Mô tả 403 trong controller và `openapi.json` sửa chữ theo.
- Ca ngoài danh sách cũ: `devices-lifecycle` H17 (đang xanh) nay kỳ vọng luật cũ nên phải đổi, ghi ở FIX-TEST. Commit `12912eda3`.

## D-34 — R2 — FK `seat_changes.request_id` với FakeGrantGate

- Chọn: `ProvisioningHarness.realRequestId()` tạo Request thật qua route (người mới của phòng seed xin phần mềm K5 miễn phí) và
  `realGrantable()` đặt câu trả lời của `gate` dưới id thật; `granted(..., { real: true })`. Chỉ thêm, mặc định `grantable()` không đổi.
  Dùng ở các ca có `purchase` (provisioning-pool-purchase). Không INSERT request bằng SQL, không tháo FK.
- Hoàn tác: bỏ ba hàm thêm và đổi ca về `h.gate.grantable`.

## D-35 — R2 — `putInCharge` (test/support/department-in-charge.ts)

- Hàm thêm cho harness không có `setItAdminInCharge` (nhánh ProvisioningHarness); cùng câu UPDATE đã duyệt ở T0, `departmentInCharge` gọi lại nó.

## D-36 — R2 — thuê bao thứ hai cùng plan phải ở workspace khác

- `provisioning-pool-purchase`: `another(planId, ...)` khai thêm `workspaceId` của workspace thứ hai (`secondWorkspaceFor`, qua API workspace),
  vì QĐ-115c/116ag cho một thuê bao còn hiệu lực của một plan trong một workspace.

## D-37 — R2 — departure-vendor-admins [49][50] theo QĐ-110k/QĐ-117e/QĐ-118f

- Nguồn không còn phát `VENDOR_ADMINS_BELOW_MINIMUM` lúc chặn; phát `WORKSPACE_ADMIN_NOT_WORKING` cho IT phụ trách workspace mỗi workspace một lần,
  kể cả khi còn admin khác làm việc (`workingAdminCount` 1). Ca [50] "không báo ai" vì thế đổi thành "báo, count 1". Hoàn tác: nếu Owner muốn chỉ báo khi
  còn 0 admin thì đó là đổi nguồn, không phải làn test.

## D-38 — R2 — ba ca avoided-cost chưa sửa (cần quyết định thiết kế)

- Ca: `pool-grant-avoided-cost` "R-E06 K2 ... 14/07" [41], "R-E06: nothing is recorded for a grant with a purchase..." [42], `k4-key-pool-grant` "BR-MF1-09c" [97].
- Lý do: số "tránh được" ghi ở `requests/grant/grant-settlement.service.ts:100-107`, chỉ chạy khi gate thật báo kết quả. Gate giả của `ProvisioningHarness`
  (`FakeGrantGate.reportOutcome`) chỉ đẩy vào mảng nên bảng `pool_grant_avoided_costs` luôn rỗng. K2 theo QĐ-116as lấy số tiền cam kết năm của Request thật
  (`pool-grant-release.policy.ts:39-45`), K4 lấy số tiền Request (`requestAmount`), `months` luôn null: cả ba cần Request thật đi hết duyệt nhu cầu, duyệt chi và cấp qua gate thật,
  rồi đối chiếu con số với ngân sách theo ngày chạy. Spec hiện dùng `ProvisioningHarness` (gate giả); đổi sang `RequestHarness` kéo theo viết lại cả file
  (các ca K1, P0-05 đang xanh dùng `h.granted` giả).
- Phương án đề xuất: một spec mới trên `RequestHarness` (mẫu `transfer-effective-grace`: `waitingForApprover`, `decideSpend`, `grant`, `claim`, `complete`) với ngày nghiệp vụ cố định,
  thay ba ca cũ; cần Owner/Opus chốt công thức kỳ vọng K2 (QĐ-116as). Không đoán số rồi để đỏ tên mới.
- Không xóa, không nới assertion; ba tên vẫn đỏ như trước R2.

## D-39 — R3 (02/12, Sonnet) — K2 cấp vào năm không có cam kết của năm cấp: không ghi số tránh được (điều phối chốt, Owner có thể đảo)

- Câu hỏi: Request K2 duyệt trong năm Y, cấp xong ở năm Y+1: `recordPoolGrantAvoidedCost` tìm cam kết đúng `year = fiscalYearOf(grantedOn)`, không có ⟹ `yearCommitment = null`.
- Chọn: không ghi (đúng chữ "phần năm nay" của QĐ-116as/QĐ-120e). Có ca khóa quyết định ở `pool-grant-avoided-cost-real` "K2 (QĐ-116as, D-39)".
- Phương án khác: lấy cam kết gần nhất — không chọn vì QĐ không nói. Ghi QĐ ở lượt tài liệu cuối (QĐ-121+).
- Hoàn tác: đổi kỳ vọng ca đó nếu Owner chọn khác (cần đổi `grant-settlement.service.ts:93-97`).

## D-40 — R3 — D-38 làm bằng Request thật; số tiền Request do ca đặt, khóa K4 mua cho chính Request thay cho lô OWN_REQUEST

- Spec mới `test/integration/licensing/pool-grant-avoided-cost-real.integration-spec.ts` trên `SpendHarness` (con của `RequestHarness`, gate thật), mọi bước duyệt và cấp bọc
  `onBusinessDay(`${h.year}-07-14`)`. Số tiền Request K2 và K4 do `waitingForApprover(..., { amount })` đặt (cách `k4-pool-commitment-release` đã dùng), nên không phải đoán cách đếm tháng
  của engine giá; kỳ vọng K2 đối chiếu với cả hàng `budget_commitments` lẫn literal `AMOUNT`. Lô K4 giá 5 000 000 là giá của Request (khớp QĐ-116am), nhưng giá lô không được ca kiểm riêng.
- "OWN_REQUEST ⟹ không ghi": lô loại REQUEST của chính Request chỉ tạo qua đường mua khóa của chính Request (route lô đòi tác vụ cấp đang mở), mà đường đó đã có `purchase` ⟹ `fromPool = false` ⟹ không ghi.
  Ca kiểm bằng Request thứ hai cấp với `purchase`, nhập khóa rồi hoàn tất; không dựng lô OWN_REQUEST bằng SQL.
- Hoàn tác: xóa spec mới và đưa lại ba ca cũ từ `0602e887a` (chúng đỏ vì gate giả).

## D-41 — R3 — `carryOrBuy` từ chối khi khóa kỳ sau trả dòng của plan khác (review I-2)

- `seat-target.service` (S-1) lùi về plan của kỳ khi kỳ không có dòng của plan hỏi; `carryOrBuy` giờ ném `NEXT_PERIOD_SEATS` khi `nextTarget.planId !== input.planId`, thay vì mua seat trên dòng sai.
  Một dòng src, ca unit viết trước và thấy đỏ (promise resolved, đã mua và carry) rồi mới sửa. Hoàn tác: revert commit `fix(licensing)` R3-I-2.
