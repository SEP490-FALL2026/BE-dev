# W8 TEST — quyết định qua đêm

Skill đã đọc: xem `PROGRESS-w8-tests.md` (Skill Preflight).

## D-1 — CHỜ OWNER DUYỆT — song song chỉ đọc

- Câu hỏi: đầu prompt yêu cầu subagents nhưng thân giao một người sửa tuần tự.
- Phương án: chia người sửa cùng lúc; không dùng agent; primary sửa tuần tự và agent đọc độc lập.
- Chọn phương án cuối: thỏa yêu cầu subagent, giữ một nhánh/một người sửa, không chung DB/lệnh nặng.
- Nguồn: `AGENTS.md:67` (multi-agent độc lập); `PLAN.md:12` (trong làn tuần tự);
  ERRATA mục chung (gộp TA+TB), chỉ dẫn trực tiếp của Owner trong phiên 01/12.
- Hoàn tác: dừng agent đọc; không có code cần hoàn tác.

## D-2 — CHỜ OWNER DUYỆT — khôi phục baseline từ run gốc

- Câu hỏi: `NOTE MD/ci-baseline-46116992628` không có trên đĩa.
- Phương án: dùng số ước lượng trong SPEC; dùng CI khác; tải lại chính run 46116992628.
- Chọn tải log thất bại của run gốc, xuất tên/file/thông điệp bằng script ngoài repo;
  assert self-check parser, tập tên đúng 637 và file đúng 108. Giữ log thô để đối chiếu.
- Nguồn: `SPEC.md:135` (nhóm nền), `SPEC.md:186` (so tên CI);
  `NOTE MD/CodexCron/ci-failures.mjs` và `NOTE MD/ci-baseline-46116992628/summary.json`.
- Hoàn tác: thay tập nền bằng bản Owner cung cấp, tính lại toàn bộ diff; không ảnh hưởng code.

## D-3 — CHỜ OWNER DUYỆT — bằng chứng RED ở GitHub

- Câu hỏi: helper cần regression integration; Owner cấm integration local và cấm commit code đỏ.
- Phương án: chạy integration local; đẩy commit cố ý đỏ; dùng ca đỏ nền làm bằng chứng lỗi,
  thêm regression integration và xác minh trên CI sau sửa.
- Chọn phương án cuối. Không chạy DB local, không đẩy commit cố ý đỏ. Ghi rõ regression mới
  chưa có lượt RED riêng nếu chưa quan sát trên CI; không tuyên bố đủ RED→GREEN của helper.
- Nguồn: Owner bổ sung bảo vệ máy 01/12; prompt luật 5; `PLAN.md:153` (T0 regression).
- Hoàn tác: Owner cho phép một lượt RED riêng trên CI thì chạy theo cơ chế đã duyệt;
  không cần đổi assertions hay hạ gate.

## D-4 — CHỜ OWNER DUYỆT — SQL chỉ trong fixture T0 được giao rõ

- Câu hỏi: bổ sung cuối prompt cấm SQL thẳng, nhưng ERRATA và T0 yêu cầu SQL thô gán IT fixture.
- Phương án: bỏ T0; đi DepartmentService (vướng trần 4 phòng); giữ ngoại lệ fixture T0 đã ghi rõ.
- Chọn giữ ngoại lệ đúng T0: UPDATE phòng fixture, không đổi service/guard, regression chứng minh
  API vẫn từ chối phòng thứ năm. Không mở rộng SQL nghiệp vụ/seed hay lách guard sản phẩm.
- Nguồn: `ERRATA-2026-12-01.md:36` (mục TEST, helper SQL); `PLAN.md:148` (T0);
  `src/modules/organization/department/department.policy.ts:20`.
- Hoàn tác: revert thay đổi T0 riêng; không có migration/dữ liệu dùng chung.

## D-5 — CHỜ OWNER DUYỆT — đo T0 trên nền nhánh đã giao

- Câu hỏi: PLAN muốn A0 vào int trước T0; nhánh đã giao chưa có A0 và Owner cấm merge/rebase.
- Phương án: chờ vô hạn; nhập code làn AI trái lệnh; sửa fixture và đo trên nền đã pin.
- Chọn sửa fixture/CI trên nền đã pin: `analysis-run.service.ts:58–61` đang tắt loop mặc định
  khi NODE_ENV=test, nên chưa có nhiễu do A0 bật mặc định. Không sửa env và không nhập nhánh khác.
  CI là bằng chứng riêng của nhánh TEST; CI nhánh gộp sau A0 vẫn thuộc Owner.
- Nguồn: ERRATA mục chung, prompt chuẩn bị từ origin/int/redesign-w8; PLAN §5.1.3;
  `src/modules/ai-assist/decision-analysis-model/analysis-run.service.ts:58`.
- Hoàn tác: khi Owner gộp A0 và TEST, đo lại CI nhánh gộp; không cần hạ gate/đổi logic fixture.

## D-6 — CHỜ OWNER DUYỆT — TX ghi riêng, không sửa bảng quyết định dùng chung

- Câu hỏi: PLAN TX gợi ý điền QUESTIONS trong khi làn TEST được giao pkg/tx.md và tracker riêng.
- Phương án: sửa QUESTIONS chung; ghi đề nghị đã xác minh trong pkg/tx.md kèm nguyên trạng duyệt.
- Chọn file riêng để tránh ghi đè tài liệu điều phối/Đã quyết. 16 ca chỉ là đề nghị xem,
  không ca nào được tự xác nhận Owner duyệt và không xóa test.
- Nguồn: ERRATA mục 9; `QUESTIONS.md:54–69`; `pkg/tx.md`.
- Hoàn tác: Owner sao ma trận xác minh vào bảng điều phối nếu muốn; không ảnh hưởng code.

## D-7 — CHỜ OWNER DUYỆT — log T1 trong lúc chờ CI T0

- Câu hỏi: cần in byCode trên GitHub trước khi chọn fix T1; T0 đang chạy CI trên SHA cố định.
- Phương án: chờ T0 rồi mới thêm log; thêm log không đổi hành vi, giữ riêng SHA/CI mỗi giai đoạn.
- Chọn phương án sau để dùng thời gian chờ CI. Code vẫn một người tuần tự; máy chỉ chạy một
  lệnh nặng; chưa chọn/sửa fixture T1 trước byCode, chưa công bố T0 hoàn tất trước số đo.
- Nguồn: Owner yêu cầu xem khả năng song song; PLAN T1 bước 0; `pkg/t1.md`.
- Hoàn tác: revert riêng commit diagnostic nếu T0 chạm stop condition; CI T0 không bị đổi SHA.

## D-8 — CHỜ OWNER DUYỆT — quality đỏ vì unit clock fixture ngoài làn

- Câu hỏi: 4 unit test dưới src kỳ vọng tháng 11, service dùng tháng 12 hiện tại; quality bắt buộc xanh.
- Phương án: sửa assertion; sửa clock fixture spec ngoài làn; ghi bằng chứng, để làn sở hữu xử lý và tiếp tục phần TEST.
- Chọn phương án cuối: giữ cả lệnh cấm src và assertion, không công bố quality xanh hoặc Owner chấp nhận đỏ.
  Đây không phải lỗi nghiệp vụ source đã xác nhận, và source/spec này không đổi từ nền nhánh TEST.
- Nguồn: CI quality job `142103350192`, `pkg/t0-src-bugs.md`, `FIX-TEST-w8-tests.md`.
- Hoàn tác: làn sở hữu cố định đồng hồ fixture rồi Owner gộp; chạy lại quality trên nhánh gộp.

## D-9 — CHỜ OWNER DUYỆT — T1 dùng target preview và giữ đủ caller

- Câu hỏi: log K1 hợp lệ nhưng lookup dùng subscription cũ; bốn harness không bao phủ các caller inline.
- Phương án: tăng ghế/đổi luật; cấp qua route thật; dùng đường baseline đang hỗ trợ K1 và target đã resolve.
- Chọn phương án cuối theo log `byCode: {}` và source `baseline-target.policy.ts:25`:
  K1 baseline được hỗ trợ. Tái dùng builder qua service, trả preview, lỗi preview ném rõ.
  Sửa thêm ba fixture inline cùng nguyên nhân trong licensing (vẫn thuộc TEST) để không bỏ sót caller.
  Thêm expectedEndDate optional cho helper để không mất dữ liệu Return/Dashboard hiện có.
- Nguồn: CI job `142109534848`; `test/support/seat-fixture.ts:4`;
  `src/modules/licensing/assignment/baseline-target.policy.ts:25`; `pkg/t1.md:19`.
- Hoàn tác: revert riêng commit fix T1; giữ commit diagnostic và log CI để Owner chọn cách khác.

## D-10 — CHỜ OWNER DUYỆT — giữ factory department+Unit trung lập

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

## D-11 — CHỜ OWNER DUYỆT — T2 giữ đúng cửa kiểm luật

- Câu hỏi: fixture PERPETUAL cũ bị chặn trước luật key binding; làm sao giữ nguyên assertion?
- Phương án: đổi expected error; tạo lot thật cho ca đã mua và TERM cho ca bundled;
  chèn dữ liệu để lách guard. Chọn phương án thứ hai qua API đang hỗ trợ.
- Lý do: lot là hành vi mua perpetual hiện hành; TERM đi tới assertShape bundled trước
  poolRules, vẫn kiểm đúng 422/PLAN_HAS_NO_SUBSCRIPTION. Không đổi ý nghĩa test.
- Nguồn: `pkg/t2.md`; `src/modules/catalog/subscription/subscription.service.ts:242`;
  `src/modules/catalog/subscription/subscription.policy.ts:140`.
- Hoàn tác: revert riêng fixture T2, giữ assertions và yêu cầu Owner chọn route thay thế.

## D-12 — CHỜ OWNER DUYỆT — ledger chỉ cho success fixture

- Câu hỏi: changeSeats có cả fixture thành công và test exact lỗi PATCH cũ.
- Phương án: chuyển mọi caller sang correction và giả response; đổi assertions;
  chuyển riêng success quantity fixture, giữ request của ca negative/concurrency/null.
- Chọn phương án cuối: không giả lỗi422/body, không tự kích hoạt draft hoặc chọn line
  đầu khi nhiều line. Các test legacy chưa đúng contract tiếp tục ghi nợ, không gọi xanh.
- Nguồn: `test/support/seat-ledger-calls.ts:7`; `pkg/t3.md`;
  `src/modules/catalog/subscription-line/correction/subscription-line-correction.http-errors.ts:41`.
- Hoàn tác: revert delegate/helper T3, giữ regression mới để Owner quyết đường thay thế.

## D-13 — CHỜ OWNER DUYỆT — tách chuẩn bị khỏi cuộc đua grant/block

- Câu hỏi: ca 20 race vượt30s, không có bằng chứng40P01; làm sao giữ kiểm đồng thời?
- Phương án: tăng timeout/giảm vòng; bỏ assertion; chuyển riêng setup request sang beforeAll.
- Chọn cuối: giữ20 race, barrier, tạo offboarding sau beforeEach và tất cả assertion.
  beforeAll vẫn300000 theo file cũ; không tạo trước offboarding để tránh bị beforeEach đánh dấu.
- Nguồn: `test/integration/licensing/grant-block-lock-order.integration-spec.ts:20`.
- Hoàn tác: chuyển setup worker/request về từng vòng; không đổi timeout/expectation.

## D-14 — CHỜ OWNER DUYỆT — giữ assertion quyền cũ chưa đồng thời thỏa luật hiện hành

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

## D-15 — CHỜ OWNER DUYỆT — đồng hồ fixture invoice top-up

- Câu hỏi: test proration21/11→01/12 chạy01/12, pool kết thúc30/11 nên không còn nơi
  nhận invoice; nên đổi kỳ hạn, đổi tiền hay cố định ngày fixture?
- Chọn cố định businessToday/h.today về22/11 trước toàn bộ setup của ca, restore
  finally. Giữ end/renewal/purchasedAt và exact333333, không sửa nghiệp vụ tính tiền.
- Phương án khác: kéo dài pool làm mất premise10/30; đổi expected che test; cả hai loại.
- Nguồn: `pkg/t5.md`; `test/integration/requests/purchase-invoice-pool-variance.integration-spec.ts:287`;
  `src/modules/requests/purchase-invoice/purchase-invoice-plan.service.ts:209`.
- Hoàn tác: bỏ hai spy và finally trong đúng ca; không đổi fixture tiền hoặc source.
  Code NO_PLACE hiện là trace source, chưa có body runtime để xác nhận.

## D-16 — CHỜ OWNER DUYỆT — cô lập workspace trong fixture T6

- Câu hỏi: fixture cũ dùng một plan/vendor nhiều declaration độc lập; luật mới cấm
  trùng live plan/workspace và profile nay thuộc workspace.
- Phương án: bỏ guard; thay assertion; cô lập đúng fixture theo premise của từng test.
- Chọn cuối: billing-only dùng plan riêng; retirement dùng plan mới cùng application;
  milestone giữ plan chung và workspace riêng vì query/assert theo planId. Negative
  vendor-admin dùng vendor riêng; legacy read chỉ xóa admins/email workspace đúng ID.
- Nguồn: `pkg/t6.md`; `test/integration/catalog/subscription-duplicate-workspace.integration-spec.ts:29`.
- Hoàn tác: revert fixture riêng T6; dữ liệu chỉ trong disposable DB ở CI, không seed/DB thật.

## D-17 — CHỜ OWNER DUYỆT — placement lịch sử không phụ thuộc ngày chạy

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

## D-18 — CHỜ OWNER DUYỆT — dừng và hoàn tác T2 theo ngưỡng hồi quy

- Câu hỏi:14 test trước xanh đỏ mới do SQL enum cast sai ở T2; có tự sửa tên enum tiếp?
- Phương án: sửa tiếp dù vượt stop condition; lưu patch và hoàn tác đúng gói, báo Owner.
- Chọn hoàn tác theo luật >10 xanh→đỏ. Nguồn lỗi đã rõ: `KeyBinding` không tồn tại,
  schema `PlanKeyBinding`; không đổ lỗi source hoặc claim T2 đã xanh.
- Nguồn: CI46500977383/46502873751/46504878614; `pkg/t2.md`;
  `prisma/migrations/20261124100200_device_activations/migration.sql:6`.
- Hoàn tác quyết định: Owner cho phép mở lại T2 thì áp patch đã lưu và sửa đúng enum,
  chạy lại CI; hiện không tiếp tục code T2 khi chưa có chỉ đạo mới.

## D-19 — CHỜ OWNER DUYỆT — sửa scope fixture sau CI, giữ actor và luật

- Câu hỏi: grant/return bị403 trước luật release/withdrawal/in-progress cần kiểm.
- Chọn gán primary đúng phòng trong factory từng spec; ca cần hai IT thì bổ nhiệm
  substitute qua API, không đổi actor thành primary hoặc nới assertion403 thành409.
- Phương án khác: đổi factory mặc định làm mất noIT; SQL tạo approved request giả hoặc
  tháo guard để né FK; đều không làm. Các ca thiếu real request cần phân tích flow thật.
- Nguồn: `pkg/t4.md`, `pkg/t5.md`, `pkg/review-w8-tests.md` và CI46504878614.
- Hoàn tác: revert riêng commit repair của từng gói, giữ logRED/decisions/expected cũ.
